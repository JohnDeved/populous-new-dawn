import {
  atan,
  attribute,
  cos,
  cross,
  dot,
  float,
  floor,
  Fn,
  If,
  int,
  ivec2,
  max,
  min,
  mix,
  mod,
  select,
  sin,
  textureLoad,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  BufferAttribute,
  DoubleSide,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  LessDepth,
  Mesh,
  NodeMaterial,
  StreamDrawUsage,
  type DataTexture,
  type Node,
} from 'three/webgpu'
import {
  BRIGHT,
  BURNING,
  DIRECTION,
  GLASS,
  FROM_BELOW as LIT_FROM_BELOW,
  NORMAL,
  PLAIN,
  ROW,
  SOFT,
  TILES,
  TRIBE_TILE,
} from './banks.ts'
import { BIT, type Ground, has } from './ground.ts'
import { Slope } from './crisp.ts'
import { toLight } from './hd/light.ts'
import { BARK, CROWN, HANGING, PALM } from './hd/wind.ts'
import {
  BELOW,
  CELL,
  DARKER,
  FIELDS,
  FOLLOW,
  DEEPEST,
  HEADING_FIRST,
  PIECE,
  PUSH,
  Records,
  ROUND,
  STRIDE,
  Triangles,
} from './records.ts'
import { CLINGING } from './hd/plumes.ts'
import { FACE, GLOWS, litTile } from './sorted.ts'
import { type Layer, PASS, type Stage } from './stage.ts'
import { STEP } from './view.ts'

/**
 * Height of the ground at a place of the map, or `other` where models do not follow it, unless it is asked for
 * `always`. In exact pictures it is cut like in the original (0044e940).
 */
const followedNode = (
  ground: Ground,
  place: Node<'vec2'>,
  other: Node<'float'>,
  exact: boolean,
  always = false
) => {
  const whole = (value: Node<'float'>) => (exact ? floor(value.add(0.002)) : value)
  const cell = floor(place.div(512)).toVar()
  const part = place.div(512).sub(cell)
  const u = whole(part.x.mul(256)).div(256).toVar()
  const v = whole(part.y.mul(256)).div(256).toVar()
  const here = ground.cell(cell).toVar()
  const height = other.toVar()
  If(has(here.x, BIT.followed).greaterThan(0.5).or(always), () => {
    const corner = (x: number, y: number) => ground.cell(cell.add(vec2(x, y))).y.toVar()
    const [right, below, across] = [corner(1, 0), corner(0, 1), corner(1, 1)]
    /** From one height some way toward another. */
    const way = (from: Node<'float'>, to: Node<'float'>, far: Node<'float'>) =>
      whole(to.sub(from).mul(far))
    const plain = select(
      v.greaterThan(u),
      here.y.add(way(here.y, below, v)).add(way(below, across, u)),
      here.y.add(way(here.y, right, u)).add(way(right, across, v))
    )
    const crossed = select(
      u.add(v).lessThan(1),
      here.y.add(way(here.y, right, u)).add(way(here.y, below, v)),
      across.add(way(across, below, float(1).sub(u))).add(way(across, right, float(1).sub(v)))
    )
    height.assign(select(has(here.x, BIT.crossed).greaterThan(0.5), crossed, plain))
  })
  return height
}

/** For 2D-HD: units of a texel of the land, and how high dirt clings to a large model that comes out of the ground. */
const [TEXEL, DIRTY] = [8, 330]
/** Half the width of a large model, in camera units. */
const AROUND = 350
/** Its crumbs are so many times finer than the clods on the ground. */
const CRUMBS = 2.5

const field = (name: (typeof FIELDS)[number]) => attribute<'vec4'>(name, 'vec4')
const fetch = (table: DataTexture, i: Node<'int'>) =>
  textureLoad(table, ivec2(i.mod(ROW), i.div(ROW)), int(0))
