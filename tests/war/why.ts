/**
 * Why a match was won: the file of a match on the table, and a page about many of them. A file has only the orders
 * and a few counts. All else comes from playing it again and looking on, so a new sign also works for old files.
 *
 *   node tests/war/why.ts A B FILE...
 */
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import type { Game } from '../../bridge/game.ts'
import type { MatchFile } from '../../bridge/match-file.ts'
import { again, booted } from '../match-play.ts'
import { apart, CELL, type Place } from './mind.ts'
import { seatVillages, type Village } from './village.ts'

/** One match. With `seatVillages` before it, `again` plays it. */
export interface WarFile extends Pick<MatchFile, 'plan' | 'turns' | 'orders'> {
  /** By seat. */
  players: Player[]
  /** Seat of the winner, also when the judge has stopped the match. -1: open. */
  winner: number
  /** Every `COUNTS` turns: the turn, and `countOf`. */
  counts: [turn: number, seats: Count[]][]
  /** Each time that a mind says something else. */
  says: [turn: number, seat: number, what: string][]
  /** `sumOf` after the last turn. */
  sum: number
}
export interface Player {
  /** The name of the mind, or `old`, `village`, `idle`. */
  name: string
  /** What his hands are like. Village, bot and idle have none. */
  body?: 'top' | 'middling'
  /** The computer tribe thinks beside the orders, so who plays the match again needs its numbers. */
  village?: Village
}
export type Count = [people: number, fighters: number, houses: number]

/** Turns in a second and in a minute, and from one count to the next. */
const [SECOND, MINUTE] = [12, 720]
export const COUNTS = 10 * SECOND
/** Classes of objects, models of people, and a Tower. */
const [PERSON, BUILDING, SPELL] = [1, 2, 11]
const [BRAVE, SHAMAN, TOWER] = [2, 7, 4]
const isFighter = ({ model }: { model: number }) => model > BRAVE && model < SHAMAN
/** States: a building that is whole, somebody inside of one, one who finds no way, and Braves without work. */
const [WHOLE, INSIDE, STUCK, IDLE] = [2, 21, 33, new Set([17, 19])]
/** The home is so far around the houses and the start. An attack has so many people there, and ends so long after that. */
const [HOME, ATTACKERS, ENDS] = [9 * CELL, 3, 10 * SECOND]
const [BLAST, EARTHQUAKE, CONVERT] = [2, 14, 17]

interface Known extends Place {
  id: number
  tribe: number
  model: number
  state: number
  address: number
}
function list(game: Game, kind: number, isOne: (one: Known) => boolean): Known[] {
  const all: Known[] = []
  game.each(one => {
    const { id, tribe, model, state, x, y, address } = one
    if (tribe >= 0 && isOne(one)) all.push({ id, tribe, model, state, x, y, address })
  }, kind)
  return all
}
/** Without Wildmen and Angels, and without plans. */
const peopleOf = (game: Game) => list(game, PERSON, ({ model }) => model <= SHAMAN)
const housesOf = (game: Game) => list(game, BUILDING, ({ state }) => state === WHOLE)

export function countOf(game: Game, seats: number): Count[] {
  const [people, houses] = [peopleOf(game), housesOf(game)]
  return Array.from({ length: seats }, (_, seat) => {
    const own = people.filter(({ tribe }) => tribe === seat)
    return [
      own.length,
      own.filter(isFighter).length,
      houses.filter(one => one.tribe === seat).length,
    ]
  })
}
/** Who is ahead: people, fighters twice, and 3. */
export const strengthOf = ([people, fighters]: Count): number => people + fighters + 3

/** What one side did in the home of another one. */
export interface Attack {
  by: number
  on: number
  from: number
  to: number
  /** The most people at once, and how many of each model they were then. */
  size: number
  kinds: Record<number, number>
  /** Of both sides: who died there or was converted. How many of the home were converted, and houses that fell. */
  lost: number
  killed: number
  converted: number
  houses: number
  /** The home when it began: Towers with somebody in, fighters there, and cells from its start to its Shaman. */
  towers: number
  fighters: number
  shaman: number | undefined
  /** Turn in which enough people of somebody else stood there. */
  help: number | undefined
}
/** What the file does not say by itself. The lists go by seat. */
export interface Signs {
  file: WarFile
  /** Whether it went the same way again. If not, the rest is worth nothing. */
  isSame: boolean
  attacks: Attack[]
  /** Turns in which the Shaman died, and the first cast of each spell. */
  deaths: number[][]
  casts: Map<number, number>[]
  /**
   * Of 100 Braves in the first ten minutes: who had no work, and who was inside. A hut with somebody in has more
   * children. Of 100 fighters: who found no way to his goal.
   */
  idle: number[]
  inside: number[]
  stuck: number[]
}

