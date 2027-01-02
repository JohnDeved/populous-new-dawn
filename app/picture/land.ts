/**
 * Land and water around the camera: one draw of the same disc of cells for every view. The
 * shader looks up the corners (0046cb90), and paints a triangle where the original would
 * (0046e930).
 */
import {
  attribute,
  float,
  Fn,
  If,
  max,
  min,
  mix,
  select,
  mod,
  texture,
  uniform,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  BufferAttribute,
  DataTexture,
  DoubleSide,
  FrontSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LessDepth,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  RepeatWrapping,
  Vector2,
} from 'three/webgpu'
import { CLIFF, COARSE, FINE, HEIGHT, LAVA, Painter, sideOf } from './bake.ts'
import { type Colours, glow, shade } from './colours.ts'
import { crisp, Slope, withCopies } from './crisp.ts'
import { originalPart } from '../../bridge/drawn-land.ts'
import { BIT, has, MAP } from './ground.ts'
import { LAMP } from './hd/effects.ts'
import type { Hd } from './hd/hd.ts'
import type { Lamps } from './hd/lamps.ts'
import { toLight } from './hd/light.ts'
import type { Wall } from './hd/walls.ts'
import { type Layer, PASS, type Stage } from './stage.ts'
import { SQUARES } from './relief.ts'
import { lightOf, printed, Tiles } from './tiles.ts'
import { cellNode, EYE, REACH as LAST, STEP } from './view.ts'

/** Cells from the camera to the edge. More than any view shows, also on very wide screens. */
const REACH = 44
/** The free zoom of 2D-HD shows up to half of the world, and hills behind its edge: more when the eye goes out. */
const [FARTHEST, MORE] = [64, 9]
/** Units of depth that ground under a building or a Stone Head is painted earlier. */
const FOOTPRINT = 0x100
/**
 * Changed cells that are painted in a second. The others wait, so that footprints never hold a picture
 * up. When a Volcano changes many it goes faster: all wait about an eighth of a second then, or a quarter
 * at 60 pictures a second. The original paints 150 in each of its pictures (004be330).
 */
const [PAINTED, FASTER] = [2400, 8]
/** Of those where only footprints are new, so many in a second. */
const TRODDEN = 1200
/** In a crowd it is only this part of them: one more footprint among so many is nothing. */
const IN_CROWD = 0.25
/** But in 2D-HD only for this share of the time of a picture. */
const TRODDEN_SHARE = 0.05
/**
 * 2D-HD takes longer for a cell. There a picture paints at most so many, or as many as `PAINTED` allows if that is more.
 * It spends at most this share of its time on them, or so many milliseconds if that is longer. Else a slow picture would
 * leave more to paint for the next one, and that would be slower still. The last number is always painted.
 */
const [MOST_PAINTED, SHARE, LONGEST, LEAST_PAINTED] = [64, 0.2, 1, 8]
/** Milliseconds that a cell takes, until it is known here, and how fast the known cost follows the measured one. */
const [COST, FOLLOWS] = [0.05, 0.2]
/** Cells along each side of a square of lava that throws one light, and how many of them make all of it. */
const [POOL, FULL] = [4, 5]
/** For 2D-HD: the shade of the original that is all of it, and how much light this takes at the most. */
const [SHADED, CONTACT] = [6, 0.5]
/** Pixels along each side of the water. It covers 8 x 8 cells. */
const WATER = 256

/** So many of the waiting cells are painted in this picture. `cost`: milliseconds for one, only in 2D-HD. */
export function cellsFor(dt: number, waiting: number, cost?: number): number {
  const wanted = dt * Math.max(PAINTED, FASTER * waiting)
  if (cost === undefined) return Math.ceil(wanted) || 1
  const time = Math.max(LONGEST, 1000 * dt * SHARE)
  const allowed = Math.min(Math.max(MOST_PAINTED, dt * PAINTED), time / cost)
  return Math.ceil(Math.min(wanted, Math.max(allowed, LEAST_PAINTED))) || 1
}

