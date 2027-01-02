/**
 * What goes into the ground or comes out of it: a Vault that has given its secret, Stone Heads, the stones around
 * a Shaman's place. The original only moves the model. Here the ground breaks around it, dust rolls away from its
 * foot, clods fly, and a patch of fresh earth stays that grows over again. Only for the eye, the engine knows
 * nothing of it.
 */
import { offsets } from '../../../bridge/game.ts'
import { int, uniform, uniformArray, vec4 } from 'three/tsl'
import { type Node, Vector4 } from 'three/webgpu'
import type { Moment } from '../../parts.ts'
import { cellAt } from '../bake.ts'
import { MAP, VAULT } from '../ground.ts'
import { shortest } from '../objects.ts'
import { beforeMarks } from '../planet.ts'
import { Size } from '../size.ts'
import { DEEPEST } from '../records.ts'
import { AS_IT_IS, LIES } from '../sorted.ts'
import type { Stage } from '../stage.ts'
import { bucketOf, cellOf, REACH, STEP } from '../view.ts'
import type { Air } from './moods.ts'
import type { Materials } from './ground.ts'
import { CLINGING, EARTH, EARTH_CARD, EARTHS, MOUND, plumeCode } from './plumes.ts'
import type { Smoke } from './smoke.ts'

/** `object.class`, and in each the models that move in the ground: Vaults, Stone Heads and the stones of a Shaman. */
const [BUILDING, SCENERY] = [2, 5]
const [HEAD, STONE] = [9, 12]
/** `object.state` of a Vault that sinks, and of a Head that rises or sinks. */
const [VAULT_SINKS, HEAD_RISES, HEAD_SINKS] = [5, 11, 12]
/** Who has not moved for so many turns rests. */
const RESTS = 3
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
/** Where a model goes into the ground its outline is measured in so many directions. */
const WAYS = 32
/** Heaps of earth along it: turns until they are there, and until they have settled again, and how large they are. */
const HEAPS = { rise: 14, settle: 70, wide: 2.5, least: 110 } as const
/** Dirt that clings to what came out of the ground has fallen off after so many turns. */
const CLINGS = 12 * 11
/** The height of a heap as a part of its width. */
const STEEP = 0.55
/** In their light heaps would be paler than the ground around them. */
const DARKER = 0.66
/** Earth from under the ground: so much of its own colour, and of this one, red, green and blue. */
const [OWN, FRESH] = [0.5, [97, 68, 46]] as const
/** Heaps have their full size around what is so wide, in units of the map. */
const WIDE = 700
/** What lies on the ground is painted as if it were so much nearer, or the ground would cover it. */
const NEARER = 300
/** It trembles so far to each side, in units of the map. */
const TREMBLES = 5
/** Clouds of dust around a foot: how many at the most, one for so many units of its edge, turns that each lasts, and how far it rolls. */
const DUST = { most: 16, each: 300, lasts: 22, rolls: 340 } as const
/** Clods: the same, how high they fly and how far, in units of the map, and how large they are, in texels. */
const CLODS = { most: 18, each: 230, lasts: 11, high: 230, far: 420, size: 3 } as const
/** The colours of clods in full light, as light. */
const BROWN = [
  [0.17, 0.1, 0.055],
  [0.09, 0.052, 0.03],
] as const

/** So many models can have dirt on their half transparent faces. Four tribes have 32 stones. */
const MOST = 40

/** Something that is in the ground now. */
interface Mover {
  x: number
  y: number
  /** Half the width of its foot in units of the map, and its height in units of heights. */
  wide: number
  high: number
  /** How far its outline on the ground is in each direction, in units of the map, after this turn and the last. */
  outline: Float32Array
  before: Float32Array
  /** Its number, or 0 once that belongs to something else. Its class and model, and whether it comes out of the ground. */
  id: number
  kind: number
  rises: boolean
  /** The stone of a Shaman's place, which leaves the ground as it is. */
  isStone: boolean
  height: number
  /** So deep its foot is under the ground. */
  deep: number
  moves: boolean
  /** Turns since it began to move, and since it stopped or was gone. */
  age: number
  rests: number
  /** The turns when it began to move, and when it stopped. For what comes and goes between two turns. */
  began: number
  ended: number
  /** The middle of the outline, from its place, after this turn and the last. */
  middle: Float64Array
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
  /** By place: another thing can get the number of one that is gone. */
  readonly holes = new Map<number, Hole>()
  /** They stand on the ground now or are gone, and only the earth around them has to settle. */
  private settling: Mover[] = []
  /** 1 while there is any broken ground. */
  readonly any = uniform(0)
  /** The models with dirt on them, by id, and two numbers of four for each: see `takeDirt`. */
  private readonly dirty: number[] = []
  private readonly numbers = Array.from({ length: 2 * MOST }, () => new Vector4())
  private readonly dirt = uniformArray(this.numbers, 'vec4')
  private readonly stage: Stage
  private readonly at
  private readonly size: Size
  private readonly materials: Materials
  private readonly smoke: Smoke
  private turn = -1
  private readonly air: Air

