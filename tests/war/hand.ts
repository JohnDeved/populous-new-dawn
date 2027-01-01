/**
 * The hand of a player: one pointer, the keys and the camera of the page, at the speed of a person and with his misses.
 * It does what a mind asks for (mind.ts), and it knows only what the eyes have seen. The table and a match over a line
 * use it in the same way: `under` and `at` are for `connect`, and `step` comes before each tick.
 */
import type { Game, Pointed } from '../../bridge/game.ts'
import { BUILDING_IN_HAND, isMenuOpen, NO_PLACE, SPELL_IN_HAND } from '../../bridge/situation.ts'
import { type connect, PANEL } from '../connect.ts'
import type { Eye } from '../player/eye.ts'
import { Eyes, HOUSES, SPELLS } from './eyes.ts'
import { apart, CELL, short } from './mind.ts'
import type {
  Champion,
  Deed,
  House,
  How,
  Known,
  Me,
  Mind,
  Model,
  Place,
  Some,
  Spell,
  Who,
} from './mind.ts'

/** Milliseconds, and pixels for `settle`. */
interface Body {
  /** From a picture until the mind knows of it. */
  reacts: number
  /** For a way of the pointer: at least, and for each doubling of the way. */
  travel: readonly [number, number]
  /** From one click to the next. */
  gap: number
  /** So many clicks do nothing: as a part of 1. */
  slip: number
  /** How far beside the goal the pointer comes to rest. */
  settle: number
  /** For a look at a new picture. */
  look: number
}
/**
 * As quick as the bodies of the same names in the arena of the Shamans, and a little more exact: there as many clicks
 * again go to a wrong place, and the pointer needs time to rest so near to its goal.
 */
export const BODIES = {
  top: { reacts: 215, travel: [100, 50], gap: 130, slip: 0.01, settle: 1.7, look: 200 },
  middling: { reacts: 270, travel: [120, 110], gap: 200, slip: 0.025, settle: 2.3, look: 250 },
} as const satisfies Record<string, Body>
export type BodyName = keyof typeof BODIES

/** What he has done, for each minute and for `why`. A deed that he did not see work is a surprise. */
export interface Did {
  clicks: number
  keys: number
  /** Places that the camera has gone to. */
  places: number
  deeds: number
  did: Record<string, number>
  surprises: Record<string, number>
  /** Milliseconds from each alarm to the first order after it. */
  answers: number[]
}

const PERSON = 1
/** `person.model`, in the order of the buttons of the panel. */
const KINDS: Partial<Record<Model, number>> = {
  brave: 2,
  warrior: 3,
  firewarrior: 6,
  preacher: 4,
  spy: 5,
  shaman: 7,
}
const ARMY = ['warrior', 'firewarrior', 'preacher'] as const
/** Rows of the tab Followers, five for each kind. */
const ROWS = { idle: 1, housed: 2, busy: 3 }
/** `person.state`: he runs away from where many stand. */
const RUNS = 43
/** Bit of `person.selection_flags`, and of `tribe.flags`: why the engine refuses a building. */
const [CHOSEN, HOUSE_IN_THE_WAY] = [0x80, 0x800000]
/** Buttons of the mouse. */
const [LEFT, RIGHT] = [0, 2]
/** The key of each tab, and a button that shows only there. */
const TABS = {
  spells: { key: 'Home', call: 'click_spell_button', first: undefined },
  buildings: { key: 'Insert', call: 'click_building_button', first: 1 },
  followers: { key: 'PageUp', call: 'click_task_button', first: undefined },
} as const
/** What he has seen so short ago is still so. */
const FRESH = 4000
/** Nobody can be chosen before. */
const OPENING = 1500
/** The pointer: a new place so often, and the part of the screen where it may be. */
const MOVE = 28
const [WIDTH, HEIGHT, SIDE] = [640, 480, 100]
/** The world, with a little room to its edges. */
const [WEST, EAST, NORTH, SOUTH] = [SIDE + 4, WIDTH - 4, 3, HEIGHT - 4]
/** Middle of the small map, its pixels for a cell, and the farthest click on it from there. Below it are the tabs. */
const MAP = { x: 50, y: 48, across: 0.83 * 1.28, up: 0.83 * 1.333, reach: 42, down: 30 }
/** The small map wants the button down for so long. */
const LONG = 175
/** The goal is near enough to the camera to click on it, or to look for it. */
const [NEAR, CLOSE] = [2600, 2200]
/** So far beyond the goal the camera goes if something hides it. The small map is no more exact than the second. */
const [AHEAD, ABOUT] = [2000, 2 * CELL]
/** So often he clicks with a spell in his hand. */
const CLICKS = 5
/** So many places are tried for the pointer: each costs up to a millisecond. */
const TRIES = 40
/** How far beside the goal a click may be: a plan, a spell, people who are sent. */
const [ON_PLAN, ON_CAST, ON_WAY] = [420, 900, 2500]
/** A house needs so much room, so one that he knows here explains why another one does not fit. */
const ROOM = 5 * CELL
/** Cells around the goal where he looks for ground, for a house and for a Tower, which guards just this place. */
const [AROUND, RIGHT_THERE] = [
  [3, 22],
  [0, 5],
] as const
/** How long he leaves out a place, or the search. */
const [BAD, FULL] = [20_000, 15_000]
/** A new plan has to be there after this. */
const SHOWS = 700

