/**
 * What a player knows: only what a picture has shown, and where. A picture comes 6 times a second. Beside it he has the
 * small map and the numbers of the panel. Everything is copied, so nothing leads from here into the game.
 */
import { offsets } from '../../app/picture/banks.ts'
import { FRAME } from '../../app/picture/objects.ts'
import type { Game } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import { GLOBE } from '../../bridge/situation.ts'
import type { Box, Eye } from '../player/eye.ts'
import type { Dot, House, Known, Model, Panel, Place, Seen, Someone, Spell } from './mind.ts'
import type { Thing, World } from './mind.ts'
import { wayHome } from './way.ts'

/** `object.class` */
const [PERSON, BUILDING, SCENERY, GENERAL, EFFECT, SHOT, PLAN, HELPER] = [1, 2, 5, 6, 7, 8, 9, 10]
/** Models of people, of `GENERAL` and of `HELPER`. */
const [WILD, SPY, SHAMAN, ANGEL, GIFT, FIGHT] = [1, 5, 7, 8, 2, 8]
const MODELS: readonly Model[] =
  // By `object.model` less one
  ['wild', 'brave', 'warrior', 'preacher', 'spy', 'firewarrior', 'shaman', 'angel']
/** The buttons of the panel. A hut that grows gets the next two numbers. */
export const HOUSES: Record<House, number> = {
  hut: 1,
  tower: 4,
  temple: 5,
  spyHut: 6,
  warriorHut: 7,
  firewarriorHut: 8,
  boatHut: 13,
  airHut: 15,
}
const LARGE_HUT = 3
export const SPELLS: Record<Spell, number> = {
  blast: 2,
  lightning: 3,
  tornado: 4,
  swarm: 5,
  invisibility: 6,
  hypnotise: 7,
  firestorm: 8,
  ghosts: 9,
  erode: 10,
  swamp: 11,
  landBridge: 12,
  angel: 13,
  earthquake: 14,
  flatten: 15,
  volcano: 16,
  convert: 17,
  shield: 19,
}
/** By class and model. */
const NATURE: Record<string, Thing['what']> = {
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(model => [`${SCENERY} ${model}`, 'tree'])),
  [`${SCENERY} 9`]: 'head',
  [`${SCENERY} 11`]: 'wood',
  [`${GENERAL} ${GIFT}`]: 'gift',
  [`${EFFECT} 18`]: 'swamp',
  [`${EFFECT} 28`]: 'fire',
}
/** `person.state`: all others walk or do what they were told. */
const DOES: Record<number, Someone['does']> = {
  1: 'stands',
  2: 'dies',
  3: 'dies',
  15: 'works',
  19: 'stands',
  22: 'casts',
  23: 'listens',
  25: 'fights',
  29: 'fights',
  32: 'fights',
  33: 'stuck',
  36: 'fights',
}
/** Rows of the tab Followers, as `classify_follower_task` counts them. */
const [IDLE, HOUSED] = [2, 3]
/** Bits of `person.flags4`: invisible, not in the world, thrown into the air. */
const [INVISIBLE, AWAY, FLIES] = [0x1000, 0x40000000, 0x400]
/** Bit of `building_flags`: it was whole once. States of a building. */
const [WAS_WHOLE, WHOLE, BURNS] = [8, 2, 4]
/** Units of a pixel of the small map. */
const PIXEL = 656
/** Milliseconds from one picture to the next, and until he forgets a person. */
const [EACH, FORGETS] = [166, 60_000]
/** After so long he makes sure again that an enemy is not behind something. */
const SURE = 1000
/** The world in the picture. A thing in the inner part cannot be missed. */
const [LEFT, RIGHT, TOP, BOTTOM, EDGE] = [102, 638, 2, 478, 30]
/** So high is a Tower with somebody in it, at most. */
const ABOVE = 90
/** Along the line of sight, in units of depth, and over the highest land. */
const [STRIDE, SKY] = [128, 1500]
/** Over the ground: a place on it or a person, who stands on a Tower, and the walls and the roof of a house. */
const [KNEE, ON_TOWER] = [60, 450]
const HOUSE = [120, 300]
/** Where the pointer looks for an enemy, as parts of the box around him. */
const PARTS = [0.5, 0.2, 0.8].flatMap(down =>
  [0.5, 0.2, 0.8].map(across => [across, down] as const)
)
/** Room for people that no hut makes larger. */
const MOST_PEOPLE = 200
const CORNERS = 128
/** Bits of `level_flags_2`: the small map keeps enemies to itself. */
const [HIDES_PEOPLE, HIDES_HOUSES] = [0x100, 0x200]

