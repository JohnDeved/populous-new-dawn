import {
  attribute,
  float,
  floor,
  Fn,
  fwidth,
  int,
  ivec2,
  mix,
  select,
  step,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type Node,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  StreamDrawUsage,
  Vector2,
  Vector4,
} from 'three/webgpu'
import { type Banks, EFFECTS } from './banks.ts'
import type { Colours } from './colours.ts'
import { twice } from './twice.ts'

/**
 * Numbers per entry: four corners, the part of the picture, colour, opacity, kind, and whether the
 * card blends its texels.
 */
export const STRIDE = 16
export const [PLAIN, PICTURE, SHAPE, ALPHA] = [0, 1, 2, 3] as const

/** From the original's middle of a pixel, a whole number, to ours. */
const SHIFT = 0.45

/** A number of the palette as 0xrrggbb. */
export function rgb({ pixels }: Colours, number: number): number {
  const pixel = pixels[number]!
  return ((pixel & 255) << 16) | (pixel & 0xff00) | ((pixel >> 16) & 255)
}

/**
 * Flat shapes in one colour and pictures of HFX, for one draw. They lie over each other in the
 * order in which they were added. Places are units, colours are numbers as 0xrrggbb.
 */
export class Flat {
  count = 0
  /** The card does not have it yet. */
  private isNew = true
  /** What is added from now on shows only so much. */
  fade = 1
  data = new Float32Array(256 * STRIDE)
  readonly mesh = new Mesh(new InstancedBufferGeometry())
  private readonly banks: Banks
  private readonly exact: boolean
  /** Half the size of what is drawn on. */
  private readonly half = uniform(new Vector2())
  /** The list may be turned and enlarged: around this point, to this point, so much. */
  private readonly from = uniform(new Vector2())
  private readonly to = uniform(new Vector2())
  private readonly turned = uniform(new Vector2(1, 0))
  private readonly enlarged = uniform(new Vector2(1, 1))
  /** Nothing shows left of, above, right of and below this. */
  private readonly window = uniform(new Vector4(-1e6, -1e6, 1e6, 1e6))
  private instances?: InstancedInterleavedBuffer

  constructor(banks: Banks, exact: boolean) {
    this.banks = banks
    this.exact = exact
    this.mesh.frustumCulled = false
    // Until `show`
    this.mesh.visible = false
    this.mesh.material = this.createMaterial()
    this.allocate()
  }

  /**
   * Show the list in a window. In the list its rectangle starts at 0, 0 and has this width and
   * height. It is turned clockwise around the middle, and enlarged. `right` and `down`: so far from the middle of
   * the rectangle lies what is shown in the middle of the window.
   */
  turn(
    place: { x: number; y: number; width: number; height: number },
    [width, height]: readonly [number, number],
    angle: number,
    size: number,
    right = 0,
    down = 0
  ) {
    const { x, y } = place
    this.from.value.set(width / 2 + right, height / 2 + down)
    this.to.value.set(x + place.width / 2, y + place.height / 2)
    this.turned.value.set(Math.cos(angle), Math.sin(angle))
    // First turned and then stretched, as the land below
    this.enlarged.value.set((size * place.width) / width, (size * place.height) / height)
    this.window.value.set(x, y, x + place.width, y + place.height)
  }

  clear(): void {
    this.count = 0
    this.isNew = true
  }

  /** Any shape with four corners, in their order around it. */
  quad(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    dx: number,
    dy: number,
    colour: number,
    opacity = 1
  ): void {
    const at = this.entry(ax, ay, bx, by, cx, cy, dx, dy)
    this.data[at + 12] = colour
    this.data[at + 13] = opacity * this.fade
    this.data[at + 14] = PLAIN
  }

  triangle(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    colour: number,
    opacity = 1
  ): void {
    this.quad(ax, ay, bx, by, cx, cy, cx, cy, colour, opacity)
  }

  rectangle(
    left: number,
    top: number,
    right: number,
    bottom: number,
    colour: number,
    opacity = 1
  ): void {
    this.quad(left, top, right, top, right, bottom, left, bottom, colour, opacity)
  }

  /**
   * A picture of HFX. With SHAPE all of it has the colour, with ALPHA its bytes are colour and
   * opacity, and the colour tints them.
   */
  picture(
    number: number,
    x: number,
    y: number,
    opacity = 1,
    kind: number = PICTURE,
    colour = 0xffffff,
    width = this.banks.pictures[EFFECTS]!.width[number]!,
    height = this.banks.pictures[EFFECTS]!.height[number]!
  ): void {
    const pictures = this.banks.pictures[EFFECTS]!
    // The store has only the part that is not empty
    const across = width / pictures.width[number]!
    const down = height / pictures.height[number]!
    const left = x + pictures.cutLeft[number]! * across
    const top = y + pictures.cutTop[number]! * down
    const right = left + pictures.cutWidth[number]! * across
    const bottom = top + pictures.cutHeight[number]! * down
    // The original draws a picture in another size from the middle of the first texel to the middle
    // of the last
    const blended = this.exact && (across !== 1 || down !== 1)
    const edge = blended ? 0.5 : 0
    const at = this.entry(left, top, right, top, right, bottom, left, bottom)
    const { data } = this
    data[at + 8] = pictures.left[number]! + edge
    data[at + 9] = pictures.top[number]! + edge
    data[at + 10] = pictures.left[number]! + pictures.storeWidth[number]! - edge
    data[at + 11] = pictures.top[number]! + pictures.storeHeight[number]! - edge
    data[at + 12] = colour
    data[at + 13] = opacity * this.fade
    data[at + 14] = kind
    data[at + 15] = blended ? 1 : 0
  }