type Goal = Place | Known
const isList = (to: Goal | readonly Goal[]): to is readonly Goal[] => Array.isArray(to)

/** What the hands of a player get, on the table and over a line. */
export interface Seat {
  game: Game
  seat: number
  /** All at a table look through the same one, so who asks it something calls `look` first. */
  eye: Eye
  /** The mouse, the keys and the camera of the page. */
  page: ReturnType<typeof connect>
  /** From 0 to 1, the same numbers again for the same match. */
  chance: () => number
}
/** This mind with these hands. */
export function sit(champion: Champion, seat: Seat, body: BodyName = 'top'): Hand {
  const hand = new Hand(seat, BODIES[body])
  hand.play(champion)
  return hand
}

export class Hand implements Me {
  says = ''
  readonly eyes: Eyes
  readonly count: Did = {
    clicks: 0,
    keys: 0,
    places: 0,
    deeds: 0,
    did: {},
    surprises: {},
    answers: [],
  }
  private readonly game: Game
  private readonly eye: Eye
  private readonly page: ReturnType<typeof connect>['page']
  private readonly body: Body
  private readonly chance: () => number
  private mind?: Mind
  private playing?: Deed<void> | undefined
  private isReady = false
  /** A deed of the mind goes on. */
  private isBusy = false
  private until = 0
  private alarmed: number | undefined
  private x = WIDTH / 2
  private y = HEIGHT / 2
  /** Ticks in which what is under the pointer is looked up again. */
  private fresh = 0
  private last: Omit<Pointed, 'screen'> = {}
  /** Where a building did not fit, and for which there was no place at all, until when. */
  private readonly bad = new Map<number | House, number>()

  constructor({ game, eye, seat, page, chance }: Seat, body: Body) {
    this.game = game
    this.eye = eye
    this.page = page.page
    this.body = body
    this.chance = chance
    this.eyes = new Eyes(game, eye, seat, chance, body.reacts)
  }
  get world() {
    return this.eyes.world
  }
  get seen() {
    return this.eyes.seen
  }

  play({ numbers, mind }: Champion): void {
    const values = Object.entries(numbers).map(([name, [now]]) => [name, now] as const)
    this.mind = mind(onlyMe(this), Object.fromEntries(values))
    this.playing = this.live()
  }

  /** What is under the pointer. That is slow, so only near clicks, and always with a building in the hand. */
  readonly under = (): Omit<Pointed, 'screen'> => {
    const isAsked = this.fresh > 0 || this.game.globals.pointer_tool === BUILDING_IN_HAND
    if (isAsked && !this.at()) {
      this.eye.look(1)
      const { screen: _, ...pointed } = this.eye.under(Math.round(this.x), Math.round(this.y))
      this.last = pointed
    }
    return this.last
  }
  readonly at = () => (this.x < SIDE ? PANEL : undefined)

