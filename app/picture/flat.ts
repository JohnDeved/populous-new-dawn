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
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type Node,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Vector2,
  Vector4,
} from 'three/webgpu'
import { type Banks, EFFECTS, STORE } from './banks.ts'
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
  data = new Float32Array(256 * STRIDE)
  readonly mesh = new Mesh(new InstancedBufferGeometry(), new NodeMaterial())
  private readonly banks: Banks
  private readonly exact: boolean
  /** Half the size of what is drawn on. */
  private readonly half = uniform(new Vector2())
  /** The list may be turned and enlarged: around this point, to this point, so much. */
  private readonly from = uniform(new Vector2())
  private readonly to = uniform(new Vector2())
  private readonly turned = uniform(new Vector2(1, 0))
  /** Nothing shows left of, above, right of and below this. */
  private readonly window = uniform(new Vector4(-1e6, -1e6, 1e6, 1e6))
  private instances?: InstancedInterleavedBuffer

  constructor(banks: Banks, exact: boolean) {
    this.banks = banks
    this.exact = exact
    this.mesh.frustumCulled = false
  }

  /**
   * Show the list in a window, where a rectangle of the same size starts at 0, 0 in the list. It is
   * turned clockwise around the middle, and enlarged.
   */
  turn(
    place: { x: number; y: number; width: number; height: number },
    angle: number,
    size: number
  ) {
    const { x, y, width, height } = place
    this.from.value.set(width / 2, height / 2)
    this.to.value.set(x + width / 2, y + height / 2)
    this.turned.value.set(Math.cos(angle), Math.sin(angle)).multiplyScalar(size)
    this.window.value.set(x, y, x + width, y + height)
  }

  clear(): void {
    this.count = 0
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
    this.data[at + 13] = opacity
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
    const { width: widths, height: heights, left, top } = this.banks.pictures[EFFECTS]!
    const at = this.entry(x, y, x + width, y, x + width, y + height, x, y + height)
    const { data } = this
    data[at + 8] = left[number]!
    data[at + 9] = top[number]!
    data[at + 10] = left[number]! + widths[number]!
    data[at + 11] = top[number]! + heights[number]!
    data[at + 12] = colour
    data[at + 13] = opacity
    data[at + 14] = kind
    data[at + 15] = 0
    if (this.exact && (width !== widths[number] || height !== heights[number])) this.scale(at)
  }

  /**
   * The original draws a picture in another size without its empty border, and from the middle of
   * the first texel to the middle of the last.
   */
  protected scale(at: number): void {
    const { data } = this
    const texels = this.banks.store.image.data as Uint8Array
    const [x, y, u, v] = [data[at]!, data[at + 1]!, data[at + 8]!, data[at + 9]!]
    const [columns, rows] = [data[at + 10]! - u, data[at + 11]! - v]
    const [across, down] = [(data[at + 4]! - x) / columns, (data[at + 5]! - y) / rows]
    let [left, top, right, bottom] = [columns, rows, 0, 0]
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        if (!texels[2 * ((EFFECTS * STORE + v + row) * STORE + u + column) + 1]) continue
        left = Math.min(left, column)
        top = Math.min(top, row)
        right = Math.max(right, column + 1)
        bottom = Math.max(bottom, row + 1)
      }
    }
    data[at] = data[at + 6] = x + left * across
    data[at + 1] = data[at + 3] = y + top * down
    data[at + 2] = data[at + 4] = x + right * across
    data[at + 5] = data[at + 7] = y + bottom * down
    data[at + 8] = u + left + 0.5
    data[at + 9] = v + top + 0.5
    data[at + 10] = u + right - 0.5
    data[at + 11] = v + bottom - 0.5
    data[at + 15] = 1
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

  /** The banks have new textures. */
  mission(): void {
    const old = this.mesh.material as NodeMaterial
    this.mesh.material = this.createMaterial()
    old.dispose()
  }

  /** Hand the list to the card. It is drawn on something of this size, in units. */
  show(width: number, height: number): void {
    const { mesh, data, count } = this
    this.half.value.set(width / 2, height / 2)
    mesh.visible = count > 0
    if (!count) return
    if (this.instances?.array !== data) this.allocate()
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
    this.instances.setUsage(DynamicDrawUsage)
    ;['upper', 'lower', 'source', 'look'].forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.instances!, 4, 4 * i))
    )
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry
  }

  private createMaterial(): NodeMaterial {
    const { half, from, to, turned, window, exact } = this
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
      const place = to.add(vec2(across, down)).toVar()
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
