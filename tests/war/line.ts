/**
 * The same minds and hands as on the table, but each with a page and an engine of its own, the real server between them,
 * and bad lines. So it finds faults of the multiplayer, and says how such a line feels. `LINES` is what is always
 * played. The same plan gives the same match each time, so the plan in its file is all that it takes to see it again.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readProgram } from '../../bridge/built.ts'
import type { Game } from '../../bridge/game.ts'
import { looksDead } from '../../bridge/match-deaths.ts'
import { fileOf } from '../../bridge/match-file.ts'
import { sumOf } from '../../bridge/match-sum.ts'
import { GAP, type Match } from '../../bridge/match.ts'
import { BUILDING_IN_HAND, SPELL_IN_HAND } from '../../bridge/situation.ts'
import { connect } from '../connect.ts'
import { dice } from '../match-bot.ts'
import {
  again,
  booted,
  Ears,
  type Heard,
  playMatch,
  type Sitter,
  type Trouble,
} from '../match-play.ts'
import { Eye, openFiles } from '../player/eye.ts'
import { createPool, serve } from '../pool.ts'
import { COUNTS, countOf, MINUTE, type WarFile } from './file.ts'
import { type BodyName, type Did, type Hand, sit } from './hand.ts'
import { BOOK, clear, nameOf, rules } from './judge.ts'
import { CELL, short } from './mind.ts'
import { keepLand, playTable } from './table.ts'
import { load } from './wall.ts'

export interface LinePlan {
  name: string
  map: number
  seed: number
  minutes: number
  /** Files of the minds, by seat, or `old` for the bot. */
  minds: string[]
  body: BodyName
  teams?: number[]
  /** One way in ms, for each player and then for each who watches, and how much more it often is. */
  delay: number[]
  jitter: number
  troubles?: Trouble[]
  /** Seconds in which somebody comes who only watches. */
  watchers?: number[]
  /** Milliseconds that a turn takes on their computers. */
  takes?: number
  /** It ends when the judge knows who wins, and not with the last one of the others. */
  isRace?: boolean
}
type Line = Omit<LinePlan, 'seed' | 'minds' | 'body'>

const near = 8
/** Long enough that somebody wins. Then all pages have to say the same. */
const TO_THE_END = 25
export const LINES: Line[] = [
  { name: 'near', map: 84, minutes: 10, delay: [15, 15], jitter: near },
  { name: 'far', map: 80, minutes: 10, delay: [75, 75], jitter: near },
  { name: 'to the end', map: 84, minutes: TO_THE_END, delay: [75, 150], jitter: near },
  { name: 'uneven', map: 94, minutes: 10, delay: [30, 250], jitter: near },
  {
    name: 'watched',
    map: 131,
    minutes: 10,
    delay: [75, 75, 75],
    jitter: 40,
    watchers: [100],
    troubles: [
      { at: 60, who: 0, what: 'cut' },
      { at: 200, who: 1, what: 'reload' },
      { at: 320, who: 2, what: 'cut' },
      { at: 420, who: 1, what: 'cut' },
    ],
  },
  {
    name: 'three',
    map: 133,
    minutes: 10,
    delay: [15, 75, 150],
    jitter: near,
    troubles: [
      { at: 150, who: 1, what: 'stall', seconds: 3 },
      { at: 420, who: 2, what: 'leave' },
    ],
  },
  {
    name: 'two and two',
    map: 131,
    minutes: 10,
    teams: [2, 2, 3, 3],
    delay: [30, 75, 100, 150],
    jitter: near,
    troubles: [
      { at: 180, who: 2, what: 'hide', seconds: 20 },
      { at: 360, what: 'restart' },
    ],
  },
  {
    name: 'everything',
    map: 133,
    minutes: 15,
    delay: [75, 75, 75, 75],
    jitter: 40,
    troubles: [
      { at: 60, who: 2, what: 'cut' },
      { at: 120, who: 1, what: 'stall', seconds: 5 },
      { at: 200, who: 3, what: 'hide', seconds: 20 },
      { at: 300, who: 0, what: 'reload' },
      { at: 400, what: 'restart' },
      { at: 460, who: 1, what: 'cut' },
      { at: 520, who: 2, what: 'hide', seconds: 90 },
      { at: 640, what: 'restart' },
      { at: 680, who: 2, what: 'reload' },
      { at: 780, who: 3, what: 'leave' },
    ],
  },
]
/** Whether a slow line loses matches: each map twice, with changed lines. */
export const RACES: Line[] = [80, 84, 94, 131, 133].flatMap(map =>
  [
    [30, 250],
    [250, 30],
  ].map(delay => ({ name: 'race', map, minutes: 25, delay, jitter: near, isRace: true }))
)