  /** Once for each tick, before it. */
  step(now: number): void {
    this.fresh--
    if (this.eyes.see(now)) this.wake()
    if (!this.playing || now < this.until) return
    const { value, done } = this.playing.next()
    this.until = now + (value ?? 0)
    if (done) this.playing = undefined
  }
  private wake(): void {
    const why = this.isReady && this.playing && this.mind!.alarm?.()
    if (!why) return
    const { now } = this.seen
    this.says = why
    this.alarmed = now - this.body.reacts
    this.playing!.return()
    this.playing = this.live()
    // The game has to see first that the keys are up, and what came of the last click
    this.until = now + 3 * MOVE
  }
  private *live(): Deed<void> {
    if (!this.isReady) {
      yield OPENING
      this.isReady = true
    } else yield* this.empty()
    yield* this.mind!.live()
  }
  /** After a cut: nothing in the hand, and nobody chosen. */
  private *empty(): Deed<void> {
    const { pointer_tool: tool } = this.game.globals
    if (tool === BUILDING_IN_HAND || tool === SPELL_IN_HAND) yield* this.putAway()
    yield* this.letGo()
  }

  // What a mind asks for

  *wait(ms: number): Deed<void> {
    yield ms
  }

  *look(at: Place | 'idle' | 'spells' | { group: number }): Deed {
    if (typeof at === 'object') return yield* 'group' in at ? this.visit(at.group) : this.go(at)
    if (at === 'spells') yield* this.open(at)
    else yield* this.key('PageUp')
    if (at === 'spells') this.eyes.readShots()
    else this.eyes.countIdle()
    yield* this.study()
    return true
  }

  *send(who: Who, to: Goal | readonly Goal[], how?: How): Deed {
    if (this.listens(who)) return false
    const goals = isList(to) ? to : [to]
    const what = how ? (how === 'guard' ? how : 'patrol') : goals.length > 1 ? 'chain' : 'send'
    return yield* this.does(what, this.sends(who, goals, how))
  }
  leave(house: Known): Deed {
    return this.does('leave', this.leaves(house))
  }
  store(who: Who, group: number): Deed {
    return this.does('store', this.stores(who, group))
  }
  scatter(who: Who): Deed {
    return this.does('scatter', this.scatters(who))
  }
  cast(spell: Spell, to: Goal): Deed {
    return this.does(`cast ${spell}`, this.casts(spell, to))
  }
  *build(house: House, near: Place, crew?: Who): Deed {
    const { bad, seen } = this
    if ((bad.get(house) ?? 0) > seen.now) return false
    // He knows the land, and does not try where there is no place
    if (!this.placeFor(house, near)) {
      this.isFull(house)
      return false
    }
    return yield* this.does(`build ${house}`, this.builds(house, near, crew))
  }
  pause(spell: Spell, isPaused: boolean): Deed {
    return this.does('pause', this.pauses(spell, isPaused))
  }

  /** What he sees now he knows after a look at it. */
  private *study(): Deed<void> {
    this.eyes.look()
    const picture = this.eyes.picture()
    yield this.body.look
    this.eyes.tell(picture)
  }

  /** For a mind: he has one hand, and it takes its time also if the mind steps through the deed by itself. */
  *alone(deed: Deed): Deed {
    if (this.isBusy) throw new Error('A mind has begun a deed in the middle of another one')
    this.isBusy = true
    try {
      for (;;) {
        const { value, done } = deed.next()
        if (done) return value
        const { now } = this.seen
        yield value
        if (this.seen.now === now || this.seen.now < now + value)
          throw new Error('A mind has gone on with a deed too early')
      }
    } finally {
      deed.return(false)
      this.isBusy = false
    }
  }

  private *does(what: string, deed: Deed): Deed {
    const { count } = this
    count.deeds++
    if (isMenuOpen(this.game)) {
      this.fail('the menu is open')
      yield* this.key('Escape')
    }
    const works = yield* deed
    if (works) count.did[what] = (count.did[what] ?? 0) + 1
    return works
  }
  /** He sees that it has not worked. */
  private fail(why: string): false {
    const { surprises } = this.count
    surprises[why] = (surprises[why] ?? 0) + 1
    return false
  }

