/**
 * What goes into the ground or comes out of it: a Vault that has given its secret, Stone Heads, the stones around
 * a Shaman's place. The original only moves the model. Here the ground breaks around it, dust rolls away from its
 * foot, clods fly, and a patch of fresh earth stays that grows over again. Only for the eye, the engine knows
 * nothing of it.
 */
import { uniform } from 'three/tsl'
import type { Moment } from '../../parts.ts'
import { offsets } from '../banks.ts'
import { MAP } from '../ground.ts'
import { shortest } from '../objects.ts'
import { beforeMarks } from '../planet.ts'
import { Size } from '../size.ts'
import { AS_IT_IS, LIES } from '../sorted.ts'
import type { Stage } from '../stage.ts'
import { bucketOf, cellOf, REACH, STEP } from '../view.ts'
import type { Air } from './moods.ts'
import { EARTH, EARTH_CARD, plumeCode } from './plumes.ts'

/** `object.class`, and in each the models that move in the ground: Vaults, Stone Heads and the stones of a Shaman. */
const [BUILDING, SCENERY] = [2, 5]
const [VAULT, STONES] = [18, [9, 12]]
/** Who stands less deep than this stands on the ground. */
const LEAST = 3
/** The ground breaks before something comes out, while it is so much deeper than it is high. */
const EARLY = 40
/** Turns until the ground is broken, and until it has grown over. A second has twelve. */
const [BREAKS, HEALS] = [14, 12 * 200]
/** The patch is painted anew after each of so many steps. */
const STAGES = 40
/** The fresh earth is so much wider than the foot, and has its full strength up to the first. */
const [INNER, OUTER] = [0.95, 1.55]
/** Its border is bent by so much. */
const BENT = 0.45
/** A model is measured in so many slices, one over the other. */
const SLICES = 12
/** It trembles so far to each side, in units of the map. */
const TREMBLES = 5
/** Clouds of dust around a foot: how many at the most, one for so many units of its edge, turns that each lasts, and how far it rolls. */
const DUST = { most: 16, each: 260, lasts: 22, rolls: 340 } as const
/** Clods: the same, how high they fly and how far, in units of the map, and how large they are, in texels. */
const CLODS = { most: 18, each: 230, lasts: 11, high: 230, far: 420, size: 3 } as const
/** The colours of clods in full light, as light. */
const BROWN = [
  [0.17, 0.1, 0.055],
  [0.09, 0.052, 0.03],
] as const

/** Something that is in the ground now. */
interface Mover {
  x: number
  y: number
  /** Half its width in units of the map in each slice and above it, and its height in units of heights. */
  widths: Float32Array
  high: number
  height: number
  /** So deep its foot is under the ground. */
  deep: number
  moves: boolean
  /** Turns since it began to move, and since it stopped. */
  age: number
  rests: number
}
/** A patch of broken ground. */
export interface Hole {
  x: number
  y: number
  wide: number
  /** How fresh it is, 0 to 1, and the step that is painted. */
  fresh: number
  shown: number
}

export class Digs {
  readonly movers = new Map<number, Mover>()
  readonly holes = new Map<number, Hole>()
  /** 1 while there is any broken ground. */
  readonly any = uniform(0)
  private readonly stage: Stage
  private readonly at
  private readonly size: Size
  private readonly repaint: (cell: number) => void
  private turn = -1
  private readonly air: Air

  /** `repaint`: the ground of this cell is another. */
  constructor(stage: Stage, air: Air, repaint: (cell: number) => void) {
    this.stage = stage
    this.air = air
    this.repaint = repaint
    this.at = offsets(stage.game, 'object')
    this.size = new Size(stage)
  }

  /** Another mission. All of its ground is painted anyway. */
  mission(): void {
    this.movers.clear()
    this.holes.clear()
    this.any.value = 0
    this.turn = -1
  }

  /** Once per picture. Finds who is in the ground after each turn. */
  look(): void {
    const { game } = this.stage
    const { turn } = game.state
    if (turn === this.turn) return
    const isFirst = this.turn < 0
    this.turn = turn
    const { movers } = this
    const { data, bytes } = game.engine
    const table = game.globals.object_by_id
    const { at } = this
    for (let id = 1; id < this.stage.things.x.length; id++) {
      const address = data.getUint32(table + 4 * id, true)
      const kind = address && bytes[address + at.class]!
      const model = address && bytes[address + at.model]!
      const isOne = kind === BUILDING ? model === VAULT : kind === SCENERY && STONES.includes(model)
      if (isOne) this.take(id, address, isFirst)
      else if (movers.size) movers.delete(id)
    }
    this.heal()
  }