const isSet = (bits: Node<'float'>, bit: number) => has(bits, bit).greaterThan(0.5)
/** Which of the 32 directions of the table of light. */
const directionOf = (angle: Node<'float'>) => int(mod(floor(angle.div(DIRECTION).add(0.5)), 32))
/** Bit number `stage` of a byte. */
const inStage = (stages: Node<'float'>, stage: Node<'float'>) =>
  mod(floor(stages.div(float(2).pow(stage)).add(0.001)), 2).greaterThan(0.5)
/** Turned around the axis that `p.z` is the end of. */
const turned = (p: Node<'vec3'>, angle: Node<'float'>) => {
  const s = sin(angle.mul(ROUND)).toVar()
  const c = cos(angle.mul(ROUND)).toVar()
  return vec3(p.x.mul(c).add(p.y.mul(s)), p.y.mul(c).sub(p.x.mul(s)), p.z)
}

/**
 * Draws the closed faces. The others are in the sorted list. `casts`: draws all that throws a shadow
 * into the map of the sun, see `hd`.
 */
function createMaterial(
  { banks, view, ground, exact, mods, hd }: Stage,
  casts = false
): NodeMaterial {
  const { triangles, points, shownTiles, lights: lightTable } = banks
  // Rounds down in exact pictures. The sum of floats may lie a hair too low
  const whole = (value: Node<'vec3'>) => (exact ? floor(value.add(0.002)) : value)
  /** Place on the tile with the weight of `View`, and the weight. */
  const uv = varying(vec3(0))
  /** Tile and light. */
  const paint = varying(vec2(0))
  /**
   * For 2D-HD: the flat place and how open it lies, with the weight. Its normal, and so much of its colour is
   * added: below 0 because it burns, above 0 under the pointer.
   */
  const [place, side] = hd && !casts ? [varying(vec4(0)), varying(vec4(0))] : []
  /** For 2D-HD, see `Digs.groundOf`: so deep it is in the ground, its dirt, 0 to 1, its size, and its own height. */
  const deep = hd && !casts ? varying(vec4(0)) : undefined
  /** Its flat place from the camera, so that dirt stays where it is on it. */
  const home = hd && !casts ? varying(vec2(0)) : undefined
  /** Of what casts: its height, for the map of the sun. */
  const high = varying(vec4(0))

  const body = field('body')
  const shape = field('shape')
  const look = field('look')
  const blast = field('blast')
  const sway = field('sway')
  const headingFirst = isSet(look.x, HEADING_FIRST)

  /** How it stands: its two angles and its size, on the way between two turns. */
  const stands = body.xyz.add(sway.xyz.mul(ground.part.sub(1)))
  /** Turned as the model stands. */
  const standing = (given: Node<'vec3'>, angle: Node<'float'>) => {
    const p = given.toVar()
    const heading = () => void p.assign(turned(p.xzy, angle).xzy)
    If(headingFirst, heading)
    If(stands.x.notEqual(0).or(stands.y.notEqual(0)), () => {
      p.assign(turned(p.zyx, stands.x).zyx)
      p.assign(turned(p.yxz, stands.y).yxz)
    })
    If(headingFirst.not(), heading)
    return p
  }

  /** A point of the model as it stands: right, up and away on the map, in camera units. */
  const pointOf = (number: Node<'float'>, angle: Node<'float'>) => {
    const one = fetch(points, int(shape.z.add(number))).xyz
    const two = fetch(points, int(shape.w.add(number))).xyz
    const way = body.w.add(blast.w.mul(ground.part.sub(1)))
    const step = two.sub(one).mul(way).toVar()
    // The original cuts the way from one shape to the other to whole numbers (0040cc60)
    if (exact) step.assign(step.sign().mul(floor(step.abs().add(0.002))))
    return whole(standing(whole(one.add(step).mul(stands.z)), angle)).toVar()
  }

  /** Light of a triangle: its own for each quarter turn, or from its present direction. */
  const lightOf = (
    bits: Node<'float'>,
    quarters: Node<'vec4'>,
    angle: Node<'float'>,
    first: Node<'vec3'>,
    cornerOf: (number: Node<'float'>) => Node<'vec3'>
  ) => {
    const under = isSet(look.x, BELOW).and(isSet(bits, LIT_FROM_BELOW))
    const quarter = floor(mod(angle, 2048).div(512))
    const own = select(
      quarter.lessThan(1.5),
      select(quarter.lessThan(0.5), quarters.x, quarters.y),
      select(quarter.lessThan(2.5), quarters.z, quarters.w)
    )
    const light = select(under, floor(own.div(64)), mod(own, 64)).toVar()
    If(isSet(bits, NORMAL), () => {
      const normal = cross(cornerOf(quarters.z).sub(first), cornerOf(quarters.w).sub(first)).toVar()
      const around = directionOf(atan(normal.z, normal.x))
      const up = directionOf(atan(normal.y, normal.xz.length()))
      const both = textureLoad(lightTable, ivec2(around, up), int(0))
      light.assign(select(under, both.y, both.x))
    })
    return light
  }

  const material = new NodeMaterial()
  material.vertexNode = Fn(() => {
    const vertex = int(vertexIndex)
    const triangle = vertex.div(3)
    const corner = vertex.sub(triangle.mul(3))
    const pick = <T extends 'vec2' | 'vec3'>(one: Node<T>, two: Node<T>, three: Node<T>) =>
      select(corner.equal(0), one, select(corner.equal(1), two, three)) as Node<T>
    /** Nowhere, until the triangle turns out to be seen. */
    const out = vec4(0, 0, 2, 1).toVar()

    If(triangle.lessThan(int(shape.y)), () => {
      const row = int(shape.x).add(triangle).mul(4).toVar()
      const numbers = fetch(triangles, row).toVar()
      const sources = fetch(triangles, row.add(1)).toVar()
      const more = fetch(triangles, row.add(2)).toVar()
      const quarters = fetch(triangles, row.add(3)).toVar()
      const bits = numbers.w
      const stages = floor(more.w.div(256)).toVar()
      const staged = look.z.greaterThanEqual(0)
      const cut = inStage(stages, look.z.add(4))
      const built = staged.not().or(inStage(stages, look.z).and(cut.not()))

      const wanted = casts
        ? isSet(bits, GLASS)
            .or(isSet(bits, SOFT).and(isSet(bits, BRIGHT)))
            .not()
        : isSet(bits, SOFT).not()
      If(built.and(wanted), () => {
        const now = field('place')
          .add(field('step').mul(ground.part.sub(1)))
          .toVar()
        if (exact) now.assign(floor(now.add(0.002)))
        const near = view.worldPoint(exact ? now.xy.sub(view.odd) : now.xy, float(0)).toVar()
        if (exact) near.assign(floor(near))
        /** A corner relative to the camera. */
        const cornerOf = (number: Node<'float'>) => {
          const p = pointOf(number, now.w)
          const height = now.z.toVar()
          If(isSet(look.x, FOLLOW), () => {
            height.assign(followedNode(ground, now.xy.add(p.xz.mul(2)), height, exact))
            if (exact) height.assign(floor(height))
          })
          return pushed(p.add(vec3(near.x, height, near.z)))
        }
        /** A blast pushes the point away. */
        const pushed = (point: Node<'vec3'>) => {
          const p = point.toVar()
          If(blast.z.greaterThan(0), () => {
            const centre = view.worldPoint(exact ? blast.xy.sub(view.odd) : blast.xy, float(0)).xz
            const way = p.xz.sub(exact ? floor(centre) : centre).toVar()
            const above = p.y
              .sub(field('place').z)
              .clamp(0, PUSH.height)
              .mul(PUSH.most / PUSH.height)
            const weaker = max(float(1).sub(dot(way, way).div(PUSH.reach ** 2)), 0)
            const far = (exact ? floor(above) : above).mul(weaker).mul(blast.z)
            const all = vec3(way.x, 0, way.y).div(max(way.length(), 0.001))
            p.addAssign(whole(all.mul(exact ? floor(far.add(0.0001)) : far)))
          })
          return p
        }
        const corners = [cornerOf(numbers.x), cornerOf(numbers.y), cornerOf(numbers.z)] as const
        if (casts) {
          const tribe = select(isSet(bits, TRIBE_TILE), look.y, float(0))
          const tile = mod(mod(bits, 256).add(tribe), 256)
          const shown = textureLoad(shownTiles, ivec2(int(tile), int(0)), int(0)).x
          paint.assign(vec2(select(isSet(bits, PLAIN), float(TILES), shown), 32))
          uv.assign(vec3(pick(sources.xy, sources.zw, more.xy), 1))
          const point = pick(...corners).toVar()
          // As `isLeaf`: the shadow of leaves moves with them
          const least = min(sources.x, sources.z, more.x)
          const hangs = tile.equal(HANGING).and(least.greaterThan(BARK))
          const isLeaf = tile.equal(CROWN).or(tile.equal(PALM)).or(hangs).and(isSet(bits, SOFT))
          If(isLeaf.and(sway.w.greaterThan(0.5)), () => {
            const way = point.xz.sub(near.xz).toVar()
            const cells = now.xy.div(512).toVar()
            const low = select(hangs, pick(sources.xy, sources.zw, more.xy).y, 0)
            const over = point.y.sub(now.z).toVar()
            const palm = tile.equal(PALM)
            point.addAssign(hd!.wind.sways(cells, over, way, stands.z, low, palm))
          })
          high.assign(hd!.shadow.height(point))
          out.assign(hd!.shadow.clip(point))
          return
        }
        const bent = (p: Node<'vec3'>) => view.bend(p).toVar()
        const seen = [bent(corners[0]), bent(corners[1]), bent(corners[2])] as const
        const placeOf = (p: Node<'vec3'>) => view.clip(p, float(0)).xy

        If(front(placeOf(seen[0]), placeOf(seen[1]), placeOf(seen[2])).or(staged), () => {
          const light = lightOf(bits, quarters, now.w, corners[0], cornerOf)
          const darker = float(DARKER).sub(seen[0].z)
          const far = max(light.add(darker.div(256).ceil()), 1)
          light.assign(select(darker.lessThan(0), far, light))
          light.assign(select(look.w.lessThan(0), light, look.w))
          light.assign(select(isSet(bits, BRIGHT), max(light, 32), light))

          const tribe = select(isSet(bits, TRIBE_TILE), look.y, float(0))
          const tile = mod(mod(bits, 256).add(tribe), 256)
          const shown = textureLoad(shownTiles, ivec2(int(tile), int(0)), int(0)).x
          paint.assign(vec2(select(isSet(bits, PLAIN), float(TILES), shown), light))

          const mine = pick(...seen).toVar()
          const weight = view.weight(mine).toVar()
          uv.assign(vec3(pick(sources.xy, sources.zw, more.xy).mul(weight), weight))
          if (hd && place && side) {
            const round = hd.depth.corner(int(shape.x).add(triangle), corner).toVar()
            place.assign(vec4(pick(...corners), round.w).mul(weight))
            const flat = cross(corners[1].sub(corners[0]), corners[2].sub(corners[0])).toVar()
            const known = dot(round.xyz, round.xyz).greaterThan(0.2)
            const normal = select(known, standing(round.xyz, now.w), flat.normalize())
            // Toward the eye, also for the backs of unfinished buildings
            const away = dot(flat, view.toward(corners[0]))
            const lit = look.w.max(0).mul(GLOWS / FACE)
            const usual = mod(bits, 256)
            const burns = usual.equal(BURNING[0]).or(usual.equal(BURNING[1]))
            const own = select(isSet(bits, BRIGHT).and(burns), -1.5, lit)
            side.assign(vec4(normal.mul(select(away.greaterThan(0), -1, 1)), own))
          }
          const depths = vec3(seen[0].z, seen[1].z, seen[2].z).toVar()
          if (deep) {
            // What is in the ground is painted in the order that it has while it stands there
            const code = sway.w.negate().max(0).toVar()
            const under = mod(floor(code), DEEPEST).toVar()
            deep.assign(vec4(under, floor(code.div(DEEPEST)).div(CLINGING), code.fract(), now.z))
            home!.assign(near.xz)
            If(under.greaterThan(0), () => {
              const stood = (p: Node<'vec3'>) => view.bend(p.add(vec3(0, under, 0))).z
              depths.assign(vec3(stood(corners[0]), stood(corners[1]), stood(corners[2])))
            })
          }
          const step = mod(more.w, 256).add(STEP.model)
          out.assign(
            view.clip(mine, view.paint(depths, more.z.mul(-16), floor(look.x.div(CELL)), step))
          )
        })
      })
    })
    return out
  })()

  material.side = DoubleSide
  if (casts) {
    material.fragmentNode = Fn(() => {
      litTile(banks, paint.x, uv.xy, paint.y).a.lessThan(0.5).discard()
      return high
    })()
    return material
  }
  if (hd && place && side) {
    /**
     * Dirt on what comes out of the ground: all of the wall is covered right above it, and higher up there are only
     * patches, because more has fallen off. It moves with the wall. Its light, and how much of it is there. `along`:
     * the place on the wall, in cells, and `out` where the wall looks.
     */
    const dirty = (
      point: Node<'vec3'>,
      above: Node<'float'>,
      along: Node<'vec2'>,
      slope: Slope,
      out: Node<'vec3'>
    ): Node<'vec4'> => {
      const { x: dirt, y: size } = deep!.yz
      const map = view.camera.add(point.xz.mul(2)).div(512)
      const { colour, slopes, rough } = hd.materials.heap(map, along.mul(CRUMBS), slope)
      // Patches of two sizes and single crumbs. Small things have small ones, and each thing has its own
      const cell = view.camera.add(home!.mul(2)).div(512).floor()
      const large = hd.materials.wander(along.mul(1.5).div(size.sqrt()).add(cell.mul(0.37))).toVar()
      const small = hd.materials.wander(along.mul(5.9).add(cell.mul(0.61))).toVar()
      const uneven = large.x
        .mul(1.1)
        .add(small.x.mul(0.7))
        .add(small.y.mul(0.55))
        .add(rough.mul(0.3))
      const up = above.div(size.sqrt().mul(DIRTY)).toVar()
      const clings = dirt.mul(1.5).sub(0.55).sub(up.min(1).mul(0.62)).sub(up.mul(0.12)).add(uneven)
      // Around them dust, through which one sees the wall
      const dust = dirt.mul(0.4).mul(up.mul(-0.5).add(1).max(0.25)).mul(uneven.add(1)).clamp(0, 0.6)
      const normal = out.add(vec3(slopes.x, slopes.y, slopes.x).mul(0.8)).normalize()
      const lit = colour.mul(1.55).mul(small.y.mul(0.7).add(1)).mul(hd.light(point, normal))
      return vec4(lit, max(clings.smoothstep(0.42, 0.52).mul(0.94), dust))
    }
    const seen = Fn(() => {
      const tile = uv.xy.div(uv.z).toVar()
      const at = place.div(uv.z).toVar()
      const skin = hd.depth.skin(at.xyz, tile, paint.x)
      const painted = litTile(banks, paint.x, tile, float(32))
      const colour = toLight(mods.colour('models', painted.rgb)).toVar()
      // Around the model and up, in the texels of the land. So it goes on from one wall to the next, and moves with them
      const local = vec3(at.x.sub(home!.x), at.y.sub(deep!.w), at.z.sub(home!.y)).toVar()
      const onWall = vec2(atan(local.z, local.x).mul(deep!.z.mul(AROUND)), local.y).toVar()
      const along = onWall
        .div(TEXEL)
        .floor()
        .add(0.5)
        .mul(TEXEL / 256)
        .toVar()
      const slope = new Slope(onWall.div(256))
      const middle = skin.once(vec4(side.xyz.normalize(), at.w)).toVar()
      const lit = hd.onModel(colour, at.xyz, middle.xyz.normalize(), middle.w, skin)
      const all = lit.add(colour.mul(side.w.abs())).toVar()
      If(deep!.x.add(deep!.y).greaterThan(0.001), () => {
        const map = view.camera.add(at.xz.mul(2))
        const above = at.y.sub(followedNode(ground, map, float(0), false, true)).toVar()
        // Nothing is seen of what is under the ground
        above.lessThan(0).and(deep!.x.greaterThan(0.5)).discard()
        If(deep!.y.greaterThan(0.001), () => {
          const earth = dirty(at.xyz, above, along, slope, side.xyz.normalize()).toVar()
          all.assign(mix(all, earth.rgb, earth.a))
        })
      })
      return all
    })()
    material.fragmentNode = hd.closed(seen, float(1).div(uv.z), side.w.negate().sub(1).max(0), true)
  } else {
    material.fragmentNode = Fn(() => {
      const { rgb } = litTile(banks, paint.x, uv.xy.div(uv.z), paint.y)
      return vec4(mods.colour('models', rgb), 1)
    })()
  }
  // At the same place in a bucket the first is on top
  material.depthFunc = LessDepth
  material.toneMapped = false
  material.fog = false
  return material
}