  private *sends(who: Who, goals: readonly Goal[], how?: How): Deed {
    yield* this.choose(who, goals[0]!)
    let works = false
    for (const [i, to] of goals.entries()) {
      const isLast = i === goals.length - 1
      works = false
      // A click can go wrong, and somebody can walk under the pointer. Then there is no mark at the goal
      for (let k = 0; k < 2 && !works; k++) {
        if (!(yield* this.point(to))) {
          yield* this.letGo()
          return this.fail('nothing to click on')
        }
        if (!this.chosen) return this.fail('nobody chosen')
        if (!isLast) works = yield* this.with('Control', () => this.click())
        else if (!how) works = yield* this.click()
        else works = yield* this.with('Control', () => this.with('Alt', () => this.posts(how)))
      }
      // Without the last one the others wait for it as long as these people are chosen
      if (!works && !isLast) yield* this.letGo()
      if (!works) break
    }
    if (this.alarmed !== undefined) this.count.answers.push(this.seen.now - this.alarmed)
    this.alarmed = undefined
    this.eyes.look()
    return works || this.fail('no mark after click')
  }
  /** One click for a guard, and one more for a patrol. They go when the keys are up. */
  private *posts(how: How): Deed {
    const tribe = this.game.tribe(this.world.me)
    const before = tribe.staged_count
    const posts = () => tribe.staged_count - before
    yield* this.click()
    if (how === 'guard' || !posts()) return posts() > 0
    if (yield* this.onGround(how.patrol, ON_WAY)) yield* this.click()
    return posts() > 1
  }
  /** He sees that they all listen to a Preacher, and then they take no orders. */
  private listens(who: Who): boolean {
    if (who !== 'army' && !(typeof who === 'object' && 'kind' in who)) return false
    const { panel, people, now } = this.seen
    const kinds: readonly Model[] = who === 'army' ? ARMY : [who.kind]
    const all = kinds.reduce((sum, kind) => sum + (panel.kinds[kind] ?? 0), 0)
    const here = [...people.values()].filter(
      one =>
        one.tribe === this.world.me &&
        one.does === 'listens' &&
        kinds.includes(one.model) &&
        now - one.at < FRESH
    )
    return all > 0 && here.length >= all
  }

  private *leaves(house: Known): Deed {
    // If somebody is chosen, he goes in
    yield* this.letGo()
    if (!(yield* this.onThing(house.id))) return this.fail('nothing to click on')
    const works = yield* this.with('Shift', () => this.click())
    return works || this.fail('no mark after click')
  }

  /** The camera jumps to them, and he has them chosen. */
  private *visit(group: number): Deed {
    yield* this.with('Alt', () => this.key(`Digit${group}`, `${group}`))
    yield* this.arrive()
    return this.chosen
  }

  private *stores(who: Who, group: number): Deed {
    yield* this.choose(who, this.world.home)
    if (!this.chosen) return this.fail('nobody chosen')
    yield* this.with('Shift', () => this.key(`Digit${group}`, `${group}`))
    return this.has(CHOSEN | (1 << group)) || this.fail('no group')
  }

  /** Who wants them in one place sends them there first. */
  private *scatters(who: Who): Deed {
    yield* this.choose(who, this.eyes.camera)
    if (!this.chosen) return this.fail('nobody chosen')
    yield* this.key('KeyR', 'r')
    yield 3 * MOVE
    return this.has(CHOSEN, RUNS) || this.fail('nobody runs')
  }

  private *casts(spell: Spell, to: Goal): Deed {
    const { eyes, game } = this
    if (!this.seen.panel.shaman) return this.fail('no Shaman')
    yield* this.open('spells')
    eyes.readShots()
    if (!this.seen.panel.shots[spell]) return false
    if (apart(eyes.camera, to) > NEAR) yield* this.go(to)
    if (!(yield* this.press('click_spell_button', this.spellKey(spell)))) return false
    if (game.globals.pointer_tool !== SPELL_IN_HAND) return this.fail('no spell in hand')
    // While she casts or flies nothing comes of a click, and the spell stays in the hand
    for (let i = 0; i < CLICKS; i++) {
      if (!(yield* this.onGround(this.latest(to), ON_CAST, true))) {
        yield* this.putAway()
        return this.fail('no ground for a spell')
      }
      yield* this.click()
      if (game.globals.pointer_tool !== SPELL_IN_HAND) return true
    }
    yield* this.putAway()
    return this.fail('spell still in hand')
  }

  private *pauses(spell: Spell, isPaused: boolean): Deed {
    const { player_tribe } = this.game.globals
    const { profiles } = this.game.state
    const isSo = () => {
      const at = profiles + player_tribe * this.game.sizeOf('tribe_profile')
      const { paused_spells } = this.game.view('tribe_profile', at)
      return ((paused_spells & (1 << (SPELLS[spell] - 1))) !== 0) === isPaused
    }
    yield* this.open('spells')
    if (isSo()) return true
    if (!(yield* this.press('click_spell_button', this.spellKey(spell), RIGHT))) return false
    yield SHOWS / 2
    return isSo() || this.fail('spell not paused')
  }

