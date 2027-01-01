import { attribute, floor, max, mod, select, uniform, vec2, vec4 } from 'three/tsl'
import {
  BufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type Node,
  NodeMaterial,
  StreamDrawUsage,
  Vector2,
} from 'three/webgpu'
import type { Things } from './objects.ts'
import type { Plain } from './plain.ts'
import {
  createCaster,
  createMaterial,
  type Entry,
  FINISHED,
  type Lit,
  shadeOf,
  type Sorted,
  STANDS,
  WHITE,
} from './sorted.ts'
import { type Layer, PASS, type Stage } from './stage.ts'
import { SHRINKS } from './size.ts'
import { twice } from './twice.ts'
import { BIAS, type Found, LAST_BUCKET, STEP, type View } from './view.ts'

/** Numbers of a walker: where he is at the end of the turn, his cell, his way there, `packed`, his place in `Finished`. */
const STRIDE = 12
/** `packed`: his picture begins so far from his foot, in texels, and is mirrored or not. */
const [ASIDE, ACROSS] = [512, 1024]
/** What covers less of a pixel than this is not there, and hides nothing behind it. */
const LEAST = 1 / 64

/** What all of them have in common in a picture. */
export interface Shown {
  /** See `Moment.turnPart`. */
  turnPart: number
  /** So much of them shows, above 0. */
  share: number
  /** See `Size.texel`, `Size.near` and `Size.scaled`. */
  texel: number
  near: number
  scaled: boolean
  width: number
  height: number
  /** Pixels of a unit. */
  scale: number
}

/**
 * The plain people of a crowd. The graphics card works out where they stand between two turns, so the processor only
 * looks at them when the game or the camera has moved on. They are painted before the sorted list, and hide what is
 * behind them by their depth.
 */
export class Walkers {
  count = 0
  data = new Float32Array(1024 * STRIDE)
  /** Who it is, by his number in `Things`. */
  thing = new Uint16Array(1024)
  /** Counts up with each new list. */
  version = 0
  isSeen = false
  /** There is something that draws them. */
  isReady = false
  readonly half = uniform(new Vector2())
  /** Half a pixel, in units. */
  readonly margin = uniform(0)
  /** See `Size.texel`. */
  readonly texel = uniform(1)
  readonly near = uniform(1)
  /** 1 if they get smaller far away, see `SHRINKS`. */
  private readonly shrinks = uniform(0)
  private readonly part = uniform(0)
  private readonly share = uniform(1)

  private bucket = new Uint16Array(1024)
  private found = new Uint16Array(1024)
  /** Where each bucket begins. */
  private readonly start = new Uint32Array(LAST_BUCKET + 1)
  /** Where he lies in the list, as numbers. In an array, because fractions in fields are garbage. */
  private readonly place = new Float64Array(3)

  /** A new list begins. */
  begin(): void {
    this.count = 0
    this.start.fill(0)
  }

  /** One of `Things` belongs to it. `bucket`: where he is now. Until the next list nobody gets far from there. */
  add(i: number, bucket: number): void {
    if (this.count === this.found.length) this.grow()
    const one = this.count++
    this.found[one] = i
    this.bucket[one] = bucket
    this.start[bucket]!++
  }

  /** All are found: bring them into the order of painting, the farthest first. */
  finish(things: Things, supportOf: (address: number) => number): void {
    const { count, start, bucket, found, data, thing } = this
    let before = 0
    for (let i = LAST_BUCKET; i >= 0; i--) {
      const many = start[i]!
      start[i] = before
      before += many
    }
    // Of two in one bucket the first is on top
    for (let one = count - 1; one >= 0; one--) {
      const i = found[one]!
      const id = things.id[i]!
      const to = start[bucket[one]!]!++
      const at = to * STRIDE
      thing[to] = i
      data[at] = things.x[id]!
      data[at + 1] = things.y[id]!
      data[at + 2] = things.height[id]! + supportOf(things.address[i]!)
      data[at + 3] = things.cell[i]!
      data[at + 4] = things.dx[id]!
      data[at + 5] = things.dy[id]!
      data[at + 6] = things.dheight[id]!
    }
  }

  /** Gives each the picture of his step. */
  dress({ id }: Things, { place, mirrored }: Plain, { finished }: Sorted): void {
    const { count, data, thing } = this
    const { left, top, width, height, x, y } = finished!
    for (let one = 0; one < count; one++) {
      const at = one * STRIDE
      const who = id[thing[one]!]!
      const picture = place[who]!
      data[at + 7] = ((x[picture]! + ASIDE) * ACROSS + y[picture]! + ASIDE) * 2 + mirrored[who]!
      data[at + 8] = left[picture]!
      data[at + 9] = top[picture]!
      data[at + 10] = width[picture]!
      data[at + 11] = height[picture]!
    }
    this.version++
  }

  show({ turnPart, share, texel, near, scaled, width, height, scale }: Shown): void {
    this.isSeen = this.count > 0
    this.part.value = turnPart - 1
    this.share.value = share
    this.texel.value = texel
    this.near.value = near
    this.shrinks.value = Number(scaled)
    this.half.value.set(width / 2, height / 2)
    this.margin.value = 0.5 / scale
  }

