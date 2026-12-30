/**
 * The star map: the sun with its planets and moons, their orbits and the stars behind them. The
 * engine moves all of it (`step_star_map`), 40 times in a second. The original draws balls of a few
 * triangles (004e3bc0) and orbits as ribbons that always face the camera (00455810).
 *
 * Places are those of the original's space: x and z lie in the plane of the orbits, y is up. On
 * the screen they are units, z is the depth.
 */
import {
  attribute,
  float,
  floor,
  Fn,
  int,
  select,
  texture,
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
  DataArrayTexture,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  type NodeMaterialParameters,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RepeatWrapping,
  RGFormat,
  Vector2,
  Vector3,
} from 'three/webgpu'
import { STAR_MAP } from '../../bridge/situation.ts'
import type { Records } from '../../bridge/names.ts'
import type { Moment, Part } from '../parts.ts'
import { needed } from './colours.ts'
import { type Pixels, readPng } from './png.ts'
import type { Stage } from './stage.ts'

/** Units on the screen of something as large as its distance. */
const FOCUS = 400
/** Nearer than this nothing is drawn. */
const NEAREST = 10
/** From a distance to the card's depth. */
const DEPTH = 1 / 16384
/** Side of a planet's texture. It lies in four squares in its file. */
const TEXTURE = 512
/** The original makes it so much smaller, in steps of half the size. */
const SMALL = 2
/** Part of the texture for a quarter of the way around the ball, per radian: planets, the sun. */
const [PLANET_SKIN, SUN_SKIN] = [0.25, 0.5]
/** Triangles of a ball. */
const FAN = 96
/** Points of an orbit in the original, and in ours. */
const [POINTS, MORE_POINTS] = [100, 400]
/** Half the width of an orbit in space. */
const RIBBON = 1
/** An orbit is dark at this distance. */
const DARK = 2000
/** `ring.png` has 16 rows for each colour of an orbit: red for worlds to come, blue for won ones, light for the next. */
const [ROWS, ROW] = [64, 16]
/** Texels between the middle of a ribbon and its edges. */
const EDGE = 3.5
/** Glow of the sun: where it begins, where it is strongest and where it ends, in its radius. */
const GLOW = [0.8, 0.96, 1.2] as const
const GLOW_RED = 128 / 255
/** The fire of the sun moves: places of a grid over its disc, and how far, in its texture. */
const [GRID, FIRE] = [8, 0.03]
/** Radians per tick: from, and at most so much more. */
const [SLOW, FASTER] = [0.05, 0.042]
const TICK = 0.025
/** Angles at which the original begins a ring of a ball, by its size in steps of twice as much (004e3450). */
const RINGS = [5, 6, 7, 10, 12, 14, 15, 16, 17].map(part => Math.PI / part)
/** Light: base, darkest and brightest of 256, times two. From 128 on it adds white. */
const [LIGHT, DARKEST, BRIGHTEST, FULL] = [170, 56, 170, 128]

type Body = Records['star_map_body']
type Planet = Records['star_map_planet']

const between = (a: number, b: number, part: number) => a + (b - a) * part

/**
 * How much of a ball the original shows: its last ring lies before the edge. It has more rings the
 * larger it is. Ours grows evenly.
 */
export function edgeOf(radius: number, exact: boolean): number {
  const size = Math.min(Math.max(radius, 1), 511)
  const step = Math.floor(Math.log2(size))
  const part = size / 2 ** step - 1
  const angle = RINGS[step]! + ((RINGS[step + 1] ?? RINGS[step]!) - RINGS[step]!) * part
  const rings = Math.min(1.2 / angle, 32)
  const shown = exact ? Math.floor(rings) : rings - 0.5
  return Math.sin((Math.PI / 2) * (1 - 1 / shown))
}

export const space = (stage: Stage): Part => new Space(stage)

class Space implements Part {
  private readonly stage: Stage
  private readonly meshes: Mesh[] = []
  private bodies: Body[] = []
  private planets: Planet[] = []
  private rings: { ring: Records['star_map_ring']; node: Records['star_map_node'] }[] = []
  /**
   * After the last two ticks: x, y, z of each body and how far its texture has turned. Behind them
   * the eye and the point it looks at.
   */
  private before = new Float64Array(0)
  private now = new Float64Array(0)
  /** Addresses of these two. */
  private slides: number[] = []
  private ticks = 0
  /** The star map has had its first tick. */
  private shown = false
  private readonly place = new Vector3()
  /** Meshes and textures. They stay for the next time. */
  private made: Promise<void> | undefined

