/**
 * Plays recorded games with the engine in WebAssembly, and compares the state with what was recorded.
 *
 *     node tests/original/replay.ts [FILE ...]      without files: all of tests/player/recordings/
 *     node tests/original/replay.ts stonehead-report-...zip   the report of a player, as it is, also of a match
 *     node tests/original/replay.ts work/match-...json.gz     a match from the server, see server/matches.ts
 *     node tests/original/replay.ts --wins [--activity] [FILE ...]   check the clock and time the first victory
 *     --at-once 4    so many at the same time, as a rule one for each core
 *     --whole        every game in one go. As a rule long ones are played in pieces, see pieces.ts
 *
 * The page puts one into each report, see tests/README.md. tests/player/games.ts makes some without a page.
 * The sums in a file say between which turns the state goes another way. tests/original/replay.py says what
 * differs then: it plays the same file in the original, and this one as its other half with --memory.
 */
import { readdirSync, readFileSync, writeSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { relative } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { SUM_EVERY } from '../../app/developer/record.ts'
import {
  checksum,
  gunzip,
  IN_REPORT,
  leaveLandOut,
  Playback,
  readReport,
  type Recording,
  setUp,
  startOf,
  unpack,
  unpackMemory,
} from '../../app/developer/recording.ts'
import { readProgram } from '../../bridge/built.ts'
import { Clock, SHOW_TURN, TURN } from '../../bridge/clock.ts'
import { Game } from '../../bridge/game.ts'
import type { MatchFile } from '../../bridge/match-file.ts'
import { LOST, WON } from '../../bridge/situation.ts'
import { Activity } from '../player/activity.ts'
import { packedFiles } from '../packs.ts'
import { tellMatch } from './match-report.ts'
import { canCut, countPieces, Cutter, goOn, meets, nameOf, readPiece, Start } from './pieces.ts'
import { createPool, serve, sharedProgram } from '../pool.ts'

const FOLDER = new URL('../player/recordings/', import.meta.url)
const HERE = pathToFileURL(`${process.cwd()}/`)
const BLAST = 2
/** Turns between two sums of the original: SUM_EVERY of tests/original/replay.py. */
const CONFIRMED_EVERY = 8
const program = sharedProgram ?? readProgram()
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
    game.engine.call('start_campaign')
    const record = game.engine.address('campaign_record')
    if (campaign) game.engine.bytes.set(Buffer.from(campaign, 'hex'), record)
  }
  if (!land) leaveLandOut(game)
  if (demo) {
    game.demo()
    game.globals.cosmetic_random = 0 // as tests/original/demo.py
  } else {
    game.start(mission, start)
    setUp(game, from, memory ? await unpackMemory(memory) : undefined)
  }
  return game
}

/**
 * Mana lost when the engine splits it between training and spells, including rounding.
 * A finished charge moves mana from progress to stock. Count both sides of that move.
 */
function watchMana(game: Game, unused: (amount: number) => void) {
  const { engine } = game
  const blue = game.tribe(0)
  const costs = game.list('spell_table', 'spell_type').map(spell => spell.cost)
  const balance = () =>
    blue.mana_pending +
    blue.mana_available +
    blue.spell_progress_total +
    engine.call('stored_training_mana', blue.address) +
    costs.reduce((total, cost, i) => total + cost * engine.call('get_spell_stock', 0, i), 0)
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

/** Count the first tick with the flag. The recording runs on to show the celebration. */
export async function replay(
  recording: Recording,
  requireWin = false,
  activity?: Activity,
  watch: {
    begun?: (game: Game, playback: Playback) => void
    /** The next tick comes. */
    tick?: (tick: number) => void
    /** The game has reached a sum. */
    sum?: (ticks: number) => void
  } = {}
) {
  const game = await begin(recording)
  const playback = new Playback(game, recording)
  watch.begun?.(game, playback)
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
  if (sums[0]?.[0] !== playback.ticks && !recording.demo) return result('missing first checksum')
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
  const cap = requireWin ? game.engine.call('spell_stock_cap', BLAST) : 0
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
      watch.tick?.(playback.ticks)
      playback.step()
      // Other spells and training may still spend mana while Blast is full.
      if (requireWin && won === undefined && game.state.turn !== measured) {
        measured = game.state.turn
        if (game.engine.call('get_spell_stock', 0, BLAST) >= cap) blastFull++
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
    watch.sum?.(ticks)
  }
  if (requireWin && next !== turns.length) return result('extra turns')
  // The report of a player goes on to where he opened the window, or to the error
  try {
    while (!playback.over) playback.step()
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
      } else playback.step()
      const { bytes } = game!.engine
      answer(Buffer.concat(ranges.map(([start, end]) => bytes.subarray(start, end))))
    } catch (error) {
      answer(Buffer.from(String((error as Error).stack)))
    }
  }
}