/** Land and water. */
export function land(stage: Stage): Layer {
  const { game, view, ground, colours, exact, looks, mods, relief, renderer } = stage
  const painter = new Painter(stage.footprints)
  /** For 2D-HD: the flat place and its normal, both with the weight. */
  const point = varyingProperty('vec3', 'landPoint')
  const normal = varyingProperty('vec3', 'landNormal')
  /** The painted ground on the card. */
  let tiles: Tiles | undefined
  /** The ground is made anew for each pixel. 2D-HD has both: the painted one gives heights and normals. */
  let finest = false
  let water = emptyWater()
  /** Where light begins to fall with the distance, and how fast. */
  const dimming = uniform(new Vector2())

  const material = new NodeMaterial()
  material.side = FrontSide
  material.depthFunc = LessDepth
  const weight = varyingProperty('float', 'landWeight')
  const place = varyingProperty('vec2', 'landPlace')
  const lit = varyingProperty('float', 'landLit')
  const warm = varyingProperty('vec3', 'landWarm')
  const cell = varyingProperty('vec2', 'landCell')
  const sea = varyingProperty('float', 'landSea')
  /** For 2D-HD: more than 0 where water can come to. */
  const near = varyingProperty('float', 'landNear')
  /** For 2D-HD: how dark it is beside what stands there, 0 to 1. */
  const dark = varyingProperty('float', 'landDark')

  /** For 2D-HD, in a mission that hides something: 1 where that is seen, 0 in the mist. */
  const open = varyingProperty('float', 'landOpen')

  /** What it writes there. */
  const cast = varyingProperty('vec4', 'landCast')
  /** `casts`: into the map of the sun. */
  const triangle = (
    casts: boolean,
    offset: Node<'vec2'>,
    here: Node<'vec2'>,
    bits: Node<'float'>
  ) => {
    const crossed = has(bits, BIT.crossed).greaterThan(0.5)
    const find = (name: string) => {
      const both = attribute<'vec4'>(name, 'vec4')
      const corner = select(crossed, both.zw, both.xy).toVar()
      const at = here.add(corner).toVar()
      const { x: height, y: light } = ground.corner(at).toVar()
      // Half around the world the short way would not be the same for all corners of a triangle
      const way = at.mul(512).sub(view.camera).div(2)
      const flat = stage.hd ? vec3(way.x, height, way.y) : view.worldPoint(at.mul(512), height)
      const bent = view.bend(flat).toVar()
      const dim = stage.hd ? ground.shade(at) : float(0)
      return {
        corner,
        light,
        dim,
        flat,
        bent,
        footprint: has(ground.cell(at).x, BIT.footprint),
      }
    }
    const [a, b, c] = [find('first'), find('second'), find('third')]
    const own = attribute<'vec3'>('position', 'vec3')
    const { hd } = stage
    if (hd && casts) {
      const flat = a.flat.mul(own.x).add(b.flat.mul(own.y)).add(c.flat.mul(own.z)).toVar()
      cast.assign(hd.shadow.height(flat))
      return hd.shadow.clip(flat, true)
    }
    const bent = a.bent.mul(own.x).add(b.bent.mul(own.y)).add(c.bent.mul(own.z)).toVar()
    const corner = a.corner.mul(own.x).add(b.corner.mul(own.y)).add(c.corner.mul(own.z))
    const far = max(bent.z.sub(dimming.x), 0).div(256)
    const lost = min(far.mul(far).mul(dimming.y), 32)
    const light = a.light
      .mul(own.x)
      .add(b.light.mul(own.y))
      .add(c.light.mul(own.z))
      .sub(exact ? lost.floor() : lost)
      .toVar()

    const flat = view.weight(bent).toVar()
    weight.assign(flat)
    place.assign(corner.mul(flat))
    cell.assign(mod(here, MAP))
    sea.assign(has(bits, BIT.sea))
    if (hd) {
      const dim = a.dim.mul(own.x).add(b.dim.mul(own.y)).add(c.dim.mul(own.z))
      dark.assign(dim.div(SHADED).min(1).mul(flat))
      point.assign(a.flat.mul(own.x).add(b.flat.mul(own.y)).add(c.flat.mul(own.z)).mul(flat))
      const high = (x: number, y: number) => ground.corner(here.add(corner).add(vec2(x, y))).x
      const slope = vec2(high(-1, 0).sub(high(1, 0)), high(0, -1).sub(high(0, 1)))
      normal.assign(vec3(slope.x, 512, slope.y).normalize().mul(flat))
      near.assign(hd.water.near(here.add(corner)).mul(flat))
      if (hd.mist) open.assign(hd.mist.open(here.add(corner)).mul(flat))
    } else {
      lit.assign(shade(light).mul(flat))
      warm.assign(glow(light).mul(flat))
    }
    const isUnder = max(a.footprint, b.footprint, c.footprint, has(bits, BIT.under))
    const bias = isUnder.mul(FOOTPRINT)
    const depths = vec3(a.bent.z, b.bent.z, c.bent.z)
    return view.clip(bent, view.paint(depths, bias, cellNode(offset.clamp(-LAST, LAST)), STEP.land))
  }

  const placed = (casts: boolean, wanted?: Node<'float'>) =>
    Fn(() => {
      const offset = attribute<'vec2'>('cell', 'vec2')
      const here = offset.add(view.cell).toVar()
      const bits = ground.cell(here).x.toVar()
      const { hd } = stage
      if (!hd || !wanted) return triangle(casts, offset, here, bits)
      // Both triangles belong to the same mesh. Leave the other one beside the picture.
      const wet = hd.water.wets(here).or(has(bits, BIT.sea).greaterThan(0.5))
      const clip = vec4(2, 2, 0, 1).toVar()
      If(
        select(wet, 1, 0).equal(wanted),
        () => void clip.assign(triangle(casts, offset, here, bits))
      )
      return clip
    })

  /** The colour of a pixel, by what the player has chosen. */
  const paint = () => {
    const { hd } = stage
    const colourOf = (isDry: boolean) =>
      Fn(() => {
        const flat = place.div(weight).toVar()
        const inside = flat.clamp(0, 1).toVar()
        const whole = cell.round().toVar()
        const wet = sea.greaterThan(0.5).toVar()
        const { landPixels, waterPixels } = looks
        if (hd && tiles) {
          const own = vec4(0).toVar()
          const cells = whole.add(flat).toVar()
          const at = point.div(weight).toVar()
          const up = normal.div(weight).normalize().toVar()
          const squares = finest ? SQUARES : FINE
          const isFine = landPixels && tiles.side === FINE
          const met = isFine ? hd.materials.squareAt(cells, at.y, up, squares) : undefined
          const slope = new Slope(cells)
          const spot = (met ?? crisp(cells.mul(FINE)).div(FINE)).toVar()
          const { walls, wander, bays } = hd.materials
          const style = { side: finest ? SQUARES : tiles.side, pixels: landPixels }
          const wall = walls.at(cells, at.y, up, wet.not(), bays, style)
          if (met && !finest) If(wet.not(), () => void own.assign(tiles!.at(met, slope)))
          else {
            const there = finest
              ? relief.coast(cells, wet, landPixels, wander, met, wall).toVar()
              : tiles.colour(whole, landPixels ? flat : inside).toVar()
            If(wet.not(), () => void own.assign(there))
          }
          if (finest) walls.relief(wall)
          else own.assign(walls.colour(own, wall, printed(own.a), bays, style))
          return inLight(hd, isDry, own.rgb, own.a, cells, slope, at, up, spot, wall)
        }
        const painted = tiles?.colour(whole, landPixels ? flat : inside)
        const colour = painted
          ? select(wet, waterAt(whole, flat, inside), painted.rgb)
          : relief.colour(
              whole.add(flat),
              wet,
              landPixels === waterPixels ? landPixels : waterPixels ? wet : wet.not()
            )
        return vec4(mods.colour('land', colour.mul(lit.div(weight)).add(warm.div(weight))), 1)
      })()
    const seen = colourOf(false)
    material.fragmentNode = hd ? hd.closed(seen.rgb, float(1).div(weight), seen.a) : seen
    const vertexNode = placed(false, hd && uniform(1))()
    material.vertexNode = vertexNode
    if (hd) {
      hd.shores = { geometry, vertexNode }
      const shown = colourOf(true)
      inland.material.dispose()
      inland.material = new NodeMaterial()
      inland.material.side = FrontSide
      inland.material.depthFunc = LessDepth
      inland.material.fragmentNode = hd.closed(shown.rgb, float(1).div(weight), shown.a)
      inland.material.vertexNode = placed(false, uniform(0))()
      const caster = new NodeMaterial()
      caster.side = DoubleSide
      caster.vertexNode = placed(true)()
      caster.fragmentNode = cast
      hd.cast(mesh, caster)
    }
    // Without 2D-HD they are not there: no shader is built for them, and what theirs held can go
    for (const [one, isThere] of [
      [inland, hd],
      [mist, hd?.mist],
    ] as const) {
      one.visible = Boolean(isThere)
      if (isThere) stage.scene.add(one)
      else {
        one.removeFromParent()
        one.material.dispose()
        one.material = new NodeMaterial()
      }
    }
    const cells = cell.round().add(place.div(weight))
    if (hd?.wakes) hd.wakes.paint(geometry, placed(false)(), cells, float(1).div(weight))
    if (hd?.mist) {
      mist.material.dispose()
      mist.material = hd.mist.material(point.div(weight), cells, float(1).div(weight))
      mist.material.vertexNode = placed(false)()
    }
    material.needsUpdate = true
  }
  /**
   * For 2D-HD: the light of a pixel, and how much it shines. `kind`: see `Painter.isFlat`.
   */
  const inLight = (
    hd: Hd,
    isDry: boolean,
    colour: Node<'vec3'>,
    kind: Node<'float'>,
    cells: Node<'vec2'>,
    slope: Slope,
    at: Node<'vec3'>,
    up: Node<'vec3'>,
    spot: Node<'vec2'>,
    wall: Wall
  ) => {
    const own = toLight(mods.colour('land', colour)).toVar()
    const falls = (side: Node<'vec3'>) =>
      hd.light(at, side).mul(dark.div(weight).mul(CONTACT).oneMinus())
    const light = vec3(0).toVar()
    const all = vec4(0).toVar()
    If(kind.greaterThan(0), () => {
      const made = hd.materials.read(
        slope,
        spot,
        own,
        up,
        isDry ? kind.mul(2).min(1) : kind.mul(2).min(1).mul(hd.water.dry(cells)),
        isDry ? undefined : near.greaterThan(0),
        hd.water.wetness,
        // It is only asked for where a texel is larger than a pixel, so this is the same as another read
        finest ? undefined : lightOf(colour, kind),
        texel => tiles!.light(texel),
        // The finest land says no more than land or water
        finest ? float(1) : printed(kind),
        wall
      )
      light.assign(falls(made.normal))
      all.assign(hd.fromLand(own, light, made, at, float(1).div(weight)))
      // Where all is water nothing of the ground is seen
    }).Else(() => void light.assign(falls(hd.materials.plain(up))))
    if (!isDry) {
      const wet = kind.div(0.3).oneMinus().clamp(0, 1).toVar()
      const there = { land: all.rgb, shine: all.a, light, point: at, cells }
      const pixel = { ...there, wet, open: hd.mist && open.div(weight) }
      const shown = hd.water.over(pixel, water, looks.waterPixels)
      If(near.greaterThan(0).or(wet.greaterThan(0)), () => void all.assign(shown))
    }
    // Nothing glitters through the mist
    if (hd.mist) {
      const most = mix(light.mul(0.45), vec3(1000), open.div(weight).clamp(0, 1))
      all.assign(vec4(min(all.rgb, most), all.a))
    }
    return all
  }
  const waterAt = (whole: Node<'vec2'>, flat: Node<'vec2'>, inside: Node<'vec2'>) => {
    if (!looks.waterPixels) return texture(water, whole.add(inside).div(8)).level(float(0)).rgb
    const at = whole.add(flat).div(8)
    const slope = new Slope(at)
    return texture(water, crisp(at.mul(WATER)).div(WATER)).grad(slope.across, slope.down).rgb
  }

  const wantedSide = () => (exact ? sideOf(game) : looks.land === 'low' ? COARSE : FINE)
  let shown = ''
  let shownFor: Stage['hd']
  /** Makes what the present choice needs, with all cells in it. */
  function show() {
    const side = wantedSide()
    const { landPixels, waterPixels } = looks
    painter.isFlat = Boolean(stage.hd)
    painter.painted = stage.hd?.materials.add
    painter.look(game, ground, side)
    wakes.clear()
    if (stage.hd?.wakes) wakes.add(stage.hd.wakes.mesh)
    if (stage.hd) {
      stage.hd.water.load(colours, painter.landRow, painter.shore.sand)
      const { shore } = stage.hd.water
      painter.away = shore.numbers
      shore.moved = painter.refresh
      shore.look(painter.rows, painter.landRow)
    }
    finest = relief.ready && looks.land === 'ultra'
    const style = `${finest} ${side} ${landPixels} ${waterPixels} ${mods.edition} ${Boolean(stage.hd?.mist)} ${Boolean(stage.hd) && painter.isDesert}`
    const other = style !== shown || shownFor !== stage.hd
    shownFor = stage.hd
    shown = style
    if (other) {
      stage.hd?.painters.stop()
      tiles?.dispose()
      water.dispose()
      water = emptyWater()
      if (waterPixels) withCopies(water)
      tiles = undefined
      painter.addAll()
    }
    if (other && !finest) relief.rest()
    if (other && (!finest || stage.hd)) tiles = new Tiles(renderer, painter, landPixels)
    const { hd } = stage
    const isWhole = Boolean(hd) && !finest && painter.isNew
    if (finest) relief.update(painter, Infinity, tiles?.paint)
    else if (!isWhole && !hd?.painters.isBusy) tiles!.update(Infinity)
    hd?.materials.update(painter, finest)
    if (isWhole) hd!.others.push(hd!.painters.paint(painter, tiles!))
    if (!finest || stage.hd) paintWater(water, colours, painter.isFlat)
    if (other) paint()
  }
  /** Takes the tables that the finest land needs. Without them it stays as the original's. */
  const prepare = () =>
    looks.land === 'ultra'
      ? relief.load(colours).catch((error: unknown) => game.complain(error, 'land'))
      : undefined

  const geometry = disc()
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = PASS.land
  mesh.name = 'land and water'
  stage.scene.add(mesh)
  /**
   * For 2D-HD: the land that no water can come to. Shaders with water in them are slow for every pixel, also where
   * there is none, so this land has one of its own, and the other mesh leaves it out.
   */
  const inland = new Mesh(geometry, new NodeMaterial())
  inland.frustumCulled = false
  inland.visible = false
  inland.renderOrder = PASS.land
  /** The mist of 2D-HD over it, before models. */
  const mist = new Mesh(geometry, new NodeMaterial())
  mist.frustumCulled = false
  mist.visible = false
  mist.renderOrder = PASS.land + 0.6
  mist.name = 'mist'
  const wakes = new Group()
  wakes.name = 'wakes'
  stage.scene.add(wakes)

  const isDrawn = originalPart(game)
  const cells = geometry.getAttribute('cell') as InstancedBufferAttribute
  const all = cells.array.slice()
  /** So many cells are nearer than each distance. */
  const within = [0]
  for (let i = 0; i < all.length; i += 2) {
    const far = Math.ceil(Math.hypot(all[i]!, all[i + 1]!))
    for (let one = within.length; one <= far; one++) within[one] = i / 2
    within[far] = i / 2 + 1
  }
  /** Leave out what the original does not draw. */
  const leaveOut = () => {
    let count = 0
    for (let i = 0; i < 2 * within[REACH]!; i += 2) {
      if (isDrawn(all[i]!, all[i + 1]!)) cells.setXY(count++, all[i]!, all[i + 1]!)
    }
    cells.needsUpdate = true
    geometry.instanceCount = count
  }
  let begun = false
  /** So many cells with new footprints may be painted now. */
  let trodden = 0
  /** Milliseconds that a cell takes here. */
  let cost = COST
  const pools = new Pools(game)
  return {
    async mission() {
      begun = true
      painter.load(colours)
      await prepare()
      // Or the land of the last mission would slowly turn into this one
      stage.hd?.water.shore.forget()
      show()
    },
    async restyle() {
      if (!begun) return
      await prepare()
      show()
    },
    turn() {
      if (painter.side === wantedSide()) painter.look(game, ground, painter.side)
      else show()
      if (!stage.hd) return
      stage.hd.water.shore.look(painter.rows, painter.landRow)
      pools.turn()
    },
    draw({ camera, dt, turnPart }) {
      mesh.visible = camera.globe === 0
      inland.visible = mesh.visible && Boolean(stage.hd)
      mist.visible = mesh.visible && Boolean(stage.hd?.mist)
      if (exact) leaveOut()
      else {
        const more = stage.hd ? 2 + MORE * Math.max(Math.log2(view.back.value / EYE), 0) : 0
        geometry.instanceCount = within[Math.min(Math.round(REACH + more), FARTHEST)]!
      }
      const usual = TRODDEN * (1 - (1 - IN_CROWD) * stage.things.crowd)
      trodden = Math.min(trodden + dt * usual, usual)
      const walked = Math.min(
        Math.floor(trodden),
        stage.hd ? Math.ceil((1000 * dt * TRODDEN_SHARE) / cost) : Infinity
      )
      trodden -= walked
      painter.tread(walked)
      const most = cellsFor(dt, painter.count, stage.hd ? cost : undefined)
      const waiting = painter.count
      const before = performance.now()
      if (finest) relief.update(painter, most, tiles?.paint)
      else tiles!.update(most)
      const { land_darkening_start: start, land_distance_darkening: strength } = game.globals
      dimming.value.set(start, strength / 256)
      const { hd } = stage
      hd?.materials.update(painter, finest)
      const painted = waiting - painter.count
      if (painted) cost += ((performance.now() - before) / painted - cost) * FOLLOWS
      if (hd) painter.prepare()
      if (!hd || !mesh.visible) return
      pools.shine(hd.lamps)
      hd.wakes?.look(turnPart)
    },
  }
}