/** What must be 0 for a match. */
export interface Musts {
  /** Turns of a page with another state than the plain game. */
  otherState: number
  /** The server says that two games differ, and those that were not healed. */
  toldDiffers: number
  notHealed: number
  /** Orders that a player gave on a calm line and that never counted, and orders that counted twice. */
  uncounted: number
  /** Dead Shamans who live again on a screen, though nobody has brought them back. */
  liveAgain: number
  /** Something is down or in a hand for 5 s, and nobody holds it. */
  stuck: number
  /** Pages that were told another result, or that somebody else is out. */
  otherEnd: number
  /** Its orders give another match in an engine of their own. */
  otherAgain: number
  /** An error, or objects that hang together wrongly. Then the match has ended there. */
  broken: number
}
/** What a player has felt of his line. */
export interface Felt {
  seat: number
  delay: number
  orders: number
  /** The server has put them into a later turn, they were lost on their way, or the match took none. */
  later: number
  lost: number
  refused: number
  /** Better guesses that moved somebody, people who had to jump there, and of all others than Shamans the dead who live. */
  corrections: number
  jumped: number
  revived: number
  /** Ticks without the turn that was due, and turns that he never saw. */
  stood: number
  skipped: number
  /** What he did, and what the same player did for as long on the table, without a line. */
  hands: Did | null
  onTable: Did | null
  sounds: Sounds
}
/** Against what this player hears if nothing is guessed. */
export interface Sounds {
  all: number
  missing: number
  twice: number
  /** They belong to something that never happens. */
  never: number
  late: number
  /** Voices for attack groups that he never hears. */
  marches: number
  unheard: number
  /** All that are wrong: when, which one, and the number of who or what makes it. */
  wrong: [turn: number, what: Wrong, sound: number, id: number][]
}
type Wrong = 'missing' | 'twice' | 'never' | 'late'
export interface LineFile extends WarFile {
  line: LinePlan
  musts: Musts
  felt: Felt[]
  /** What is not 0 and must be, and what a player has felt too often. */
  faults: string[]
}
export interface LineResult extends Pick<LineFile, 'line' | 'musts' | 'felt' | 'faults'> {
  winner: number
  turns: number
  sum: number
  file: string
  seconds: number
}

const [PERSON, SHAMAN, PEOPLE_END, OBJECT] = [1, 7, 1840, 179]
/** Place of the command in an order, and the one that puts a spell away. Nobody else has to know of that. */
const [COMMAND, PUT_AWAY] = [12, 0x6f]
/** Bytes of an object. */
const [KIND, STATE, OWNER] = [0x2a, 0x2c, 0x2f]
/** Of `held_input_flags`: the pointer rests on something, and its panel is open. That is no key. */
const INSPECTS = 0x40
/** Ticks until something is stuck: 5 s. */
const STUCK = 200
/** Turns that a sound or the death of a Shaman may come beside its own, and from when on a sound is late. */
const [BESIDE, SOUNDS_BESIDE, LATE] = [36, 12, 6]
/** So far beside it, on each axis, it can be the same sound of something with another number. */
const CELLS = 3 * CELL