  private *builds(house: House, near: Place, crew?: Who): Deed {
    const { globals } = this.game
    const { bad, seen } = this
    if (!(yield* this.go(near, NEAR + CELL))) return this.fail('camera not there')
    // Whoever is chosen goes to the new plan
    yield* crew ? this.choose(crew, near) : this.letGo()
    yield* this.open('buildings')
    if (!(yield* this.press('click_building_button', HOUSES[house]))) return false
    let place = this.placeFor(house, near)
    yield MOVE
    if (globals.pointer_tool !== BUILDING_IN_HAND) return this.fail('no building in hand')
    for (let i = 0; i < 8 && place; i++) {
      if ((yield* this.onGround(place, ON_PLAN)) && (yield* this.turnUntilItFits())) {
        yield* this.click()
        if (yield* this.waitForPlan(place)) return true
        // A click that did not count leaves it in the hand
        if (globals.pointer_tool !== BUILDING_IN_HAND) return this.fail('no plan after click')
      }
      bad.set(cellOf(place), seen.now + BAD)
      place = this.placeFor(house, near)
    }
    if (!place) this.isFull(house)
    yield* this.putAway()
    return this.fail('no place for a house')
  }
  /** The search is long, so he rests from it. For a Tower it is short, and another place may have room. */
  private isFull(house: House): void {
    if (house !== 'tower') this.bad.set(house, this.seen.now + FULL)
  }
  /** A plan that does not fit is red. */
  private *turnUntilItFits(): Deed {
    const isRed = () => (this.game.globals.session_flags & NO_PLACE) !== 0
    yield 3 * MOVE
    for (let turn = 0; turn < 3 && isRed(); turn++) {
      yield* this.key('Space', ' ')
      yield 2 * MOVE
    }
    return !isRed()
  }
  private *waitForPlan(place: Place): Deed {
    for (let time = 0; time < SHOWS; time += 3 * MOVE) {
      yield 3 * MOVE
      this.eyes.look()
      for (const one of this.seen.things.values())
        if (one.what === 'plan' && apart(one, place) < 2 * CELL) {
          yield* this.study()
          return true
        }
    }
    return false
  }

  /** The nearest place where the building may go, in rings around, from anywhere on them. */
  private placeFor(house: House, near: Place): Place | undefined {
    const { bad, seen } = this
    const [nearest, farthest] = house === 'tower' ? RIGHT_THERE : AROUND
    for (let far = nearest; far < farthest; far++) {
      const ring: [number, number][] = []
      for (let i = -far; i <= far; i++) ring.push([i, -far], [i, far], [-far, i], [far, i])
      const first = Math.floor(this.chance() * ring.length)
      for (let i = 0; i < ring.length; i++) {
        const [x, y] = ring[(i + first) % ring.length]!
        const place = { x: beside(near.x, x), y: beside(near.y, y) }
        if ((bad.get(cellOf(place)) ?? 0) <= seen.now && this.fits(place, house)) return place
      }
    }
    return undefined
  }
  /**
   * The land is known to all, so he may ask the engine about it. A house that he has not seen he does not know: then
   * he tries the place, and sees that the plan is red.
   */
  private fits(place: Place, house: House): boolean {
    const { game, seen, world } = this
    const { player, engine } = game
    const { flags } = player
    let [isFree, isTaken] = [false, false]
    for (let turn = 0; turn < 4 && !isFree; turn++) {
      player.flags = flags & ~HOUSE_IN_THE_WAY
      isFree = engine.call('can_place_building', cellOf(place), HOUSES[house], turn, world.me) !== 0
      isTaken ||= (player.flags & HOUSE_IN_THE_WAY) !== 0
    }
    player.flags = flags
    if (isFree || !isTaken) return isFree
    for (const one of seen.things.values())
      if ((one.what === 'house' || one.what === 'plan') && apart(one, place) < ROOM) return false
    return true
  }

  // Whom, and where