/** Lava throws light: a lamp for each square of cells that has some. */
class Pools {
  /** Column, row, height and strength of each. */
  private readonly found: number[] = []
  private readonly game: Stage['game']

  constructor(game: Stage['game']) {
    this.game = game
  }

  /** Cells only change with the turns of the game. */
  turn(): void {
    const { found } = this
    const { engine, state } = this.game
    const { bytes, data } = engine
    found.length = 0
    for (let row = 0; row < MAP; row += POOL) {
      for (let column = 0; column < MAP; column += POOL) {
        let [count, x, y, height] = [0, 0, 0, 0]
        for (let i = 0; i < POOL * POOL; i++) {
          const [right, down] = [column + (i % POOL), row + Math.floor(i / POOL)]
          const cell = state.cells + 16 * (down * MAP + right)
          const hot = Math.min((bytes[cell + CLIFF]! - LAVA) / 64, 1)
          if (hot <= 0) continue
          count += hot
          x += hot * right
          y += hot * down
          height += hot * data.getInt16(cell + HEIGHT, true)
        }
        if (!count) continue
        // Many squares beside each other are no brighter than one
        const strength = Math.min(count / FULL, FULL / count)
        found.push((x / count) * 512, (y / count) * 512, height / count + 120, strength)
      }
    }
  }