const nameOf = <Name extends string>(all: Record<Name, number>, model: number) =>
  (Object.keys(all) as Name[]).find(name => all[name] === model)
const homeOf = ({ start_x: x, start_y: y }: Records['tribe']): Place => Object.freeze({ x, y })
const houseOf = (model: number) => (model <= LARGE_HUT ? 'hut' : nameOf(HOUSES, model))
/** Names whose bit is set. */
const inMask = <Name extends string>(all: Record<Name, number>, mask: number) =>
  (Object.keys(all) as Name[]).filter(name => mask & (1 << all[name]))

/** What changes in `Seen` from one picture to the next. */
interface Picture {
  at: number
  what: Omit<Seen, 'now' | 'camera'>
}

export class Eyes {
  readonly world: World
  /** For the hand, which follows what it does. */
  readonly seen: Seen & { now: number }
  /** For the mind, later by the time in which he reacts. */
  readonly told: Seen & { now: number }
  /** Pictures that he has not thought about yet. */
  private coming: Picture[] = []
  private readonly reacts: number
  private readonly game: Game
  private readonly eye: Eye
  private readonly people = new Map<number, Someone>()
  private readonly things = new Map<number, Thing>()
  private readonly dots: Dot[] = []
  private readonly panel: Panel
  /** Enemies who were found under the pointer, and when. */
  private readonly sure = new Map<number, number>()
  private readonly at
  private readonly shows
  private next = 0

  constructor(game: Game, eye: Eye, seat: number, chance: () => number, reacts: number) {
    this.game = game
    this.reacts = reacts
    this.eye = eye
    this.at = offsets(game, 'object')
    this.shows = game.engine.occupant('shows_on_minimap')
    const { state } = game
    const allies = game.engine.bytes[state.alliances + seat]!
    const cell = game.sizeOf('cell')
    const { buildings, spells } = this.profile(seat)
    // The eyes use it too, so nobody else may change it. `heights` nothing can protect, and only the mind reads them
    this.world = Object.freeze({
      me: seat,
      home: homeOf(game.tribe(seat)),
      others: Object.freeze(
        [0, 1, 2, 3]
          .filter(tribe => tribe !== seat && game.tribe(tribe).people_count)
          .map(tribe =>
            Object.freeze({
              tribe,
              friend: (allies & (1 << tribe)) !== 0,
              home: homeOf(game.tribe(tribe)),
            })
          )
      ),
      heights: Int16Array.from(
        { length: CORNERS * CORNERS },
        (_, i) => game.view('cell', state.cells + i * cell).height
      ),
      leadsHome: wayHome(game, seat),
      houses: inMask(HOUSES, buildings),
      spells: inMask(SPELLS, spells),
      chance,
    })
    const panel: Panel = {
      people: 0,
      room: 0,
      kinds: {},
      shots: {},
      shotsAt: -1e9,
      idle: { at: -1e9, braves: 0, housed: 0, soldiers: {} },
    }
    this.panel = panel
    const { people, things, dots } = this
    const camera = () => this.camera
    const now = () => ({
      now: 0,
      get camera() {
        return camera()
      },
    })
    this.seen = Object.assign(now(), { people, things, dots, panel })
    this.told = Object.assign(now(), this.picture().what)
  }

  get camera(): Place {
    const { camera_x, camera_y } = this.game.player
    return { x: camera_x & 0xffff, y: camera_y & 0xffff }
  }