/** Looks at a match once in a second. */
class Watcher {
  readonly attacks: Attack[] = []
  readonly deaths: number[][]
  readonly casts: Map<number, number>[]
  readonly work: Record<'braves' | 'idle' | 'inside' | 'fighters' | 'stuck', number>[]
  private readonly game: Game
  private readonly seats: number[]
  private people: Known[] = []
  private houses: Known[] = []
  /** Of each tribe, from the start on. */
  private readonly converted: number[]
  private turn = 0

  constructor(game: Game, players: Player[]) {
    this.game = game
    this.seats = players.map((_, seat) => seat)
    this.converted = this.seats.map(() => 0)
    this.deaths = this.seats.map(() => [])
    this.casts = this.seats.map(() => new Map())
    this.work = this.seats.map(() => ({ braves: 0, idle: 0, inside: 0, fighters: 0, stuck: 0 }))
    game.hooks.add('create_object', {
      before: ({ args: [kind, model, seat] }) => {
        const casts = this.casts[seat!]
        if (kind === SPELL && casts && !casts.has(model!)) casts.set(model!, this.turn)
      },
    })
  }
  look(turn: number): void {
    const { people, houses } = this
    this.turn = turn
    ;[this.people, this.houses] = [peopleOf(this.game), housesOf(this.game)]
    for (const by of this.seats) for (const on of this.seats) if (by !== on) this.lookAt(by, on)
    for (const one of gone(people, this.people)) {
      if (one.model === SHAMAN) this.deaths[one.tribe]?.push(turn)
      for (const attack of this.open()) {
        if (!this.isIn(one, attack.on)) continue
        if (one.tribe === attack.by) attack.lost++
        if (one.tribe === attack.on) attack.killed++
      }
    }
    for (const on of this.seats) {
      const { people_lost_to_conversion: converted } = this.game.tribe(on)
      for (const attack of this.open())
        if (attack.on === on) attack.converted += converted - this.converted[on]!
      this.converted[on] = converted
    }
    for (const { tribe } of gone(houses, this.houses))
      for (const attack of this.open()) if (tribe === attack.on) attack.houses++
    for (const one of this.people) {
      const work = this.work[one.tribe]
      if (work && isFighter(one)) {
        work.fighters++
        if (one.state === STUCK) work.stuck++
      }
      if (!work || one.model !== BRAVE || turn > 10 * MINUTE) continue
      work.braves++
      if (IDLE.has(one.state)) work.idle++
      if (one.state === INSIDE) work.inside++
    }
  }
  private open(): Attack[] {
    return this.attacks.filter(({ to }) => this.turn - to < ENDS)
  }
  private lookAt(by: number, on: number): void {
    const there = this.people.filter(one => one.tribe === by && this.isIn(one, on))
    let attack = this.open().find(one => one.by === by && one.on === on)
    if (!attack) {
      if (there.length < ATTACKERS) return
      this.attacks.push((attack = this.begin(by, on)))
    }
    if (there.length >= ATTACKERS) attack.to = this.turn
    const helps = this.people.filter(
      one => one.tribe !== by && one.tribe !== on && this.isIn(one, on)
    )
    if (helps.length >= ATTACKERS) attack.help ??= this.turn
    if (there.length <= attack.size) return
    attack.size = there.length
    attack.kinds = {}
    for (const { model } of there) attack.kinds[model] = (attack.kinds[model] ?? 0) + 1
  }
  private begin(by: number, on: number): Attack {
    const own = this.people.filter(({ tribe }) => tribe === on)
    const her = own.find(({ model }) => model === SHAMAN)
    const isManned = ({ tribe, model, address }: Known) =>
      tribe === on && model === TOWER && this.game.view('building', address).inside > 0
    return {
      by,
      on,
      from: this.turn,
      to: this.turn,
      size: 0,
      kinds: {},
      lost: 0,
      killed: 0,
      converted: 0,
      houses: 0,
      towers: this.houses.filter(isManned).length,
      fighters: own.filter(one => isFighter(one) && this.isIn(one, on)).length,
      shaman: her && Math.round(apart(her, this.start(on)) / CELL),
      help: undefined,
    }
  }
  private start(seat: number): Place {
    const { start_x: x, start_y: y } = this.game.tribe(seat)
    return { x, y }
  }
  private way(to: Place, seat: number): number {
    const homes = [this.start(seat), ...this.houses.filter(({ tribe }) => tribe === seat)]
    return Math.min(...homes.map(one => apart(one, to)))
  }
  /** Two homes can touch. Then he is in his own one. */
  private isIn(one: Known, seat: number): boolean {
    const way = this.way(one, seat)
    return way < HOME && (one.tribe === seat || way < this.way(one, one.tribe))
  }
}
/** Dead, converted, or broken. Who learns in a school is somebody new too, but nobody dies inside. */
function gone(before: Known[], now: Known[]): Known[] {
  const left = new Map(now.map(({ id, tribe }) => [id, tribe]))
  return before.filter(({ id, tribe, state }) => left.get(id) !== tribe && state !== INSIDE)
}

