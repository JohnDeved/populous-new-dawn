/** Thousands of people, to see how the game takes them. */
import { type Game, offsets } from '../../bridge/game.ts'
import type { Part } from '../parts.ts'

/** Units of a cell, and cells along each side of the map. */
const [CELL, MAP] = [512, 128]
/** `object.class` of people, and models of them. */
const PERSON = 1
const [BRAVE, WARRIOR, FIREWARRIOR] = [2, 3, 6]
/** No Preachers: whom they preach to sits down and does not fight. */
const FIGHTERS = [BRAVE, WARRIOR, WARRIOR, FIREWARRIOR]
const KINDS = [BRAVE, WARRIOR, FIREWARRIOR]
/** So many stand on a cell, in a row and in rows. */
const [ACROSS, DOWN] = [3, 2]
/** Bytes of a cell, the place of its category of land there, bytes of a category, and its bit for "all land". */
const [CELL_SIZE, CATEGORY, CATEGORY_SIZE, ALL_LAND] = [16, 12, 14, 1]
/** Place of the first object in a cell. */
const FIRST_OBJECT = 6
/** The mission with the widest fields, for `&crowd` without a mission. */
export const WIDEST = 16
/** Turns until a mission has shown its people. */
const OPENS = 6
/** Units of height that the corners of level ground differ by at most. */
const LEVEL = 60
/** In each turn no more come than this part of all, for each tribe. Else a wave of them would come after a wave of deaths. */
const COMES = 200
/** So many places among the objects stay free for new fights, shots and those who fall. */
const FOR_FIGHTS = 1500
/** Of so many places he takes the best. Each is so many cells farther than the last one, a prime number. */
const [CHOICES, SPREADS] = [6, 7919]
/** `object.class` and `object.model` of who has fallen, and his `substate` while he lies there and when he is gone. */
const [HELPER, BODY, LIES, GONE] = [10, 12, 1, 4]
/** Turns that he still lies there at the most. */
const LYING = 24
/** Of more people than that only a part has a soul that rises. Else they would fill the whole sky. */
const SOULS = 2000
/** Bit of `object.flags2`: the first turn of a new `substate`. */
const BEGINS = 0x40000000
/** So many objects are looked at in a turn, and all of them in so many turns. */
const [LOOKS_AT, ROUND] = [4096, 6]
const SHAMAN = 7

/** A cell of the map. */
type Place = readonly [column: number, row: number]
/** Numbers of the two that fight. */
type Tribes = readonly [number, number]

/** Puts things into the world. All places are cells of the map, with fractions. */
export class Hand {
  readonly game: Game
  /** Memory of the engine for a place on the map. */
  readonly place: number

  constructor(game: Game) {
    this.game = game
    this.place = game.engine.allocate(8)
  }

  /** Makes a person. False if there is no room for one more. */
  create(model: number, tribe: number, x: number, y: number): boolean {
    this.point(x, y)
    return this.game.engine.call('create_object', PERSON, model, tribe, this.place) !== 0
  }

  /** The effects of a spell, without a Shaman. */
  cast(spell: number, x: number, y: number): void {
    const { place } = this
    this.point(x, y)
    this.game.engine.call('create_spell_effects', spell, 1, place, place, place)
  }

  /** Writes a place into the memory of the engine, on the ground. */
  point(x: number, y: number): void {
    const { place } = this
    const { engine } = this.game
    engine.data.setUint16(place, x * CELL, true)
    engine.data.setUint16(place + 2, y * CELL, true)
    const height = engine.call('calc_point_height', (x * CELL) & 0xffff, (y * CELL) & 0xffff)
    engine.data.setUint16(place + 4, height, true)
  }

  isLand(column: number, row: number): boolean {
    const { engine, state } = this.game
    const cell = state.cells + CELL_SIZE * ((row & (MAP - 1)) * MAP + (column & (MAP - 1)))
    const category = engine.bytes[cell + CATEGORY]! & 15
    const at = engine.address('terrain_categories') + CATEGORY_SIZE * category
    return (engine.bytes[at]! & ALL_LAND) !== 0
  }
}

/**
 * The middle of the widest field of the map, where a square of so many cells has the most land, and the most of it
 * level. A battle is best to see there.
 */