  constructor(stage: Stage, air: Air, materials: Materials, smoke: Smoke) {
    this.stage = stage
    this.air = air
    this.materials = materials
    this.smoke = smoke
    this.at = offsets(stage.game, 'object')
    this.size = new Size(stage)
  }

  /** Another mission. All of its ground is painted anyway. */
  mission(): void {
    this.movers.clear()
    this.holes.clear()
    this.settling = []
    this.any.value = 0
    this.turn = -1
  }

  /** Takes over from the `Digs` of another level. That has painted nothing of the new ground. */
  goOn({ movers, holes, settling, any, turn }: Digs): void {
    for (const [id, mover] of movers) this.movers.set(id, mover)
    for (const [place, hole] of holes) this.holes.set(place, hole)
    this.settling = settling
    this.any.value = any.value
    this.turn = turn
  }

  /** Once per picture. Finds who is in the ground after each turn. */
  look(turnPart: number): void {
    this.find()
    this.takeDirt(turnPart)
  }

  private find(): void {
    const { game, things } = this.stage
    // Not that of the engine, which is ahead for a moment. Or all would jump there and back
    const turn = things.shownTurn
    if (turn === this.turn) return
    this.turn = turn
    const { data } = game.engine
    const table = game.globals.object_by_id
    const { movers } = this
    for (let id = 1; id < things.x.length; id++) {
      const address = data.getUint32(table + 4 * id, true)
      if (address && this.isInMotion(address)) this.take(id, address)
      else if (movers.size) this.leave(id)
    }
    for (const one of this.settling) {
      const address = one.id && data.getUint32(table + 4 * one.id, true)
      // Its number belongs to something else now
      if (!address || !this.isSame(one, address)) one.id = 0
    }
    this.settling = this.settling.filter(one => turn - one.ended < Math.max(HEAPS.settle, CLINGS))
    this.heal()
  }

  /**
   * The engine moves it through the ground. All others stand on it, also if they have not followed a change of the
   * land yet.
   */
  private isInMotion(address: number): boolean {
    const { at } = this
    const { bytes } = this.stage.game.engine
    const model = bytes[address + at.model]!
    const state = bytes[address + at.state]!
    switch (bytes[address + at.class]) {
      case BUILDING:
        return model === VAULT && state === VAULT_SINKS
      case SCENERY:
        if (model === HEAD) return state === HEAD_RISES || state === HEAD_SINKS
        return model === STONE && bytes[address + at.substate] !== 0
      default:
        return false
    }
  }

  private isSame({ x, y, kind }: Mover, address: number): boolean {
    const { at } = this
    const { data } = this.stage.game.engine
    return (
      data.getUint16(address + at.x, true) === x &&
      data.getUint16(address + at.y, true) === y &&
      data.getUint16(address + at.class, true) === kind
    )
  }

  /** It is out of the ground, or all in it. */
  private leave(id: number): void {
    const mover = this.movers.get(id)
    if (!mover) return
    this.movers.delete(id)
    if (!mover.age) return
    if (mover.moves) mover.ended = this.turn
    mover.moves = false
    mover.before.set(mover.outline)
    mover.middle.copyWithin(2, 0, 2)
    this.settling.push(mover)
  }