  shine(lamps: Lamps): void {
    const { found } = this
    for (let i = 0; i < found.length; i += 4) {
      lamps.add(found[i]!, found[i + 1]!, found[i + 2]!, LAMP.lava, found[i + 3]!, i)
    }
  }
}

/** Two triangles, once for each cell of the disc. */
function disc(): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry()
  // Which corner of its triangle a vertex is
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1]), 3)
  )
  // Every vertex knows the whole triangle: column and row of a corner in a normal, then in a
  // crossed cell
  const add = (name: string, upper: number[], lower: number[]) => {
    const corners = [upper, upper, upper, lower, lower, lower].flat()
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(corners), 4))
  }
  add('first', [0, 0, 1, 0], [1, 1, 0, 1])
  add('second', [1, 1, 0, 1], [0, 0, 1, 0])
  add('third', [0, 1, 0, 0], [1, 0, 1, 1])

  const cells: [x: number, y: number][] = []
  for (let y = -FARTHEST; y <= FARTHEST; y++) {
    for (let x = -FARTHEST; x <= FARTHEST; x++) if (Math.hypot(x, y) <= FARTHEST) cells.push([x, y])
  }
  // Near cells first, so the card can skip what they hide
  cells.sort(([ax, ay], [bx, by]) => Math.hypot(ax, ay) - Math.hypot(bx, by))
  geometry.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(cells.flat()), 2))
  geometry.instanceCount = cells.length
  return geometry
}

function emptyWater(): DataTexture {
  const water = new DataTexture(new Uint8Array(WATER ** 2 * 4), WATER, WATER)
  water.magFilter = water.minFilter = LinearFilter
  water.wrapS = water.wrapT = RepeatWrapping
  return water
}

/**
 * The water's picture, made once per landscape. It does not move; the corners do (004bdcb0). For 2D-HD
 * the opacity is the detail of the ground there, 0 to 255 for -128 to 127.
 */
function paintWater(water: DataTexture, colours: Colours, detailed: boolean): void {
  const heights = colours.file('bigf0')
  const { buffer, byteOffset, length } = colours.file('disp0')
  const detail = new Int8Array(buffer, byteOffset, length)
  const pixels = new Uint32Array(water.image.data!.buffer)
  for (let i = 0; i < pixels.length; i++) {
    pixels[i] = colours.pixels[heights[((75 + ((425 * detail[i]!) >> 10)) << 8) + 128]!]!
    if (detailed) pixels[i] = (pixels[i]! & 0xffffff) | ((detail[i]! + 128) << 24)
  }
  water.needsUpdate = true
}