/**
 * Work, steps, what a Preacher says, who does not find his way just after a click, and the like: the screen of a player
 * or a random number of it decides about them. The last one is the rumble of a stone, which only each second one has,
 * and the page counts them in guesses too. And a prayer at a stone head sounds in each turn until the picture of the
 * person has reached its last frame, and only a screen has pictures.
 */
const BY_SCREEN = new Set([
  3, 4, 0x16, 0x33, 0x34, 0x52, 0x62, 0xbd, 0xbe, 0xbf, 0xc1, 0xe1, 0xe2, 0x9f,
])

/** When each Shaman is there and lives: her tribe, and her number or 0. */
type Life = [turn: number, seat: number, id: number]
class Shamans {
  readonly lives: Life[] = []
  private readonly now = new Map<number, number>()
  private turn = 0
  private readonly game: Game
  constructor(game: Game) {
    this.game = game
  }
  look(turn: number): void {
    const { game, lives, now } = this
    // After a gap everything is new, as at the start
    const isNext = this.turn > 0 && turn > this.turn && turn - this.turn < GAP
    this.turn = turn
    for (let seat = 0; seat < game.state.tribe_count; seat++) {
      const { shaman } = game.tribe(seat)
      const her = shaman ? game.view('person', shaman) : undefined
      const id = her && !looksDead(her.state, her.substate) ? her.id : 0
      if (now.get(seat) === id) continue
      if (isNext) lives.push([turn, seat, id])
      now.set(seat, id)
    }
  }
}

/** What the screen of one page shows from turn to turn. */
class OnScreen {
  revived = 0
  readonly shamans: Shamans
  /** The turn, and what was stuck. */
  readonly stuck: [turn: number, what: string][] = []
  /** Keys and buttons that the player holds. */
  private readonly down = new Set<string>()
  /** Since which tick something is wrong. */
  private readonly since = new Map<string, number>()
  private readonly dying = new Map<number, number>()
  private turn = 0
  /** The last one in which he has moved or pressed something. */
  private ticks = 0
  private moved = 0
  /** What he has in his hand, and how many deeds he had begun when he took it. */
  private tool = 0
  private took = 0
  private readonly game: Game
  private readonly match: Match
  private readonly hand: Hand

  constructor(game: Game, match: Match, hand: Hand, page: ReturnType<typeof connect>['page']) {
    this.game = game
    this.match = match
    this.hand = hand
    this.shamans = new Shamans(game)
    const { fire } = page
    page.fire = (name, event = {}) => {
      const { code, button } = event as { code?: string; button?: number }
      if (name === 'keydown' || name === 'mousedown') this.down.add(`${code ?? button}`)
      if (name === 'keyup' || name === 'mouseup') this.down.delete(`${code ?? button}`)
      this.moved = this.ticks
      fire(name, event)
    }
  }
  tick(): void {
    const { game, match, hand } = this
    const { globals, engine } = game
    const { deeds } = hand.count
    const now = ++this.ticks
    const isDown = (name: string) => {
      const at = engine.address(name)
      return engine.bytes.subarray(at, at + 256).some(Boolean)
    }
    const { held_input_flags: held, modifier_keys: keys } = globals
    const isHeld =
      isDown('keys_down') || isDown('keys_held') || (held & ~INSPECTS) !== 0 || keys !== 0
    this.is('a key or button', !this.down.size && isHeld, now)
    const { pointer_tool: tool } = globals
    if (tool !== this.tool) [this.tool, this.took] = [tool, deeds]
    const holds = tool === SPELL_IN_HAND || tool === BUILDING_IN_HAND
    // Who begins something else, or does nothing at all, thinks that he has put it away
    const isForgotten = deeds > this.took || now - this.moved > STUCK
    this.is('something in his hand', holds && isForgotten, now)
    if (match.turn === this.turn) return
    this.turn = match.turn
    this.shamans.look(this.turn)
    this.lookAtDead()
  }
  private is(what: string, isWrong: boolean, now: number): void {
    const from = this.since.get(what)
    if (!isWrong) this.since.delete(what)
    else if (from === undefined) this.since.set(what, now)
    else if (now - from > STUCK) {
      this.stuck.push([this.match.turn, what])
      // Told once
      this.since.set(what, Infinity)
    }
  }
  private lookAtDead(): void {
    const { game, dying } = this
    const { bytes, data } = game.engine
    for (let id = 1; id < PEOPLE_END; id++) {
      const at = game.state.objects + OBJECT * id
      const kind = data.getUint16(at + KIND, true) | (bytes[at + OWNER]! << 16)
      const isPerson = (kind & 255) === PERSON && ((kind >> 8) & 255) !== SHAMAN
      const isDead = isPerson && looksDead(bytes[at + STATE]!, bytes[at + STATE + 1]!)
      if (isDead) dying.set(id, kind)
      else if (dying.get(id) === kind) this.revived++
      if (!isDead) dying.delete(id)
    }
  }
}