  private take(id: number, address: number, isFirst: boolean): void {
    const { stage, movers, at } = this
    const { data } = stage.game.engine
    const [x, y] = [data.getUint16(address + at.x, true), data.getUint16(address + at.y, true)]
    const height = data.getInt16(address + at.height, true)
    const known = movers.get(id)
    // Only who has just moved can be in the ground, and that is hardly anybody
    const ground = stage.ground.heightAt(x, y)
    const deep = ground - height
    if (deep < LEAST || ground <= 0) return void movers.delete(id)
    const now: Mover = known ?? {
      x,
      y,
      height,
      deep,
      moves: false,
      age: 0,
      rests: 0,
      ...this.formOf(data.getUint16(address + at.sprite, true), id),
    }
    const moves = !isFirst && (known ? known.height !== height : true)
    Object.assign(now, { x, y, height, deep })
    now.rests = moves ? 0 : now.rests + 1
    now.moves = now.rests < 3 && deep < now.high + EARLY
    if (now.moves) now.age++
    movers.set(id, now)
    if (!now.moves) return
    const hole = this.holes.get(id)
    if (hole && hole.x === x && hole.y === y)
      hole.fresh = Math.min(hole.fresh + 1 / BREAKS + 1 / HEALS, 1)
    else this.holes.set(id, { x, y, wide: now.widths[0]!, fresh: 1 / BREAKS, shown: 0 })
  }

  /** How wide a model is from each height on, and how high all of it is. */
  private formOf(model: number, id: number): Pick<Mover, 'widths' | 'high'> {
    const { banks, things } = this.stage
    const { points, firstPoint, pointCount, scale } = banks.models
    const [first, count] = [firstPoint[model] ?? 0, pointCount[model] ?? 0]
    const large = things.scale[id]! || scale[model] || 1
    const widths = new Float32Array(SLICES)
    let high = 1
    for (let i = first; i < first + count; i++) high = Math.max(high, points[4 * i + 1]!)
    for (let i = first; i < first + count; i++) {
      const slice = Math.floor((Math.max(points[4 * i + 1]!, 0) / high) * (SLICES - 0.01))
      // The map has two units for each of a model
      const wide = 2 * large * Math.max(Math.abs(points[4 * i]!), Math.abs(points[4 * i + 2]!))
      for (let k = 0; k <= slice; k++) widths[k] = Math.max(widths[k]!, wide)
    }
    return { widths, high: high * large }
  }

  /** Broken ground grows over, step by step. */
  private heal(): void {
    const { holes, any } = this
    for (const [id, hole] of holes) {
      hole.fresh -= 1 / HEALS
      const now = Math.max(Math.ceil(hole.fresh * STAGES), 0)
      if (now !== hole.shown) {
        hole.shown = now
        const reach = Math.ceil((hole.wide * (OUTER + BENT)) / 512) + 1
        const [column, row] = [hole.x >> 9, hole.y >> 9]
        for (let y = -reach; y <= reach; y++)
          for (let x = -reach; x <= reach; x++)
            this.repaint(((row + y) & (MAP - 1)) * MAP + ((column + x) & (MAP - 1)))
      }
      if (!now) holes.delete(id)
    }
    // One step longer, until the last of it is painted over
    any.value = Number(holes.size > 0)
  }

  /** How broken the ground is at a place of the map, 0 to 1. `wander` bends its border, -0.5 to 0.5. */
  brokenAt(x: number, y: number, wander: number): number {
    let most = 0
    for (const { x: middleX, y: middleY, wide, shown } of this.holes.values()) {
      const [across, down] = [shortest(x - middleX), shortest(y - middleY)]
      if (Math.abs(across) > 2 * OUTER * wide || Math.abs(down) > 2 * OUTER * wide) continue
      const far = Math.hypot(across, down) / wide + wander * BENT
      const part = Math.min(Math.max((OUTER - far) / (OUTER - INNER), 0), 1)
      // It grows over from its border
      const fresh = shown / STAGES
      most = Math.max(most, Math.min(part, fresh * 1.6 - (1 - part) * 0.6))
    }
    return Math.max(most, 0)
  }

  /** So deep in the ground a model is drawn, or 0 for one that stands on it. */
  deepOf(id: number): number {
    if (!this.movers.get(id)?.age) return 0
    const { things, ground } = this.stage
    return Math.max(ground.heightAt(things.x[id]!, things.y[id]!) - things.height[id]!, 0)
  }

  /** The original's dust at this place of the map is not drawn, because here is better one. */
  hides(x: number, y: number): boolean {
    for (const mover of this.movers.values()) {
      const far = mover.widths[0]! + 512
      if (Math.abs(shortest(x - mover.x)) < far && Math.abs(shortest(y - mover.y)) < far)
        return true
    }
    return false
  }

  /** It trembles while it moves: so far aside it is after this turn. */
  trembles(id: number, turn: number): number {
    if (!this.movers.get(id)?.moves) return 0
    return TREMBLES * (chance(turn * 7 + id) * 2 - 1)
  }

