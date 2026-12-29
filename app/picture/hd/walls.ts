/**
 * The painted land on walls. The original lays its detail on the map from above, so on steep land each texel of it is
 * pulled down into a long stripe. Here the same colours are worked out for each pixel by the same formula, see
 * `Painter`, but with the detail as it lies on the wall itself, seen from its side. The bands of colour stay where they
 * are, because they come from the height.
 */
import {
  clamp,
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  If,
  int,
  ivec2,
  max,
  min,
  mix,
  select,
  texture,
  textureLoad,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import {
  type DataArrayTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  type Node,
  RGBAFormat,
  Vector3,
} from 'three/webgpu'
import {
  BESIDE,
  CLIMBS,
  COLOURED,
  DRY,
  EVEN,
  FINE,
  FOOT,
  FOOT_ROWS,
  GRAINS,
  LAVA,
  LEVEL,
  LEVELS,
  type Painter,
  RIM,
  ROWS,
  SPECKLED,
  WANDER,
  WATERY,
  WIDE,
} from '../bake.ts'
import { MAP } from '../ground.ts'
import { SIDE } from './details.ts'

/** So many colours has the ground on each step of cliffs, and there are so many steps without lava. */
const [GROUNDS, CLIFFS] = [128, LAVA >> 2]
/** Texels of a picture, and pictures for the calm colours: a texel for each row of height, darkness and step. */
const TEXELS = SIDE * SIDE
const CALM = Math.ceil((ROWS * LEVELS * CLIFFS) / TEXELS)
/** The tables of the landscape itself: four rows and shades in a texel, and behind them the colours. */
const HEIGHTS = (ROWS * 256) / 4
const RAW = Math.ceil((HEIGHTS + GROUNDS * CLIFFS) / TEXELS)
/** All pictures that this needs, behind each other: the detail, its slopes, the calm colours and the tables. */
export const LAYERS = 2 + CALM + RAW
/**
 * A side of the land counts so much more if its detail stands out there, and by the soft noise of patches.ts. So two of
 * them meet along the detail in bays, and in no line but a fold of the land.
 */
const MEETS = { detail: 0.12, bays: 0.22 } as const
/** That is never more than this. */
const REACH = MEETS.detail + MEETS.bays / 2
/** Land is only seen from a side to which its triangle falls so much for each step. */
const LEAST = 0.6
/** One of the sides has its detail so many cells farther, or a round hill would have the same picture left and right. */
const APART = vec2(3, 5)
/** How much the detail moves the end of the sand on a wall, in units of height for each step of it. */
const FRAYS = 0.25
/** The darkest and the brightest grain of sand, see `Painter.sands`. */
const [DULL, BRIGHT] = [0.89, 1.19]
/** Texels of a wall that a pixel covers from which single grains fade, and at which none is seen: they would flicker. */
const FINEST = [0.6, 1.5] as const
/** The same for their relief. */
const TINY = [0.45, 0.9] as const
/** A slope to one side only is so much stronger, so that both together are as strong as on flat land. */
const ALONE = 1.4
/** Near the shore the detail moves the row by this part of it, and this lights sand. */
const LOWEST = 320 / 1024
/** For the finest land: the relief of a wall for each step of its detail, as strong as that of flat land on average. */
const STEEP = 0.012
/** Cells along each side of the detail. */
const TILE = SIDE / FINE
/** How bright a colour is, as `Painter` has it, and for the relief of the ground, as in tiles.ts. */
const LIGHT = vec3(0.25, 0.625, 0.125)
const lightOf = (one: Node<'vec3'>) => dot(one, vec3(0.3, 0.6, 0.1))
/** For a division: never 0, with the sign that it has. */
export const steepest = (fall: Node<'float'>) =>
  select(fall.lessThan(0), fall.min(-0.05), fall.max(0.05))
/** Bytes around 128. */
const signed = (read: Node<'vec4'>): Node<'vec4'> => read.mul(255).sub(128)

/** A place on a wall. */
export interface Wall {
  /** 1 where land is drawn from its side, and 0 where it is as it is painted from above. */
  much: Node<'float'>
  /** On the map and how low, in cells, and how that moves to the next pixels. */
  place: Node<'vec3'>
  across: Node<'vec3'>
  down: Node<'vec3'>
  /** How much lower it gets for each cell to the right and down on the map, and how steep that is. */
  falls: Node<'vec2'>
  steep: Node<'float'>
  /** Its place on the side from which it is seen, in cells, as `crisp` has it, and what is right and down there. */
  from: Node<'vec2'>
  right: Node<'vec3'>
  below: Node<'vec3'>
  /** Where the painted light rises there, as a slope. */
  rises: Node<'vec3'>
}

/** How the land of a view is drawn: so many texels for a cell, and if they are clean squares. */
interface Style {
  side: number
  pixels: boolean
}

/** The soft noise of patches.ts at a place, -0.5 to 0.5. */
type Bays = (place: Node<'vec2'>) => Node<'float'>

export class Walls {
  /** Row, darkness and cliff of each corner, and its sand, see `Painter.sandAt`. */
  private readonly corners = new DataTexture(
    new Uint16Array(4 * MAP * MAP),
    MAP,
    MAP,
    RGBAFormat,
    HalfFloatType
  )
  /** The first row that is land. No ground is lower than `DRY` more, or it has dark flecks. */
  private readonly land = uniform(0)
  /** The colour of the sand of the shore. */
  private readonly sand = uniform(new Vector3())
  private version = -1
  /** The tables are those of this landscape. */
  private isLoaded = false
  private readonly details: DataArrayTexture
  private readonly first: number

  /** `first`: where its pictures are in `details`. */
  constructor(details: DataArrayTexture, first: number) {
    this.details = details
    this.first = first
  }

  dispose(): void {
    this.corners.dispose()
  }

  /** The tables of another landscape. */
  load(painter: Painter, detail: Uint8Array): void {
    paintDetail(detail, painter, this.picture(0))
    paintSlopes(detail, this.picture(1))
    this.land.value = painter.shore.land
    this.sand.value.fromArray(painter.shore.sand).divideScalar(255)
    this.isLoaded = false
    this.version = -1
  }

  private picture(at: number, count = 1): Uint8Array {
    const bytes = this.details.image.data as Uint8Array
    return bytes.subarray(4 * TEXELS * (this.first + at), 4 * TEXELS * (this.first + at + count))
  }

  /** What `colour` needs. The finest land has colours of its own and does without. */
  update(painter: Painter): void {
    if (!this.isLoaded) {
      this.isLoaded = true

      paintCalm(painter, this.picture(2, CALM))
      paintTables(painter, this.picture(2 + CALM, RAW))
      this.details.needsUpdate = true
    }
    const { version, rows, darkness, cliffs } = painter
    if (version === this.version) return
    this.version = version
    const out = this.corners.image.data as Uint16Array
    for (let i = 0; i < rows.length; i++) {
      out[4 * i] = DataUtils.toHalfFloat(rows[i]!)
      out[4 * i + 1] = DataUtils.toHalfFloat(darkness[i]!)
      out[4 * i + 2] = DataUtils.toHalfFloat(cliffs[i]!)
      out[4 * i + 3] = DataUtils.toHalfFloat(painter.sandAt(i))
    }
    this.corners.needsUpdate = true
  }

  /** From which side a place is seen. `cells` and `height`: where it is, `up`: its normal, `bays`: see patches.ts. */
  at(
    cells: Node<'vec2'>,
    height: Node<'float'>,
    up: Node<'vec3'>,
    isLand: Node<'bool'>,
    bays: Bays,
    { side, pixels }: Style
  ): Wall {
    const pixel = vec3(cells.x, height.div(-WIDE), cells.y).toVar()
    const [across, down] = [vec3(dFdx(pixel)).toVar(), vec3(dFdy(pixel)).toVar()]
    // Of the triangle itself: with the rounded normal a texel would have several heights
    const flat = cross(across, down).toVar()
    const falls = flat.xz.div(flat.y).negate().toVar()
    const wall: Wall = {
      much: float(0).toVar(),
      place: pixel.toVar(),
      across,
      down,
      falls,
      steep: up.xz.length().div(up.y).toVar(),
      from: vec2(0).toVar(),
      right: vec3(0).toVar(),
      below: vec3(0, -1, 0),
      rises: vec3(0).toVar(),
    }
    const { much, place, from, right } = wall
    const looks = up.abs().toVar()
    If(looks.y.lessThan(0.85).and(isLand), () => {
      // Its normal is rounded, so it also leans on flat triangles beside a wall
      const [isRight, isBelow] = [
        falls.x.abs().greaterThan(LEAST).toVar(),
        falls.y.abs().greaterThan(LEAST).toVar(),
      ]
      const sides = [
        { look: looks.x, isSteep: isRight, at: 'zy', toRight: vec3(0, 0, 1), shift: APART },
        { look: looks.z, isSteep: isBelow, at: 'xy', toRight: vec3(1, 0, 0), shift: vec2(0) },
      ] as const
      const take = ({ at, toRight, shift }: (typeof sides)[number]) => {
        from.assign(pixel[at].add(shift))
        right.assign(toRight)
        much.assign(1)
      }
      // On the steepest walls one side is so clear that nothing has to be read for it
      const [one, two] = sides
      const other = (own: Node<'float'>, isOther: Node<'bool'>) =>
        max(looks.y.add(REACH), select(isOther, own.add(2 * REACH), 0))
      If(one.isSteep.and(one.look.greaterThan(other(two.look, two.isSteep))), () => take(one))
        .ElseIf(two.isSteep.and(two.look.greaterThan(other(one.look, one.isSteep))), () =>
          take(two)
        )
        .Else(() => {
          const most = looks.y.toVar()
          const best = max(looks.x, looks.y, looks.z).sub(REACH).toVar()
          for (const seen of sides) {
            If(seen.isSteep.and(seen.look.greaterThan(best)), () => {
              const there = pixel[seen.at].add(seen.shift).toVar()
              const high = this.detailAt(there, across[seen.at], down[seen.at]).x
              const stands = seen.look
                .add(high.mul(MEETS.detail / 128))
                .add(bays(there).mul(MEETS.bays))
                .toVar()
              If(stands.greaterThan(most), () => {
                most.assign(stands)
                take(seen)
              })
            })
          }
        })
      if (pixels) {
        // Colours only mix within a pixel at the edges of texels, as `crisp` does it
        const moves = across.abs().add(down.abs())
        const wide = select(right.z.greaterThan(0.5), moves.zy, moves.xy).mul(side).max(0.0001)
        const texel = from.mul(side).toVar()
        const seam = texel.add(0.5).floor().toVar()
        const met = seam.add(texel.sub(seam).div(wide).clamp(-0.5, 0.5)).div(side).toVar()
        place.addAssign(along(wall, met.sub(from)))
        from.assign(met)
      }
    })
    return wall
  }

  /** The relief of a wall for the finest land, by the slopes of its detail. */
  relief({ much, across, down, from, right, below, rises }: Wall): void {
    If(much.greaterThan(0.5), () => {
      const slopes = signed(
        texture(this.details, from.div(TILE))
          .depth(int(this.first + 1))
          .grad(vec2(across.length().div(TILE), 0), vec2(0, down.length().div(TILE)))
      )
        .mul(2 * STEEP)
        .toVar()
      rises.assign(right.mul(slopes.x).add(below.mul(slopes.y)).clamp(-0.5, 0.5))
    })
  }

  /**
   * The colour of a wall, where `painted` is what is painted there from above, with the opacity that says what it is.
   * `prints`: how much brighter footprints make it. `bays`: see patches.ts.
   */
  colour(
    painted: Node<'vec4'>,
    wall: Wall,
    prints: Node<'float'>,
    bays: Bays,
    { side, pixels }: Style
  ): Node<'vec4'> {
    const out = painted.toVar()
    const { much, place, across, down, from, right, below, rises, steep } = wall
    If(much.greaterThan(0.5), () => {
      const cell = place.xz.floor().toVar()
      const read = (x: number, y: number) => {
        const corner = ivec2(int(cell.x).add(x), int(cell.y).add(y))
        const within = ivec2(corner.x.bitAnd(MAP - 1), corner.y.bitAnd(MAP - 1))
        return textureLoad(this.corners, within).toVar()
      }
      const corners = [read(0, 0), read(1, 0), read(0, 1), read(1, 1)] as const

      /** The card would blend them in 256 steps. That is several rows of height, and texels would flicker. */
      const blended = (at: Node<'vec2'>): Node<'vec4'> => {
        const part = at.sub(cell).toVar()
        const [a, b, c, d] = corners
        return mix(mix(a, b, part.x), mix(c, d, part.x), part.y)
      }
      If(blended(place.xz).z.lessThan(LAVA - 1), () => {
        const texels = max(across.length(), down.length()).mul(side).toVar()
        const fine = texels
          .smoothstep(...FINEST)
          .oneMinus()
          .toVar()
        const met = from.mul(side).toVar()
        const texel = met.floor().toVar()
        const off = met.sub(texel).sub(0.5).toVar()
        // Far away its smaller copies count
        const detail = vec2(0).toVar()
        If(fine.lessThan(0.999), () => {
          const isAcross = right.z.greaterThan(0.5)
          const on = (one: Node<'vec3'>) => select(isAcross, one.zy, one.xy)
          detail.assign(this.detailAt(from, on(across), on(down)).xy)
        })
        const moved = float(0).toVar()
        const isShore = corners[0].w.greaterThan(-3 - WANDER).toVar()
        If(isShore, () => void moved.assign(bays(from)))
        /** The number of the grain of a texel, see `paintDetail`. */
        const chance = float(0).toVar()
        // Each texel has the height, the light and the sand of its own middle
        const seenAt = (shift: Node<'vec2'>) => {
          const at = texel.add(shift).toVar()
          const here = place.add(along(wall, shift.sub(off).div(side))).toVar()
          const first = at.mul(FINE / side).toVar()
          const own = this.texel(int(0), int(first.x), int(first.y)).mul(255).round().toVar()

          const grain = own.w.div(16).floor().toVar()
          chance.assign(own.w.sub(grain.mul(16)).div(16))

          const lies = {
            detail: mix(detail, own.xy.sub(128), fine).toVar(),
            slope: own.z.sub(128),
            grain: vec2(grain.mul((BRIGHT - DULL) / 15).add(DULL), chance).toVar(),
            corner: blended(here.xz).toVar(),
          }
          const seen = this.seen(lies, fine).toVar()
          If(isShore, () => {
            // Of the triangle that is seen. The painter blends all four corners, which gives sand a tooth in each cell
            const high = here.y.mul(-WIDE)
            seen.assign(this.besideSand(seen, lies, high, steep, moved, fine))
          })
          return seen
        }
        const seen = seenAt(vec2(0))
        const luck = chance.toVar()

        // Farther away the relief is gone, and only pixels on an edge ask for another texel
        const isEdge = max(off.x.abs(), off.y.abs()).greaterThan(0.001).toVar()
        const isNear = texels.lessThan(TINY[1])
        If(fine.greaterThan(0.02).and(isNear.or(isEdge)), () => {
          // The next texels, on the side where the pixel is if it lies on an edge
          const way = vec2(
            select(off.x.lessThan(-0.001), -1, 1),
            select(off.y.lessThan(-0.001), -1, 1)
          ).toVar()
          const far = off.abs().toVar()
          const here = lightOf(seen).toVar()
          /** What is painted light stands out, one step for each texel, as on flat land. */
          const rise = (next: Node<'vec3'>) =>
            lightOf(next).sub(here).div(here.add(0.1)).clamp(-0.5, 0.5)
          const slopes = vec2(0).toVar()
          if (pixels) {
            // One of them is enough: that beyond the edge, and else chance says if it is the right or the lower one

            const isRight = select(
              isEdge,
              far.x.greaterThan(far.y),
              luck.greaterThanEqual(0.5)
            ).toVar()
            const axis = select(isRight, vec2(1, 0), vec2(0, 1)).toVar()
            const next = seenAt(axis.mul(way))
            slopes.assign(axis.mul(way).mul(rise(next)).mul(ALONE))
            seen.addAssign(next.sub(seen).mul(dot(far, axis)).mul(fine))
          } else {
            const [next, lower] = [seenAt(vec2(way.x, 0)), seenAt(vec2(0, way.y))]
            const last = seenAt(way)
            slopes.assign(vec2(rise(next), rise(lower)).mul(way))
            const mixed = mix(mix(seen, next, far.x), mix(lower, last, far.x), far.y)
            seen.assign(mix(seen, mixed, fine))
          }
          slopes.mulAssign(texels.smoothstep(...TINY).oneMinus())
          rises.assign(right.mul(slopes.x).add(below.mul(slopes.y)))
        }).Else(() => void rises.assign(vec3(0)))
        out.rgb.assign(seen.mul(prints).min(1))
      }).Else(() => void much.assign(0))
    })
    return out
  }

  /**
   * Sand at the foot of a wall, and the ground beside it with some of its colour, as `Painter.shored` has them. But it
   * ends in bays along the wall, and reaches a little higher than there. `high`: above the sea, `moved`: see `Bays`.
   */
  private besideSand(
    ground: Node<'vec3'>,
    { detail, grain, corner }: Texel,
    high: Node<'float'>,
    steep: Node<'float'>,
    bays: Node<'float'>,
    fine: Node<'float'>
  ): Node<'vec3'> {
    const { sand, land } = this

    const most = mix(CLIMBS.gentle, CLIMBS.steep, steep.smoothstep(...CLIMBS.slopes))
    const climbs = bays
      .mul(CLIMBS.wander)
      .add(1)
      .mul(most)
      .sub(detail.x.mul(FRAYS))
      .sub(high)
      .div(steep.mul(WIDE))
    const left = min(corner.w.add(bays.mul(WANDER)), climbs).toVar()
    // The foot of a rock in the sea has no black holes
    const lacks = dot(ground, LIGHT)
      .div(dot(sand, LIGHT).mul(FOOT))
      .oneMinus()
      .max(0)
      .mul(corner.x.smoothstep(land, land.add(FOOT_ROWS)).oneMinus())
      .mul(select(corner.w.greaterThan(-2), 1, 0))
    const rock = mix(ground, sand.mul(FOOT), lacks)
    const much = left.div(BESIDE.wide).add(1).max(0).pow(1.5).mul(BESIDE.much)
    const rim = select(left.greaterThan(-RIM.wide), RIM.dark, 1)
    const earth = mix(rock, sand.mul(0.85), much).mul(rim)

    const light = detail.y.div(128).add(1).mul(detail.x.mul(LOWEST).clamp(-90, 90).div(900).add(1))
    return select(left.greaterThan(0), sand.mul(light).mul(mix(1, grain.x, fine)), earth)
  }

  /** The colour of the ground at a texel, the same as in `Painter.calmed`. */
  private seen({ detail, slope, grain, corner }: Texel, fine: Node<'float'>): Node<'vec3'> {
    const { x: flat, y: dark, z: cliff } = corner
    const step = int(
      cliff
        .div(4)
        .floor()
        .clamp(0, CLIFFS - 1)
    ).toVar()

    const strength = clamp(flat.mul(3).sub(64), 320, 1024).div(1024)
    const row = flat.add(strength.mul(detail.x)).floor().max(this.land.add(DRY)).toVar()
    // Chance chooses between two levels of light, so none of them ends in a line
    const level = int(
      dark
        .add(mix(0.5, grain.y, fine).mul(1 << LEVEL))
        .min(255)
        .div(1 << LEVEL)
        .floor()
        // The next texel can lie beyond the cell
        .clamp(0, LEVELS - 1)
    )
    const calm = this.calm(row, level, step).toVar()
    const light = detail.y.div(128).add(1).toVar()
    const seen = calm.rgb.mul(light).toVar()
    const sand = calm.a.mul(fine).toVar()
    If(sand.greaterThan(0.01), () => {
      const shade = dark.floor().add(slope).clamp(0, 255)
      const speck = this.painted(row, shade, step).toVar()
      const speckles = sand.mul(SPECKLED).mul(speck.a.oneMinus()).toVar()
      const tone = grain.x.sub(1).mul(sand).add(1)
      const share = dot(speck.rgb, LIGHT)
        .div(dot(calm.rgb, LIGHT).add(0.004))
        .mul(1 - COLOURED)
      seen.assign(
        calm.rgb
          .mul(light.mul(speckles.oneMinus()).add(share.mul(speckles)))
          .add(speck.rgb.mul(speckles).mul(COLOURED))
          .mul(tone)
      )
    })
    return seen
  }

  /** The detail at a place, and how much lighter it is there, as far as a pixel sees it. */
  private detailAt(place: Node<'vec2'>, across: Node<'vec2'>, down: Node<'vec2'>): Node<'vec4'> {
    return signed(
      texture(this.details, place.div(TILE))
        .depth(int(this.first))
        .grad(across.div(TILE), down.div(TILE))
    ).toVar()
  }

  /** A texel of one of its pictures. */
  private texel(picture: Node<'int'>, x: Node<'int'>, y: Node<'int'>): Node<'vec4'> {
    const place = ivec2(x.bitAnd(SIDE - 1), y.bitAnd(SIDE - 1))
    return textureLoad(this.details, place, int(0)).depth(int(this.first).add(picture))
  }

  /** The texel so far behind the first one of a picture. */
  private behind(picture: number, index: Node<'int'>): Node<'vec4'> {
    const at = index.toVar()
    const y = at.shiftRight(int(8)).toVar()
    return this.texel(y.shiftRight(int(8)).add(int(picture)), at, y)
  }

  /** The colour of a row of height, and how much sand it is, as `Painter.calmOf` has it. */
  private calm(row: Node<'float'>, level: Node<'int'>, step: Node<'int'>): Node<'vec4'> {
    const line = step.mul(int(LEVELS)).add(level)
    return this.behind(2, line.mul(int(ROWS)).add(int(row.clamp(0, ROWS - 1))))
  }

  /** The original's own colour, rounded to its palette. The opacity is 1 for water. */
  private painted(row: Node<'float'>, shade: Node<'float'>, step: Node<'int'>): Node<'vec4'> {
    const index = int(row.clamp(0, ROWS - 1))
      .mul(int(256))
      .add(int(shade))
      .toVar()
    const four = this.behind(2 + CALM, index.shiftRight(int(2))).toVar()
    const which = index.bitAnd(int(3)).toVar()
    const ground = select(
      which.equal(int(0)),
      four.x,
      select(which.equal(int(1)), four.y, select(which.equal(int(2)), four.z, four.w))
    )
    const colour = step.mul(int(GROUNDS)).add(int(ground.mul(255).round()))
    return this.behind(2 + CALM, colour.add(int(HEIGHTS)))
  }
}

/** What a texel of a wall is painted by. */
interface Texel {
  /** The detail, how much lighter it is, a fourth of its slope, and its grain: see `paintDetail`. */
  detail: Node<'vec2'>
  slope: Node<'float'>
  grain: Node<'vec2'>

  /** Row, darkness and cliff there, and its sand. */
  corner: Node<'vec4'>
}

/** So far on the map and down, for a way to the right and down on the side from which a wall is seen, all in cells. */
function along({ falls, right }: Wall, way: Node<'vec2'>): Node<'vec3'> {
  const { x: aside, y: lower } = way
  const x = lower.sub(falls.y.mul(aside)).div(steepest(falls.x))
  const z = lower.sub(falls.x.mul(aside)).div(steepest(falls.y))
  return select(right.z.greaterThan(0.5), vec3(x, lower, aside), vec3(aside, lower, z))
}

const detailAt = (detail: Uint8Array, x: number, y: number) =>
  (detail[((y & (SIDE - 1)) << 8) + (x & (SIDE - 1))]! << 24) >> 24
const byte = (value: number) => Math.round(Math.min(Math.max(value, -128), 127)) + 128

/**
 * The detail (`disp0`), how much lighter its own slope makes it, and a fourth of that slope, as bytes around 128. The
 * fourth byte is the grain that lies there, see `Painter.sands`: how bright it is, and a number from 0 to 1, in 16 steps
 * each.
 */
function paintDetail(detail: Uint8Array, painter: Painter, out: Uint8Array): void {
  const { sands } = painter
  for (let i = 0; i < TEXELS; i++) {
    const [x, y] = [i & (SIDE - 1), i >> 8]
    const own = detailAt(detail, x, y)
    const slope = (detailAt(detail, x + 1, y + 1) - own) >> 2
    const grain = 2 * ((y & (GRAINS - 1)) * GRAINS + (x & (GRAINS - 1)))
    out[4 * i] = own + 128
    out[4 * i + 1] = byte(128 * (painter.grainOf(Math.min(Math.max(EVEN + slope, 0), 255)) - 1))
    out[4 * i + 2] = byte(slope)
    const bright = Math.round((15 * (sands[grain]! - DULL)) / (BRIGHT - DULL))
    out[4 * i + 3] = 16 * Math.min(Math.max(bright, 0), 15) + Math.floor(sands[grain + 1]! * 16)
  }
}

/** How the detail goes on, as bytes around 128: half of how much more the next texels to the right and below have. */
function paintSlopes(detail: Uint8Array, out: Uint8Array): void {
  for (let i = 0; i < TEXELS; i++) {
    const [x, y] = [i & (SIDE - 1), i >> 8]
    const own = detailAt(detail, x, y)
    out[4 * i] = byte((detailAt(detail, x + 1, y) - own) / 2)
    out[4 * i + 1] = byte((detailAt(detail, x, y + 1) - own) / 2)
  }
}

/** For each step of cliffs and each level of darkness all rows of height. No row has the colour of water. */
function paintCalm(painter: Painter, out: Uint8Array): void {
  for (let line = 0; line < CLIFFS * LEVELS; line++) {
    const calm = painter.calmOf(Math.floor(line / LEVELS), (line % LEVELS) << LEVEL)
    let dry = ROWS - 1
    for (let row = ROWS - 1; row >= 0; row--) {
      if (calm[4 * row + 3] !== WATERY) dry = row
      for (let part = 0; part < 4; part++)
        out[4 * (line * ROWS + row) + part] = calm[4 * dry + part]!
    }
  }
}

/** The tables of the landscape. */
function paintTables(painter: Painter, out: Uint8Array): void {
  for (let row = 0; row < ROWS; row++)
    for (let shade = 0; shade < 256; shade++) out[256 * row + shade] = painter.groundOf(row, shade)
  const colours = new DataView(out.buffer, out.byteOffset + 4 * HEIGHTS)
  for (let i = 0; i < GROUNDS * CLIFFS; i++)
    colours.setUint32(4 * i, painter.colourOf(Math.floor(i / GROUNDS), i % GROUNDS), true)
}