export async function signsOf(file: WarFile): Promise<Signs> {
  const { players, plan } = file
  const game = await booted(plan.map)
  seatVillages(
    game,
    players.map(({ village }) => village)
  )
  const watcher = new Watcher(game, players)
  // `again` asks for a file of the page, but reads no more than this
  const asked = { ...file, version: '', result: undefined, out: [] }
  const sum = again(game, asked, match => {
    const play = match['playCertain'].bind(match)
    match['playCertain'] = () => {
      play()
      if (match.certainTurn % SECOND === 0) watcher.look(match.certainTurn)
    }
  })
  const { attacks, deaths, casts, work } = watcher
  const idle = work.map(one => (100 * one.idle) / (one.braves || 1))
  const inside = work.map(one => (100 * one.inside) / (one.braves || 1))
  const stuck = work.map(one => (100 * one.stuck) / (one.fighters || 1))
  return { file, isSame: sum === file.sum, attacks, deaths, casts, idle, inside, stuck }
}

/** The part of a side in the strength of all. */
const shareOf = (seats: Count[], seat: number) =>
  strengthOf(seats[seat]!) / seats.reduce((sum, one) => sum + strengthOf(one), 0)
/** From this turn on a side was behind until the end. */
export const turnedAt = ({ counts }: WarFile, seat: number): number =>
  counts.findLast(([, seats]) => shareOf(seats, seat) >= 1 / seats.length)?.[0] ?? 0
const countAt = (file: WarFile, turn: number) =>
  file.turns < turn ? undefined : file.counts.findLast(([at]) => at <= turn)?.[1]

const two = (value: number) => String(value).padStart(2, '0')
const time = (turn: number) =>
  `${Math.floor(turn / MINUTE)}:${two(Math.floor((turn % MINUTE) / SECOND))}`
const round = (value: number) => String(Math.round(value * 10) / 10)
const middle = (all: number[]) => all.toSorted((a, b) => a - b)[all.length >> 1]
const mean = (all: number[]) =>
  all.length ? all.reduce((sum, one) => sum + one, 0) / all.length : undefined

type Sign = (signs: Signs, seat: number) => number | undefined
const counted =
  (minute: number, what: 0 | 2): Sign =>
  ({ file }, seat) =>
    countAt(file, minute * MINUTE)?.[seat]![what]
const firstOn =
  (what: (attack: Attack) => number | undefined): Sign =>
  ({ attacks }, seat) => {
    const attack = attacks.find(({ on }) => on === seat)
    return attack && what(attack)
  }
const eachBy =
  (what: (attack: Attack) => number): Sign =>
  ({ attacks }, seat) =>
    mean(attacks.filter(({ by }) => by === seat).map(what))

