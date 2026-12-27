/**
 * The picture as a tube of 1998 shows it: 480 lines drawn by beams that get wider the brighter they
 * are, strips of red, green and blue, light that spreads in the glass, and the glass itself.
 *
 * Light is added as light, so on average the picture is as bright as without all this. The strips
 * are whole pixels of the display, and a beam is seen through the width of a pixel. So there are no
 * patterns: where the lines come too close together they melt into an even picture.
 */
import {
  clamp,
  exp,
  floor,
  Fn,
  fwidth,
  max,
  mix,
  mod,
  screenCoordinate,
  select,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  LinearFilter,
  type Node,
  NodeMaterial,
  QuadMesh,
  RenderTarget,
  type Texture,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu'
import type { Tube } from '../parts.ts'

/** The light of a tube grows with this power of its signal, and that of our displays with that one. */
const [TUBE, DISPLAY] = [2.4, 2.2]
/** Half the width of a beam where the picture is dark, and where it is white, in lines. */
const [THIN, WIDE] = [0.21, 0.4]
/** Lines with fewer pixels than the first are not drawn, from the second on they are as they should. */
const [FEWEST, ENOUGH] = [1.8, 3]
/** How much of the light goes through the wrong strips. */
const LEAK = 0.25
/** The light in the glass is worked out in a picture so much smaller. */
const SMALLER = 4
/** Weights of the pixels of that picture around the middle one. */
const SPREAD = [0.2, 0.16, 0.12, 0.07, 0.04, 0.01]
/** Units from the middle of the place that is read to where it is read, across and down. */
const APART = { monitor: [0.2, 0.22], television: [0.6, 0.22] } as const
/** How far the sides bend at a full curve: across at the top, and down at the sides. */
const BENDS = { monitor: [0.022, 0.032], television: [0.045, 0.06] } as const
/** How much darker the corners are at a full curve. */
const DARKER = 0.3

const light = (signal: Node<'vec3'>) => signal.max(0).pow(TUBE)

export class TubePicture {
  private readonly renderer: WebGPURenderer
  private readonly small = [0, 1].map(
    () => new RenderTarget(1, 1, { depthBuffer: false, magFilter: LinearFilter })
  ) as [RenderTarget, RenderTarget]
  private readonly spreads: [NodeMaterial, NodeMaterial]
  private readonly glass = new NodeMaterial()
  private readonly quad = new QuadMesh(this.glass)
  private kind: Tube['kind'] = 'off'
  private source: Texture | undefined

  /** Lines down the picture, and pixels of the display for each. */
  private readonly lines = uniform(480)
  private readonly pixels = uniform(1)
  /** Height of the picture in its width. */
  private readonly shape = uniform(1)
  /** Pixels in a strip of the mask. */
  private readonly strip = uniform(1)
  private readonly bends = uniform(new Vector2())
  private readonly texel = uniform(new Vector2())
  private readonly amounts = {
    lines: uniform(0),
    mask: uniform(0),
    glow: uniform(0),
    curve: uniform(0),
  }

  constructor(renderer: WebGPURenderer) {
    this.renderer = renderer
    this.spreads = [new NodeMaterial(), new NodeMaterial()]
  }

  dispose(): void {
    for (const part of [...this.small, ...this.spreads, this.glass]) part.dispose()
  }

  /** Shows `source` in the window. `scale`: pixels for a line of the original. */
  show(source: Texture, { kind, ...amounts }: Tube, scale: number): void {
    if (kind === 'off') return
    const { small, spreads, renderer, quad, glass } = this
    const { width, height } = source.image as { width: number; height: number }
    for (const target of small) {
      target.setSize(Math.ceil(width / SMALLER), Math.ceil(height / SMALLER))
    }
    if (source !== this.source || kind !== this.kind) {
      this.source = source
      this.kind = kind
      this.build(source, kind)
    }
    this.lines.value = height / scale
    this.pixels.value = scale
    this.shape.value = height / width
    // A television has fewer and wider ones
    this.strip.value = Math.max(Math.round(scale / (kind === 'television' ? 3 : 4.5)), 1)
    this.texel.value.set(1 / small[0].width, 1 / small[0].height)
    bendOf({ kind, ...amounts }, this.bends.value)
    this.amounts.lines.value = amounts.lines
    this.amounts.mask.value = amounts.mask
    this.amounts.glow.value = amounts.glow
    this.amounts.curve.value = amounts.curve
    if (amounts.glow) {
      for (const i of [0, 1] as const) {
        renderer.setRenderTarget(small[i])
        quad.material = spreads[i]
        quad.render(renderer)
      }
    }
    renderer.setRenderTarget(null)
    quad.material = glass
    quad.render(renderer)
  }

  private build(source: Texture, kind: 'monitor' | 'television'): void {
    const { small, spreads, texel } = this
    const spread = (
      from: Texture,
      across: Node<'vec2'>,
      read: (colour: Node<'vec3'>) => Node<'vec3'>
    ) =>
      Fn(() => {
        const sum = vec3(0).toVar()
        SPREAD.forEach((weight, i) => {
          for (const way of i ? [-i, i] : [0]) {
            sum.addAssign(read(texture(from, uv().add(across.mul(way))).rgb).mul(weight))
          }
        })
        return vec4(sum, 1)
      })()
    // Signals in one direction, then as they are in the other: light would lose its dark steps
    spreads[0].fragmentNode = spread(source, vec2(texel.x, 0), colour => colour)
    spreads[1].fragmentNode = spread(small[0].texture, vec2(0, texel.y), colour => colour)
    this.glass.fragmentNode = this.seen(source, kind)
    for (const material of [...spreads, this.glass]) {
      material.depthTest = material.depthWrite = false
      material.needsUpdate = true
    }
  }

  private seen(source: Texture, kind: 'monitor' | 'television'): Node<'vec4'> {
    const { lines, pixels, shape, strip, bends, small, amounts } = this
    const [across, down] = APART[kind]
    return Fn(() => {
      const flat = uv().mul(2).sub(1).toVar()
      const bent = flat.mul(flat.yx.mul(flat.yx).mul(bends).add(1)).toVar()
      const place = bent.add(1).div(2).toVar()
      const plain = light(texture(source, place).rgb)

      // The three nearest lines, each with what the picture has in its height
      const row = place.y.mul(lines).toVar()
      const middle = floor(row).add(0.5).toVar()
      const width = fwidth(row).toVar()
      const aside = shape.mul(across).div(lines)
      const drawn = vec3(0).toVar()
      for (const next of [-1, 0, 1]) {
        const line = middle.add(next).toVar()
        const read = (way: number) =>
          texture(source, vec2(place.x.add(aside.mul(way)), line.add(down * way).div(lines))).rgb
        const colour = light(read(1).add(read(-1)).div(2)).toVar()
        const half = mix(vec3(THIN), vec3(WIDE), colour.sqrt())
        // As wide as the beam and the pixel together
        const wide = half.mul(half).add(width.mul(width).div(12)).toVar()
        const far = row.sub(line)
        const beam = exp(far.mul(far).negate().div(wide.mul(2))).div(wide.mul(2 * Math.PI).sqrt())
        drawn.addAssign(colour.mul(beam))
      }
      const enough = smoothstep(FEWEST, ENOUGH, pixels).mul(amounts.lines)
      const lit = mix(plain, drawn, enough).toVar()

      // Red, green and blue side by side. White light needs all, so there less is held back
      const at = floor(screenCoordinate.xy.div(strip)).toVar()
      const shifted = kind === 'television' ? at.x.add(mod(floor(at.y.div(3)), 2).mul(3)) : at.x
      const which = mod(shifted, kind === 'television' ? 6 : 3).toVar()
      const own = mod(which, 3)
      const strips = vec3(
        select(own.lessThan(0.5), 1, LEAK),
        select(own.sub(1).abs().lessThan(0.5), 1, LEAK),
        select(own.greaterThan(1.5), 1, LEAK)
      ).toVar()
      // Between two holes of a television's mask there is a little metal
      if (kind === 'television') {
        const metal = which.lessThan(2.5).and(mod(at.y, 3).lessThan(0.5))
        strips.mulAssign(select(metal, 0.55, 1))
      }
      const usual = (1 + 2 * LEAK) / 3 - (kind === 'television' ? 0.04 : 0)
      const held = amounts.mask.mul(lit.sqrt().oneMinus().mul(0.55).add(0.35))
      lit.mulAssign(mix(vec3(1), strips.div(usual), held))

      const around = light(texture(small[1].texture, place).rgb)
      lit.assign(mix(lit, around, amounts.glow.mul(0.16)).add(around.mul(amounts.glow).mul(0.1)))

      const far = bent.mul(bent).toVar()
      lit.mulAssign(
        far.x.mul(far.y).add(far.x.add(far.y).mul(0.15)).mul(amounts.curve).mul(DARKER).oneMinus()
      )
      // Beyond the glass it is dark. Its corners are round
      const corner = max(bent.abs().sub(vec2(1).sub(amounts.curve.mul(0.06))), 0)
      const edge = corner.length().sub(amounts.curve.mul(0.06)).toVar()
      const inside = clamp(edge.negate().div(fwidth(edge).max(1e-5)).add(0.5), 0, 1)
      const glass = select(amounts.curve.greaterThan(0), inside, 1)
      return vec4(
        lit
          .clamp(0, 1)
          .pow(1 / DISPLAY)
          .mul(glass),
        1
      )
    })()
  }
}

/** How far the glass bends the picture across and down. */
function bendOf({ kind, curve }: Tube, bends: { set(x: number, y: number): unknown }): void {
  if (kind === 'off') bends.set(0, 0)
  else bends.set(BENDS[kind][0] * curve, BENDS[kind][1] * curve)
}

const bends = new Vector2()

/** What of the picture is seen at a place of the window, both from 0 to 1. The same as in the shader. */
export function throughGlass(tube: Tube, x: number, y: number): { x: number; y: number } {
  bendOf(tube, bends)
  const [across, down] = [2 * x - 1, 2 * y - 1]
  return {
    x: (across * (1 + bends.x * down * down) + 1) / 2,
    y: (down * (1 + bends.y * across * across) + 1) / 2,
  }
}