  private readonly eye = uniform(new Vector3())
  private readonly right = uniform(new Vector3())
  private readonly up = uniform(new Vector3())
  private readonly ahead = uniform(new Vector3())
  /** Half the size of the screen, and units of a pixel. */
  private readonly half = uniform(new Vector2())
  private readonly pixel = uniform(1)

  /** Of each ball, the sun first: its middle on the screen, its radius and how much of it shows. */
  private discs!: InstancedBufferAttribute
  /** Depth of its front, from there to its edge, turn of its texture, and which texture. */
  private depths!: InstancedBufferAttribute
  /** Of each orbit: its middle and its radius. And its colour. */
  private orbits!: InstancedBufferAttribute
  private colours!: InstancedBufferAttribute
  private readonly fire = new DataTexture(new Uint8Array(GRID * GRID * 2), GRID, GRID, RGFormat)
  private readonly speeds = new Float32Array(GRID * GRID * 2)

  constructor(stage: Stage) {
    this.stage = stage
    smooth(this.fire)
    // Any numbers that look like chance
    this.speeds.forEach((_, i) => (this.speeds[i] = SLOW + FASTER * ((i * 0.754877) % 1)))
  }

  private get isOn(): boolean {
    return this.stage.game.globals.interface_state === STAR_MAP
  }

  /** The star map opens. */
  async screen(): Promise<void> {
    const { game } = this.stage
    const { globals } = game
    this.shown = !game.begins
    this.bodies = game.list('star_map_bodies', 'star_map_body', globals.star_map_body_count)
    this.planets = this.bodies.map(({ node }) => game.view('star_map_planet', node))
    this.rings = game
      .list('star_map_rings', 'star_map_ring', globals.star_map_ring_count)
      .map(ring => ({ ring, node: game.view('star_map_node', ring.node) }))
    const { star_map_eye, star_map_look } = globals
    this.slides = [star_map_eye, star_map_look].map(at => game.view('star_map_slide', at).place)
    this.before = new Float64Array(4 * (this.bodies.length + this.slides.length))
    this.now = this.before.slice()
    this.read()
    this.read()
    await (this.made ??= this.make())
  }

  private async make(): Promise<void> {
    const { game, files } = this.stage
    const [sun, orbit] = await Promise.all(
      ['sun', 'ring'].map(name => readPng(needed(files, `data/d3d/${name}.png`)))
    )
    this.discs = numbers(4, this.bodies.length)
    this.depths = numbers(4, this.bodies.length)
    this.orbits = numbers(4, this.rings.length)
    this.colours = numbers(1, this.rings.length)
    const { points, count } = game.view('star_map_node', game.globals.star_map_stars)
    const stars = new Float32Array(game.engine.memory.buffer, points, 3 * count).slice()
    this.meshes.push(
      this.starsOf(stars),
      this.ballsOf(sun!, this.readTextures()),
      this.glow(),
      this.orbitsOf(orbit!)
    )
    this.meshes.forEach((mesh, i) => {
      mesh.renderOrder = i
      mesh.layers.set(STAR_MAP)
      this.stage.scene.add(mesh)
    })
  }

  tick(): void {
    if (!this.isOn) return
    this.read()
    // Only the first tick puts the camera at its start
    if (!this.shown) this.read()
    this.shown = true
  }

