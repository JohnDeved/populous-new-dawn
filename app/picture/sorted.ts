import {
  attribute,
  float,
  floor,
  Fn,
  fwidth,
  int,
  ivec2,
  mix,
  mod,
  select,
  texture,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  CustomBlending,
  type DataArrayTexture,
  DoubleSide,
  InstancedBufferGeometry,
  BufferAttribute,
  DynamicDrawUsage,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Vector2,
  type Node,
} from 'three/webgpu'
import type { Part } from '../parts.ts'
import { type Banks, TILES } from './banks.ts'
import { glow, shade } from './colours.ts'
import { PASS, type Stage } from './stage.ts'
import { twice } from './twice.ts'
import { paintOf } from './view.ts'

/**
 * Numbers per entry: 3 corners, 3 texture places, paint depth, opacity, tint, kind. Opacity 0
 * shows even the empty texels of a tile.
 */
const STRIDE = 16
/** Added to the kind of a picture that is turned. */
const TURNED = 4
/** From this kind on an entry is a triangle with a model tile, and its tint is its light. */
export const TILE_KIND = 16
const WHITE = -1
/** Lights of a tile. From here on it is a colour of the palette, and `RED` is for marks. */
export const COLOUR = 64
export const RED = COLOUR + 256
/** The tint of an entry with a tile is the light of its last corner times this, and that of the others. */
export const LAST = 1024
const BUCKETS = 3585

/**
 * Everything half transparent, back to front, for one draw call. Things come in any order,
 * each with its bucket and its place there. Of two at the same place the first is on top. All
 * places on the screen are units from the left top of the window.
 */
export class Sorted {
  /** The finished entries, in the order of painting. */
  readonly buffer = { count: 0, data: new Float32Array(1024 * STRIDE) }
  private entries = new Float32Array(1024 * STRIDE)
  private used = 0
  /** Linked lists from back to front: a thing is a run of entries that stay together. */
  private readonly head = new Int32Array(BUCKETS).fill(-1)
  private place = new Int32Array(1024)
  private next = new Int32Array(1024)
  private start = new Int32Array(1025)
  private things = 0
  private paint = 0
  private readonly banks: Banks

  constructor(banks: Banks) {
    this.banks = banks
  }

  clear(): void {
    this.used = this.things = 0
    this.head.fill(-1)
  }

  /** What is added from now on belongs to one thing. `cell` is `cellOf`, `step` counts from STEP. */
  begin(bucket: number, cell: number, step: number): void {
    if (this.things === this.next.length) {
      this.next = twice(this.next)
      this.start = twice(this.start)
      this.place = twice(this.place)
    }
    const thing = this.things++
    this.start[thing] = this.used
    const place = (this.place[thing] = cell * 16 + step)
    this.paint = paintOf(bucket, cell, step)
    // A layer adds its things in the order of their places, so this is short
    let [before, after] = [-1, this.head[bucket]!]
    while (after >= 0 && this.place[after]! > place) [before, after] = [after, this.next[after]!]
    this.next[thing] = after
    if (before < 0) this.head[bucket] = thing
    else this.next[before] = thing
  }

  /**
   * A picture of a file, over what this thing has so far. With `alpha` its bytes are colour
   * and opacity. `tint` is a number in the palette, or -1.
   */
  picture(
    file: number,
    number: number,
    x: number,
    y: number,
    width: number,
    height: number,
    mirrored = false,
    opacity = 1,
    alpha = false,
    tint = WHITE
  ): void {
    const { width: widths, height: heights, left, top } = this.banks.pictures[file]!
    const start = left[number]! + (mirrored ? widths[number]! : 0)
    const end = left[number]! + (mirrored ? 0 : widths[number]!)
    const v = top[number]!
    const at = this.entry(opacity, tint, 2 * file + Number(alpha))
    this.corner(at, 0, x, y, start, v)
    this.corner(at, 1, x + width, y, end, v)
    this.corner(at, 2, x, y + height, start, v + heights[number]!)
  }

  /**
   * A part of a picture in a box, turned to the left around its middle. `angle` is in radians. As
   * in the original the middles of the outer texels lie on the edges of the box.
   */
  turned(
    file: number,
    number: number,
    part: { x: number; y: number; width: number; height: number },
    x: number,
    y: number,
    width: number,
    height: number,
    angle: number,
    opacity: number
  ): void {
    const { left, top } = this.banks.pictures[file]!
    const at = this.entry(opacity, WHITE, 2 * file + TURNED)
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
    for (let i = 0; i < 3; i++) {
      const [across, along] = [Number(i === 1), Number(i === 2)]
      const [right, down] = [(across - 0.5) * width, (along - 0.5) * height]
      this.corner(
        at,
        i,
        x + width / 2 + right * cos + down * sin,
        y + height / 2 - right * sin + down * cos,
        left[number]! + part.x + 0.5 + across * (part.width - 1),
        top[number]! + part.y + 0.5 + along * (part.height - 1)
      )
    }
  }

  /** A triangle with a model tile, or white. Set its three corners next. */
  triangle(tile: number, light: number, opacity: number, last = light): number {
    return this.entry(opacity, last * LAST + light, TILE_KIND + tile)
  }