  private take(id: number, address: number): void {
    const { stage, movers, at } = this
    const { data, bytes } = stage.game.engine
    const [x, y] = [data.getUint16(address + at.x, true), data.getUint16(address + at.y, true)]
    const height = data.getInt16(address + at.height, true)
    const known = movers.get(id)
    // The ground at the end of this turn, as its own height
    const ground = stage.ground.heightAt(x, y, Math.floor, 1)
    const deep = ground - height
    if (deep < LEAST || ground <= 0) return this.leave(id)
    // It moves again before the earth of the last time has settled
    if (!known) this.settling = this.settling.filter(one => one.id !== id)
    const model = data.getUint16(address + at.sprite, true)
    const isStone = bytes[address + at.class] === SCENERY && bytes[address + at.model] === STONE
    const now: Mover = known ?? {
      x,
      y,
      height,
      deep,
      moves: false,
      age: 0,
      // It can wait in the ground before it moves
      rests: RESTS,
      id,
      kind: data.getUint16(address + at.class, true),
      rises: false,
      began: 0,
      ended: 0,
      middle: new Float64Array(4),
      isStone,
      outline: new Float32Array(WAYS),
      before: new Float32Array(WAYS),
      ...this.formOf(model, id),
    }
    const moves = now.height !== height
    if (moves) now.rises = height > now.height
    Object.assign(now, { x, y, height, deep })
    now.rests = moves ? 0 : now.rests + 1
    const did = now.moves
    now.moves = now.rests < RESTS && deep < now.high + EARLY
    if (now.moves && !now.age) now.began = this.turn
    if (did && !now.moves) now.ended = this.turn
    if (now.moves) now.age++
    else {
      now.before.set(now.outline)
      now.middle.copyWithin(2, 0, 2)
    }
    movers.set(id, now)
    if (now.moves) this.trace(now, model, id)
    // The stones around a Shaman's place leave the ground as it is
    if (!now.moves || isStone) return
    const place = y * 65536 + x
    const hole = this.holes.get(place)
    if (hole) hole.fresh = Math.min(hole.fresh + 1 / BREAKS + 1 / HEALS, 1)
    else this.holes.set(place, { x, y, wide: now.wide, fresh: 1 / BREAKS, shown: 0 })
  }

  /** Half the width of the foot of a model, and how high all of it is. */
  private formOf(model: number, id: number): Pick<Mover, 'wide' | 'high'> {
    const { points, firstPoint, pointCount } = this.stage.banks.models
    const [first, count] = [firstPoint[model] ?? 0, pointCount[model] ?? 0]
    const large = this.scaleOf(model, id)
    let [high, wide] = [1, 0]
    for (let i = first; i < first + count; i++) {
      high = Math.max(high, points[4 * i + 1]!)
      wide = Math.max(wide, Math.abs(points[4 * i]!), Math.abs(points[4 * i + 2]!))
    }
    // The map has two units for each of a model
    return { wide: 2 * wide * large, high: high * large }
  }
  private scaleOf(model: number, id: number): number {
    return this.stage.things.scale[id]! || this.stage.banks.models.scale[model] || 1
  }

  /** Finds the outline of a model where the ground cuts it: how far it is in each direction. */
  private trace(mover: Mover, model: number, id: number): void {
    const { points, firstPoint, triangles, first, count } = this.stage.banks.models
    const { outline, before, deep } = mover
    const isNew = mover.age < 2
    before.set(outline)
    mover.middle.copyWithin(2, 0, 2)
    const { angle, tilt, roll } = this.stage.things
    const large = this.scaleOf(model, id)
    const [turned, tilted, rolled] = [angle[id]!, tilt[id]!, roll[id]!].map(
      of => (of / 1024) * Math.PI
    )
    const [s, c] = [Math.sin(turned!), Math.cos(turned!)]
    const at = firstPoint[model]!
    /** How it stands, as `Points.take` in records.ts. */
    const corner = (number: number): [number, number, number] => {
      const one = 4 * (at + number)
      const [x, y, z] = [points[one]! * large, points[one + 1]! * large, points[one + 2]! * large]
      const up = y * Math.cos(tilted!) - z * Math.sin(tilted!)
      const back = y * Math.sin(tilted!) + z * Math.cos(tilted!)
      const high = x * Math.sin(rolled!) + up * Math.cos(rolled!)
      const right = x * Math.cos(rolled!) - up * Math.sin(rolled!)
      return [2 * (right * c + back * s), high - deep, 2 * (back * c - right * s)]
    }
    const cuts: number[][] = []
    const [least, most] = [
      [Infinity, Infinity],
      [-Infinity, -Infinity],
    ]
    for (let t = first[model]!; t < first[model]! + count[model]!; t++) {
      const corners = [0, 1, 2].map(i => corner(triangles[16 * t + i]!))
      const ends: number[] = []
      for (let i = 0; i < 3 && ends.length < 4; i++) {
        const [one, two] = [corners[i]!, corners[(i + 1) % 3]!]
        if (one[1] >= 0 === two[1] >= 0) continue
        const way = one[1] / (one[1] - two[1])
        ends.push(one[0] + (two[0] - one[0]) * way, one[2] + (two[2] - one[2]) * way)
      }
      if (ends.length < 4) continue
      cuts.push(ends)
      ends.forEach((end, i) => {
        least[i % 2] = Math.min(least[i % 2]!, end)
        most[i % 2] = Math.max(most[i % 2]!, end)
      })
    }
    // A stone that leans is not cut around its own middle
    const share = isNew ? 1 : 0.45
    if (cuts.length)
      for (const i of [0, 1]) {
        mover.middle[i]! += ((least[i]! + most[i]!) / 2 - mover.middle[i]!) * share
        if (isNew) mover.middle[2 + i] = mover.middle[i]!
      }
    const found = new Float32Array(WAYS)
    for (const ends of cuts)
      widen(
        found,
        ends.map((end, i) => end - mover.middle[i % 2]!)
      )
    for (let i = 0; i < WAYS; i++) {
      // Over a ledge the earth slips after it
      outline[i]! += (found[i]! - outline[i]!) * share
      if (isNew) before[i] = outline[i]!
    }
  }

