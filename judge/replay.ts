/**
 * Plays recorded games with the rules in WebAssembly, and compares the state with what was recorded.
 *
 *     node judge/replay.ts [FILE ...]      without files: all of judge/recordings/
 *     node judge/replay.ts stonehead-report-...zip   the report of a player, as it is
 *     node judge/replay.ts --wins [FILE ...]   check the clock and time the first victory
 *
 * The page puts one into each report, see game/README.md. judge/games.ts makes some without a page.
 * The sums in a file say between which turns the state goes another way. judge/replay.py says what
 * differs then: it plays the same file in the original, and this one as its other half with --memory.
 */
import { readdirSync, readFileSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { gunzipSync } from 'node:zlib'
import { SUM_EVERY } from '../app/developer/record.ts'
import {
  checksum,
  IN_REPORT,
  leaveLandOut,
  Playback,
  type Recording,
  setUp,
  startOf,
  unpackMemory,
} from '../app/developer/recording.ts'
import { unzip } from '../app/developer/zip.ts'
import { createFiles } from '../app/files/files.ts'
import { stepPanels } from '../app/interface/world/info-panels.ts'
import { readPack, readProgram } from '../game/built.ts'
import { Clock, SHOW_TURN, TURN } from '../game/clock.ts'
import { Game } from '../game/game.ts'
import { LOST, WON } from '../game/situation.ts'

const FOLDER = new URL('recordings/', import.meta.url)
const BLAST = 2
/** First byte of a packed file. A zip has another. */
const GZIP = 0x1f
const program = readProgram()
const files = createFiles(async name => new Response(readPack(name)))

/** What a file has: the report of a player with the recording in it, or only a recording. */
export const filesOf = (file: string | URL): Map<string, Uint8Array> => {
  const content = new Uint8Array(readFileSync(file))
  return content[0] === GZIP ? new Map([[IN_REPORT, content]]) : unzip(content)
}
export function readRecording(file: string | URL): Recording {
  const content = filesOf(file).get(IN_REPORT)
  if (!content) throw new Error('This report has no recorded game')
  return JSON.parse(gunzipSync(content).toString()) as Recording
}

/** A game that has begun as the recording says. */
export async function begin(
  from: Pick<Recording, 'mission' | 'start' | 'land'> & Partial<Recording>
) {
  const { mission, campaign, memory, milliseconds = 0, frames = 0, land } = from
  const start = startOf(from)
  const game = new Game(program, {
    readFile: files.read,
    complain(error) {
      throw error
    },
  })
  await files.load('core', `mission ${mission}`)
  game.boot()
  game.milliseconds = milliseconds
  game.globals.frame_counter = frames
  if (start === 'campaign') {
    game.rules.call('start_campaign')
    const record = game.rules.address('campaign_record')
    if (campaign) game.rules.bytes.set(Buffer.from(campaign, 'hex'), record)
  }
  if (!land) leaveLandOut(game)
  game.start(mission, start)
  setUp(game, from, memory ? await unpackMemory(memory) : undefined)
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
export async function replay(recording: Recording, requireWin = false) {
  const game = await begin(recording)
  const playback = new Playback(game, recording)
  let won: number | undefined
  let blastFull = 0
  let unusedMana = 0
  const stop =
    requireWin &&
    watchMana(game, amount => {
      if (won === undefined) unusedMana += amount
    })
  const result = (difference?: string) => {
    if (stop) stop()
    return { game, won, blastFull, unusedMana, difference }
  }
  const { sums, turns, moments } = recording
  if (sums[0]?.[0] !== 0) return result('missing first checksum')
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
          if (next % SUM_EVERY === 0 && tick !== ticks)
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
      if (game.globals.session_flags & WON) won ??= game.state.turn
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
        const recording = readRecording(file)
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
  const wanted = names.length
    ? names
    : readdirSync(FOLDER)
        .filter(name => (wins ? /^speedrun-\d+\.gz$/.test(name) : name.endsWith('.gz')))
        .toSorted()
        .map(name => new URL(name, FOLDER))
  if (!wanted.length) throw new Error('No recordings found')
  for (const name of wanted) {
    const contents = filesOf(name)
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
    const recording = readRecording(name)
    const { game, difference, won, blastFull, unusedMana } = await replay(recording, wins)
    if (difference) process.exitCode = 1
    const people = Array.from({ length: game.state.tribe_count }, (_, i) => game.tribe(i))
    console.log(
      `${difference ? 'BAD ' : '    '}${String(name).replace(/.*\//, '')}: mission ${recording.mission}, ` +
        `${recording.ticks} ticks, ${game.state.turn} turns, people ${people.map(tribe => tribe.people_count).join(' ')}, ` +
        `${((performance.now() - before) / 1000).toFixed(1)} s: ${difference ?? 'the same'}` +
        (recording.error ? `, stops with ${recording.error}` : '') +
        (wins && !difference && won !== undefined
          ? `, ${recording.start}, seed ${recording.random}, ${recording.sums.length} checks, ` +
            `Blast full for ${blastFull} turns, ${unusedMana} unused mana, ` +
            `won on turn ${won} (${((won * TURN) / 1000).toFixed(3)} s)`
          : '')
    )
  }
}

if (import.meta.main) {
  const [first, ...rest] = process.argv.slice(2)
  if (first === '--memory') await besideTheOriginal(rest[0]!)
  else if (first === '--wins') await main(rest, true)
  else await main(process.argv.slice(2))
}
