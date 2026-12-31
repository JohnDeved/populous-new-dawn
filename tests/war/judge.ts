/**
 * Who is better: plays pairs of matches until it is clear. A pair is the same map and seed twice, with changed seats.
 * A match that is won is 1, an open one is a half. The answer is the same each time, however many cores there are.
 *
 * The test is a sequential one: of two claims, "the first is `worse` Elo better" and "he is `better` Elo better", it
 * stops as soon as one is about 19 times as likely as the other.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gameVersion, readProgram } from '../../bridge/built.ts'
import { dice } from '../match-bot.ts'
import { createPool, serve } from '../pool.ts'
import { COUNTS, MINUTE, replay, strengthOf, type WarFile } from './file.ts'
import { type BodyName, sit } from './hand.ts'
import { playTable, type Side } from './table.ts'
import { VILLAGES } from './village.ts'
import { load } from './wall.ts'

/** Each with enough wood and ground, and with a way on foot. Those of the exam nobody trains on. */
export const MAPS = { training: [80, 84, 94, 131, 133], exam: [100, 111, 112, 128] }
/** Nobody comes to the other one there without Land Bridge or a boat, and no mind can do that yet. */
const ISLANDS = new Set([82, 83, 127])
const MINUTES = 25
/** From this minute on a match ends when one side is so many times as strong as all others for a whole minute. */
const [CLEAR_FROM, CLEAR] = [6, 3]
/** At the last minute so much is enough. */
const AHEAD = 2
/** One of ten matches goes on to its end, and shows whether the rule was right. It is also played again. */
const CHECKED = 10
/** Pairs of each map from one look at the result to the next. Without the first ones a lucky start would decide. */
const [STEP, FEWEST] = [2, 10]
const SURE = Math.log(0.95 / 0.05)

export interface Contest {
  /** What `find` gives. */
  sides: readonly [a: string, b: string]
  body: BodyName
  maps: readonly number[]
  /** Of the first pair. */
  seed: number
  /** No match ends before its end. */
  playsOut?: boolean
}
interface Task extends Omit<Contest, 'maps'> {
  map: number
  /** The second match of the pair: the first side sits on seat 1. */
  isTurned: boolean
}
export interface Result extends Pick<Task, 'map' | 'seed' | 'isTurned'> {
  /** Of the first side: 0, a half or 1. */
  score: number
  turns: number
  /** What the rule has said in a match that went on, and whether the end was the same. */
  rule?: 'right' | 'wrong'
  /** Only looked at in one of ten matches: whether its orders give the same match in an engine of its own. */
  isSame?: boolean
  sum: number
  file: string
}
export interface Pair {
  score: number
  matches: [Result, Result]
}

/** The files of matches and the ledger lie beside the copies of the repo, or in it. Git does not see them. */
const ROOT = fileURLToPath(new URL('../..', import.meta.url))
export const BOOK = join(
  ROOT,
  /[\\/]work[\\/][^\\/]+[\\/]?$/.test(ROOT) ? '..' : 'work',
  'multiplayer/fullmatch'
)
export const MATCHES = join(BOOK, 'matches')
const RULES = [
  'mind',
  'hand',
  'eyes',
  'way',
  'table',
  'file',
  'judge',
  'village',
  '../player/eye',
  '../connect',
]
let known: string | undefined
/** Results with another one are not compared. The engine and `bridge` are in it as they were committed last. */
export function rules(): string {
  if (known) return known
  const hash = createHash('sha256').update(gameVersion())
  for (const name of RULES) hash.update(readFileSync(new URL(`${name}.ts`, import.meta.url)))
  return (known = hash.digest('hex').slice(0, 10))
}

/** A file of a mind, `champion` for the last one, the number of one, or a name that needs no file. */
export function find(side: string): string {
  if (side === 'old' || side === 'idle' || side in VILLAGES || existsSync(side)) return side
  const folder = fileURLToPath(new URL('champions', import.meta.url))
  const all = readdirSync(folder).toSorted((a, b) => Number.parseInt(a) - Number.parseInt(b))
  const file = side === 'champion' ? all.at(-1) : all.find(one => one === `${side}.ts`)
  if (!file) throw new Error(`Nobody is called ${side}`)
  return join(folder, file)
}
export const nameOf = (side: string) => basename(side, '.ts')
async function sideOf(side: string, body: BodyName, i: number): Promise<Side> {
  const name = nameOf(side)
  if (side === 'old' || side === 'idle') return { name }
  if (side in VILLAGES) return { name, village: VILLAGES[side as keyof typeof VILLAGES] }
  const mind = await load(side, i)
  return { name, code: `${mind.hash} ${rules()}`, body, sit: seat => sit(mind, seat, body) }
}

/** The seat that is so many times as strong as the other after this count. */
function ahead([, seats]: WarFile['counts'][number], times: number): number {
  const strong = seats.map(strengthOf)
  return strong.findIndex((one, seat) =>
    strong.every((other, i) => i === seat || one >= times * other)
  )
}
/** The rule for the end: who is far ahead for a minute has won. */
export function clear(counts: WarFile['counts']): number | undefined {
  const minute = counts.slice(-1 - MINUTE / COUNTS)
  const last = minute.at(-1)!
  if (last[0] < CLEAR_FROM * MINUTE) return
  const seat = ahead(last, CLEAR)
  return seat >= 0 && minute.every(one => ahead(one, CLEAR) === seat) ? seat : undefined
}

