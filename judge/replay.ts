/**
 * Plays recorded games with the rules in WebAssembly, and compares the state with what was recorded.
 *
 *     node judge/replay.ts [FILE ...]      without files: all of judge/recordings/
 *     node judge/replay.ts stonehead-report-...zip   the report of a player, as it is
 *     node judge/replay.ts --wins [--activity] [FILE ...]   check the clock and time the first victory
 *
 * The page puts one into each report, see judge/README.md. judge/games.ts makes some without a page.
 * The sums in a file say between which turns the state goes another way. judge/replay.py says what
 * differs then: it plays the same file in the original, and this one as its other half with --memory.
 */
import { readdirSync, readFileSync, writeSync } from 'node:fs'
import { relative } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SUM_EVERY } from '../app/developer/record.ts'
import {
  checksum,
  IN_REPORT,
  leaveLandOut,
  Playback,
  readReport,
  type Recording,
  setUp,
  startOf,
  unpack,
  unpackMemory,
} from '../app/developer/recording.ts'
import { stepPanels } from '../app/interface/world/info-panels.ts'
import { readProgram } from '../game/built.ts'
import { Clock, SHOW_TURN, TURN } from '../game/clock.ts'
import { Game } from '../game/game.ts'
import { LOST, WON } from '../game/situation.ts'
import { Activity } from './activity.ts'
import { packedFiles } from './packs.ts'

const FOLDER = new URL('recordings/', import.meta.url)
const HERE = pathToFileURL(`${process.cwd()}/`)
const BLAST = 2
/** Turns between two sums of the original: SUM_EVERY of judge/replay.py. */
const CONFIRMED_EVERY = 8
const program = readProgram()
const files = packedFiles()

const read = (file: string | URL) => new Uint8Array(readFileSync(file))
export const readRecording = (file: string | URL): Promise<Recording> => unpack(read(file))

/** A game that has begun as the recording says. */
export async function begin(
  from: Pick<Recording, 'mission' | 'start' | 'land'> & Partial<Recording>
) {
  const { mission, campaign, memory, milliseconds = 0, frames = 0, land, demo } = from
  const start = startOf(from)
  // The game's list of demos has more than one
  const list = new TextEncoder().encode(`MONTYPE_GAME ${demo} 0\r\nMONTYPE_RESTART 0 0\r\n`)
  const game = new Game(program, {
    readFile: path => (demo && path === 'rddata/rdmn001.dat' ? list : files.read(path)),
    complain(error) {
      throw error
    },
  })
  await files.load('core', demo ? `demo ${demo}` : `mission ${mission}`)
  game.boot()
  game.milliseconds = milliseconds
  game.globals.frame_counter = frames
  if (start === 'campaign') {
    game.rules.call('start_campaign')
    const record = game.rules.address('campaign_record')
    if (campaign) game.rules.bytes.set(Buffer.from(campaign, 'hex'), record)
  }
  if (!land) leaveLandOut(game)
  if (demo) {
    game.demo()
    game.globals.cosmetic_random = 0 // as judge/demo.py
  } else {
    game.start(mission, start)
    setUp(game, from, memory ? await unpackMemory(memory) : undefined)
  }
  return game
}

/**
 * Mana lost when the rules split it between training and spells, including rounding.
 * A finished charge moves mana from progress to stock. Count both sides of that move.
 */
function watchMana(game: Game, unused: (amount: number) => void) {
  const { rules } = game
  const blue = game.tribe(0)
  const costs = game.list('spell_table', 'spell_type').map(spell => spell.cost)
  const balance = () =>
    blue.mana_pending +
    blue.mana_available +
    blue.spell_progress_total +
    rules.call('stored_training_mana', blue.address) +
    costs.reduce((total, cost, i) => total + cost * rules.call('get_spell_stock', 0, i), 0)
  let before = 0
  return game.hooks.add('distribute_mana', {
    before({ tribe }) {
      if (tribe.address === blue.address) before = balance()
    },
    after({ tribe }) {
      if (tribe.address === blue.address) unused(Math.max(0, before - balance()))
    },
  })
}