  /** The next picture, if it is due. Says whether the mind now knows of a new one. */
  see(now: number): boolean {
    const { coming, reacts } = this
    this.seen.now = this.told.now = now
    if (now >= this.next) {
      this.next = now + EACH
      this.readMap()
      this.readPanel()
      this.look()
      coming.push(this.picture())
    }
    if (!coming[0] || now < coming[0].at + reacts) return false
    Object.assign(this.told, coming.shift()!.what)
    return true
  }
  /** The hand has looked at this picture for as long as it takes, so the mind knows it now, and no older one. */
  tell({ at, what }: Picture): void {
    this.coming = this.coming.filter(one => one.at > at)
    Object.assign(this.told, what)
  }
  picture(): Picture {
    const { people, things, dots, panel, seen } = this
    const what = {
      people: new Map(people),
      things: new Map(things),
      dots: [...dots],
      panel: structuredClone(panel),
    }
    return { at: seen.now, what }
  }

  /** A button of the panel, if he sees it now. */
  button(call: string, key?: number): Records['button'] | undefined {
    const { game } = this
    const { address } = game.engine.description.functions[call]!
    return game
      .list('buttons', 'button')
      .find(
        one =>
          one.alive &&
          one.visible &&
          one.on_left === address &&
          (key === undefined || one.key === key)
      )
  }

  /** Numbers of the tab Followers. Only the hand may ask, when it has opened the tab for it. */
  countIdle(): void {
    const { game, panel, seen, world } = this
    let [braves, housed] = [0, 0]
    const soldiers: Panel['idle']['soldiers'] = {}
    game.each(({ tribe, model, address }) => {
      const kind = MODELS[model - 1]
      if (tribe !== world.me || !kind || kind === 'shaman') return
      const row = game.engine.call('classify_follower_task', address)
      if (kind !== 'brave') soldiers[kind] = (soldiers[kind] ?? 0) + Number(row === IDLE)
      else if (row === IDLE) braves++
      else if (row === HOUSED) housed++
    }, PERSON)
    panel.idle = { at: seen.now, braves, housed, soldiers }
  }
  /** As he has last seen it. Undefined: it is gone, as far as he knows. */
  latest(id: number): Someone | Thing | undefined {
    return this.people.get(id) ?? this.things.get(id)
  }

  /** Everything in the picture that he has not seen before stands in his memory now, and what is gone does not. */
  look(): void {
    const { game, eye, people, things, seen, world } = this
    if (game.globals.draw_mode === GLOBE) return
    eye.look(1)
    const here = new Set<number>()
    /** By the number of their Tower. */
    const guards = new Map<number, NonNullable<Thing['guard']>>()
    const { count, id, frame } = eye.things
    for (let i = 0; i < count; i++) {
      const one = game.object(id[i]!)
      if (!one) continue
      const { class: kind } = one
      if (kind === PERSON) {
        const [x, y, width, height] = frame.subarray(FRAME * i, FRAME * i + 4) as unknown as Four
        // Without a size he is in a house
        if (!width || !isIn({ x: x + width / 2, y: y + height / 2 })) continue
        const tower = this.towerOf(one)
        // His height is that of the ground. A hill can hide the foot of the Tower and not him
        const over = tower ? ON_TOWER : KNEE
        if (!this.isOpen(one, [over], [x, y, x + width, y + height])) continue
        const someone = this.someone(one, tower > 0)
        people.set(one.id, someone)
        if (tower) guards.set(tower, { id: one.id, model: someone.model })
      } else {
        const thing = this.thing(one)
        const at = thing && eye.spot(one)
        if (!at || !isIn(at)) continue
        const isSure = one.tribe < 0 || one.tribe === world.me || this.sure.has(one.id)
        if (!this.isOpen(one, HOUSE, isSure ? undefined : eye.box(one))) continue
        // Who stands on a Tower at the edge of the picture can be outside of it
        const guard = isIn(at, ABOVE) ? undefined : things.get(one.id)?.guard
        things.set(one.id, guard ? { ...thing, guard } : thing)
      }
      here.add(one.id)
    }
    for (const [tower, guard] of guards)
      if (here.has(tower)) things.set(tower, { ...things.get(tower)!, guard })
    // Plans are painted on the ground
    game.each(plan => {
      const at = eye.spot(plan)
      if (!at || !isIn(at) || this.isBehindLand(plan)) return
      const { building_model } = game.view('building_plan', plan.address)
      things.set(plan.id, { ...this.known(plan), what: 'plan', house: houseOf(building_model)! })
      here.add(plan.id)
    }, PLAN)
    for (const memory of [people, things])
      for (const [number, one] of memory)
        if (!here.has(number) && this.isGone(one)) memory.delete(number)
    for (const [number, at] of this.sure) if (seen.now - at > SURE) this.sure.delete(number)
  }