/** One match over a line, what was wrong with it, and what it was like. */
export async function playLine(plan: LinePlan): Promise<LineResult> {
  const { map, seed, minds, body, teams, minutes, delay, watchers, troubles, isRace } = plan
  const all = await Promise.all(
    minds.map((mind, i) => (mind === 'old' ? undefined : load(mind, i)))
  )
  const files = await openFiles(map)
  const pages: { seat: number; match: Match; hand?: Hand; screen?: OnScreen }[] = []
  const file: LineFile = {
    plan: { map, seat: 0 },
    turns: 0,
    orders: [],
    players: minds.map((mind, i) => ({
      name: nameOf(mind),
      ...(all[i] && { code: `${all[i].hash} ${rules()}`, body }),
    })),
    winner: -1,
    counts: [],
    says: [],
    hands: [],
    sum: 0,
    line: plan,
    musts: undefined as unknown as Musts,
    felt: [],
    faults: [],
  }

  function sits(match: Match, game: Game): Sitter | undefined {
    const { seat } = match.plan
    const champion = all[seat]
    if (!champion) return void pages.push({ seat, match })
    const eye = new Eye(game, files)
    keepLand(eye)
    let hand: Hand | undefined
    const wired = connect(
      game,
      () => hand?.under() ?? {},
      () => hand?.at()
    )
    const roll = dice(31 * seed + seat)
    const chance = () => roll(1 << 20) / (1 << 20)
    hand = sit(champion, { game, seat, eye, page: wired, chance }, body)
    const screen = new OnScreen(game, match, hand, wired.page)
    pages.push({ seat, match, hand, screen })
    const { controls, camera, draw } = wired
    let [last, said] = [0, '']
    return {
      picture(now) {
        // While the match catches up the page says so, and he waits
        if (!match.out[seat] && match.behind <= GAP) hand.step(now)
        controls.move!(Math.min(100, now - last) / 1000)
        last = now
        if (hand.says !== said) file.says.push([match.turn, seat, (said = hand.says)])
      },
      hurries: () => controls.hurries === true,
      tick(due, left) {
        camera.before()
        const turn = controls.aim!() ?? due.turn
        game.tick({ turn, controls: () => controls.deliver() })
        camera.after(left)
        screen.tick()
        return 0
      },
      drawn(part) {
        camera.at(part, 1)
        controls.hear!()
        draw()
      },
    }
  }

  let plain!: Game
  let truth: Shamans | undefined
  const result = await playMatch({
    name: plan.name,
    map,
    players: minds.length,
    seconds: minutes * 60,
    delay,
    jitter: plan.jitter,
    seed,
    bare: true,
    sits,
    ...(teams && { teams }),
    ...(watchers && { watchers }),
    ...(troubles && { troubles }),
    ...(plan.takes && { takes: plan.takes }),
    isOver(game, turn, match) {
      truth ??= new Shamans((plain = game))
      truth.look(turn)
      if (turn % COUNTS) return false
      file.counts.push([turn, countOf(game, minds.length)])
      if (isRace) file.winner = clear(file.counts) ?? -1
      // Until the next count everybody hears of it
      if (isRace || file.winner >= 0) return file.winner >= 0
      const [first = -1, ...others] = minds.flatMap((_, seat) => (match.out[seat] ? [] : [seat]))
      const isWith = (other: number) =>
        teams !== undefined && teams[first] !== 1 && teams[first] === teams[other]
      if (others.every(isWith)) file.winner = first
      return false
    },
  })
  Object.assign(file, result.file, { sum: sumOf(plain.engine) })
  file.hands = minds.map((_, seat) => together(pages.filter(one => one.seat === seat)))

  // The table has the same players for as long, and no line
  const table = await playTable({
    map,
    seed,
    minutes: file.turns / MINUTE,
    ...(teams && { teams }),
    sides: minds.map((mind, seat) => ({
      name: nameOf(mind),
      ...(all[seat] && { body, sit: at => sit(all[seat]!, at, body) }),
    })),
  })
  let [otherEnd, otherAgain] = [0, 0]
  for (const { seat, match } of pages) {
    // Who has loaded the page again is there twice
    if (pages.findLast(one => one.seat === seat)!.match !== match) continue
    const real = await plainly(file, seat, match.certainTurn)
    const isSame = [match.result, match.out, match.winners].join() === real.ends
    if (!isSame) otherEnd++
    if (seat < 0) continue
    if (match.certainTurn === file.turns && real.sum !== file.sum) otherAgain++
    const { ears, shown, ...counts } = result.pages[seat]!
    const both = pages.filter(one => one.seat === seat)
    const seen = both.map(one => fileOf(one.match, '').seen!)
    const lost = seen.flatMap(one => one.lost).filter(({ packet }) => packet[COMMAND] !== PUT_AWAY)
    file.felt.push({
      seat,
      delay: delay[seat]!,
      orders: counts.orders,
      later: counts.moved,
      lost: lost.filter(({ sent }) => sent).length,
      refused: lost.filter(({ sent }) => !sent).length,
      corrections: sum(seen.map(one => one.corrected)),
      jumped: sum(seen.flatMap(one => one.corrections.map(({ jumped }) => jumped))),
      revived: sum(both.map(({ screen }) => screen?.revived ?? 0)),
      stood: counts.stood,
      skipped: counts.jumps,
      hands: file.hands[seat]!,
      onTable: table.hands[seat]!,
      sounds: compareSounds(
        ears.flatMap(one => one.all),
        shown,
        real.heard
      ),
    })
  }
  file.felt.sort((a, b) => a.seat - b.seat)
  file.musts = {
    otherState: sum(result.pages.map(({ compared, same }) => compared - same)),
    toldDiffers: result.told,
    notHealed: Number(!result.healed),
    uncounted: sum(result.pages.map(({ vanished, doubled }) => vanished + doubled)),
    liveAgain: sum(pages.map(({ screen }) => (screen ? fromTheDead(screen, truth!) : 0))),
    stuck: sum(pages.map(({ screen }) => screen?.stuck.length ?? 0)),
    otherEnd,
    otherAgain,
    broken: 0,
  }
  file.faults = Object.entries(file.musts).flatMap(([what, count]) =>
    count ? [`${what} ${count}`] : []
  )
  if (result.differs) file.faults.push(result.differs)
  for (const { seat, screen } of pages)
    for (const [turn, what] of screen?.stuck ?? [])
      file.faults.push(`seat ${seat}, turn ${turn}: ${what} is stuck`)
  file.faults.push(...file.felt.flatMap(one => tooOften(one, file.turns)))
  const { musts, felt, faults, winner, turns, sum: last } = file
  const path = save(file)
  return {
    line: plan,
    musts,
    felt,
    faults,
    winner,
    turns,
    sum: last,
    file: path,
    seconds: result.seconds,
  }
}
function broke(line: LinePlan, error: unknown): LineResult {
  const zero = { otherState: 0, toldDiffers: 0, notHealed: 0, liveAgain: 0, stuck: 0 }
  const musts: Musts = { ...zero, uncounted: 0, otherEnd: 0, otherAgain: 0, broken: 1 }
  const faults = [error instanceof Error ? (error.stack ?? error.message) : String(error)]
  const result = { line, musts, felt: [], faults, winner: -1, turns: 0, sum: 0 }
  const path = save({
    ...result,
    plan: { map: line.map, seat: 0 },
    orders: [],
    players: line.minds.map(mind => ({ name: nameOf(mind) })),
    counts: [],
    says: [],
    hands: [],
  })
  return { ...result, file: path, seconds: 0 }
}
serve(import.meta.url, (plan: LinePlan) =>
  playLine(plan).catch((error: unknown) => broke(plan, error))
)
export async function playLines(plans: LinePlan[], cores: number): Promise<LineResult[]> {
  const pool = createPool<LinePlan, LineResult>(import.meta.url, cores, readProgram())
  try {
    return await Promise.all(plans.map(plan => pool.ask(plan)))
  } finally {
    await pool.end()
  }
}