/** The next tick, after what the page does behind the last one: an open panel of a boat changes it. */
function step(playback: Playback, game: Game, { land }: Recording): void {
  if (land) stepPanels(game)
  playback.step()
}

/** Count the first tick with the flag. The recording runs on to show the celebration. */
export async function replay(recording: Recording, requireWin = false, activity?: Activity) {
  const game = await begin(recording)
  const playback = new Playback(game, recording)
  let stopCounting = activity?.watch(game)
  let won: number | undefined
  let blastFull = 0
  let unusedMana = 0
  const stop =
    requireWin &&
    watchMana(game, amount => {
      if (won === undefined) unusedMana += amount
    })
  const result = (difference?: string) => {
    stopCounting?.()
    if (stop) stop()
    return { game, won, blastFull, unusedMana, difference }
  }
  const { sums, turns, moments } = recording
  if (sums[0]?.[0] !== 0 && !recording.demo) return result('missing first checksum')
  if (requireWin) {
    // Recorder can stop mid-tick on a level change. Only a timed win needs the final sum.
    if (sums.at(-1)?.[0] !== recording.ticks) return result('missing last checksum')
    let last = -1
    for (const { tick } of moments) {
      if (!Number.isSafeInteger(tick) || tick <= last || tick >= recording.ticks)
        return result(`bad input tick ${tick}`)
      last = tick
    }
  }

  // Watch follows the clock of the page, whereas Playback follows the recorded turn lengths.
  const clock = new Clock()
  const length = () => game.tickLength
  clock.advance(0, length).next()
  const cap = requireWin ? game.rules.call('spell_stock_cap', BLAST) : 0
  let measured = 0
  let time = 0
  let previous = 0
  let next = 0
  let agreed = 0
  let lastCheck = -1
  const sumEvery = recording.confirmed ? CONFIRMED_EVERY : SUM_EVERY
  for (const [ticks, sum] of sums) {
    if (!Number.isSafeInteger(ticks) || ticks <= lastCheck || ticks > recording.ticks)
      return result(`bad checksum tick ${ticks}`)
    lastCheck = ticks
    while (playback.ticks < ticks) {
      if (requireWin) {
        time += length()
        for (const due of clock.advance(time, length)) {
          if (due === SHOW_TURN || !due.turn) continue
          const tick = playback.ticks + 1
          if (turns[next++] !== tick - previous) return result(`wrong turn timing at tick ${tick}`)
          if (next % sumEvery === 0 && tick !== ticks)
            return result(`missing checksum at tick ${tick}`)
          previous = tick
        }
      }
      step(playback, game, recording)
      // Other spells and training may still spend mana while Blast is full.
      if (requireWin && won === undefined && game.state.turn !== measured) {
        measured = game.state.turn
        if (game.rules.call('get_spell_stock', 0, BLAST) >= cap) blastFull++
      }
      if (won === undefined && game.globals.session_flags & WON) {
        won = game.state.turn
        stopCounting?.()
        stopCounting = undefined
      }
      if (requireWin && game.globals.session_flags & LOST) return result('lost the mission')
    }
    const { turn } = game.state
    if (checksum(game) !== sum) return result(`turns ${agreed} to ${turn} differ`)
    agreed = turn
  }
  if (requireWin && next !== turns.length) return result('extra turns')
  // The report of a player goes on to where he opened the window, or to the error
  try {
    while (!playback.over) step(playback, game, recording)
  } catch (error) {
    // Browsers have other words for it, but it is the last tick
    const same = playback.over && recording.error
    return result(same ? undefined : `tick ${playback.ticks} of ${recording.ticks}: ${error}`)
  }
  if (recording.error) return result(`it does not stop with ${recording.error}`)
  if (requireWin && (won === undefined || !(game.globals.session_flags & WON)))
    return result('no victory')
  return result()
}

