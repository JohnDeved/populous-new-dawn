/** Thousands of people, to see how the game takes them. */
import { type Game, MOST_OBJECTS } from '../../bridge/game.ts'
import type { Part } from '../parts.ts'

/** Units of a cell, and cells along each side of the map. */
const [CELL, MAP] = [512, 128]
/** `object.class` of people, and models of them. */
const PERSON = 1
const [BRAVE, WARRIOR, FIREWARRIOR] = [2, 3, 6]
/** No Preachers: whom they preach to sits down and does not fight. */
const FIGHTERS = [BRAVE, WARRIOR, WARRIOR, FIREWARRIOR]
/** So many stand on a cell, in a row and in rows. */
const [ACROSS, DOWN] = [3, 2]
/** Bytes of a cell and of a category of land, their places, and the bit of a category that is all land. */
const [CELL_SIZE, CATEGORY, CATEGORY_SIZE, ALL_LAND] = [16, 12, 14, 1]
/** The mission with the widest fields, for `&crowd` without a mission. */
export const WIDEST = 16
/** Turns until a mission has shown its people. */
const OPENS = 6
/** Units of height that the corners of level ground differ by at most. */
const LEVEL = 60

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

/**
 * So many people of all kinds that fight, of two tribes in turns, on the land around a place. Returns how many there
 * was room for.
 */
export function crowd(
  hand: Hand,
  many: number,
  atX: number,
  atY: number,
  tribes: readonly [number, number] = [0, 1]
): number {
  let made = 0
  for (let ring = 0; ring < MAP / 2; ring++)
    for (let i = 0; i < (2 * ring + 1) ** 2; i++) {
      const [right, down] = [(i % (2 * ring + 1)) - ring, Math.floor(i / (2 * ring + 1)) - ring]
      // Only the outer cells: those within were in the rings before
      if (Math.max(Math.abs(right), Math.abs(down)) !== ring) continue
      const [column, row] = [Math.floor(atX) + right, Math.floor(atY) + down]
      if (!hand.isLand(column, row)) continue
      for (let one = 0; one < ACROSS * DOWN; one++) {
        if (made === many) return made
        const x = column + ((one % ACROSS) + 0.5) / ACROSS
        const y = row + (Math.floor(one / ACROSS) + 0.5) / DOWN
        const model = FIGHTERS[(one + column + row) & 3]!
        if (!hand.create(model, tribes[(column + row) & 1]!, x, y)) return made
        made++
      }
    }
  return made
}

/** `&crowd=4000` in the address: each mission begins with a battle of so many more people, on its widest field. */
export function createCrowd(game: Game, many: number): Part {
  const hand = new Hand(game)
  game.crowd = true
  let waits = false
  let field: readonly [number, number] | undefined
  return {
    // Not in a match, a demo or a loaded game, nor again in a mission that goes on
    mission() {
      waits = game.objects === MOST_OBJECTS && game.state.turn === 0
      field = undefined
    },
    turn() {
      const { player, state, globals } = game
      // The mission puts the camera to its people once more in its first turns
      if (field && state.turn < OPENS) {
        hand.point(...field)
        game.engine.call('request_camera_focus', hand.place, player.camera_angle, 1)
      }
      if (!waits) return
      waits = false
      const own = globals.player_tribe
      const other = (own + 1) % Math.max(state.tribe_count, 2)
      const [x, y] = widestField(hand, Math.min(Math.ceil(Math.sqrt(many / (ACROSS * DOWN))), MAP))
      field = [x, y]
      crowd(hand, many, x, y, [own, other])
    },
  }
}