export function widestField(hand: Hand, across: number): readonly [number, number] {
  const { engine } = hand.game
  const all = Array.from({ length: MAP * MAP }, (_, at) => at)
  const heights = all.map(at =>
    engine.call('calc_point_height', (at % MAP) * CELL, Math.floor(at / MAP) * CELL)
  )
  /** The sum of `across` cells in a row, for each place, round the world. */
  const sums = (values: readonly number[], step: number, size: number) =>
    values.map((_, at) => {
      let sum = 0
      const line = Math.floor(at / step) % size
      for (let i = 0; i < across; i++) {
        const other = (line + i - (across >> 1) + size) % size
        sum += values[at + (other - line) * step]!
      }
      return sum
    })
  const worth = all.map(at => {
    const [x, y] = [at % MAP, Math.floor(at / MAP)]
    if (!hand.isLand(x, y)) return 0
    const [right, down] = [(x + 1) % MAP, ((y + 1) % MAP) * MAP]
    const corners = [at, y * MAP + right, down + x, down + right].map(corner => heights[corner]!)
    return Math.max(...corners) - Math.min(...corners) < LEVEL ? 2 : 1
  })
  const best = sums(sums(worth, 1, MAP), MAP, MAP)
  const at = best.indexOf(Math.max(...best))
  return [at % MAP, Math.floor(at / MAP)]
}

/** The cells of land around a place, the nearest first. */
function* landAround(hand: Hand, atX: number, atY: number): Generator<Place> {
  for (let ring = 0; ring < MAP / 2; ring++)
    for (let i = 0; i < (2 * ring + 1) ** 2; i++) {
      const [right, down] = [(i % (2 * ring + 1)) - ring, Math.floor(i / (2 * ring + 1)) - ring]
      // Only the outer cells: those within were in the rings before
      if (Math.max(Math.abs(right), Math.abs(down)) !== ring) continue
      const [column, row] = [Math.floor(atX) + right, Math.floor(atY) + down]
      if (hand.isLand(column, row)) yield [column, row]
    }
}

/** One of those who stand in a cell. Each has his own place there. */
function createFighter(
  hand: Hand,
  cell: Place,
  one: number,
  model: number,
  tribe: number
): boolean {
  const x = cell[0] + ((one % ACROSS) + 0.5) / ACROSS
  const y = cell[1] + (Math.floor(one / ACROSS) + 0.5) / DOWN
  return hand.create(model, tribe, x, y)
}

/**
 * So many people of all kinds that fight, of two tribes in turns, on the land around a place. Returns how many there
 * was room for.
 */
export function crowd(
  hand: Hand,
  many: number,
  atX: number,
  atY: number,
  tribes: Tribes = [0, 1]
): number {
  let made = 0
  for (const cell of landAround(hand, atX, atY)) {
    const odd = cell[0] + cell[1]
    for (let one = 0; one < ACROSS * DOWN; one++) {
      const model = FIGHTERS[(one + odd) & 3]!
      if (made === many || !createFighter(hand, cell, one, model, tribes[odd & 1]!)) return made
      made++
    }
  }
  return made
}

/** A battle that goes on: for those who fall others come, as long as there is room for their fights. */
export class Battle {
  private readonly hand: Hand
  private readonly many: number
  private readonly tribes: Tribes
  /** Where it began. */
  private readonly field: Place[] = []
  /** So many each tribe had before, people of the mission. */
  private readonly usual: Map<number, number>
  /** Counts the places that those who come have looked at, and themselves. */
  private looked = 0
  private came = 0
  /** The first object that is looked at in the next turn, see `clear`. */
  private from = 1
  private readonly object
  private readonly body

  constructor(hand: Hand, many: number, x: number, y: number, tribes: Tribes) {
    this.hand = hand
    this.many = many
    this.tribes = tribes
    this.object = offsets(hand.game, 'object')
    this.body = offsets(hand.game, 'body')
    this.usual = new Map(tribes.map(tribe => [tribe, 0]))
    hand.game.each(({ tribe }) => {
      const before = this.usual.get(tribe)
      if (before !== undefined) this.usual.set(tribe, before + 1)
    }, PERSON)
    crowd(hand, many, x, y, tribes)
    let left = Math.ceil(many / (ACROSS * DOWN))
    for (const cell of landAround(hand, x, y)) {
      if (!left--) break
      this.field.push(cell)
    }
  }

  /** Once in a turn. */
  goOn(): void {
    this.clear()
    const { hand, many, tribes } = this
    const { game } = hand
    const countOf = (tribe: number) => game.tribe(tribe).people_count
    // The weaker one first, if there is no room for all
    for (const tribe of tribes.toSorted((a, b) => countOf(a) - countOf(b))) {
      const model = this.missing(tribe)
      const left = this.usual.get(tribe)! + many / 2 - countOf(tribe)
      for (let i = Math.min(left, many / COMES); i > 0; i--) {
        if (game.globals.object_count > game.objects - FOR_FIGHTS) return
        createFighter(hand, this.placeAmong(tribe), this.came++ % (ACROSS * DOWN), model, tribe)
      }
    }
  }