  private entry(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    dx: number,
    dy: number
  ): number {
    const at = this.count++ * STRIDE
    this.isNew = true
    if (at === this.data.length) this.data = twice(this.data)
    const { data } = this
    data[at] = ax
    data[at + 1] = ay
    data[at + 2] = bx
    data[at + 3] = by
    data[at + 4] = cx
    data[at + 5] = cy
    data[at + 6] = dx
    data[at + 7] = dy
    return at
  }

  /** Hand the list to the card. It is drawn on something of this size, in units. */
  show(width: number, height: number): void {
    const { mesh, data, count } = this
    this.half.value.set(width / 2, height / 2)
    mesh.visible = count > 0
    if (!count) return
    if (this.instances?.array !== data) this.allocate()
    if (!this.isNew) return
    this.isNew = false
    const instances = this.instances!
    ;(mesh.geometry as InstancedBufferGeometry).instanceCount = count
    instances.clearUpdateRanges()
    instances.addUpdateRange(0, count * STRIDE)
    instances.needsUpdate = true
  }

  /** The card's buffer grows with the list. */
  private allocate(): void {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(6 * 3), 3))
    this.instances = new InstancedInterleavedBuffer(this.data, STRIDE)
    // A new version goes to the card once. As a dynamic one it would go again for each pass
    this.instances.setUsage(StreamDrawUsage)
    ;['upper', 'lower', 'source', 'look'].forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.instances!, 4, 4 * i))
    )
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry
  }

  private createMaterial(): NodeMaterial {
    const { half, from, to, turned, enlarged, window, exact } = this
    const { store, colours } = this.banks
    const [uv, tint] = [varying(vec2(0)), varying(vec4(0))]
    const [kind, blends, at] = [varying(float(0)), varying(float(0)), varying(vec2(0))]
    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      const [upper, lower] = [
        attribute<'vec4'>('upper', 'vec4'),
        attribute<'vec4'>('lower', 'vec4'),
      ]
      const source = attribute<'vec4'>('source', 'vec4')
      // 0 1 2, 0 2 3
      const i = int(vertexIndex)
      const corner = select(i.lessThan(3), i, select(i.equal(3), int(0), i.sub(2))).toVar()
      const of = (a: Node<'vec2'>, b: Node<'vec2'>, c: Node<'vec2'>, d: Node<'vec2'>) =>
        select(corner.equal(0), a, select(corner.equal(1), b, select(corner.equal(2), c, d)))
      uv.assign(of(source.xy, source.zy, source.zw, source.xw))
      const look = attribute<'vec4'>('look', 'vec4')
      const { x: colour, y: opacity } = look
      const red = floor(colour.div(65536))
      const green = floor(colour.sub(red.mul(65536)).div(256))
      const blue = colour.sub(red.mul(65536)).sub(green.mul(256))
      tint.assign(vec4(vec3(red, green, blue).div(255), 1).mul(opacity))
      kind.assign(look.z)
      blends.assign(look.w)
      const way = of(upper.xy, upper.zw, lower.xy, lower.zw).sub(from).toVar()
      const across = way.x.mul(turned.x).sub(way.y.mul(turned.y))
      const down = way.x.mul(turned.y).add(way.y.mul(turned.x))
      const place = to.add(vec2(across, down).mul(enlarged)).toVar()
      // The original's card had pixel centres at whole numbers. A little less, or the edge of a
      // picture goes through the middle of our pixels
      if (exact) place.addAssign(SHIFT)
      at.assign(place)
      return vec4(place.x.div(half.x).sub(1), float(1).sub(place.y.div(half.y)), 0, 1)
    })()

    /** One texel, its colour multiplied by its opacity. */
    const texel = (place: Node<'vec2'>, of: Node<'float'>) => {
      const byte = textureLoad(store, ivec2(place), int(0)).depth(int(EFFECTS)).toVar()
      const number = int(byte.x.mul(255).add(0.5))
      const own = textureLoad(colours, ivec2(number, int(select(of.equal(ALPHA), 1, 0))), int(0))
      return select(of.equal(SHAPE), vec4(1), vec4(own.rgb, 1).mul(own.a)).mul(byte.y)
    }
    material.fragmentNode = Fn(() => {
      const kindOf = floor(kind.add(0.5)).toVar()
      const scaled = blends.greaterThan(0.5)
      // Sharp at any size: blends only within a pixel of the screen at each edge of a texel. The
      // original's card blended everywhere, but only in pictures that are not in their own size
      const size = fwidth(uv).toVar()
      const seam = floor(uv.add(0.5))
      const sharp = seam.add(uv.sub(seam).div(size.max(0.0001)).clamp(-0.5, 0.5)).sub(0.5)
      const original = select(scaled, uv.sub(size.mul(0.5 - SHIFT)).sub(0.5), floor(uv))
      const place = (exact ? original : sharp).toVar()
      const corner = floor(place).toVar()
      const part = place.sub(corner)
      const near = (x: number, y: number) => texel(corner.add(vec2(x, y)), kindOf)
      const sum = mix(
        mix(near(0, 0), near(1, 0), part.x),
        mix(near(0, 1), near(1, 1), part.x),
        part.y
      ).toVar()
      // It left out what is less than half covered
      if (exact) sum.mulAssign(select(scaled, step(0.5, sum.a), 1))
      const inside = step(window.xy, at).mul(step(at, window.zw))
      return select(kindOf.equal(PLAIN), vec4(1), sum).mul(tint).mul(inside.x.mul(inside.y))
    })()
    return Object.assign(material, {
      side: DoubleSide,
      // Or Three.js draws all backs first, and then all fronts
      forceSinglePass: true,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
  }
}