async function play(task: Task): Promise<Result> {
  const { sides, body, map, seed, isTurned, playsOut } = task
  const players = await Promise.all(sides.map((side, i) => sideOf(side, body, i)))
  if (isTurned) players.reverse()
  const isChecked = dice(2 * seed + Number(isTurned))(CHECKED) === 0
  // The village comes back when all others would be beaten
  const goesOn = playsOut || isChecked || players.some(({ village }) => village)
  let said: number | undefined
  const file = await playTable({
    map,
    seed,
    minutes: MINUTES,
    sides: players,
    decides(counts) {
      said ??= clear(counts)
      return goesOn ? undefined : said
    },
  })
  if (file.winner < 0) file.winner = ahead(file.counts.at(-1)!, AHEAD)
  mkdirSync(MATCHES, { recursive: true })
  const names = [...sides.map(nameOf), body, map, seed, isTurned ? 'b' : 'a']
  const path = join(MATCHES, `${names.join('-')}.json`)
  writeFileSync(path, JSON.stringify(file))
  return {
    map,
    seed,
    isTurned,
    score: file.winner < 0 ? 0.5 : Number(file.winner === Number(isTurned)),
    turns: file.turns,
    ...(goesOn &&
      said !== undefined && {
        rule: said === file.winner ? ('right' as const) : ('wrong' as const),
      }),
    ...(isChecked && { isSame: (await replay(file, undefined, 1)) === file.sum }),
    sum: file.sum,
    file: path,
  }
}
serve(import.meta.url, play)

export class Judge {
  private readonly pool: ReturnType<typeof createPool<Task, Result>>
  constructor(cores: number) {
    this.pool = createPool(import.meta.url, cores, readProgram())
  }
  end = () => this.pool.end()

  /** So many pairs, from this one on. The maps take turns. */
  async pairs({ maps, seed, ...rest }: Contest, count: number, from = 0): Promise<Pair[]> {
    const islands = maps.filter(map => ISLANDS.has(map))
    if (islands.length) throw new Error(`Nobody finds a way on foot on map ${islands.join(', ')}`)
    const tasks = Array.from({ length: 2 * count }, (_, i): Task => {
      const pair = from + (i >> 1)
      return { ...rest, map: maps[pair % maps.length]!, seed: seed + pair, isTurned: i % 2 === 1 }
    })
    const results = await Promise.all(tasks.map(task => this.pool.ask(task)))
    // A worker has played others in between. Who keeps something from one match to the next plays it in another way
    if (!from) {
      const again = await this.pool.ask(tasks[0]!)
      if (again.sum !== results[0]!.sum) throw new Error(`Not the same again: ${again.file}`)
    }
    return Array.from({ length: count }, (_, i) => {
      const [one, two] = [results[2 * i]!, results[2 * i + 1]!]
      return { score: (one.score + two.score) / 2, matches: [one, two] }
    })
  }

  /** Until it is clear, or `most` pairs. All maps have the same number of them at each look. */
  async decide(contest: Contest, { worse, better, most }: Claims, tells: (pairs: Pair[]) => void) {
    const pairs: Pair[] = []
    let answer: Answer = 'open'
    while (answer === 'open' && pairs.length < most) {
      pairs.push(...(await this.pairs(contest, STEP * contest.maps.length, pairs.length)))
      answer = weigh(pairs, worse, better)
      tells(pairs)
    }
    return { answer, pairs }
  }
}
export interface Claims {
  worse: number
  better: number
  /** Pairs. */
  most: number
}
export type Answer = 'better' | 'not' | 'open'
export interface Told {
  matches: number
  score: number
  elo: number
  /** The truth is so near in 19 of 20 cases. */
  margin: number
}
type Scored = Pick<Pair, 'score'>

const scoreOf = (elo: number) => 1 / (1 + 10 ** (-elo / 400))
const eloOf = (score: number) => {
  const inside = Math.min(0.999, Math.max(0.001, score))
  return -400 * Math.log10(1 / inside - 1)
}
function spread(pairs: readonly Scored[]) {
  const mean = pairs.reduce((sum, { score }) => sum + score, 0) / (pairs.length || 1)
  const all = pairs.reduce((sum, { score }) => sum + (score - mean) ** 2, 0)
  // Always the same result is no proof that it always stays so
  return { mean, variance: (all + 0.25) / (pairs.length + 1) }
}
export function weigh(pairs: readonly Scored[], worse: number, better: number): Answer {
  if (pairs.length < FEWEST) return 'open'
  const { mean, variance } = spread(pairs)
  const [low, high] = [scoreOf(worse), scoreOf(better)]
  const sure = (pairs.length * (high - low) * (2 * mean - low - high)) / (2 * variance)
  return sure > SURE ? 'better' : sure < -SURE ? 'not' : 'open'
}
export function tell(pairs: readonly Scored[]): Told {
  const { mean, variance } = spread(pairs)
  const error = 1.96 * Math.sqrt(variance / (pairs.length || 1))
  const margin = (eloOf(mean + error) - eloOf(mean - error)) / 2
  const [score, elo] = [Number(mean.toFixed(4)), Math.round(eloOf(mean))]
  return { matches: 2 * pairs.length, score, elo, margin: Math.round(margin) }
}
