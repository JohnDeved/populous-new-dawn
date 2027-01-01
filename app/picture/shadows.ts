/**
 * What lies on the land: shadows of things in the air, swamps, and the ring that shows how far a
 * spell reaches.
 */
import { offsets } from '../../bridge/game.ts'
import type { Moment, Part } from '../parts.ts'
import { type Banks, EFFECTS } from './banks.ts'
import { DEBRIS, EFFECT, MODEL, PERSON, SWAMP, type Things, TORNADO } from './objects.ts'
import type { Ground } from './ground.ts'
import { Size } from './size.ts'
import { GHOST } from './finished.ts'
import { LIES, SHINES, STANDS } from './sorted.ts'
import type { Stage } from './stage.ts'
import { bucketOf, REACH, STEP, type View } from './view.ts'
import { SPELL_IN_HAND } from '../../bridge/situation.ts'

/** Depth of a shadow and of everything else here becomes a bucket with these. */
const [SHADOW_BIAS, BIAS] = [-192, -300]
/** Pictures: shadow of a thing, of a model, and of a light of the ring. */
const [SHADOW, LARGE_SHADOW, SMALL_SHADOW] = [22, 71, 70]
/** A shadow reaches so far below its place. */
const BELOW = 2
/** `object.render_flags`: throws a shadow. */
const HAS_SHADOW = 0x8000
/** `object.sprite` of an effect that shows nothing. */
const NOTHING = 0x650

/** Bubbles stand a little below the ground, one in each cell around the middle: x and y of it. */
const BUBBLES = [-1, 1, 0, 1, 1, 1, 1, 0, 1, -1, 0, -1, -1, -1, -1, 0, 0, 0]
const SUNK = 32
/** First picture of the bubbles and of the plants, and how many. */
const [BUBBLE, BUBBLE_PICTURES, PLANT, PLANT_PICTURES] = [1574, 10, 537, 12]
const PLANTS = 5
/** Byte of a swamp: one of four ways to place the plants. */
const VARIANT = 0x72
/** Nothing grows on lava and in the sea: `cell.cliff` and the bit of a category. */
const [LAVA, ALL_SEA] = [128, 2]

/** Lights of the ring, the angle between them, and how far they turn in a tick. */
const [LIGHTS, APART, TURN] = [85, 24, 8]
const [LIGHT, LIGHT_PICTURES] = [1466, 12]
/** Bit of a spell without a ring. */
const NO_RING = 0x80
/** The ring is queued after all cells, so land in the same bucket covers it. */
const AFTER_ALL = (2 * REACH + 2) * (2 * REACH + 1) - 1

/** What is needed to list them, without a graphics card. */
export type Lying = Pick<
  Stage,
  'game' | 'banks' | 'view' | 'exact' | 'looks' | 'things' | 'sorted' | 'ground'
>

export class Shadows {
  private readonly stage: Lying
  private readonly banks: Banks
  private readonly view: View
  private readonly things: Things
  private readonly ground: Ground
  private readonly at
  private readonly cell
  private readonly size: Size
  private moment!: Moment
  /** The place that `stand` has found last. In an array, because fractions in fields are garbage. */
  private readonly place = new Float64Array(2)
  /** Angle of the first light of the ring. */
  private angle = 0

  constructor(stage: Lying) {
    this.stage = stage
    this.banks = stage.banks
    this.view = stage.view
    this.things = stage.things
    this.ground = stage.ground
    this.at = offsets(stage.game, 'object')
    this.cell = offsets(stage.game, 'cell')
    this.size = new Size(stage, true)
  }

  mission(): void {
    this.angle = this.stage.game.globals.render_counter_halo + TURN
  }

  tick(): void {
    this.angle += TURN
  }

  draw(moment: Moment): void {
    const { things, at } = this
    const { engine } = this.stage.game
    if (moment.camera.globe) return
    this.moment = moment
    this.size.look(moment)
    for (let i = 0; i < things.count; i++) {
      const kind = things.kind[i]!
      const address = things.address[i]!
      if (kind === SWAMP) this.drawSwamp(address, things.cell[i]!)
      else if (engine.data.getUint16(address + at.render_flags, true) & HAS_SHADOW) {
        if (kind === EFFECT && engine.data.getUint16(address + at.sprite, true) === NOTHING)
          continue
        if (kind === MODEL) this.shadow(i, LARGE_SHADOW, STEP.model)
        else if (kind === DEBRIS) this.shadow(i, SHADOW, STEP.model)
        else if (kind === EFFECT || kind === PERSON || kind === TORNADO)
          this.shadow(i, SHADOW, STEP.sprite)
      }
    }
    this.drawRing()
  }

  /** The shadow of a thing on the ground below it (0046f850). */
  private shadow(i: number, picture: number, step: number): void {
    const { things } = this
    // The sun of 2D-HD makes them
    if (this.stage.sorted.lit) return
    things.locate(things.id[i]!, this.moment.turnPart, this.stage.exact)
    const { shownX: x, shownY: y } = things
    if (this.stand(x, y, 0, SHADOW_BIAS, things.cell[i]!, step, i)) this.dark(picture)
  }