/** A match with a fault goes to the faults, and leaves them once it has none. */
function save(file: LineFile): string {
  const { line, players, faults } = file
  const names = ['line', line.name.replaceAll(' ', '-'), players[0]!.name, line.map, line.seed]
  const name = `${[...names, ...line.delay].join('-')}.json`
  const folders = ['matches', 'faults'].map(folder => join(BOOK, folder))
  for (const folder of folders) {
    mkdirSync(folder, { recursive: true })
    rmSync(join(folder, name), { force: true })
  }
  const path = join(folders[faults.length ? 1 : 0]!, name)
  writeFileSync(path, JSON.stringify(file))
  return path
}

/** The match as this player would have it without a line: what he hears, and how it ends. */
async function plainly({ plan, orders }: WarFile, seat: number, turns: number) {
  const game = await booted(plan.map)
  let ears!: Ears
  let ends = ''
  const file = { plan: { ...plan, seat }, turns, orders: orders.filter(([turn]) => turn! <= turns) }
  const last = again(game, file, match => {
    ears = new Ears(game, match)
    // Nothing is guessed here, so everything is new. What the match thinks of that is what we look at
    match['isNew'] = () => true
    const play = match['playCertain'].bind(match)
    match['playCertain'] = () => {
      // It is silent about what is long over, and about what nobody sees yet
      match['shown'].turn = match.closed = match.certainTurn + 1
      play()
      ends = [match.result, match.out, match.winners].join()
    }
  })
  return { sum: last, heard: ears.all, ends }
}