  private get chosen(): boolean {
    return this.has(CHOSEN)
  }
  /** One of his people has all these bits of `person.selection_flags`, and is in this state. */
  private has(bits: number, wanted?: number): boolean {
    const { game, world } = this
    let any = false
    game.each(({ tribe, state, address }) => {
      if (tribe !== world.me || (wanted !== undefined && state !== wanted)) return
      any ||= (game.view('person', address).selection_flags & bits) === bits
    }, PERSON)
    return any
  }
  private *letGo(): Deed<void> {
    if (this.chosen) yield* this.with('Shift', () => this.key('Escape'))
  }

  private *choose(who: Who, near: Place): Deed<void> {
    // The buttons only add
    yield* this.letGo()
    const all: readonly Some[] = Array.isArray(who) ? who : [who]
    for (const [i, some] of all.entries()) yield* this.add(some, near, i > 0)
  }
  /** `isMore`: to those who are chosen already. */
  private *add(who: Some, near: Place, isMore: boolean): Deed<void> {
    const { panel } = this.seen
    if (who === 'army') {
      for (const kind of ARMY) if (panel.kinds[kind]) yield* this.pick(kind, 'all')
    } else if (who === 'shaman') yield* this.pick('shaman', 1)
    else if ('group' in who) {
      const key = () => this.key(`Digit${who.group}`, `${who.group}`)
      yield* isMore ? this.with('Control', key) : key()
    } else if ('kind' in who) {
      // It takes those who are nearest to the camera
      if (apart(this.eyes.camera, near) > 2 * NEAR) yield* this.go(near)
      yield* this.pick(who.kind, who.count, who.from)
    } else
      for (const [i, id] of who.ids.entries()) {
        if (!(yield* this.onThing(id))) continue
        if (i || isMore) yield* this.with('Control', () => this.click())
        else yield* this.click()
      }
  }
  private *pick(kind: Model, count: 1 | 2 | 5 | 'all', from?: keyof typeof ROWS): Deed<void> {
    const [call, key] = from
      ? (['click_task_button', 5 * KINDS[kind]! + ROWS[from]] as const)
      : (['click_follower_button', KINDS[kind]!] as const)
    if (from) yield* this.open('followers')
    const press = () => this.press(call, key)
    // If nobody has a mark under his feet then, the click has gone wrong
    for (let i = 0; i < 2 && !(i && this.chosen); i++)
      if (count === 'all') yield* this.with('Shift', press)
      else if (count === 5) yield* this.with('Control', press)
      else for (let k = 0; k < count; k++) yield* press()
  }

  private latest(to: Goal): Goal {
    return ('id' in to && this.eyes.latest(to.id)) || to
  }
  /** The pointer onto the goal. An enemy whom he cannot find has gone on, and then the ground will do. */
  private *point(to: Goal): Deed {
    const known = this.latest(to)
    if (!('id' in known)) return yield* this.onGround(known, ON_WAY)
    const what = 'what' in known && known.what
    // A plan is no thing under the pointer
    if (what === 'plan') return yield* this.onGround(known, ON_PLAN)
    if (yield* this.onThing(known.id)) return true
    // Beside a tree there is no wood
    if (what === 'tree' || what === 'wood') return false
    return known.tribe !== this.world.me && (yield* this.onGround(known, ON_WAY))
  }

  private *onThing(id: number): Deed {
    const { eye, eyes } = this
    for (let i = 0; i < 3; i++) {
      const one = eyes.latest(id)
      if (!one || !(yield* this.go(one))) return false
      eye.look(1)
      const at = this.find(id)
      if (!at) {
        yield 3 * MOVE
        continue
      }
      yield* this.move(at.x, at.y)
      if ('what' in one) return true
      // He may have gone on
      eye.look(1)
      if (eye.under(Math.round(this.x), Math.round(this.y)).person === id) return true
    }
    return false
  }
  /** Where nothing hides it. */
  private find(id: number): Place | undefined {
    const box = this.eye.box({ id })
    if (!box) return undefined
    const [left, top, right, bottom] = box
    for (let i = 0; i < TRIES; i++) {
      const beside = () => (i ? (this.chance() - 0.5) * 0.9 : 0)
      const x = Math.round((left + right) / 2 + beside() * (right - left))
      const y = Math.round((top + bottom) / 2 + beside() * (bottom - top))
      if (!isInWorld(x, y)) continue
      const { person, thing } = this.eye.under(x, y)
      if ((person ?? thing) === id) return { x, y }
    }
    return undefined
  }

