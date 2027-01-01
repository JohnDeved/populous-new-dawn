import {
  attribute,
  float,
  floor,
  Fn,
  fwidth,
  texture,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl'
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  RepeatWrapping,
  Vector2,
  Vector4,
} from 'three/webgpu'
import type { Game } from '../../bridge/game.ts'
import type { Camera, Part, Picture, Screen } from '../parts.ts'
import type { Colours } from './colours.ts'
import { Dots, FOG, HEIGHT, SEEN, WIDTH } from './dots.ts'
import { Flat } from './flat.ts'
import { MAP } from './ground.ts'
import { ON_PANEL, PASS, type Stage } from './stage.ts'
import { way as short } from './view.ts'
import { wholeMap } from './whole-map.ts'

type MapPlace = NonNullable<Picture['mapAt']>

/** Pixels of the screen for a pixel of the map: 5/6 of it are seen. */
const ENLARGED = 6 / 5
const SIZE = [WIDTH, HEIGHT] as const
/** Bytes of a cell, and where its parts are. */
const [CELL, CELL_HEIGHT, CLIFF, DARKNESS] = [16, 4, 10, 13]
/** Rows of `bigf0` where flat ground and cliffs begin, its last row, and the column of flat ground. */
const [GROUND_ROW, CLIFF_ROW, LAST_ROW, PLAIN] = [120, 140, 1151, 64]
/** The dark colour in `global_palette_indexes`. */
const DARK = 1
/** While the camera moves, the dots move with it as they are, up to so many pixels: behind the edge there are more. */
const SHIFTS = 5

type Place = Pick<Camera, 'x' | 'y'>
/** How far the middle of the map has moved over the dots since they were listed, in pixels of the map. */
export const shiftOf = (listed: Place, { x, y }: Place) => ({
  right: (short(x - listed.x) / 65536) * WIDTH,
  down: (short(listed.y - y) / 65536) * HEIGHT,
})

/** The round map in the control panel. It turns with the camera, which stands in its middle. */
export function map(stage: Stage): Part {
  const { game, scene, colours, banks, exact } = stage
  const land = new MapLand(exact)
  const flat = new Flat(banks, exact)
  const dots = new Dots(stage, flat)
  ;[land.mesh, flat.mesh].forEach((mesh, i) => {
    mesh.layers.set(ON_PANEL)
    mesh.renderOrder = PASS.over + 1 + i
    scene.add(mesh)
  })
  /** When the dots were listed, and for which place of the camera. */
  let beat = NaN
  const listed = { x: 0, y: 0 }
  let shift = { right: 0, down: 0 }
  return {
    mission() {
      beat = NaN
      land.paint(game, colours)
    },
    turn: () => land.paint(game, colours),
    draw({ camera, screen, turnPart }) {
      const { mapAt: place } = stage
      const { width, height } = screen
      const seen = screen.panel > 0
      land.mesh.visible = seen
      const now = seen ? stage.things.beat(turnPart) : NaN
      shift = shiftOf(listed, camera)
      const isFar = Math.max(Math.abs(shift.right), Math.abs(shift.down)) > SHIFTS
      if (!seen) flat.clear()
      else if (exact || now !== beat || isFar || stage.things.stands) {
        dots.draw(camera.x, camera.y, turnPart)
        listed.x = camera.x
        listed.y = camera.y
        shift = shiftOf(listed, camera)
      }
      beat = now
      if (exact) {
        land.whole(stage, flat, camera)
        flat.clear()
      }
      const angle = ((2047 - camera.angle) * Math.PI) / 1024
      flat.turn(place, SIZE, angle, ENLARGED, shift.right, shift.down)
      flat.show(width, height)
      land.look(place, angle, screen, camera)
    },
  }
}

/** The ground of the small map, one colour for each cell (004206e0). */
export class MapLand {
  readonly mesh: Mesh
  /** Numbers of the palette, and their colours. In exact pictures the colours of the whole map. */
  private readonly numbers = new Uint8Array(MAP * MAP)
  private readonly pixels: Uint32Array<ArrayBuffer>
  private readonly picture: DataTexture
  private readonly exact: boolean
  /** Left, top, width and height, from -1 to 1 across the screen. */
  private readonly place = uniform(new Vector4())
  /** So much of the width is drawn. */
  private readonly drawn = uniform(1)
  private readonly turned = uniform(new Vector2())
  /** The cell in the middle, with fractions. */
  private readonly middle = uniform(new Vector2())