/** Shamans who are alive on the screen again, and not in the plain game at about that time. */
function fromTheDead({ shamans }: OnScreen, truth: Shamans): number {
  return shamans.lives.filter(
    ([turn, seat, id]) =>
      id &&
      !truth.lives.some(
        ([when, whose, her]) => her && whose === seat && Math.abs(when - turn) < BESIDE
      )
  ).length
}

const nameOfSound = ({ sound, id, isMarch }: Heard) => `${isMarch ? 'march' : sound} ${id}`
/** What a turn makes, such as a shot, can have another number in a guess. Then its place tells, as in match-heard.ts. */
const isBeside = (one: Heard, other: Heard) =>
  Math.max(...(['x', 'y'] as const).map(axis => Math.abs(short(one[axis] - other[axis])))) <= CELLS
function compareSounds(heard: Heard[], shown: Set<number>, real: Heard[]): Sounds {
  /** Not beside a hole of the line, where nobody wants to hear all that he has missed. */
  const isCalm = ({ turn }: Heard) => {
    for (let i = -SOUNDS_BESIDE; i <= SOUNDS_BESIDE; i++) if (!shown.has(turn + i)) return false
    return true
  }
  const wrong: Sounds['wrong'] = []
  const counts: Record<Wrong, number> = { missing: 0, twice: 0, never: 0, late: 0 }
  const note = (what: Wrong, { turn, sound, id }: Heard) => {
    counts[what]++
    wrong.push([turn, what, sound, id])
  }
  const isSure = ({ sound }: Heard) => !BY_SCREEN.has(sound)
  const sure = real.filter(isSure)
  /** What he heard of each of them, and all that is left over. */
  const own = new Map<Heard, Heard>()
  const left = new Set(heard.filter(isSure))
  const pair = (
    keyOf: (one: Heard) => string | number,
    far: number,
    isSame = (_one: Heard, _other: Heard) => true
  ) => {
    const names = Map.groupBy(left, keyOf)
    for (const one of sure) {
      if (own.has(one)) continue
      const all = names.get(keyOf(one)) ?? []
      const found = nearest(
        all.filter(other => left.has(other) && isSame(one, other)),
        one.turn
      )
      if (!found || Math.abs(found.turn - one.turn) > far) continue
      own.set(one, found)
      left.delete(found)
    }
  }
  // Those of the same turn first: a sound can come again soon
  pair(nameOfSound, 0)
  pair(nameOfSound, SOUNDS_BESIDE)
  pair(
    one => (one.isMarch ? nameOfSound(one) : one.sound),
    SOUNDS_BESIDE,
    (one, other) => !one.isMarch && isBeside(one, other)
  )
  const calm = sure.filter(isCalm)
  for (const one of calm) {
    const found = own.get(one)
    if (!found) note('missing', one)
    else if (found.at - one.turn > LATE) note('late', found)
  }
  const names = Map.groupBy(sure, nameOfSound)
  for (const one of left) {
    if (!isCalm(one)) continue
    const times = names.get(nameOfSound(one)) ?? []
    const isNear = times.some(({ turn }) => Math.abs(turn - one.turn) <= BESIDE)
    note(isNear ? 'twice' : 'never', one)
  }
  const marches = calm.filter(({ isMarch }) => isMarch)
  return {
    all: calm.length,
    ...counts,
    marches: marches.length,
    unheard: marches.filter(one => !own.has(one)).length,
    wrong,
  }
}