  /** On free ground, at most `off` from there. A spell may go onto people too. */
  private *onGround(to: Place, off: number, onPeople = false): Deed {
    if (!(yield* this.go(to, NEAR))) return false
    let at = this.free(to, Math.min(off, ON_CAST), onPeople)
    if (!at) {
      // From farther ahead he looks down more steeply, over what stands in front of it
      const angle = (this.game.player.camera_angle * Math.PI) / 1024
      const [x, y] = [to.x + AHEAD * Math.sin(angle), to.y + AHEAD * Math.cos(angle)]
      yield* this.go({ x: x & 0xffff, y: y & 0xffff }, ABOUT)
      at = this.free(to, off, onPeople)
    }
    if (!at) return false
    yield* this.move(at.x, at.y)
    return true
  }
  private free(to: Place, off: number, onPeople: boolean): Place | undefined {
    const { eye } = this
    eye.look(1)
    const spot = eye.spot(to)
    if (!spot) return undefined
    let best: Place | undefined
    let least = off
    for (let i = 0; i < TRIES && least >= CELL / 4; i++) {
      const x = Math.round(spot.x + (i && this.bell() * i * 0.5))
      const y = Math.round(spot.y + (i && this.bell() * i * 0.4))
      if (!isInWorld(x, y)) continue
      const { ground, person, thing } = eye.under(x, y)
      if (!ground || (!onPeople && (person || (thing && !this.rises(thing))))) continue
      if (apart(ground, to) >= least) continue
      best = { x, y }
      least = apart(ground, to)
    }
    return best
  }
  /** An own house without a roof: who is sent there helps to build, as on its plan. */
  private rises(id: number): boolean {
    const one = this.seen.things.get(id)
    return one?.state === 'rises' && one.tribe === this.world.me
  }

  // The camera

  /** With the key for home, or by the small map. */
  private *go(to: Place, near = CLOSE): Deed {
    const { eyes, world, game } = this
    for (let i = 0; i < 4; i++) {
      const { camera } = eyes
      if (apart(camera, to) < near) return true
      if (!i) this.count.places++
      if (!i && apart(world.home, to) < near * 0.9) {
        yield* this.key('KeyH', 'h')
        yield* this.arrive()
        continue
      }
      const angle = (game.player.camera_angle * Math.PI) / 1024
      const [x, y] = [short(to.x - camera.x) / CELL, short(to.y - camera.y) / CELL]
      const right = (x * Math.cos(angle) - y * Math.sin(angle)) / MAP.across
      const ahead = (x * Math.sin(angle) + y * Math.cos(angle)) / MAP.up
      const part = Math.min(
        1,
        MAP.reach / Math.max(1, Math.hypot(right, ahead)),
        MAP.down / Math.max(1, -ahead)
      )
      yield* this.move(MAP.x + right * part, MAP.y - ahead * part)
      yield* this.click(LEFT, LONG)
      yield* this.arrive()
    }
    return apart(eyes.camera, to) < near * 1.6
  }
  /** Until the camera rests, and he has looked. */
  private *arrive(): Deed<void> {
    let { camera } = this.eyes
    for (let i = 0; i < 60; i++) {
      yield MOVE
      const next = this.eyes.camera
      if (i > 3 && apart(next, camera) < 4) break
      camera = next
    }
    yield* this.study()
  }

  // Mouse and keys