  constructor(exact: boolean) {
    this.exact = exact
    const [across, down] = exact ? [WIDTH, HEIGHT] : [MAP, MAP]
    this.pixels = new Uint32Array(across * down)
    this.picture = new DataTexture(new Uint8Array(this.pixels.buffer), across, down)
    const { picture, place, drawn, turned } = this
    picture.magFilter = picture.minFilter = LinearFilter
    picture.wrapS = picture.wrapT = RepeatWrapping
    const material = new NodeMaterial()
    material.depthTest = material.depthWrite = false
    // Or Three.js draws it before everything half transparent
    material.transparent = true
    const corner = attribute<'vec3'>('position', 'vec3').xy.mul(vec2(drawn, 1))
    material.vertexNode = vec4(place.xy.add(corner.mul(place.zw)), 0, 1)
    // The original's card had pixel centres at whole numbers
    const way = varying(
      corner
        .sub(0.5)
        .mul(vec2(WIDTH, HEIGHT))
        .sub(exact ? 0.5 : 0)
    )
    material.fragmentNode = Fn(() => {
      const at = vec2(
        way.x.mul(turned.x).add(way.y.mul(turned.y)),
        way.y.mul(turned.x).sub(way.x.mul(turned.y))
      ).add(vec2(WIDTH / 2, HEIGHT / 2))
      const texel = exact ? floor(at.add(0.001)).add(0.5) : this.sharpCell(at)
      return vec4(texture(picture, texel.div(vec2(across, down))).level(float(0)).rgb, 1)
    })()
    const geometry = new BufferGeometry()
    const corners = new Float32Array([0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0])
    geometry.setAttribute('position', new BufferAttribute(corners, 3))
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false
  }

  look(at: MapPlace, angle: number, { width, height, scale }: Screen, { x, y }: Camera): void {
    this.place.value.set(
      (2 * at.x) / width - 1,
      1 - (2 * at.y) / height,
      (2 * at.width) / width,
      (-2 * at.height) / height
    )
    // As the control panel over it, it ends at a whole pixel, or its smoothed edge shows beside it
    this.drawn.value = (Math.round((at.x + at.width) * scale) / scale - at.x) / at.width
    this.turned.value.set(Math.cos(angle), Math.sin(angle)).divideScalar(ENLARGED)
    this.middle.value.set(x / 512, y / 512)
  }

  /** A place in the picture, in cells. Colours only mix within a pixel of the screen. */
  private sharpCell(at: Node<'vec2'>): Node<'vec2'> {
    const across = at.x.div(WIDTH).sub(0.5)
    const up = float(0.5).sub(at.y.div(HEIGHT))
    const cell = vec2(across, up).mul(MAP).add(this.middle).toVar()
    const seam = floor(cell.add(0.5))
    return seam.add(cell.sub(seam).div(fwidth(cell)).clamp(-0.5, 0.5))
  }

  /** Exact pictures turn the map with its dots, as the original does. */
  whole({ colours, banks }: Pick<Stage, 'colours' | 'banks'>, dots: Flat, camera: Camera): void {
    wholeMap(colours, banks, this.numbers, dots, camera, this.pixels)
    this.picture.needsUpdate = true
  }

  /** Look at all cells again. */
  paint(game: Game, colours: Colours): void {
    const { numbers, pixels } = this
    landOf(game, colours, numbers)
    if (this.exact) return
    let changed = false
    for (let i = 0; i < numbers.length; i++) {
      const pixel = colours.pixels[numbers[i]!]!
      if (pixels[i] === pixel) continue
      pixels[i] = pixel
      changed = true
    }
    if (changed) this.picture.needsUpdate = true
  }
}

/** The colour of each cell, as a number of the palette. */
export function landOf({ engine, state, globals }: Game, colours: Colours, out: Uint8Array): void {
  const { bytes, data } = engine
  const heights = colours.file('bigf0')
  const fog = (globals.level_flags & FOG) !== 0
  const dark = bytes[engine.address('global_palette_indexes') + DARK]!
  let cell = state.cells
  for (let i = 0; i < out.length; i++, cell += CELL) {
    const height = data.getInt16(cell + CELL_HEIGHT, true)
    const at = bytes[cell + CLIFF]
      ? Math.min(height + CLIFF_ROW, LAST_ROW) * 256 + bytes[cell + DARKNESS]!
      : (height + GROUND_ROW) * 256 + PLAIN
    out[i] = fog && !(bytes[cell]! & SEEN) ? dark : heights[at]!
  }
}