  /** A rectangle in a colour of the palette. */
  area(x: number, y: number, width: number, height: number, colour: number, opacity = 1): void {
    const [right, bottom] = [x + width, y + height]
    const one = this.triangle(TILES, COLOUR + colour, opacity)
    this.corner(one, 0, x, y, 0, 0)
    this.corner(one, 1, right, y, 0, 0)
    this.corner(one, 2, x, bottom, 0, 0)
    const two = this.triangle(TILES, COLOUR + colour, opacity)
    this.corner(two, 0, x, bottom, 0, 0)
    this.corner(two, 1, right, y, 0, 0)
    this.corner(two, 2, right, bottom, 0, 0)
  }

  corner(entry: number, corner: number, x: number, y: number, u: number, v: number): void {
    const { entries } = this
    entries[entry + 2 * corner] = x
    entries[entry + 2 * corner + 1] = y
    entries[entry + 6 + 2 * corner] = u
    entries[entry + 6 + 2 * corner + 1] = v
  }

  /** Bring all into the order of painting. */
  finish(): void {
    const { buffer, entries, head, next, start } = this
    if (buffer.data.length < this.used) buffer.data = new Float32Array(entries.length)
    const { data } = buffer
    start[this.things] = this.used
    let to = 0
    for (let bucket = BUCKETS - 1; bucket >= 0; bucket--) {
      for (let thing = head[bucket]!; thing >= 0; thing = next[thing]!) {
        const end = start[thing + 1]!
        for (let from = start[thing]!; from < end; from++) data[to++] = entries[from]!
      }
    }
    buffer.count = to / STRIDE
  }

  private entry(opacity: number, tint: number, kind: number): number {
    const at = this.used
    this.used += STRIDE
    if (this.used > this.entries.length) this.entries = twice(this.entries)
    const { entries } = this
    entries[at + 12] = this.paint
    entries[at + 13] = opacity
    entries[at + 14] = tint
    entries[at + 15] = kind
    return at
  }
}

/** Draws the list of the world. Last of its layers. */
export function sorted({ banks, exact, scene, sorted: list }: Stage): Part {
  const drawing = new SortedDrawing(list, banks, exact)
  scene.add(drawing.mesh)
  return {
    mission: () => drawing.mission(),
    draw: ({ screen }) => drawing.show(screen.width, screen.height),
  }
}

/** The mesh of a list. */
export class SortedDrawing {
  readonly mesh = new Mesh(new InstancedBufferGeometry())
  private readonly list: Sorted
  private readonly banks: Banks
  private readonly exact: boolean
  /** Half the size of the picture, in units. */
  private readonly half = uniform(new Vector2())
  private instances?: InstancedInterleavedBuffer

  constructor(list: Sorted, banks: Banks, exact: boolean) {
    this.list = list
    this.banks = banks
    this.exact = exact
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = PASS.sorted
  }

  /** The banks have new textures. */
  mission(): void {
    const old = this.mesh.material as NodeMaterial
    this.mesh.material = createMaterial(this.banks, this.half, this.exact)
    old.dispose()
  }

  /** Bring all into order for a picture of this size, in units. */
  show(width: number, height: number): void {
    const { list, mesh } = this
    this.half.value.set(width / 2, height / 2)
    list.finish()
    const { data, count } = list.buffer
    if (this.instances?.array !== data) this.allocate(data)
    const geometry = mesh.geometry as InstancedBufferGeometry
    geometry.instanceCount = count
    mesh.visible = count > 0
    const instances = this.instances!
    instances.clearUpdateRanges()
    instances.addUpdateRange(0, count * STRIDE)
    instances.needsUpdate = true
  }

  /** The card's buffer grows with the list. */
  private allocate(data: Float32Array): void {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(6 * 3), 3))
    this.instances = new InstancedInterleavedBuffer(data, STRIDE)
    this.instances.setUsage(DynamicDrawUsage)
    ;['places', 'middle', 'source', 'look'].forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.instances!, 4, 4 * i))
    )
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry
  }
}