/** The signs of chapter 4 of the plan: what it is, the goal, its value for one side of one match, and how to write it. */
const SIGNS: [name: string, goal: string, value: Sign, write: (value: number) => string][] = [
  ['open: people at 2:00', '45', counted(2, 0), round],
  ['grow: houses at 3:00', '11', counted(3, 2), round],
  ['grow: houses at 4:00', '', counted(4, 2), round],
  ['grow: people at 10:00', '100', counted(10, 0), round],
  ['grow: idle of 100 Braves, to 10:00', '', ({ idle }, seat) => idle[seat], round],
  ['grow: inside of 100 Braves, to 10:00', '', ({ inside }, seat) => inside[seat], round],
  ['hold: the first attack on the home', '', firstOn(one => one.from), time],
  ['hold: fighters at home then', '', firstOn(one => one.fighters), round],
  ['hold: Towers with somebody in then', '', firstOn(one => one.towers), round],
  ['hold: cells to the own Shaman then', '', firstOn(one => one.shaman), round],
  ['hold: own people lost in it', '', firstOn(one => one.killed), round],
  ['hold: of them converted', '', firstOn(one => one.converted), round],
  ['hold: attackers lost in it', '', firstOn(one => one.lost), round],
  [
    'strike: attacks',
    '',
    ({ attacks }, seat) => attacks.filter(({ by }) => by === seat).length,
    round,
  ],
  ['strike: people in one', '', eachBy(one => one.size), round],
  ['strike: houses for each', '', eachBy(one => one.houses), round],
  ['strike: killed for each', '', eachBy(one => one.killed), round],
  ['strike: own people lost for each', '', eachBy(one => one.lost), round],
  ['strike: of 100 fighters without a way', '', ({ stuck }, seat) => stuck[seat], round],
  [
    'charge: a spell beside Convert and Blast',
    '',
    ({ casts }, seat) =>
      [...casts[seat]!].find(([spell]) => spell !== BLAST && spell !== CONVERT)?.[1],
    time,
  ],
  ['charge: the first Earthquake', '3:30', ({ casts }, seat) => casts[seat]!.get(EARTHQUAKE), time],
  ['her deaths', '', ({ deaths }, seat) => deaths[seat]!.length, round],
  [
    'useDeath: from her death to our attack',
    '0:40',
    ({ attacks, deaths }, seat) =>
      middle(
        deaths.flatMap((all, on) =>
          all.flatMap(death => {
            const next = attacks.find(one => one.by === seat && one.on === on && one.to >= death)
            return next ? Math.max(0, next.from - death) : []
          })
        )
      ),
    time,
  ],
  [
    'help: from his alarm to our people there',
    '0:40',
    ({ file, attacks }, seat) => {
      const { teams = [] } = file.plan
      const own = teams[seat] ?? 1
      const isAlly = (one: number) => own !== 1 && one !== seat && teams[one] === own
      return middle(
        attacks.flatMap(({ on, from, help }) => (isAlly(on) && help ? help - from : []))
      )
    },
    time,
  ],
  [
    'finish: from three to one to the end',
    '5:00',
    ({ file }, seat) => {
      const { winner, counts, turns } = file
      if (winner !== seat) return
      return turns - (counts.findLast(([, seats]) => shareOf(seats, seat) < 3 / 4)?.[0] ?? 0)
    },
    time,
  ],
]

const KINDS = ['', '', 'Braves', 'Warriors', 'Preachers', 'Spies', 'Firewarriors', 'Shaman']
/** One attack in a line. */
export function tell(attack: Attack, names: string[]): string {
  const {
    by,
    on,
    from,
    to,
    size,
    kinds,
    lost,
    killed,
    converted,
    houses,
    towers,
    fighters,
    shaman,
  } = attack
  const who = Object.entries(kinds).map(([model, many]) => `${many} ${KINDS[Number(model)]}`)
  const she = shaman === undefined ? 'no Shaman' : `the Shaman ${shaman} cells away`
  return (
    `${time(from)} to ${time(to)} ${names[by]} on ${names[on]}: ${size} people (${who.join(', ')}). ` +
    `Lost ${lost}, killed ${killed} (${converted} converted), ${houses} houses fell. ` +
    `At home ${fighters} fighters, ${towers} Towers with somebody in, ${she}`
  )
}
/** What somebody was about in a part of the match, the most frequent first. */
function said({ says }: WarFile, seat: number, from: number, to: number): string {
  const often = new Map<string, number>()
  for (const [turn, who, what] of says)
    if (who === seat && turn >= from && turn <= to) often.set(what, (often.get(what) ?? 0) + 1)
  const all = [...often].toSorted((a, b) => b[1] - a[1]).slice(0, 5)
  return all.map(([what, many]) => (many > 1 ? `${what} (${many})` : what)).join(', ')
}
const written = (seats: Count[]) => seats.map(one => one.join('/')).join(' ')