/** One recording, or a piece of it. */
interface Task {
  file: string
  wins: boolean
  count: boolean
  piece?: { name: string; number: number; count: number }
}
interface Answer {
  different: boolean
  /** What to print, with `TIME` where the seconds go. */
  lines: string[]
  turns: number
  seconds: number
}
const TIME = '{time}'

/** Plays a piece. Throws if that does not prove it right. */
async function playPiece({ name, number, count }: NonNullable<Task['piece']>) {
  const piece = readPiece(name, number, count)
  const { recording } = piece
  let start: Start | undefined
  const result = await replay(recording, false, undefined, {
    begun(game, playback) {
      if (number + 1 < count) start = new Start(game)
      goOn(game, playback, piece)
    },
  })
  if (result.difference) throw new Error(result.difference)
  if (start && !meets(start, readPiece(name, number + 1, count)))
    throw new Error('It does not end where the next piece begins')
  return { recording, result }
}

/** Plays a recording in one go, and cuts it for the next time if it may. */
async function playWhole(
  content: Uint8Array<ArrayBuffer>,
  wins: boolean,
  mayCut: boolean,
  activity?: Activity
) {
  const recording = await unpack(content)
  let cutter: Cutter | undefined
  const result = await replay(recording, wins, activity, {
    begun(game) {
      if (mayCut && canCut(recording)) cutter = new Cutter(game, recording)
    },
    sum: ticks => cutter?.at(ticks),
  })
  if (!result.difference) cutter?.write(nameOf(content))
  return { recording, result }
}