const nearest = (all: Heard[], to: number): Heard | undefined =>
  all.toSorted((a, b) => Math.abs(a.turn - to) - Math.abs(b.turn - to))[0]

const nameOfLine = ({ name, map, seed }: LinePlan) => `${name}, map ${map}, seed ${seed}`
/** All matches as one table: what must be 0, and how each player felt. */
export function tellLines(results: readonly LineResult[]): string {
  const lines: string[] = []
  const add = (...cells: (string | number)[]) =>
    lines.push(cells.map((cell, i) => `${cell}`[i ? 'padStart' : 'padEnd'](i ? 9 : 26)).join(''))
  lines.push('MUST BE 0')
  add('', ...MUSTS.map(([, title]) => title), 'minutes')
  for (const { line, musts, turns } of results)
    add(nameOfLine(line), ...MUSTS.map(([name]) => musts[name]), (turns / MINUTE).toFixed(1))
  lines.push('', 'IS REPORTED')
  add('', ...FELT.map(([title]) => title))
  for (const { line, felt } of results) {
    lines.push(nameOfLine(line))
    for (const one of felt)
      add(`  seat ${one.seat}, ${one.delay} ms`, ...FELT.map(([, value]) => value(one)))
  }
  const [here, there] = (['hands', 'onTable'] as const).map(where =>
    results.flatMap(({ felt }) => felt.map(one => one[where]))
  ) as [Felt['hands'][], Felt['hands'][]]
  lines.push('', 'SURPRISES of 1,000 deeds')
  add('', 'line', 'table')
  add('all', surprisesOf(here), surprisesOf(there))
  for (const kind of new Set([...here, ...there].flatMap(did => Object.keys(did?.surprises ?? {}))))
    add(`  ${kind}`, surprisesOf(here, kind), surprisesOf(there, kind))
  const races = results.filter(({ line, winner }) => line.isRace && winner >= 0)
  const slow = races.filter(({ line, winner }) => line.delay[winner] === Math.max(...line.delay))
  if (races.length) lines.push('', `The slower line has won ${slow.length} of ${races.length}`)
  const broken = results.filter(({ faults }) => faults.length)
  lines.push('', broken.length ? 'FAULTS' : 'No faults')
  for (const { faults, file } of broken) lines.push(`${file}\n    ${faults.join('\n    ')}`)
  return lines.join('\n')
}
const MUSTS: readonly (readonly [keyof Musts, string])[] = [
  ['otherState', 'state'],
  ['toldDiffers', 'told'],
  ['notHealed', 'unhealed'],
  ['uncounted', 'vanished'],
  ['liveAgain', 'undead'],
  ['stuck', 'stuck'],
  ['otherEnd', 'end'],
  ['otherAgain', 'again'],
  ['broken', 'broken'],
]
const FELT: readonly (readonly [string, (one: Felt) => number | string])[] = [
  ['corrected', one => one.corrections],
  ['jumped', one => one.jumped],
  ['revived', one => one.revived],
  ['orders', one => one.orders],
  ['later', one => one.later],
  ['lost', one => one.lost],
  ['refused', one => one.refused],
  ['surprise', one => surprisesOf([one.hands])],
  ['on table', one => surprisesOf([one.onTable])],
  ['stood', one => one.stood],
  ['skipped', one => one.skipped],
  ['sounds', one => one.sounds.all],
  ['missing', one => one.sounds.missing],
  ['twice', one => one.sounds.twice],
  ['never', one => one.sounds.never],
  ['late', one => one.sounds.late],
  ['voices', one => `${one.sounds.unheard}/${one.sounds.marches}`],
]