/** A triangle runs clockwise on the screen: we see its front. y goes up here. */
const front = (a: Node<'vec2'>, b: Node<'vec2'>, c: Node<'vec2'>) => {
  const [one, two] = [b.sub(a).toVar(), c.sub(a).toVar()]
  return one.x.mul(two.y).lessThan(one.y.mul(two.x))
}

/** Buildings, trees and other models. */
export function models(stage: Stage): Layer {
  const { records, scene, sorted, things } = stage
  const faces = new Triangles(stage)
  const mesh = new Mesh(new InstancedBufferGeometry(), createMaterial(stage))
  mesh.frustumCulled = false
  mesh.renderOrder = PASS.models
  mesh.name = 'models'
  scene.add(mesh)
  let version = -1

  /** The card's buffer grows with the list. */
  const allocate = (data: Float32Array) => {
    const geometry = new InstancedBufferGeometry()
    const nothing = new Float32Array(PIECE * 3 * 3)
    geometry.setAttribute('position', new BufferAttribute(nothing, 3))
    const made = new InstancedInterleavedBuffer(data, STRIDE)
    // A new version goes to the card once. As a dynamic one it would go again for each pass
    made.setUsage(StreamDrawUsage)
    FIELDS.forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(made, 4, 4 * i))
    )
    mesh.geometry.dispose()
    mesh.geometry = geometry
    return made
  }
  let instances = allocate(records.data)
  const upload = ({ data, count }: Records) => {
    if (instances.array !== data) instances = allocate(data)
    mesh.geometry.instanceCount = count
    mesh.visible = count > 0
    instances.clearUpdateRanges()
    instances.addUpdateRange(0, count * STRIDE)
    instances.needsUpdate = true
  }

  return {
    mission: () => records.mission(),
    restyle() {
      mesh.material.dispose()
      mesh.material = createMaterial(stage)
      stage.hd?.cast(mesh, createMaterial(stage, true))
    },
    draw(moment) {
      const { turnPart, screen } = moment
      faces.wind = stage.hd?.wind
      records.digs = stage.hd?.digs
      if (things.version !== version) {
        version = things.version
        records.update()
        upload(records)
      }
      // Only the card needs the model in pieces. Its faces share a pose and a test against the screen.
      let visible = false
      for (let i = 0; i < records.count; i++) {
        const at = i * STRIDE
        if (!i || records.thing[i] !== records.thing[i - 1]) {
          faces.of(records.data, at, turnPart)
          visible = faces.inPicture(screen)
        }
        if (visible) faces.addTo(sorted, false, stage.hd?.lamps, at, screen)
      }
      stage.hd?.digs.draw(moment)
    },
  }
}
