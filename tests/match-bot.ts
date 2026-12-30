/** A player for the tests of matches: he builds, trains, fights and casts, with orders and with a real pointer. */
import type { Game } from '../bridge/game.ts'
import { MOUSE } from '../bridge/input.ts'
import type { Records } from '../bridge/names.ts'
import { BUILDING_IN_HAND } from '../bridge/situation.ts'

type Thing = Records['object']
type Place = { x: number; y: number }
/** What the hand does in one tick. */
interface Step {
  at?: Place | undefined
  person?: number | undefined
  button?: [code: number, down: boolean]
  act?: () => void
}

const [PERSON, BUILDING, TREE, TRIGGER, PLAN] = [1, 2, 5, 6, 9]
const [WILD, BRAVE, SHAMAN, ANGEL] = [1, 2, 7, 8]
/** Models of triggers: a gift, and what stone heads and Vaults do. */
const [GIFT, PRAYED_AT] = [2, 6]
/** `kind` of a trigger where only the Shaman counts, and of a Vault. */
const [FOR_SHAMAN, VAULT] = [3, 4]
/** Bits of the state of a person, and of a building. */
const [IDLE, DONE] = [new Set([17, 19]), 2]
/** Commands of `process_tribe_cmd`. */
const [BUILD, PICK_MORE, GUARD, PICK, SEND, PATROL, CAST] = [
  0x0e, 0x2a, 0x37, 0x7b, 0x57, 0x58, 0x51,
]
/** What people are sent to do. */
const [HELP, CHOP, TRAIN, AREA, FIGHT_AT, PRAY, ATTACK, TAKE, LEARN] = [
  6, 7, 8, 0x404000b, 0x13, 0x1b, 0x1c, 0x1d, 0x21,
]
export const SPELLS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20]
const CELL = 512

const cellOf = ({ x, y }: Place) => ((x >> 8) & 0xfe) | (y & 0xfe00)
const apart = (a: number, b: number) => Math.abs(((a - b + 0x8000) & 0xffff) - 0x8000)
const far = (a: Place, b: Place) => Math.max(apart(a.x, b.x), apart(a.y, b.y))
const near = <Any extends Place>(all: Any[], to: Place) =>
  all.toSorted((a, b) => far(a, to) - far(b, to))

/** The same numbers again for the same seed. */
export function dice(seed: number) {
  let last = seed
  return (sides: number) => ((last = (Math.imul(last, 1103515245) + 12345) >>> 0) >>> 8) % sides
}

export class Bot {
  private readonly game: Game
  private readonly random: (sides: number) => number
  private readonly orders: [command: number, first: number, second: number][] = []
  private readonly steps: Step[] = []
  /** How often he has had a box, a click and a building in hand, and has prayed. */
  readonly did = { boxes: 0, clicks: 0, places: 0, prayers: 0 }

  constructor(game: Game, seed: number) {
    this.game = game
    this.random = dice(seed)
  }

  /** Before a tick: the pointer. */
  point(): void {
    const { at, person } = this.steps[0] ?? {}
    // On the world, and not at an edge of the screen
    const screen = at ? { x: 200 + (at.x >> 8), y: 100 + (at.y >> 8) } : { x: 300, y: 200 }
    this.game.point({ screen, ...(at && { ground: at }), ...(person && { person }) })
  }
  /** Where the engine reads its input. */
  use(): void {
    const { button, act } = this.steps.shift() ?? {}
    act?.()
    if (button) this.game.mouse(...button)
  }

  /** Something new to do, or the next order of that. */
  think(): void {
    const { game, orders } = this
    if (game.waitingOrder.command) return
    const next = orders.shift()
    if (next) return game.order(...next)
    if (!this.steps.length) this.choose()
  }

  private things(kind: number, fits: (thing: Thing) => boolean): Thing[] {
    const all: Thing[] = []
    this.game.each(thing => void (fits(thing) && all.push(thing)), kind)
    return all
  }
  private one<Any>(all: readonly Any[]): Any | undefined {
    return all[this.random(all.length || 1)]
  }

  private send(people: Thing[], what: number, target: number, to: Place): void {
    people.forEach(({ id }, i) => this.orders.push([i ? PICK_MORE : PICK, 0, id]))
    this.orders.push([SEND, (what | (target << 16)) >>> 0, cellOf(to)])
  }