  /** Nine bubbles and five plants (0046f290). */
  private drawSwamp(address: number, cell: number): void {
    const { at } = this
    const { engine, globals } = this.stage.game
    const { data } = engine
    const x = data.getUint16(address + at.x, true)
    const y = data.getUint16(address + at.y, true)
    for (let i = 0; i < BUBBLES.length / 2; i++) {
      const column = (x >> 9) + BUBBLES[2 * i]!
      const row = (y >> 9) + BUBBLES[2 * i + 1]!
      if (!this.grows(column, row)) continue
      if (!this.stand(column * 512 + 256, row * 512 + 256, -SUNK, BIAS, cell, STEP.sprite)) continue
      this.stage.sorted.kind = LIES
      this.picture(BUBBLE + ((globals.frame_counter + i) % BUBBLE_PICTURES), true)
    }
    const variant = data.getInt8(address + VARIANT)
    const id = data.getUint16(address + at.id, true)
    const offset = engine.address('swamp_plant_offsets') + variant * PLANTS * 4
    for (let i = 0; i < PLANTS; i++) {
      const plantX = x + data.getInt16(offset + 4 * i, true)
      const plantY = y + data.getInt16(offset + 4 * i + 2, true)
      if (!this.grows(plantX >> 9, plantY >> 9)) continue
      if (!this.stand(plantX, plantY, 0, BIAS, cell, STEP.sprite)) continue
      this.stage.sorted.kind = STANDS
      this.picture(PLANT + ((id + i * variant) % PLANT_PICTURES), false)
    }
  }

  private grows(column: number, row: number): boolean {
    const { game } = this.stage
    const { bytes } = game.engine
    const cell = game.state.cells + 16 * ((row & 127) * 128 + (column & 127))
    if (bytes[cell + this.cell.cliff]! >= LAVA) return false
    const category = bytes[cell + this.cell.category]! & 15
    return !(bytes[game.engine.address('terrain_categories') + 14 * category]! & ALL_SEA)
  }

  /** Lights around the Shaman where the reach of a spell ends (00475a70). */
  private drawRing(): void {
    const { things, at, stage } = this
    const { game, exact } = stage
    const { engine, globals } = game
    const tool = globals.pointer_tool
    const spell = tool === SPELL_IN_HAND ? globals.selected_spell : globals.pointed_spell
    const { shaman } = game.player
    if (!spell || !shaman) return
    const type = engine.address('spell_table') + spell * game.sizeOf('spell_type')
    if (game.view('spell_type', type).flags2 & NO_RING) return
    const range = engine.call('spell_range', shaman, globals.player_tribe, spell)
    // The original draws the ring one turn ahead of her
    const id = engine.data.getUint16(shaman + at.id, true)
    things.locate(id, exact ? 1 : this.moment.turnPart, exact)
    const { shownX, shownY } = things
    const start = this.angle - TURN * (1 - this.moment.tickPart)
    for (let i = 0; i < LIGHTS; i++) {
      const angle = ((start + i * APART) * Math.PI) / 1024
      const x = Math.floor(shownX + range * Math.sin(angle))
      const y = Math.floor(shownY + range * Math.cos(angle))
      if (!this.stand(x, y, 0, BIAS, AFTER_ALL, STEP.sprite)) continue
      const { found } = this.view
      const { panel, width, height } = this.moment.screen
      if (found.x < panel || found.x > width || found.y > height) continue
      if (stage.sorted.lit) stage.sorted.kind = SHINES + 2
      else this.dark(SMALL_SHADOW)
      this.picture(LIGHT + ((globals.frame_counter + i) % LIGHT_PICTURES), true, false)
    }
  }

  /** Begin a thing that stands on the ground, or `above` it. False if it is not in the picture. */
  private stand(
    x: number,
    y: number,
    above: number,
    bias: number,
    cell: number,
    step: number,
    order?: number
  ): boolean {
    const { view, moment, stage, size, place } = this
    const { screen } = moment
    if (!view.locate(x, y, this.ground.heightAt(x, y) + above)) return false
    const { found } = view
    const bucket = bucketOf(found.depth, bias)
    size.stand(bucket)
    const { room } = size
    if (found.y < 0 || found.y > screen.height + room) return false
    if (found.x < screen.panel - room || found.x > screen.width + room) return false
    place[0] = size.place(found.x, screen.panel)
    place[1] = size.place(found.y, 0)
    stage.sorted.begin(bucket, cell, step, order)
    stage.sorted.light(LIES, x, y, this.ground.heightAt(x, y) + above)
    return true
  }

  private dark(picture: number): void {
    this.picture(picture, false, true, GHOST, BELOW * this.size.unit)
  }

  /**
   * A picture in the middle above the place, or a little `below` it. With light its bytes are colour
   * and opacity. In the original's views that come close not all `follow` the camera.
   */
  private picture(number: number, light: boolean, follows = true, opacity = 1, below = 0): void {
    const { size, place } = this
    const pictures = this.banks.pictures[EFFECTS]!
    const wide = pictures.width[number]!
    const high = pictures.height[number]!
    const width = follows ? size.of(wide) : wide * size.unit
    const height = follows ? size.of(high) : high * size.unit
    const tint = light ? this.banks.tint(0) : undefined
    const left = place[0]! - size.cut(width / 2)
    this.stage.sorted.picture(
      EFFECTS,
      number,
      left,
      place[1]! + below - height,
      width,
      height,
      false,
      opacity,
      light,
      tint
    )
  }
}

export function shadows(stage: Stage): Part {
  const list = new Shadows(stage)
  return {
    mission: () => list.mission(),
    tick: () => list.tick(),
    draw: moment => list.draw(moment),
  }
}