  /** A number around 0, seldom beyond 2. */
  private bell(): number {
    const { chance } = this
    return Math.sqrt(-2 * Math.log(1 - chance())) * Math.cos(2 * Math.PI * chance())
  }
  private *move(x: number, y: number): Deed<void> {
    const { travel, settle } = this.body
    const [fromX, fromY] = [this.x, this.y]
    const way = Math.hypot(x - fromX, y - fromY)
    if (way < 2) return
    const slowly = Math.max(0.6, 1 + 0.12 * this.bell())
    const time = (travel[0] + travel[1] * Math.log2(1 + way / 18)) * slowly
    const steps = Math.max(1, Math.round(time / MOVE))
    for (let i = 1; i <= steps; i++) {
      this.moveTo(fromX + ((x - fromX) * i) / steps, fromY + ((y - fromY) * i) / steps)
      yield 0
    }
    this.moveTo(x + settle * 0.7 * this.bell(), y + settle * 0.7 * this.bell())
  }
  private moveTo(x: number, y: number): void {
    this.x = Math.min(WIDTH - 2, Math.max(2, x))
    this.y = Math.min(HEIGHT - 3, Math.max(2, y))
    this.page.fire('pointermove', { clientX: this.x, clientY: this.y })
  }
  /** Says whether he has seen a mark, at the goal or around whom he has clicked on. */
  private *click(button = LEFT, held = 70): Deed {
    const { slip, gap } = this.body
    const { globals } = this.game
    this.count.clicks++
    if (this.chance() < slip) {
      yield gap
      return false
    }
    this.fresh = 9
    yield MOVE
    this.page.fire('mousedown', { button })
    try {
      yield held
    } finally {
      this.page.fire('mouseup', { button })
    }
    // It is gone after five ticks, and that can be sooner than he goes on
    const goesOn = this.seen.now + Math.max(MOVE, gap - held)
    let hasMark = globals.pointer_mark_timer > 0
    while (this.seen.now < goesOn) {
      yield 0
      hasMark ||= globals.pointer_mark_timer > 0
    }
    return hasMark
  }
  private *hold<What>(code: string, key: string, act: () => Deed<What>): Deed<What> {
    this.count.keys++
    this.page.fire('keydown', { code, key })
    let what: What
    try {
      yield 40
      what = yield* act()
    } finally {
      this.page.fire('keyup', { code, key })
    }
    yield MOVE
    return what
  }
  private with<What>(key: 'Shift' | 'Control' | 'Alt', act: () => Deed<What>): Deed<What> {
    return this.hold(`${key}Left`, key, act)
  }
  private key(code: string, key = code): Deed<void> {
    return this.hold(code, key, () => this.wait(MOVE))
  }
  /** Puts away what he holds. On the small map the right button would open the world view. */
  private *putAway(): Deed<void> {
    if (this.x < WEST) yield* this.move(300 + 60 * this.bell(), HEIGHT / 2)
    yield* this.click(RIGHT)
  }

  // The panel

  private *open(tab: keyof typeof TABS): Deed<void> {
    const { call, first, key } = TABS[tab]
    if (this.button(call, first)) return
    yield* this.key(key)
    yield 2 * MOVE
  }
  /** Where a button is that he sees now. */
  private button(call: string, key?: number): Place | undefined {
    const found = this.eyes.button(call, key)
    if (!found) return undefined
    const { data } = this.game.engine
    const middle = (i: number, whole: number) => {
      const size = data.getInt32(found.size + 4 * i, true)
      return ((data.getInt32(found.click_place + 4 * i, true) + size / 2) * whole) / 0x10000
    }
    return { x: middle(0, WIDTH), y: middle(1, HEIGHT) }
  }
  private spellKey(spell: Spell): number {
    const { game } = this
    return game.view('button', game.engine.call('spell_button', SPELLS[spell])).key
  }
  private *press(call: string, key: number, button = LEFT): Deed {
    const at = this.button(call, key)
    if (!at) return this.fail(`no button ${call} ${key}`)
    yield* this.move(at.x, at.y)
    yield* this.click(button)
    return true
  }
}

/** All that a mind gets. The hand itself leads into the game: `private` is only for the compiler. */
const onlyMe = (hand: Hand): Me => ({
  world: hand.world,
  seen: hand.eyes.told,
  get says() {
    return hand.says
  },
  set says(what) {
    hand.says = what
  },
  wait: ms => hand.wait(ms),
  look: at => hand.alone(hand.look(at)),
  send: (who, to, how) => hand.alone(hand.send(who, to, how)),
  leave: house => hand.alone(hand.leave(house)),
  scatter: who => hand.alone(hand.scatter(who)),
  store: (who, group) => hand.alone(hand.store(who, group)),
  cast: (spell, to) => hand.alone(hand.cast(spell, to)),
  build: (house, near, crew) => hand.alone(hand.build(house, near, crew)),
  pause: (spell, isPaused) => hand.alone(hand.pause(spell, isPaused)),
})

/** The middle of the cell so many cells away. */
const beside = (from: number, cells: number) => ((from + cells * CELL) & 0xfe00) + CELL / 2
const cellOf = ({ x, y }: Place) => ((x >> 8) & 0xfe) | (y & 0xfe00)
const isInWorld = (x: number, y: number) => x >= WEST && x <= EAST && y >= NORTH && y <= SOUTH
