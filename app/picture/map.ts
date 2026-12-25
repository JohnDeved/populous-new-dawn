import {
  attribute,
  float,
  floor,
  Fn,
  fwidth,
  mod,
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
import type { Game } from '../../game/game.ts'
import type { Camera, Part, Picture, Screen } from '../parts.ts'
import type { Colours } from './colours.ts'
import { Dots, even, HEIGHT, WIDTH } from './dots.ts'
import { Flat } from './flat.ts'
import { MAP } from './ground.ts'
import { ON_GLOBE, PASS, type Stage } from './stage.ts'

type MapPlace = NonNullable<Picture['mapAt']>

/** Pixels of the screen for a pixel of the map: 5/6 of it are seen. */
const ENLARGED = 6 / 5
/** Bytes of a cell, and where its parts are. */
const [CELL, CELL_HEIGHT, CLIFF, DARKNESS] = [16, 4, 10, 13]
/** Bits of `level_flags` and of a cell's flags. */
const [FOG, SEEN] = [4, 8]
/** Rows of `bigf0` where flat ground and cliffs begin, its last row, and the column of flat ground. */
const [GROUND_ROW, CLIFF_ROW, LAST_ROW, PLAIN] = [120, 140, 1151, 64]
/** The dark colour in `global_palette_indexes`. */
const DARK = 1

/** The round map in the control panel. It turns with the camera, which stands in its middle. */
export function map(stage: Stage): Part {
  const { game, scene, colours, banks, exact } = stage
  const land = new MapLand(exact)
  const flat = new Flat(banks, exact)
  const dots = new Dots(stage, flat)
  ;[land.mesh, flat.mesh].forEach((mesh, i) => {
    mesh.layers.enable(ON_GLOBE)
    mesh.renderOrder = PASS.over + 1 + i
    scene.add(mesh)
  })
  return {
    mission() {
      land.paint(game, colours)
      flat.mission()
    },
    turn: () => land.paint(game, colours),
    draw({ camera, screen, turnPart }) {
      const { mapAt: place } = stage
      const { width, height } = screen
      const seen = screen.panel > 0
      land.mesh.visible = seen
      if (seen) dots.draw(camera.x, camera.y, turnPart)
      else flat.clear()
      const angle = ((2047 - camera.angle) * Math.PI) / 1024
      flat.turn(place, angle, ENLARGED)
      flat.show(width, height)
      land.look(place, angle, screen, camera)
    },
  }
}

/** The ground of the small map, one colour for each cell (004206e0). */
export class MapLand {
  readonly mesh: Mesh
  /** Numbers of the palette, and their colours. */
  private readonly numbers = new Uint8Array(MAP * MAP)
  private readonly pixels = new Uint32Array(MAP * MAP)
  private readonly picture = new DataTexture(new Uint8Array(this.pixels.buffer), MAP, MAP)
  private readonly exact: boolean
  /** Left, top, width and height, from -1 to 1 across the screen. */
  private readonly place = uniform(new Vector4())
  private readonly turned = uniform(new Vector2())
  /** The cell in the middle, with fractions. In exact pictures how far the map is moved, in pixels. */
  private readonly middle = uniform(new Vector2())

  constructor(exact: boolean) {
    this.exact = exact
    const { picture, place, turned } = this
    picture.magFilter = picture.minFilter = LinearFilter
    picture.wrapS = picture.wrapT = RepeatWrapping
    const material = new NodeMaterial()
    material.depthTest = material.depthWrite = false
    // Or Three.js draws it before everything half transparent
    material.transparent = true
    const corner = attribute<'vec3'>('position', 'vec3').xy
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
      const cell = exact ? this.wholeCell(at) : this.sharpCell(at)
      return vec4(texture(picture, cell.div(MAP)).level(float(0)).rgb, 1)
    })()
    const geometry = new BufferGeometry()
    const corners = new Float32Array([0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0])
    geometry.setAttribute('position', new BufferAttribute(corners, 3))
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false
  }

  look(at: MapPlace, angle: number, { width, height }: Screen, { x, y }: Camera): void {
    this.place.value.set(
      (2 * at.x) / width - 1,
      1 - (2 * at.y) / height,
      (2 * at.width) / width,
      (-2 * at.height) / height
    )
    this.turned.value.set(Math.cos(angle), Math.sin(angle)).divideScalar(ENLARGED)
    if (this.exact) {
      this.middle.value.set(moved(x, WIDTH), moved(y, HEIGHT))
    } else this.middle.value.set(x / 512, y / 512)
  }

  /** A place in the picture, in cells. Colours only mix within a pixel of the screen. */
  private sharpCell(at: Node<'vec2'>): Node<'vec2'> {
    const across = at.x.div(WIDTH).sub(0.5)
    const up = float(0.5).sub(at.y.div(HEIGHT))
    const cell = vec2(across, up).mul(MAP).add(this.middle).toVar()
    const seam = floor(cell.add(0.5))
    return seam.add(cell.sub(seam).div(fwidth(cell)).clamp(-0.5, 0.5))
  }

  /** The original paints its map in whole pixels, and so it leaves out some cells. */
  private wholeCell(at: Node<'vec2'>): Node<'vec2'> {
    const pixel = floor(at.add(0.001))
    const column = mod(pixel.x.add(this.middle.x), WIDTH)
    const row = float(HEIGHT - 1).sub(mod(pixel.y.sub(this.middle.y), HEIGHT))
    return vec2(cellOf(column, WIDTH), cellOf(row, HEIGHT))
  }

  /** Look at all cells again. */
  paint(game: Game, colours: Colours): void {
    const { numbers, pixels } = this
    landOf(game, colours, numbers)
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

/** By how many pixels the original moves a side of the map for a camera there. */
export const moved = (camera: number, size: number) => (even(camera + 0x8000) * size) >> 8
/** The cell that it shows at a pixel of a side. */
const cellOf = (pixel: Node<'float'>, size: number) =>
  floor(floor(pixel.mul(Math.trunc(2 ** 24 / size)).div(65536)).div(2)).add(0.5)

/** The colour of each cell, as a number of the palette. */
export function landOf({ rules, state, globals }: Game, colours: Colours, out: Uint8Array): void {
  const { bytes, data } = rules
  const heights = colours.file('bigf0')
  const fog = (globals.level_flags & FOG) !== 0
  const dark = bytes[rules.address('global_palette_indexes') + DARK]!
  let cell = state.cells
  for (let i = 0; i < out.length; i++, cell += CELL) {
    const height = data.getInt16(cell + CELL_HEIGHT, true)
    const at = bytes[cell + CLIFF]
      ? Math.min(height + CLIFF_ROW, LAST_ROW) * 256 + bytes[cell + DARKNESS]!
      : (height + GROUND_ROW) * 256 + PLAIN
    out[i] = fog && !(bytes[cell]! & SEEN) ? dark : heights[at]!
  }
}