  /** Puts one of them on the screen, as the card does. False if he is behind the eye. */
  locate(one: number, view: View): Found | undefined {
    const { data, place } = this
    const at = one * STRIDE
    const part = this.part.value
    place[0] = data[at]! + data[at + 4]! * part
    place[1] = data[at + 1]! + data[at + 5]! * part
    place[2] = data[at + 2]! + data[at + 6]! * part
    return view.locateAt(place) ? view.found : undefined
  }

  /**
   * An entry of the sorted list from the numbers of a walker, as `Sorted.person` writes one. `byDistance`: see `Size`.
   */
  entry(view: View, byDistance: boolean): Entry {
    const at = attribute<'vec4'>('at', 'vec4')
    const goes = attribute<'vec4'>('goes', 'vec4')
    const store = attribute<'vec4'>('store', 'vec4')
    const { half, margin } = this
    const map = at.xyz.add(goes.xyz.mul(this.part)).toVar()
    const bent = view.bend(view.worldPoint(map.xy, map.z)).toVar()
    const unit = view.zoom.x.mul(half.x).div(max(bent.z.add(view.back), 1))
    const middle = vec2(view.middle.x.add(1), view.middle.y.oneMinus()).mul(half)
    const foot = middle.add(vec2(bent.x, bent.y.negate()).mul(unit))
    // Whole pixels, see `Size.place`
    const pixel = margin.mul(2)
    const stands = byDistance ? foot : floor(foot.div(pixel).add(0.5)).mul(pixel)
    const far = max(view.bucketAt(bent.z, BIAS).sub(SHRINKS.from), 0)
    const shrunk = far
      .mul((this.shrinks as Node<'float'>).mul(SHRINKS.by / SHRINKS.over))
      .oneMinus()
    const size = (byDistance ? unit.mul(this.texel) : shrunk.mul(this.near)).toVar()
    const isMirrored = mod(goes.w, 2).greaterThan(0.5)
    const from = floor(goes.w.div(2)).toVar()
    const aside = floor(from.div(ACROSS)).sub(ASIDE)
    const above = mod(from, ACROSS).sub(ASIDE)
    const begins = select(isMirrored, aside.add(store.z).negate(), aside)
    const first = stands.add(vec2(begins, above).mul(size)).toVar()
    const last = first.add(store.zw.mul(size)).toVar()
    const end = store.xy.add(store.zw).toVar()
    const [left, right] = [
      select(isMirrored, end.x, store.x).toVar(),
      select(isMirrored, store.x, end.x),
    ]
    return {
      places: vec4(first.x, first.y, last.x, first.y).toVar(),
      middle: vec4(first.x, last.y, left, store.y).toVar(),
      source: vec4(right, store.y, left, end.y).toVar(),
      look: vec4(
        view.paintAt(bent.z, BIAS, at.w, STEP.sprite),
        this.share,
        WHITE,
        FINISHED
      ).toVar(),
      spot: vec4(map, STANDS).toVar(),
    }
  }

  private grow(): void {
    this.bucket = twice(this.bucket)
    this.found = twice(this.found)
    this.thing = new Uint16Array(this.found.length)
    this.data = new Float32Array(this.found.length * STRIDE)
  }
}

/** Draws them. Behind the layer `sorted`, which has their pictures. Nothing is made before a mission has a crowd. */
export function walkers(stage: Stage): Layer {
  const { walkers: list, game, sorted, scene, banks, view, looks, mods } = stage
  if (!list) return {}
  const mesh = new Mesh(new InstancedBufferGeometry(), new NodeMaterial())
  mesh.name = 'walkers'
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = PASS.walkers
  let buffer: InstancedInterleavedBuffer | undefined
  let version = -1

  /** The buffer of the card grows with the list. */
  const allocate = () => {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(6 * 3), 3))
    buffer = new InstancedInterleavedBuffer(list.data, STRIDE)
    buffer.setUsage(StreamDrawUsage)
    for (const [i, name] of ['at', 'goes', 'store'].entries())
      geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, 4 * i))
    mesh.geometry.dispose()
    mesh.geometry = geometry
  }

  const modded = shadeOf(mods)
  const restyle = () => {
    if (!list.isReady) return
    const { hd } = stage
    const { finished } = sorted
    const { byDistance, spritePixels } = looks
    const lit: Lit | undefined = hd && { hd, view }
    const read = () => list.entry(view, byDistance)
    ;(mesh.material as NodeMaterial).dispose()
    const margin = byDistance ? list.margin : undefined
    const shade = (seen: Node<'vec4'>) => {
      seen.a.lessThan(LEAST).discard()
      return modded(seen)
    }
    const material = createMaterial(
      banks,
      list.half,
      false,
      !spritePixels,
      margin,
      shade,
      lit,
      finished,
      read,
      true
    )
    material.depthWrite = true
    mesh.material = material
    if (lit) lit.hd.cast(mesh, createCaster(banks, list.half, lit, finished, read))
  }
  const make = () => {
    list.isReady = true
    allocate()
    restyle()
    scene.add(mesh)
  }
  return {
    restyle,
    mission() {
      if (game.crowd && !list.isReady) make()
    },
    draw() {
      mesh.visible = list.isSeen && list.isReady
      if (!mesh.visible) return
      if (buffer!.array !== list.data) allocate()
      const geometry = mesh.geometry as InstancedBufferGeometry
      geometry.instanceCount = list.count
      if (version === list.version) return
      version = list.version
      buffer!.clearUpdateRanges()
      buffer!.addUpdateRange(0, list.count * STRIDE)
      buffer!.needsUpdate = true
    },
  }
}