/**
 * So many of 1,000 are too many. In all matches of `LINES` it is less than two thirds of that. `FEW` do not count, or a
 * short match would fail by one of them.
 */
const [MISSING, WRONG, SURPRISES, CORRECTED, FEW] = [3, 12, 130, 62, 3]
/** Where to look, though nobody can say that it must be 0. The table has the screen of the page too, so it has a limit. */
function tooOften({ seat, sounds, hands, onTable, corrections }: Felt, turns: number): string[] {
  const surprises = (did: Did | null) =>
    [sum(Object.values(did?.surprises ?? {})), did?.deeds ?? 0, SURPRISES] as const
  const all = [
    ['sounds are missing', sounds.missing, sounds.all, MISSING],
    ['sounds come twice', sounds.twice, sounds.all, WRONG],
    ['sounds belong to nothing', sounds.never, sounds.all, WRONG],
    ['turns are corrected', corrections, turns, CORRECTED],
    ['deeds are surprises', ...surprises(hands)],
    ['deeds are surprises on the table', ...surprises(onTable)],
  ] as const
  return all.flatMap(([what, count, of, most]) =>
    count > FEW + (most * of) / 1000 ? [`seat ${seat}: ${count} of ${of} ${what}`] : []
  )
}

/** The counts of a player who has loaded his page again, as one. */
function together(pages: { hand?: Hand }[]): Did | null {
  const [first, ...rest] = pages.flatMap(({ hand }) => (hand ? [hand.count] : []))
  if (!first) return null
  const all = structuredClone(first)
  for (const one of rest) {
    for (const name of ['clicks', 'keys', 'places', 'deeds'] as const) all[name] += one[name]
    for (const name of ['did', 'surprises'] as const)
      for (const [what, times] of Object.entries(one[name]))
        all[name][what] = (all[name][what] ?? 0) + times
    all.answers.push(...one.answers)
  }
  return all
}
/** Of 1,000 deeds, all of them or those of one kind. */
function surprisesOf(all: (Did | null)[], kind?: string): number {
  const some = all.flatMap(did => did ?? [])
  const count = ({ surprises }: Did) =>
    kind ? (surprises[kind] ?? 0) : sum(Object.values(surprises))
  const deeds = sum(some.map(one => one.deeds))
  return deeds ? Math.round((1000 * sum(some.map(count))) / deeds) : 0
}
const sum = (all: number[]) => all.reduce((a, b) => a + b, 0)