const answer = (content: Uint8Array) => {
  for (const part of [new Uint8Array(new Uint32Array([content.length]).buffer), content])
    for (let done = 0; done < part.length;) done += writeSync(1, part, done)
}

/**
 * The original sends its memory at the start of the mission, and then asks for every tick. Without
 * its memory the mission is started here.
 */
async function besideTheOriginal(file: string) {
  let playback: Playback | undefined
  let game: Game
  for await (const line of createInterface({ input: process.stdin })) {
    try {
      const { parts, ranges } = JSON.parse(line) as {
        parts?: { address: number; file: string }[]
        ranges: [start: number, end: number][]
      }
      if (!playback) {
        const recording = await readRecording(file)
        if (parts) {
          game = new Game(program)
          if (!recording.land) leaveLandOut(game)
          game.restore(
            parts.map(one => ({ address: one.address, content: readFileSync(one.file) }))
          )
          game.milliseconds = recording.milliseconds
        } else game = await begin(recording)
        playback = new Playback(game, recording)
      } else step(playback, game!, playback.recording)
      const { bytes } = game!.rules
      answer(Buffer.concat(ranges.map(([start, end]) => bytes.subarray(start, end))))
    } catch (error) {
      answer(Buffer.from(String((error as Error).stack)))
    }
  }
}

async function main(names: string[], wins = false) {
  const count = wins && names[0] === '--activity'
  if (count) names = names.slice(1)
  const wanted = names.length
    ? names
    : readdirSync(FOLDER)
        .filter(name => (wins ? /^speedrun-\d+\.gz$/.test(name) : name.endsWith('.gz')))
        .toSorted()
        .map(name => new URL(name, FOLDER))
  if (!wanted.length) throw new Error('No recordings found')
  for (const name of wanted) {
    const contents = await readReport(read(name))
    const report = contents.get('report.json')
    if (report) {
      const { kind, words, version, picture } = JSON.parse(Buffer.from(report).toString())
      console.log(`${kind}: ${words || 'no words'}\n(version ${version}. ${picture})`)
    }
    if (!contents.has(IN_REPORT)) {
      console.log(`    ${String(name).replace(/.*\//, '')}: no recorded game`)
      continue
    }
    const before = performance.now()
    const recording = await readRecording(name)
    const activity = count ? new Activity() : undefined
    const { game, difference, won, blastFull, unusedMana } = await replay(recording, wins, activity)
    if (difference) process.exitCode = 1
    const people = Array.from({ length: game.state.tribe_count }, (_, i) => game.tribe(i))
    console.log(
      `${difference ? 'BAD ' : '    '}${String(name).replace(/.*\//, '')}: mission ${recording.mission}, ` +
        `${recording.ticks} ticks, ${game.state.turn} turns, people ${people.map(tribe => tribe.people_count).join(' ')}, ` +
        `${((performance.now() - before) / 1000).toFixed(1)} s: ${difference ?? 'the same'}` +
        (recording.mods ? `, but it was played with ${recording.mods.join(', ')}` : '') +
        (recording.error ? `, stops with ${recording.error}` : '') +
        (wins && !difference && won !== undefined
          ? `, ${recording.start}, seed ${recording.random}, ${recording.sums.length} checks, ` +
            `Blast full for ${blastFull} turns, ${unusedMana} unused mana, ` +
            `won on turn ${won} (${((won * TURN) / 1000).toFixed(3)} s)`
          : '')
    )
    if (!difference && won !== undefined) activity?.show(won)
    if (difference)
      console.log(
        '     What differs: python judge/' +
          (recording.demo
            ? `demo.py .tools/game --list ${recording.demo}`
            : `replay.py .tools/game ${relative(process.cwd(), fileURLToPath(new URL(name, HERE)))}`)
      )
  }
}

if (import.meta.main) {
  const [first, ...rest] = process.argv.slice(2)
  if (first === '--memory') await besideTheOriginal(rest[0]!)
  else if (first === '--wins') await main(rest, true)
  else await main(process.argv.slice(2))
}