  /** His place is in the picture, and he is not. */
  private isGone(one: Someone | Thing): boolean {
    const at = this.eye.spot(one)
    if (at && isIn(at, EDGE) && !this.isBehindLand(one)) return true
    return 'model' in one && this.seen.now - one.at > FORGETS
  }

  private known({ id, x, y, tribe }: Records['object']): Known {
    return { id, x, y, tribe, at: this.seen.now }
  }

  private someone(one: Records['object'], isInTower: boolean): Someone {
    const known = this.known(one)
    const other = isInTower ? 'stands' : 'walks'
    const does = one.flags4 & FLIES ? 'flies' : (DOES[one.state] ?? other)
    // The colour that he wears, and then he looks like a Brave
    if (one.model !== SPY || one.tribe === this.world.me)
      return { ...known, model: MODELS[one.model - 1]!, does }
    const tribe = this.game.engine.call('shown_tribe', one.address)
    return { ...known, tribe, model: 'brave', does }
  }

  /** The number of the Tower in which he stands, or 0. */
  private towerOf({ class: kind, address, x, y }: Records['object']): number {
    const { game } = this
    if (kind !== PERSON || !game.engine.call('person_in_completed_tower', address)) return 0
    const cell = game.state.cells + ((y >> 9) * CORNERS + (x >> 9)) * game.sizeOf('cell')
    return game.view('cell', cell).building & 0x3ff
  }

  private thing(one: Records['object']): Thing | undefined {
    const { class: kind, model, state } = one
    if (kind === SHOT) return { ...this.known(one), what: 'shot' }
    if (kind !== BUILDING) {
      const what = NATURE[`${kind} ${model}`]
      return what && { ...this.known(one), what }
    }
    const house = houseOf(model)
    // A Vault or a prison
    if (!house) return undefined
    const { building_flags } = this.game.view('building', one.address)
    const broken = building_flags & WAS_WHOLE ? 'broken' : 'rises'
    const shown = state === WHOLE ? 'whole' : state === BURNS ? 'burns' : broken
    return { ...this.known(one), what: 'house', house, state: shown }
  }

  /**
   * An enemy counts only where nothing hides him: the pointer has to find him. That is slow, so not each time. Own
   * people and Wildmen always count, for the small map shows all of them.
   */
  private isOpen(one: Records['object'], heights: number[], box: Box | undefined): boolean {
    const { world, sure, seen, eye } = this
    if (one.tribe < 0 || one.tribe === world.me) return true
    if (one.flags4 & INVISIBLE) return false
    if (heights.every(more => this.isBehindLand(one, one.height + more))) return false
    if (sure.has(one.id)) return true
    const tower = this.towerOf(one)
    const isFound = PARTS.some(([across, down]) => {
      if (!box) return false
      const x = Math.round(box[0] + (box[2] - box[0]) * across)
      const y = Math.round(box[1] + (box[3] - box[1]) * down)
      if (!isIn({ x, y })) return false
      const { person, thing } = eye.under(x, y)
      const found = person ?? thing
      // It never finds who stands on a Tower. There it finds the Tower, or the ground behind him
      return found === one.id || (tower > 0 && (found === tower || found === undefined))
    })
    if (isFound) sure.set(one.id, seen.now)
    return isFound
  }

  private heightAt({ x, y }: Place): number {
    return this.eye.ground.heightAt(x & 0xffff, y & 0xffff)
  }