interface Read {
  name: string
  signs: Signs
  /** The seat of A, and of the other side. */
  a: number
  b: number
}
const result = ({ signs: { file }, a }: Read) =>
  file.winner < 0 ? 'open' : file.winner === a ? 'won' : 'lost'
/** From which part of the match on the loser was behind. */
const lateness = ({ signs: { file }, a, b }: Read) =>
  turnedAt(file, file.winner === a ? b : a) / file.turns

/** One page about the matches of A and B. */
export function page(a: string, b: string, all: Read[]): string {
  const lines: string[] = []
  const score = (some: Read[]) =>
    ['won', 'lost', 'open'].map(one => `${some.filter(read => result(read) === one).length} ${one}`)
  const maps = Map.groupBy(all, ({ signs }) => signs.file.plan.map)
  lines.push(`${a} against ${b}: ${score(all).join(', ')}`)
  for (const [map, some] of [...maps].toSorted((x, y) => x[0] - y[0]))
    lines.push(`  map ${map}: ${score(some).join(', ')}`)
  const other = all.filter(({ signs }) => !signs.isSame)
  if (other.length)
    lines.push(`NOT THE SAME WHEN PLAYED AGAIN: ${other.map(({ name }) => name).join(' ')}`)

  lines.push(
    '',
    `${'In the middle'.padEnd(44)}${a.padStart(12)}${b.padStart(12)}${'goal'.padStart(8)}`
  )
  for (const [name, goal, value, write] of SIGNS) {
    const sides = (['a', 'b'] as const).map(side => {
      const values = all.flatMap(read => value(read.signs, read[side]) ?? [])
      const few = values.length < all.length ? ` (${values.length})` : ''
      return values.length ? write(middle(values)!) + few : '-'
    })
    if (sides.every(side => side === '-')) continue
    lines.push(
      `${name.padEnd(44)}${sides[0]!.padStart(12)}${sides[1]!.padStart(12)}${goal.padStart(8)}`
    )
  }

  const lost = all.filter(read => result(read) === 'lost')
  if (lost.length) lines.push('', `Lost by ${a}, with people/fighters/houses`)
  for (const { name, signs, ...sides } of lost) {
    const { file, attacks, stuck } = signs
    const [turn, names] = [
      turnedAt(file, sides.a),
      file.players.map((one, i) => `${one.name}:${i}`),
    ]
    const rows = [2, 4, 6, 8, 10, 15, 20].flatMap(minute => {
      const seats = countAt(file, minute * MINUTE)
      return seats ? `${minute}: ${written(seats)}` : []
    })
    lines.push(
      `${name}: seat ${sides.a}, over at ${time(file.turns)}. ${rows.join(' | ')}`,
      `  turned at ${time(turn)} with ${written(countAt(file, turn) ?? file.counts[0]![1])}`,
      ...(stuck[sides.a]! > 5 ? [`  ${round(stuck[sides.a]!)} of 100 fighters without a way`] : []),
      ...[sides.a, sides.b].flatMap(seat => {
        const what = said(file, seat, turn - MINUTE, turn)
        return what ? `  ${names[seat]} in the minute before: ${what}` : []
      }),
      ...attacks
        .filter(({ from, to }) => to >= turn - MINUTE && from <= turn + MINUTE)
        .slice(0, 5)
        .map(one => `  ${tell(one, names)}`)
    )
  }
  const closest = all
    .filter(read => result(read) !== 'open')
    .toSorted((x, y) => lateness(y) - lateness(x))[0]
  const worst = lost.toSorted((x, y) => lateness(x) - lateness(y))[0]
  if (closest) lines.push('', `The closest: ${closest.name}`)
  if (worst) lines.push(`The worst: ${worst.name}`)
  return lines.join('\n')
}

/** The page from the files of matches. Those of others are left out. */
export async function why(a: string, b: string, paths: string[]): Promise<string> {
  const all: Read[] = []
  for (const path of paths) {
    const file = JSON.parse(readFileSync(path, 'utf8')) as WarFile
    const seat = file.players.findIndex(({ name }) => name === a)
    const other = file.players.findIndex(({ name }, i) => name === b && i !== seat)
    if (seat < 0 || other < 0) continue
    all.push({ name: basename(path), signs: await signsOf(file), a: seat, b: other })
  }
  return page(a, b, all)
}

if (import.meta.main) {
  const [a = '', b = '', ...paths] = process.argv.slice(2)
  console.log(await why(a, b, paths))
}