function createMaterial(banks: Banks, half: Node<'vec2'>, exact: boolean): NodeMaterial {
  const [uv, look] = [varying(vec2(0)), varying(vec4(0))]
  const material = new NodeMaterial()
  material.vertexNode = Fn(() => {
    const places = attribute<'vec4'>('places', 'vec4')
    const middle = attribute<'vec4'>('middle', 'vec4')
    const source = attribute<'vec4'>('source', 'vec4')
    const kind = attribute<'vec4'>('look', 'vec4').w
    // 0 1 2, 2 1 3. The fourth corner follows from the others, a triangle has none
    const i = int(vertexIndex)
    const corner = select(
      i.lessThan(3),
      i,
      select(i.equal(4), int(1), select(i.equal(3), int(2), int(3)))
    )
    const of = (a: Node<'vec2'>, b: Node<'vec2'>, c: Node<'vec2'>) => {
      const fourth = select(kind.lessThan(TILE_KIND), b.add(c).sub(a), c)
      return select(
        corner.equal(0),
        a,
        select(corner.equal(1), b, select(corner.equal(2), c, fourth))
      )
    }
    uv.assign(of(middle.zw, source.xy, source.zw))
    const given = attribute<'vec4'>('look', 'vec4')
    const { z: tint } = given
    const light = select(corner.equal(2), floor(tint.div(LAST)), mod(tint, LAST))
    look.assign(vec4(given.x, given.y, select(kind.lessThan(TILE_KIND), tint, light), given.w))
    const place = of(places.xy, places.zw, middle.xy).toVar()
    // Direct3D 5 had the middle of a pixel on the whole number. A little less, or the edge of a
    // picture goes through the middle of our pixels. `View` has moved the triangles already
    if (exact) place.addAssign(select(kind.lessThan(TILE_KIND), float(0.45), float(0)))
    return vec4(
      place.x.div(half.x).sub(1),
      float(1).sub(place.y.div(half.y)),
      attribute<'vec4'>('look', 'vec4').x,
      1
    )
  })()

  const { store, colours, tiles } = banks
  /** One texel of a picture, its colour multiplied by its opacity. */
  const texel = Fn(([place, kind]: [Node<'vec2'>, Node<'float'>]) => {
    const file = floor(kind.div(2))
    const byte = textureLoad(store, ivec2(place), int(0)).depth(int(file))
    const row = kind.sub(file.mul(2))
    const colour = textureLoad(colours, ivec2(int(byte.x.mul(255).add(0.5)), int(row)), int(0))
    return vec4(colour.rgb, 1).mul(colour.a).mul(byte.y)
  })
  /**
   * Sharp at any size: blends only within one pixel of the screen at each edge of a texel.
   * The original's cards blended everywhere, but only in pictures that are not in their own
   * size.
   */
  const picture = Fn(([given, tint]: [Node<'float'>, Node<'float'>]) => {
    const turned = given.greaterThanEqual(TURNED)
    const kind = select(turned, given.sub(TURNED), given).toVar()
    const size = fwidth(uv).toVar()
    const seam = floor(uv.add(0.5))
    const sharp = seam.add(uv.sub(seam).div(size.max(0.0001)).clamp(-0.5, 0.5)).sub(0.5)
    const plain = size.sub(1).abs().length().lessThan(0.01)
    const original = select(plain, floor(uv.add(0.1)), uv.sub(0.5))
    const place = select(turned, uv.sub(0.5), exact ? original : sharp).toVar()
    const corner = floor(place).toVar()
    const part = place.sub(corner).toVar()
    const at = (x: number, y: number) => texel(corner.add(vec2(x, y)), kind)
    const sum = mix(
      mix(at(0, 0), at(1, 0), part.x),
      mix(at(0, 1), at(1, 1), part.x),
      part.y
    ).toVar()
    // The original leaves out what is covered by less than half
    const cover = sum.a.sub(0.5).div(exact ? 0.0001 : fwidth(sum.a).max(0.0001))
    const cut = sum.mul(cover.add(0.5).clamp())
    const colour = textureLoad(colours, ivec2(int(tint.max(0)), int(0)), int(0))
    return select(turned, cut, sum).mul(
      select(tint.lessThan(0), vec4(float(1)), vec4(colour.rgb, 1))
    )
  })
  const tile = Fn(([number, light]: [Node<'float'>, Node<'float'>]) => {
    const lit = litTile(tiles, number, uv, light.min(32)).toVar()
    const own = textureLoad(colours, ivec2(int(light.sub(COLOUR - 0.5).clamp(0, 255)), int(0)))
    const marked = select(
      light.lessThan(RED - 0.5),
      own.rgb,
      lit.rgb.mul(vec3(1, 32 / 255, 32 / 255))
    )
    const colour = select(
      light.lessThan(COLOUR - 0.5),
      litTile(tiles, number, uv, light).rgb,
      marked
    )
    return vec4(colour, 1).mul(select(look.y.greaterThan(0), lit.a.mul(look.y), 1))
  })
  material.fragmentNode = Fn(() => {
    const kind = floor(look.w.add(0.5)).toVar()
    return select(
      kind.lessThan(TILE_KIND),
      picture(kind, look.z).mul(look.y),
      tile(kind.sub(TILE_KIND), look.z)
    )
  })()
  Object.assign(material, {
    side: DoubleSide,
    // Or Three.js draws all backs first, and then all fronts
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    toneMapped: false,
    fog: false,
  })
  return material
}

/**
 * Colour and opacity of a model tile in some light. Number `TILES` is white. The original leaves
 * out half a texel at each edge of a tile.
 */
export function litTile(
  tiles: DataArrayTexture,
  number: Node<'float'>,
  place: Node<'vec2'>,
  light: Node<'float'>
): Node<'vec4'> {
  const layer = int(floor(number.add(0.5)))
  const inside = place.mul(31 / 32).add(1 / 64)
  const texel = texture(tiles, inside).depth(layer).level(int(0)).toVar()
  const colour = select(layer.equal(TILES), vec3(1), texel.rgb)
  return vec4(
    colour.mul(shade(light)).add(glow(light)).min(1),
    select(layer.equal(TILES), 1, texel.a)
  )
}