  /**
   * He comes where the others stand. At his own people the two armies would drift apart: then there are only two large
   * groups in the end, and nobody in them meets an enemy.
   */
  private placeAmong(tribe: number): Place {
    const { field } = this
    let [best, most] = [field[0]!, -Infinity]
    for (let i = 0; i < CHOICES; i++) {
      const place = field[(this.looked++ * SPREADS) % field.length]!
      const more = this.enemiesAt(place, tribe)
      if (more > most) [best, most] = [place, more]
    }
    return best
  }

  /** So many more people of other tribes than of this one stand in a cell. */
  private enemiesAt([column, row]: Place, tribe: number): number {
    const { object } = this
    const { engine, globals, state } = this.hand.game
    const { bytes, data } = engine
    const cell = state.cells + CELL_SIZE * ((row & (MAP - 1)) * MAP + (column & (MAP - 1)))
    let more = 0
    for (let id = data.getUint16(cell + FIRST_OBJECT, true); id;) {
      const address = data.getUint32(globals.object_by_id + 4 * id, true)
      if (bytes[address + object.class] === PERSON)
        more += bytes[address + object.tribe] === tribe ? -1 : 1
      id = data.getUint16(address + object.cell_next, true)
    }
    return more
  }

  /** The kind of whom the most are missing. Firewarriors fall least, and would be all who are left in the end. */
  private missing(tribe: number): number {
    const { hand, many } = this
    const { data } = hand.game.engine
    const counts = hand.game.tribe(tribe).people_by_model
    let [most, kind] = [-Infinity, BRAVE]
    for (const model of KINDS) {
      const wanted = (many / 2) * (FIGHTERS.filter(one => one === model).length / FIGHTERS.length)
      const left = wanted - data.getUint16(counts + 2 * model, true)
      if (left > most) [most, kind] = [left, model]
    }
    return kind
  }

  /**
   * Who has fallen keeps his place among the objects for 40 seconds, most of them unseen. Thousands of them would leave
   * none for others. So here they go sooner. Each turn looks at a part of all objects.
   */
  private clear(): void {
    const { object, body } = this
    const { game } = this.hand
    const { bytes, data } = game.engine
    const table = game.globals.object_by_id
    const end = Math.min(this.from + LOOKS_AT, game.objects)
    const every = Math.ceil(this.many / SOULS)
    for (let id = this.from; id < end; id++) {
      const address = data.getUint32(table + 4 * id, true)
      if (bytes[address + object.class] !== HELPER || bytes[address + object.model] !== BODY)
        continue
      // A Shaman comes back from there
      if (bytes[address + body.new_model] === SHAMAN) continue
      const flags = data.getUint32(address + object.flags2, true)
      // It still has the turns of what it did before
      if (flags & BEGINS) continue
      const state = bytes[address + object.substate]
      const left = data.getInt16(address + body.turns_left, true)
      const most = state === LIES ? LYING : state === GONE ? 1 : Infinity
      if (left > most) data.setInt16(address + body.turns_left, most, true)
      else if (state === LIES && left <= ROUND && id % every) {
        bytes[address + object.substate] = GONE
        data.setUint32(address + object.flags2, flags | BEGINS, true)
      }
    }
    this.from = end < game.objects ? end : 1
  }
}

/** `&crowd=4000` in the address: each mission begins with a battle of so many more people on its widest field. */
export function createCrowd(game: Game, many: number): Part {
  const hand = new Hand(game)
  game.crowd = true
  let waits = false
  let field: readonly [number, number] | undefined
  let battle: Battle | undefined
  return {
    // Not in a match, a demo or a loaded game, nor again in a mission that goes on
    mission() {
      waits = game.isCrowd && game.state.turn === 0
      if (waits || !game.isCrowd) field = battle = undefined
    },
    turn() {
      const { player, state, globals } = game
      // The mission puts the camera to its people once more in its first turns
      if (field && state.turn < OPENS) {
        hand.point(...field)
        game.engine.call('request_camera_focus', hand.place, player.camera_angle, 1)
      }
      if (!waits) return battle?.goOn()
      waits = false
      const own = globals.player_tribe
      const other = (own + 1) % Math.max(state.tribe_count, 2)
      const [x, y] = widestField(hand, Math.min(Math.ceil(Math.sqrt(many / (ACROSS * DOWN))), MAP))
      field = [x, y]
      battle = new Battle(hand, many, x, y, [own, other])
    },
  }
}