  /** Broken ground grows over, step by step. */
  private heal(): void {
    const { holes, any } = this
    for (const [place, hole] of holes) {
      hole.fresh -= 1 / HEALS
      const now = Math.max(Math.ceil(hole.fresh * STAGES), 0)
      if (now !== hole.shown) {
        hole.shown = now
        this.paint(hole)
      }
      if (!now) holes.delete(place)
    }
    any.value = Number(holes.size > 0)
  }

  /** The ground around it is to be painted once more. */
  paint({ x, y, wide }: Hole): void {
    const reach = Math.ceil((wide * (OUTER + BENT)) / 512) + 1
    for (let down = -reach; down <= reach; down++)
      for (let right = -reach; right <= reach; right++)
        this.materials.add(cellAt((x >> 9) + right, (y >> 9) + down))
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

  /**
   * How a model is in the ground, 0 for one that stands on it and is clean. A whole number says how deep. DEEPEST is
   * added for each step of the dirt that clings to it, and the fraction is how large it is.
   */
  groundOf(id: number): number {
    const mover = this.movers.get(id) ?? this.settling.find(one => one.id === id && one.rises)
    if (!mover || !id) return 0
    const { things, ground } = this.stage
    const under = ground.heightAt(things.x[id]!, things.y[id]!, Math.floor, 1) - things.height[id]!
    const deep = this.movers.has(id) ? Math.max(Math.ceil(under), 0) : 0
    // What goes into the ground is clean
    const left = mover.moves ? 1 : Math.max(1 - (this.turn - mover.ended) / CLINGS, 0)
    const dirt = mover.rises && mover.age ? Math.ceil(left * CLINGING) : 0
    return deep || dirt ? deep + dirt * DEEPEST + Math.min(mover.wide / WIDE, 0.95) : 0
  }

  /** Where the dirt of a model is in `dirt`, counted from 1, or 0 if it has none or there is no room. */
  dirtOf(id: number): number {
    return this.dirty.indexOf(id) + 1
  }

  /** For the faces of the sorted list, which have no numbers of their own for it. */
  private takeDirt(turnPart: number): void {
    const { stage, dirty, numbers } = this
    const { things, ground, view } = stage
    dirty.length = 0
    for (const { id } of [...this.movers.values(), ...this.settling]) {
      const code = this.groundOf(id)
      if (code < DEEPEST || dirty.length === MOST || dirty.includes(id)) continue
      const back = turnPart - 1
      const now = this.trembles(id, things.shownTurn)
      const before = this.trembles(id, things.shownTurn - 1)
      const x = things.x[id]! + now + (things.dx[id]! + now - before) * back
      const y = things.y[id]! + things.dy[id]! * back
      const { value: camera } = view.camera
      const at = 2 * dirty.length
      numbers[at]!.set(
        shortest(x - camera.x) / 2,
        ground.heightAt(x, y),
        shortest(y - camera.y) / 2,
        things.height[id]! + things.dheight[id]! * back
      )
      numbers[at + 1]!.set(Math.floor(code / DEEPEST) / CLINGING, code % 1, 0, 0)
      dirty.push(id)
    }
  }

  /** What `Dirt` has to know of a model. `place`: `dirtOf`. */
  dirtAt(place: Node<'float'>) {
    const at = int(place.sub(1).max(0).add(0.5)).mul(2)
    const read = (i: Node<'int'>) => vec4(this.dirt.element(i) as unknown as Node<'vec4'>).toVar()
    const [one, two] = [read(at), read(at.add(1))]
    return { home: one.xyz, height: one.w, much: two.x, size: two.y.max(0.01) }
  }

  /** The original's dust at this place of the map is not drawn, because here is better one. */
  hides(x: number, y: number): boolean {
    for (const mover of this.movers.values()) if (isBeside(mover, x, y)) return true
    for (const mover of this.settling) if (isBeside(mover, x, y)) return true
    return false
  }

  /** It trembles while it moves: so far aside it is after this turn. */
  trembles(id: number, turn: number): number {
    if (!this.movers.get(id)?.moves) return 0
    return TREMBLES * (chance(turn * 7 + id) * 2 - 1)
  }

  /** Heaps, dust and clods around all that moves, into the sorted list. */
  draw(moment: Moment): void {
    const { movers, settling, stage, size } = this
    if (!movers.size && !settling.length) return
    const share = beforeMarks(stage)
    if (!share) return
    size.look(moment)
    const { turnPart } = moment
    const time = stage.things.shownTurn + turnPart
    let number = 0
    for (const mover of [...movers.values(), ...settling]) {
      if (!mover.age) continue
      const { middle } = mover
      this.aside[0] = middle[2]! + (middle[0]! - middle[2]!) * turnPart
      this.aside[1] = middle[3]! + (middle[1]! - middle[3]!) * turnPart
      const [x, y] = [mover.x + this.aside[0]!, mover.y + this.aside[1]!]
      if (!stage.view.locate(x, y, stage.ground.heightAt(x, y))) continue
      this.aside[2] = stage.view.found.depth
      let foot = 0
      for (let i = 0; i < WAYS; i++) foot = Math.max(foot, this.farAt(mover, i, turnPart))
      // As many from the first to the last, or all would find other places when their number changes
      const around = 2 * Math.PI * mover.wide
      this.heaps(mover, number++ % EARTHS, turnPart, share)
      const luck = mover.x + mover.y
      if (time - DUST.lasts < mover.ended || mover.moves) {
        const clouds = Math.min(Math.ceil(around / DUST.each), DUST.most)
        this.dust(luck, mover, foot, time, clouds, share)
      }
      if (!mover.moves && time - CLODS.lasts > mover.ended) continue
      const clods = Math.min(Math.ceil(around / CLODS.each), CLODS.most)
      this.clods(luck, mover, foot, time, clods, share)
    }
  }

  /** Where the middle of the outline of the mover that is drawn is, from its place, and the depth there. */
  private readonly aside = new Float64Array(3)

  /** Was it moving when this began? That is the same all the time, or what depends on it would flicker. */
  private wasMoving(mover: Mover, time: number): boolean {
    return time >= mover.began && (mover.moves || time < mover.ended)
  }

  /** How far the outline is in this direction. */
  private farAt({ before, outline }: Mover, way: number, turnPart: number): number {
    return before[way]! + (outline[way]! - before[way]!) * turnPart
  }

  /** Earth that lies against the walls, all around. */
  private heaps(mover: Mover, number: number, turnPart: number, share: number): void {
    const { stage, materials, smoke, size } = this
    const now = stage.things.shownTurn + turnPart
    const comes = Math.min((now - mover.began) / HEAPS.rise, 1)
    const large = comes * (mover.moves ? 1 : 1 - (now - mover.ended) / HEAPS.settle)
    if (large < 0.03) return
    const cell = ((mover.y >> 9) & (MAP - 1)) * MAP + ((mover.x >> 9) & (MAP - 1))
    const [red, green, blue] = [0, 1, 2].map(k => {
      const own = materials.making.mean[3 * cell + k]!
      return (
        ((mover.isStone && !mover.rises ? own : own * OWN + FRESH[k]! * (1 - OWN)) / 255) * DARKER
      )
    })
    smoke.earths[number]!.setRGB(red!, green!, blue!)
    // One row against the wall, and loose clumps before it
    for (let i = 0; i < 2 * WAYS; i++) {
      const isLoose = i >= WAYS
      const far = this.farAt(mover, i % WAYS, turnPart)
      const luck = chance(i * 5 + mover.x)
      const other = chance(i * 9 + mover.y)
      if (far < 8 || (isLoose && other < 0.4)) continue
      const angle = (((i % WAYS) + (luck - 0.5) * 0.9) / WAYS) * 2 * Math.PI
      // So wide that each lies over the next
      const apart = Math.max(
        (2 * Math.PI * far) / WAYS,
        HEAPS.least * Math.min(mover.wide / WIDE, 1)
      )
      const width = apart * HEAPS.wide * (isLoose ? 0.2 + 0.4 * luck : 0.55 + luck * luck) * large
      const aside = isLoose ? apart * (0.5 + 1.1 * other) : -width * 0.14
      if (!this.stand(mover, angle, far + aside, 0, share, true)) continue
      const { x, y, size: unit } = stage.view.found
      const across = (width / 2) * unit
      // Its texels are as large as those of people. A card has whole ones
      const texel = size.of(1)
      const wide = Math.min(Math.max(Math.round(across / texel), 4), 255)
      const high = Math.min(Math.max(Math.round(wide * STEEP * (0.75 + 0.6 * other)), 3), 15)
      const [right, tall] = [wide * texel, high * texel]
      const code = plumeCode(MOUND + number, (wide + 0.25) / 255, Math.floor(luck * 16) * 16 + high)
      stage.sorted.plume(x - right / 2, y - tall * 0.7, right, tall, wide, high, code)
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
      if (!this.wasMoving(mover, time - age * DUST.lasts)) continue
      const luck = chance(round * 31 + i * 7 + id)
      const angle = ((i + luck * 0.8) / count) * 2 * Math.PI
      const far = foot * 0.95 + DUST.rolls * large * Math.sqrt(age)
      // It comes and goes softly
      const seen = Math.min(age * 7, 1) * Math.min((1 - age) * 2.5, 1)
      if (seen < 0.02 || !this.stand(mover, angle, far, 0, share * seen, true)) continue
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
    const day = 0.5 * (light.value.g * Math.max(toSun.value.y, 0) + above.value.g)
    const browns = BROWN.map(colour => this.nearest(colour, day))
    for (let i = 0; i < count; i++) {
      const life = time / CLODS.lasts + chance(i * 3 + id)
      const [round, age] = [Math.floor(life), life % 1]
      if (!this.wasMoving(mover, time - age * CLODS.lasts)) continue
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
    const [x, y] = [
      mover.x + this.aside[0]! + far * Math.cos(angle),
      mover.y + this.aside[1]! + far * Math.sin(angle),
    ]
    const height = ground.heightAt(x, y) + up
    if (!view.locate(x, y, height)) return false
    const { value: camera } = view.cell
    const column = shortest(x - camera.x * 512) >> 9
    const row = shortest(y - camera.y * 512) >> 9
    if (Math.max(Math.abs(column), Math.abs(row)) >= REACH) return false
    // Before the ground under it. But what lies behind a thin stone must not come before the stone
    const { depth } = view.found
    const behind = depth - this.aside[2]!
    const bucket = bucketOf(depth, behind > 0 ? -Math.min(behind, NEARER) : -NEARER)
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

/** Is this place of the map at the foot of it? */
const isBeside = (mover: Mover, x: number, y: number): boolean => {
  const far = mover.wide + 512
  return Math.abs(shortest(x - mover.x)) < far && Math.abs(shortest(y - mover.y)) < far
}

/** The line between two ends reaches so far in each direction that it crosses. */
function widen(outline: Float32Array, [x, y, toX, toY]: readonly number[]): void {
  for (let i = 0; i < WAYS; i++) {
    const angle = (i / WAYS) * 2 * Math.PI
    const [right, down] = [Math.cos(angle), Math.sin(angle)]
    const [one, two] = [x! * down - y! * right, toX! * down - toY! * right]
    if (one >= 0 === two >= 0) continue
    const way = one / (one - two)
    const far = (x! + (toX! - x!) * way) * right + (y! + (toY! - y!) * way) * down
    if (far > outline[i]!) outline[i] = far
  }
}

/** The same number between 0 and 1 for the same whole number. */
const chance = (number: number) => {
  const wild = Math.sin(number * 127.1 + 11.7) * 43758.5453
  return wild - Math.floor(wild)
}