  /** Follows the line of sight from there to the eye. */
  private isBehindLand({ x, y }: Place, height = this.heightAt({ x, y }) + KNEE): boolean {
    const { view } = this.eye
    if (!view.locate(x, y, height)) return true
    const { depth, x: atX, y: atY } = view.found
    view.aim(atX, atY)
    const { reached } = view
    for (let near = depth - STRIDE; ; near -= STRIDE) {
      view.reach(near)
      if (reached[2]! > SKY || near < -view.back.value) return false
      if (reached[2]! < this.heightAt({ x: Math.floor(reached[0]!), y: Math.floor(reached[1]!) }))
        return true
    }
  }

  /** By the rules of app/picture/dots.ts: of enemies mostly those near own houses and towers. */
  private readMap(): void {
    const { at, dots, game, shows } = this
    const { data, bytes } = game.engine
    dots.length = 0
    /** All who are on the same pixel are one dot. */
    const pixels = new Set<string>()
    const { level_flags_2: options } = game.globals
    let object = game.globals.objects_active
    for (; object; object = data.getUint32(object + at.next, true)) {
      const kind = bytes[object + at.class]!
      if (kind !== PERSON && kind !== BUILDING && kind !== GENERAL && kind !== HELPER) continue
      const model = bytes[object + at.model]!
      const tribe = data.getInt8(object + at.tribe)
      let what: Dot['what'] = kind === PERSON ? 'people' : 'house'
      if (kind === GENERAL || kind === HELPER) {
        if (model !== (kind === GENERAL ? GIFT : FIGHT)) continue
        what = kind === GENERAL ? 'gift' : 'fight'
      } else if (tribe >= 0) {
        if (kind === PERSON && data.getUint32(object + at.flags4, true) & AWAY) continue
        const hides = options & (kind === PERSON ? HIDES_PEOPLE : HIDES_HOUSES)
        if (hides && !shows(object)) continue
        if (kind === PERSON && model === SHAMAN) what = 'shaman'
      }
      const [column, row] = [at.x, at.y].map(from =>
        Math.floor(data.getUint16(object + from, true) / PIXEL)
      ) as [number, number]
      const pixel = `${what} ${tribe} ${column} ${row}`
      if (pixels.has(pixel)) continue
      pixels.add(pixel)
      dots.push({ what, tribe, x: (column + 0.5) * PIXEL, y: (row + 0.5) * PIXEL })
    }
  }

  private profile(seat: number) {
    const { game } = this
    return game.view('tribe_profile', game.state.profiles + seat * game.sizeOf('tribe_profile'))
  }

  /** The shots show only in their tab. */
  readShots(): void {
    const { game, panel, seen, world } = this
    if (!this.button('click_spell_button')) return
    const { spell_stock } = this.profile(world.me)
    for (const spell of world.spells)
      panel.shots[spell] = game.engine.bytes[spell_stock + SPELLS[spell]]! & 15
    panel.shotsAt = seen.now
  }
  private readPanel(): void {
    const { game, panel, world } = this
    const { data } = game.engine
    const tribe = game.tribe(world.me)
    panel.people = tribe.people_count
    const huts = game.list('building_types', 'building_type', LARGE_HUT + 1)
    const rooms = huts.map(
      ({ population }, i) =>
        i && population * data.getUint16(tribe.completed_buildings_by_model + 2 * i, true)
    )
    const room = rooms.reduce((sum, one) => sum + one, tribe.base_housing)
    panel.room = Math.min(room, MOST_PEOPLE)
    MODELS.forEach((model, i) => {
      if (i + 1 !== WILD && i + 1 !== ANGEL)
        panel.kinds[model] = data.getUint16(tribe.people_by_model + 2 * (i + 1), true)
    })
    this.readShots()
    const her = tribe.shaman && game.view('person', tribe.shaman)
    if (her) panel.shaman = { life: her.life / her.max_life }
    else delete panel.shaman
  }
}

type Four = [x: number, y: number, width: number, height: number]
const isIn = ({ x, y }: Place, edge = 0) =>
  x > LEFT + edge && x < RIGHT - edge && y > TOP + edge && y < BOTTOM - edge