async function playMatch(
  file: string,
  content: Uint8Array,
  told: Parameters<typeof tellMatch>[1],
  before: number
): Promise<Answer> {
  const orders = JSON.parse(new TextDecoder().decode(content)) as MatchFile
  const { lines, different } = await tellMatch(orders, told)
  const seconds = (performance.now() - before) / 1000
  return { different, lines: [file.replace(/.*\//, ''), ...lines], turns: orders.turns, seconds }
}

async function work({ file, wins, count, piece }: Task): Promise<Answer> {
  const before = performance.now()
  const short = file.replace(/.*\//, '')
  const lines: string[] = []
  const failed = { different: true, lines, turns: 0, seconds: 0 }
  const activity = count ? new Activity() : undefined
  let played: Awaited<ReturnType<typeof playWhole>>
  if (piece) {
    try {
      played = await playPiece(piece)
    } catch {
      return failed // the whole game says what is wrong
    }
  } else {
    const content = read(file)
    if (file.endsWith('.json.gz')) return playMatch(file, await gunzip(content), {}, before)
    const contents = await readReport(content)
    const report = contents.get('report.json')
    const told = report && JSON.parse(Buffer.from(report).toString())
    if (told) {
      const { kind, words, version, picture } = told
      lines.push(`${kind}: ${words || 'no words'}\n(version ${version}. ${picture})`)
    }
    const match = contents.get('match.json.gz')
    if (match) {
      const ofMatch = await playMatch(file, await gunzip(match), told ?? {}, before)
      return { ...ofMatch, lines: [...lines, ...ofMatch.lines] }
    }
    if (!contents.has(IN_REPORT)) {
      lines.push(`    ${short}: no recorded game`)
      return { ...failed, different: false }
    }
    try {
      // The report of a player also has words, and what led to an error
      played = await playWhole(content, wins, !wins && !report, activity)
    } catch (error) {
      lines.push(`BAD ${short}: ${error instanceof Error ? error.stack : error}`)
      return failed
    }
  }
  const { recording, result } = played
  const { game, difference, won, blastFull, unusedMana } = result
  const people = Array.from({ length: game.state.tribe_count }, (_, i) => game.tribe(i))
  lines.push(
    `${difference ? 'BAD ' : '    '}${short}: mission ${recording.mission}, ` +
      `${recording.ticks} ticks, ${game.state.turn} turns, people ${people.map(tribe => tribe.people_count).join(' ')}, ` +
      `${TIME}: ${difference ?? 'the same'}` +
      (recording.mods ? `, but it was played with ${recording.mods.join(', ')}` : '') +
      (recording.error ? `, stops with ${recording.error}` : '') +
      (wins && !difference && won !== undefined
        ? `, ${recording.start}, seed ${recording.random}, ${recording.sums.length} checks, ` +
          `Blast full for ${blastFull} turns, ${unusedMana} unused mana, ` +
          `won on turn ${won} (${((won * TURN) / 1000).toFixed(3)} s)`
        : '')
  )
  if (!difference && won !== undefined && activity) lines.push(...activity.tell(won))
  if (difference)
    lines.push(
      '     What differs: python tests/original/' +
        (recording.demo
          ? `demo.py .tools/game --list ${recording.demo}`
          : `replay.py .tools/game ${relative(process.cwd(), file)}`)
    )
  const seconds = (performance.now() - before) / 1000
  return { different: difference !== undefined, lines, turns: game.state.turn, seconds }
}

async function main(given: string[]) {
  const { values, positionals } = parseArgs({
    args: given,
    allowPositionals: true,
    options: {
      wins: { type: 'boolean', default: false },
      activity: { type: 'boolean', default: false },
      whole: { type: 'boolean', default: false },
      'at-once': { type: 'string', default: String(availableParallelism()) },
    },
  })
  const { wins, activity: count } = values
  const wanted = positionals.length
    ? positionals.map(name => fileURLToPath(new URL(name, HERE)))
    : readdirSync(FOLDER)
        .filter(name => (wins ? /^speedrun-\d+\.gz$/.test(name) : name.endsWith('.gz')))
        .toSorted()
        .map(name => fileURLToPath(new URL(name, FOLDER)))
  if (!wanted.length) throw new Error('No recordings found')
  const atOnce = Number(values['at-once'])
  if (!(atOnce >= 1)) throw new Error('--at-once needs a number')
  const before = performance.now()
  const cut = wins || count || values.whole ? new Map<string, number>() : countPieces()
  const contents = new Map(wanted.map(file => [file, read(file)]))
  const tasks = [...contents].map(([file, content]) => {
    const name = nameOf(content)
    const length = cut.get(name) ?? 0
    const pieces = Array.from({ length }, (_, number) => ({ name, number, count: length }))
    return { file, size: content.length, pieces }
  })
  const most = tasks.reduce((sum, { pieces }) => sum + (pieces.length || 1), 0)
  const pool = createPool<Task, Answer>(import.meta.url, Math.min(most, atOnce), program)

  async function judge(file: string, pieces: Task['piece'][]): Promise<Answer> {
    const task = { file, wins, count }
    const answers = await Promise.all(pieces.map(piece => pool.ask({ ...task, piece: piece! })))
    if (!answers.length || answers.some(({ different }) => different))
      return pool.ask(task, answers.length > 0)
    return { ...answers.at(-1)!, seconds: answers.reduce((sum, one) => sum + one.seconds, 0) }
  }
  // The longest first, so that no core has to wait for it at the end
  const answers = new Map(
    tasks
      .toSorted((a, b) => b.size - a.size)
      .map(({ file, pieces }) => [file, judge(file, pieces)] as const)
  )
  let turns = 0
  for (const file of wanted) {
    const played = await answers.get(file)!
    turns += played.turns
    if (played.different) process.exitCode = 1
    for (const line of played.lines)
      console.log(line.replace(TIME, `${played.seconds.toFixed(1)} s`))
  }
  await pool.end()
  const seconds = (performance.now() - before) / 1000
  const rate = Math.round(turns / seconds)
  console.log(`${turns} turns in ${seconds.toFixed(1)} s, ${rate} in a second`)
}

// In a worker `import.meta.main` holds too
if (!serve(import.meta.url, work) && import.meta.main) {
  const [first, ...rest] = process.argv.slice(2)
  if (first === '--memory') await besideTheOriginal(rest[0]!)
  else await main(process.argv.slice(2))
}