  private read(): void {
    ;[this.before, this.now] = [this.now, this.before]
    const { now, bodies, planets, slides } = this
    const { data } = this.stage.game.engine
    let to = 0
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i]!
      now[to++] = body.x
      now[to++] = body.y
      now[to++] = body.z
      now[to++] = planets[i]!.across
    }
    for (const from of slides) {
      for (let k = 0; k < 3; k++) now[to + k] = data.getFloat32(from + 4 * k, true)
      to += 4
    }
  }

  /** Puts the place of a body or slide between the last two ticks into `into`. */
  private blend(into: Vector3, i: number, part: number): Vector3 {
    const { before, now } = this
    const x = 4 * i
    const y = x + 1
    const z = x + 2
    return into.set(
      between(before[x]!, now[x]!, part),
      between(before[y]!, now[y]!, part),
      between(before[z]!, now[z]!, part)
    )
  }

  draw({ tickPart, dt, screen }: Moment): void {
    // After a lost card the meshes can still be on their way
    if (!this.isOn || !this.meshes.length) return
    for (const mesh of this.meshes) mesh.visible = this.shown
    if (!this.shown) return
    const { eye, right, up, ahead, before, now, bodies, planets, rings, place } = this
    this.half.value.set(screen.width / 2, screen.height / 2)
    this.pixel.value = 1 / screen.scale
    this.blend(eye.value, bodies.length, tickPart)
    this.blend(ahead.value, bodies.length + 1, tickPart)
    ahead.value.sub(eye.value).normalize()
    right.value.set(ahead.value.z, 0, -ahead.value.x).normalize()
    up.value.crossVectors(ahead.value, right.value).normalize()

    for (let i = 0; i < planets.length; i++) {
      this.blend(place, i, tickPart).sub(eye.value)
      const z = place.dot(ahead.value)
      const scale = z > NEAREST ? FOCUS / z : 0
      const size = planets[i]!.radius
      const radius = size * scale
      const across = now[4 * i + 3]!
      const turn = across - before[4 * i + 3]!
      const turned = across - (turn < 0 ? turn + 1 : turn) * (1 - tickPart)
      const front = size * ahead.value.y
      const x = place.dot(right.value) * scale
      const y = place.dot(up.value) * scale
      this.discs.setXYZW(i, x, y, radius, radius && edgeOf(radius, this.stage.exact))
      this.depths.setXYZW(i, (z + front) * DEPTH, -front * DEPTH, turned, i)
    }
    for (let i = 0; i < rings.length; i++) {
      const { ring, node } = rings[i]!
      this.blend(place, Math.max(ring.parent, 0), tickPart)
      this.orbits.setXYZW(i, place.x, place.y, place.z, ring.radius)
      this.colours.setX(i, node.colour)
    }
    this.discs.needsUpdate = true
    this.depths.needsUpdate = true
    this.orbits.needsUpdate = true
    this.colours.needsUpdate = true

    this.ticks += dt / TICK
    const { speeds, ticks } = this
    const fire = this.fire.image.data as Uint8Array
    for (let i = 0; i < speeds.length; i++) fire[i] = 127.5 + 127.5 * Math.cos(speeds[i]! * ticks)
    this.fire.needsUpdate = true
  }

  /** From space to the screen: units from its middle, y up, and the distance. */
  private project(point: Node<'vec3'>): Node<'vec3'> {
    const way = point.sub(this.eye).toVar()
    const depth = way.dot(this.ahead).toVar()
    return vec3(vec2(way.dot(this.right), way.dot(this.up)).mul(FOCUS).div(depth.max(1)), depth)
  }

  private clip(place: Node<'vec2'>, depth: Node<'float'>): Node<'vec4'> {
    // The original's card had the middle of a pixel at a whole number
    const shift = this.stage.exact ? vec2(0.5, -0.5) : vec2(0)
    return vec4(place.add(shift).div(this.half), depth, 1)
  }

  private starsOf(places: Float32Array): Mesh {
    const { exact } = this.stage
    const mesh = drawn(6, { depthTest: false, depthWrite: false })
    many(mesh, { star: new InstancedBufferAttribute(places, 3) })
    const light = varying(float(0))
    const material = mesh.material as NodeMaterial
    material.vertexNode = Fn(() => {
      const star = this.project(attribute<'vec3'>('star', 'vec3')).toVar()
      light.assign(
        float(63 + 83)
          .sub(floor(star.z.div(64)))
          .clamp(0, 63)
          .mul(2 / 255)
      )
      const corner = cornerOf(int(vertexIndex)).sub(0.5)
      const place = exact ? floor(star.xy.add(0.5)) : star.xy
      return this.clip(place.add(corner), select(star.z.greaterThan(NEAREST), float(0), float(2)))
    })()
    material.fragmentNode = vec4(vec3(light), 1)
    return mesh
  }

  private ballsOf(sun: Pixels, textures: DataArrayTexture): Mesh {
    const { exact } = this.stage
    const mesh = drawn(3 * FAN)
    many(mesh, { disc: this.discs, deep: this.depths })
    const at = varying(vec2(0))
    const deep = varying(attribute<'vec4'>('deep', 'vec4'))
    const material = mesh.material as NodeMaterial
    material.vertexNode = Fn(() => {
      const disc = attribute<'vec4'>('disc', 'vec4')
      const index = int(vertexIndex)
      const corner = index.mod(3)
      const angle = float(index.div(3).add(corner)).mul((2 * Math.PI) / FAN)
      const edge = select(corner.equal(0), float(0), disc.w).toVar()
      at.assign(vec2(angle.cos(), angle.sin()).mul(edge))
      // The original's ball is a cone for the card
      return this.clip(disc.xy.add(at.mul(disc.z)), deep.x.add(deep.y.mul(edge)))
    })()
    const [fires, sunSkin] = [texture(this.fire), texture(pictureOf(sun))]
    material.fragmentNode = Fn(() => {
      const far = at.length().max(0.001).toVar()
      // The way over the ball from its front to here
      const way = at.mul(far.min(1).asin().div(far)).toVar()
      const fire = fires
        .sample(at.add(1).div(2))
        .rg.sub(0.5)
        .mul(2 * FIRE)
      const place = vec2(deep.z, 0).sub(way.mul(PLANET_SKIN))
      const planet = texture(textures, place).depth(int(deep.w.add(0.5)))
      const skin = select(
        deep.w.lessThan(0.5),
        sunSkin.sample(fire.sub(way.mul(SUN_SKIN))).rgb,
        (exact ? planet.level(float(SMALL)) : planet).rgb
      )
      const { colour, white } = this.light(at, far)
      return vec4(skin.mul(colour).add(white), 1)
    })()
    return mesh
  }

  /** The light comes from the right above, wherever the sun is (004e35c0). */
  private light(at: Node<'vec2'>, far: Node<'float'>) {
    const round = far.mul(far)
    const facing = round.oneMinus().add(0.05).max(0).sqrt().mul(0.8).add(at.x.add(at.y).mul(0.4))
    const shine = facing.mul(facing).mul(facing).mul(facing).mul(0.2)
    const rim = round.sub(0.9).mul(4).max(0)
    const sum = facing.mul(0.4).max(-0.2).add(shine).add(rim).add(0.4).mul(LIGHT)
    const light = (this.stage.exact ? floor(sum) : sum).clamp(DARKEST, BRIGHTEST).toVar()
    return {
      colour: light.mul(2 / 255).min(1),
      white: light
        .sub(FULL)
        .mul(2 / 255)
        .max(0),
    }
  }

  /** The red ring around the sun. It hides what is behind it, also where it is clear. */
  private glow(): Mesh {
    const mesh = drawn(6, SEEN_THROUGH)
    many(mesh, { disc: this.discs, deep: this.depths })
    // Only for the first ball
    ;(mesh.geometry as InstancedBufferGeometry).instanceCount = 1
    const at = varying(vec2(0))
    const [inside, middle, outside] = GLOW
    const material = mesh.material as NodeMaterial
    material.vertexNode = Fn(() => {
      const disc = attribute<'vec4'>('disc', 'vec4')
      at.assign(
        cornerOf(int(vertexIndex))
          .sub(0.5)
          .mul(2 * outside)
      )
      return this.clip(disc.xy.add(at.mul(disc.z)), attribute<'vec4'>('deep', 'vec4').x)
    })()
    material.fragmentNode = Fn(() => {
      const far = at.length().toVar()
      const opacity = far
        .sub(inside)
        .div(middle - inside)
        .min(
          float(outside)
            .sub(far)
            .div(outside - middle)
        )
        .toVar()
      opacity.lessThanEqual(0).discard()
      return vec4(opacity.mul(GLOW_RED), 0, 0, opacity)
    })()
    return mesh
  }

  private orbitsOf(picture: Pixels): Mesh {
    const { exact } = this.stage
    const count = exact ? POINTS : MORE_POINTS
    const mesh = drawn(6 * count, SEEN_THROUGH)
    many(mesh, { orbit: this.orbits, colour: this.colours })
    const ribbon = texture(pictureOf(picture))
    const [row, light, cover] = [varying(float(0)), varying(float(0)), varying(float(0))]
    const material = mesh.material as NodeMaterial
    material.vertexNode = Fn(() => {
      const orbit = attribute<'vec4'>('orbit', 'vec4')
      const colour = attribute<'float'>('colour', 'float')
      const point = (number: Node<'int'>) => {
        // The original has 16 places in a degree
        const step = float(number).mul(5760 / count)
        const angle = (exact ? floor(step.add(0.001)) : step).mul((2 * Math.PI) / 5760)
        return this.project(orbit.xyz.add(vec3(angle.cos(), 0, angle.sin()).mul(orbit.w))).toVar()
      }
      const index = int(vertexIndex)
      const corner = cornerOf(index)
      const first = index.div(6)
      const own = first.add(int(corner.x)).toVar()
      const here = point(own)
      const other = point(first.mul(2).add(1).sub(own))
      const along = point(own.add(1))
        .xy.sub(point(own.sub(1)).xy)
        .toVar()
      const [wide, high] = [along.x.abs(), along.y.abs()]
      const length = exact ? wide.max(high).add(wide.min(high).div(2)) : along.length()
      const half = float(RIBBON * FOCUS)
        .div(here.z.max(1))
        .toVar()
      // Thinner than a pixel: a line of one pixel that is as bright as the thin one
      const least = exact ? float(0) : this.pixel.div(2)
      cover.assign(exact ? 1 : half.div(least).min(1))
      const side = corner.y.sub(0.5).mul(-2)
      const away = vec2(along.y, along.x.negate()).mul(half.max(least).div(length.max(0.001)))
      row.assign(
        colour
          .add(0.5)
          .mul(ROW)
          .sub(select(half.greaterThan(1), side.mul(EDGE), 0))
      )
      const bright = float(255).sub(here.z.clamp(0, DARK - 1).mul(256 / DARK))
      light.assign((exact ? bright.ceil() : bright).div(255))
      const seen = here.z.min(other.z).greaterThan(NEAREST)
      return this.clip(here.xy.add(away.mul(side)), select(seen, here.z.mul(DEPTH), float(2)))
    })()
    material.fragmentNode = Fn(() => {
      const texel = ribbon
        .sample(vec2(0.3, row.div(ROWS)))
        .level(float(0))
        .toVar()
      const opacity = texel.a.mul(cover)
      return vec4(texel.rgb.mul(light).mul(opacity), opacity)
    })()
    return mesh
  }

  /** The planets in the colours of their landscapes, one layer for each body. */
  private readTextures(): DataArrayTexture {
    const { files } = this.stage
    const [side, size] = [TEXTURE / 2, TEXTURE * TEXTURE]
    const texels = new Uint8Array(size * 4 * this.bodies.length)
    this.bodies.forEach(({ level }, layer) => {
      const name = String(level).padStart(3, '0')
      const bank = needed(files, `levels/levl2${name}.hdr`)[0x60]!.toString(36)
      const palette = needed(files, `data/plspl0-${bank}.dat`)
      const picture = needed(files, `data/plstx${name}.dat`)
      for (let i = 0; i < size; i++) {
        const [square, inside] = [Math.floor(i / side / side), i % (side * side)]
        const x = (square & 1) * side + (inside % side)
        const y = (square >> 1) * side + Math.floor(inside / side)
        const to = 4 * (layer * size + y * TEXTURE + x)
        for (let k = 0; k < 3; k++) texels[to + k] = palette[4 * picture[i]! + k]!
        texels[to + 3] = 255
      }
    })
    const textures = smooth(new DataArrayTexture(texels, TEXTURE, TEXTURE, this.bodies.length))
    textures.minFilter = LinearMipmapLinearFilter
    textures.generateMipmaps = true
    return textures
  }
}

