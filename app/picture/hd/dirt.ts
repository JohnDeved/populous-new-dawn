/**
 * Dirt on what has come out of the ground. Right above the ground all of the wall is covered, and higher up there are
 * only patches, because more has fallen off. It lies around the model in one piece and moves with it.
 */
import { atan, max, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { Slope } from '../crisp.ts'
import type { Hd } from './hd.ts'

/** Units of a texel of the land, half the width of a large model, and how high dirt clings to one, in camera units. */
const [TEXEL, AROUND, HIGH] = [8, 350, 330]
/** Its crumbs are so many times finer than the clods on the ground. */
const CRUMBS = 2.5

export class Dirt {
  private readonly hd: Hd
  private readonly point: Node<'vec3'>
  private readonly home: Node<'vec3'>
  private readonly much: Node<'float'>
  private readonly size: Node<'float'>
  /** The place around the model and up, in cells, and how that goes from one pixel to the next. */
  private readonly along: Node<'vec2'>
  private readonly slope: Slope

  /**
   * Make it where all pixels come along. `point`: the flat place of a pixel of the wall. `home`: that of the model, on
   * the ground, and `height` its own height. `much`: how much dirt it has, and `size`, how large it is, 0 to 1.
   */
  constructor(
    hd: Hd,
    point: Node<'vec3'>,
    home: Node<'vec3'>,
    height: Node<'float'>,
    much: Node<'float'>,
    size: Node<'float'>
  ) {
    this.hd = hd
    this.point = point
    this.home = home
    this.much = much
    this.size = size
    const from = point.sub(vec3(home.x, height, home.z)).toVar()
    const place = vec2(atan(from.z, from.x).mul(size.mul(AROUND)), from.y).toVar()
    this.along = place
      .div(TEXEL)
      .floor()
      .add(0.5)
      .mul(TEXEL / 256)
      .toVar()
    this.slope = new Slope(place.div(256))
  }

  /** Its light, and how much of it is there. `out`: where the wall looks, `above`: how high this is over the foot. */
  on(out: Node<'vec3'>, above: Node<'float'>): Node<'vec4'> {
    const { hd, point, home, much, size, along, slope } = this
    const { materials } = hd
    const { camera } = hd.view
    const map = camera.add(point.xz.mul(2)).div(512)
    const { colour, slopes, rough } = materials.heap(map, along.mul(CRUMBS), slope)
    // Patches of two sizes and single crumbs. Small things have small ones, and each thing has its own
    const cell = camera.add(home.xz.mul(2)).div(512).floor()
    const large = materials.wander(along.mul(1.5).div(size.sqrt()).add(cell.mul(0.37))).toVar()
    const small = materials.wander(along.mul(5.9).add(cell.mul(0.61))).toVar()
    const uneven = large.x
      .mul(1.1)
      .add(small.x.mul(0.7))
      .add(small.y.mul(0.55))
      .add(rough.mul(0.3))
      .toVar()
    const up = above.div(size.sqrt().mul(HIGH)).toVar()
    // The foot came out last: it is covered on all sides, and is the last to be clean
    const foot = up.mul(2.4).oneMinus().max(0).mul(much).mul(1.3)
    const clings = much
      .mul(1.5)
      .sub(0.55)
      .sub(up.min(1).mul(0.62))
      .sub(up.mul(0.12))
      .add(uneven)
      .add(foot)
    // Around them dust, through which one sees the wall
    const dust = much.mul(0.4).mul(up.mul(-0.5).add(1).max(0.25)).mul(uneven.add(1)).clamp(0, 0.6)
    const normal = out.add(vec3(slopes.x, slopes.y, slopes.x).mul(0.8)).normalize()
    const lit = colour.mul(1.55).mul(small.y.mul(0.7).add(1)).mul(hd.light(point, normal))
    return vec4(lit, max(clings.smoothstep(0.42, 0.52).mul(0.94), dust))
  }
}