  private choose(): void {
    const { game, random } = this
    const { globals, engine } = game
    const me = globals.player_tribe
    const mine = this.things(PERSON, ({ tribe, model }) => tribe === me && model !== ANGEL)
    if (!mine.length) return
    const braves = mine.filter(({ model, state }) => model === BRAVE && IDLE.has(state))
    const army = mine.filter(({ model }) => model > BRAVE && model < SHAMAN)
    const shaman = mine.find(({ model }) => model === SHAMAN)
    const home = shaman ?? mine[0]!
    const buildings = this.things(BUILDING, ({ tribe }) => tribe === me)
    const plans = this.things(PLAN, ({ tribe }) => tribe === me)
    const enemies = (kind: number) =>
      near(
        this.things(kind, ({ tribe }) => tribe >= 0 && tribe !== me && tribe < 4),
        home
      )
    switch (random(18)) {
      case 0:
      case 1: {
        if (plans.length > 3) return
        const huts = buildings.filter(({ model }) => model === 1).length
        const model = huts < 3 ? 1 : this.one([1, 1, 4, 5, 7, 8, 13, 15])!
        const turn = random(4)
        const place = this.placeFor(model, turn)
        if (place) this.orders.push([BUILD, model | (turn << 8), cellOf(place)])
        return
      }
      case 2:
      case 3:
      case 4: {
        const plan = this.one(plans)
        if (plan) this.send(near(braves, plan).slice(0, 6), HELP, plan.id, plan)
        return
      }
      case 5: {
        const school = this.one(
          buildings.filter(({ state, model }) => state === DONE && model !== 4)
        )
        if (school) this.send(near(braves, school).slice(0, 4), TRAIN, school.id, school)
        return
      }
      case 6: {
        const tree = near(
          this.things(TREE, ({ model }) => model <= 6),
          home
        )[random(6)]
        if (tree) this.send(braves.slice(0, 3), CHOP, tree.id, tree)
        return
      }
      case 7:
      case 8: {
        const enemy = enemies(random(2) + 1)[random(3)]
        if (army.length < 4 || !enemy) return
        if (random(2)) this.send(army.slice(0, 8), FIGHT_AT, 0x404, enemy)
        else this.send(army.slice(0, 8), ATTACK, enemy.id, enemy)
        return
      }
      case 9: {
        const cell = cellOf(home)
        for (const { id } of [this.one(army), this.one(mine)].filter(Boolean) as Thing[])
          this.orders.push([PICK, 0, id])
        this.orders.push([GUARD, AREA, (cell + 0x808) & 0xfefe])
        this.orders.push([PATROL, AREA, (cell + 0x1000) & 0xfefe])
        return
      }
      case 10:
      case 11: {
        const enemy = enemies(PERSON)[0] ?? this.things(PERSON, ({ model }) => model === WILD)[0]
        const { spell_stock } = game.view(
          'tribe_profile',
          game.state.profiles + me * game.sizeOf('tribe_profile')
        )
        const spell = this.one(SPELLS.filter(number => engine.bytes[spell_stock + number]! & 15))
        if (!shaman || !enemy || !spell) return
        const to =
          far(enemy, shaman) < 0.7 * engine.call('spell_range', shaman.address, me, spell)
            ? enemy
            : { x: (shaman.x + 2000) & 0xffff, y: (shaman.y + random(2000)) & 0xffff }
        const point = (to.x | (to.y << 16)) >>> 0
        return void this.orders.push([CAST, ((spell << 27) | cellOf(to)) >>> 0, point])
      }
      case 12:
      case 13:
        return this.drawBox(this.one(mine)!)
      case 14:
        return this.click(this.one(mine)!)
      case 15: {
        const gift = this.one(this.things(TRIGGER, ({ model }) => model === GIFT))
        if (gift) this.send(near(mine, gift).slice(0, 2), TAKE, gift.id, gift)
        return
      }
      case 16: {
        const place = this.one(this.things(TRIGGER, ({ model }) => model === PRAYED_AT))
        if (!place) return
        const { kind, head } = game.view('trigger', place.address)
        const people = kind === FOR_SHAMAN || kind === VAULT ? shaman && [shaman] : braves
        if (!head || !people) return
        this.did.prayers++
        return this.send(
          near(people, place).slice(0, 8),
          kind === VAULT ? LEARN : PRAY,
          head,
          place
        )
      }
      default:
        return this.holdBuilding()
    }
  }

  private placeFor(model: number, turn: number): Place | undefined {
    const { game, random } = this
    const { start_x, start_y } = game.player
    for (let i = 0; i < 60; i++) {
      const place = {
        x: (start_x + (random(40) - 20) * CELL) & 0xffff,
        y: (start_y + (random(40) - 20) * CELL) & 0xffff,
      }
      const me = game.globals.player_tribe
      if (game.engine.call('can_place_building', cellOf(place), model, turn, me)) return place
    }
  }

  /** The button goes down, the pointer moves, and as it comes up the people in the box are chosen. */
  private drawBox({ x, y }: Place): void {
    this.did.boxes++
    const size = 600 + this.random(3000)
    const corner = (part: number) => ({
      x: (x + size * part) & 0xffff,
      y: (y + size * part) & 0xffff,
    })
    this.steps.push({ at: corner(-1), button: [MOUSE.left, true] })
    const ticks = 3 + this.random(12)
    for (let i = 1; i <= ticks; i++) this.steps.push({ at: corner((2 * i) / ticks - 1) })
    this.steps.push({ at: corner(1), button: [MOUSE.left, false] })
    this.clickOn({ at: corner(2) })
  }
  /** On somebody, and then on the ground: he goes there. */
  private click({ id, x, y }: Thing): void {
    this.did.clicks++
    this.clickOn({ at: { x, y }, person: id })
    this.clickOn({ at: { x: (x + 2000) & 0xffff, y } })
  }
  private clickOn(on: Step, button = MOUSE.left): void {
    for (const down of [true, false]) this.steps.push({ ...on, button: [button, down] }, on)
  }

  /** From the panel, or a guard post. He looks for a place, and then builds there or lets it be. */
  private holdBuilding(): void {
    const { game, random } = this
    const { globals, engine } = game
    this.did.places++
    const entry = random(9)
    const { start_x, start_y } = game.player
    this.steps.push({
      act() {
        globals.preview_menu_entry = entry
        engine.call('set_pointer_tool', BUILDING_IN_HAND, game.player.address)
      },
    })
    let at = { x: start_x, y: start_y }
    for (let i = 10 + random(60); i > 0; i--) {
      if (i % 7 === 0)
        at = {
          x: (start_x + (random(20) - 10) * CELL) & 0xffff,
          y: (start_y + (random(20) - 10) * CELL) & 0xffff,
        }
      this.steps.push({ at })
    }
    this.clickOn({ at }, MOUSE.left)
    this.clickOn({ at }, MOUSE.right)
  }
}