/** Numbers for the card that change with every picture, so many for each thing. */
function numbers(size: number, things: number): InstancedBufferAttribute {
  const all = new InstancedBufferAttribute(new Float32Array(size * things), size)
  all.setUsage(DynamicDrawUsage)
  return all
}

const SEEN_THROUGH: NodeMaterialParameters = {
  transparent: true,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
}

/** So many corners. The shader places them. */
function drawn(corners: number, look: NodeMaterialParameters = {}): Mesh {
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(3 * corners), 3))
  const mesh = new Mesh(geometry, new NodeMaterial())
  Object.assign(mesh.material, { side: DoubleSide, forceSinglePass: true, ...look })
  mesh.frustumCulled = false
  return mesh
}

function many(mesh: Mesh, attributes: Record<string, InstancedBufferAttribute>): void {
  const geometry = mesh.geometry as InstancedBufferGeometry
  for (const [name, content] of Object.entries(attributes)) {
    geometry.setAttribute(name, content)
    geometry.instanceCount = content.count
  }
}

/** Corner of a square from 0 to 1 by the number of a vertex, six to a square. */
function cornerOf(index: Node<'int'>): Node<'vec2'> {
  const corner = index.mod(6)
  const right = corner.equal(1).or(corner.equal(2)).or(corner.equal(4))
  return vec2(select(right, 1, 0), select(corner.equal(2).or(corner.greaterThan(3)), 1, 0))
}

/** Between its texels the card blends, and it goes on in all directions. */
function smooth<T extends DataTexture | DataArrayTexture>(picture: T): T {
  picture.magFilter = picture.minFilter = LinearFilter
  picture.wrapS = picture.wrapT = RepeatWrapping
  picture.needsUpdate = true
  return picture
}

const pictureOf = ({ data, width, height }: Pixels) =>
  smooth(new DataTexture(data as Uint8Array<ArrayBuffer>, width, height))