  /** Dust and clods around all that moves, into the sorted list. */
  draw(moment: Moment): void {
    const { movers, stage, size } = this
    if (!movers.size) return
    const share = beforeMarks(stage)
    if (!share) return
    size.look(moment)
    const time = stage.things.shownTurn + moment.turnPart
    for (const [id, mover] of movers) {
      if (!mover.moves && mover.rests > DUST.lasts) continue
      // Where it goes into the ground now
      const slice = Math.floor((mover.deep / mover.high) * SLICES)
      const wide = mover.widths[Math.min(Math.max(slice, 0), SLICES - 1)]!
      const around = 2 * Math.PI * wide
      const clouds = Math.min(Math.ceil(around / DUST.each) + 2, DUST.most)
      this.dust(id, mover, wide, time, clouds, share)
      if (mover.moves)
        this.clods(
          id,
          mover,
          wide,
          time,
          Math.min(Math.ceil(around / CLODS.each) + 3, CLODS.most),
          share
        )
    }
  }

  private dust(
    id: number,
    mover: Mover,
    foot: number,
    time: number,
    count: number,
    share: number
  ): void {
    const { stage, size } = this
    const [wide, high] = EARTH_CARD
    // Small stones raise small clouds
    const large = Math.min(0.45 + foot / 900, 1.3)
    for (let i = 0; i < count; i++) {
      const life = time / DUST.lasts + i / count + chance(i + id)
      const [round, age] = [Math.floor(life), life % 1]
      // None began before it moved, and none begins once it rests
      const turns = age * DUST.lasts
      if (turns > mover.age + mover.rests || turns < mover.rests) continue
      const luck = chance(round * 31 + i * 7 + id)
      const angle = ((i + luck * 0.8) / count) * 2 * Math.PI
      const far = foot * 0.95 + DUST.rolls * large * Math.sqrt(age)
      if (!this.stand(mover, angle, far, 0, share, true)) continue
      const [width, tall] = [size.of(wide) * large, size.of(high) * large]
      const { x, y } = stage.view.found
      const code = plumeCode(EARTH, age, luck * 255)
      stage.sorted.plume(x - width / 2, y - tall * 0.86, width, tall, wide, high, code)
    }
  }

  private clods(
    id: number,
    mover: Mover,
    foot: number,
    time: number,
    count: number,
    share: number
  ): void {
    const { stage, size } = this
    const { light, above, toSun } = this.air
    // They are too small for the light of a place
    const day = 0.65 * (light.value.g * Math.max(toSun.value.y, 0) + above.value.g)
    const browns = BROWN.map(colour => this.nearest(colour, day))
    for (let i = 0; i < count; i++) {
      const life = time / CLODS.lasts + chance(i * 3 + id)
      const [round, age] = [Math.floor(life), life % 1]
      if (age * CLODS.lasts > mover.age) continue
      const luck = chance(round * 17 + i * 5 + id)
      const other = chance(round * 13 + i * 11 + id)
      const angle = luck * 2 * Math.PI
      const far = foot * 0.9 + CLODS.far * other * age
      const up = 4 * age * (1 - age) * CLODS.high * (0.25 + 0.75 * luck * other)
      if (!this.stand(mover, angle, far, up, share, false)) continue
      const { x, y } = stage.view.found
      const side = size.of(1 + Math.floor(CLODS.size * other))
      stage.sorted.area(x - side / 2, y - side, side, side, browns[i % browns.length]!)
    }
  }

  /** Begins an entry of the list so far from the middle, on the ground or over it. False: it is not seen. */
  private stand(
    mover: Mover,
    angle: number,
    far: number,
    up: number,
    share: number,
    isLit: boolean
  ): boolean {
    const { view, ground, sorted } = this.stage
    const [x, y] = [mover.x + far * Math.cos(angle), mover.y + far * Math.sin(angle)]
    const height = ground.heightAt(x, y) + up
    if (!view.locate(x, y, height)) return false
    const { value: camera } = view.cell
    const column = shortest(x - camera.x * 512) >> 9
    const row = shortest(y - camera.y * 512) >> 9
    if (Math.max(Math.abs(column), Math.abs(row)) >= REACH) return false
    const bucket = bucketOf(view.found.depth, -300)
    this.size.stand(bucket)
    sorted.begin(bucket, cellOf(column, row), STEP.sprite)
    sorted.share = share
    sorted.light(isLit ? LIES : AS_IT_IS, x, y, height)
    return true
  }

  /** The number in the palette that comes nearest to this colour in so much light. */
  private nearest(colour: readonly [number, number, number], day: number): number {
    const { palette } = this.stage.colours
    const [red, green, blue] = colour.map(part => 255 * Math.min(part * day, 1) ** (1 / 2.2))
    let [best, least] = [0, Infinity]
    for (let i = 0; i < 256; i++) {
      const off =
        (palette[4 * i]! - red!) ** 2 +
        (palette[4 * i + 1]! - green!) ** 2 +
        (palette[4 * i + 2]! - blue!) ** 2
      if (off < least) [best, least] = [i, off]
    }
    return best
  }
}

/** The same number between 0 and 1 for the same whole number. */
const chance = (number: number) => {
  const wild = Math.sin(number * 127.1 + 11.7) * 43758.5453
  return wild - Math.floor(wild)
}
