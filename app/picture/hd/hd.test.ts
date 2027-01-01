import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DataArrayTexture, DataUtils, Vector2, Vector3, type WebGPURenderer } from 'three/webgpu'
import type { Moment } from '../../parts.ts'
import type { Game } from '../../../bridge/game.ts'
import { kindOf, LEVELS as LIGHTS, madeOf, Painter, PRINTS, ROWS, sandOf } from '../bake.ts'
import type { Colours } from '../colours.ts'
import type { Footprints } from '../footprints.ts'
import type { Ground } from '../ground.ts'
import { EYE, View } from '../view.ts'
import { BOUNDS, Clouds, LEVELS, paintHeaps, SPAN, VARIES } from './clouds.ts'
import { LAMP, shineOf } from './effects.ts'
import { CHANCE, paintDetails, PICTURES, SIDE } from './details.ts'
import { levelOf } from './film.ts'
import { forceOf, treads } from './forces.ts'
import { Materials, paintRelief, PARTS } from './ground.ts'
import { Lamps } from './lamps.ts'
import { FINER, MIRRORS } from './mirror.ts'
import { Air, PLAIN } from './moods.ts'
import { Region, WAVES } from './region.ts'
import { NEAR, VEIL } from './sight.ts'
import { placeAt, USUAL } from './daytime.ts'
import { standing } from './disc.ts'
import { Stars } from './stars.ts'
import { LAYERS, Walls } from './walls.ts'
import { snapped } from './sun.ts'

/** The normal view, from high above, close up, on the way out, and the whole world. */
const VIEWS = [
  { scale: 40786, pitch: 1917, back: 6500, radius: 11392, centreY: 44 },
  { scale: 40786, pitch: 1820, back: 13000, radius: 11392, centreY: 30 },
  { scale: 40786, pitch: 1951, back: 3250, radius: 11392, centreY: 44 },
  { scale: 40786, pitch: 1660, back: 26000, radius: 9984, centreY: 0 },
  { scale: 40786, pitch: 1536, back: 44000, radius: 8704, centreY: 0 },
]
const lookFrom = (camera: object, width: number, angle = 300) => {
  const view = new View(false)
  view.isRound = true
  const screen = { width, height: 480, panel: 100, scale: 1 }
  view.look({ camera: { x: 9000, y: 60000, angle, centreX: 0, ...camera }, screen } as Moment)
  const region = new Region()
  region.look(view)
  return { view, region, screen }
}

test('the region holds all land that is seen, in every view and window', () => {
  for (const camera of VIEWS) {
    for (const width of [640, 1100, 1800]) {
      const { view, region, screen } = lookFrom(camera, width)
      for (let across = -52; across <= 52; across++) {
        for (let down = -52; down <= 52; down++) {
          const [x, y] = [9000 + across * 512, 60000 + down * 512]
          if (!view.locate(x, y, 0)) continue
          const { found } = view
          const cell = Math.hypot(across, down) * 256
          if (cell > region.reach * 2 || view.isHidden(0)) continue
          const inside = found.x > screen.panel && found.x < width && found.y > 0 && found.y < 480
          if (!inside) continue
          const far = Math.hypot(across * 256 - region.middleX, down * 256 - region.middleZ)
          assert.ok(far <= region.reach, `${JSON.stringify(camera)} ${width}: ${across}, ${down}`)
        }
      }
    }
  }
})

test('the height over the edge of the land is 0 at that edge, all around the ball', () => {
  for (const camera of VIEWS) {
    const { region } = lookFrom(camera, 1100)
    for (const side of [0, 0.05, 0.1]) {
      const edge = region.edge(side)
      if (Number.isNaN(edge)) continue
      assert.ok(Math.abs(region.height(side, edge)) < 1e-6)
      assert.ok(region.height(side, edge + 0.01) > 0 && region.height(side, edge - 0.01) < 0)
    }
  }
})

test('the sea mirrors as far above its edge as a look goes below it', () => {
  for (const camera of VIEWS) {
    for (const width of [640, 1800]) {
      const { region } = lookFrom(camera, width)
      const edge = region.waves.value
      for (const x of [-0.6, 0, 0.35]) {
        for (let y = -0.9; y < 0.6; y += 0.05) {
          const high = region.height(x, y)
          const [a, b] = region.mirror(x, y)
          // What goes over the sea stays, all else is turned over at its edge
          if (high > edge) assert.deepEqual([a, b], [x, y])
          else if (high > -0.6)
            assert.ok(Math.abs(region.height(a, b) - edge - (edge - high)) < 1e-6)
        }
      }
    }
  }
})

test('`waves` is the angle at which a sea of that height ends, in every view', () => {
  for (const camera of VIEWS) {
    const { view, region } = lookFrom(camera, 1100)
    let highest = -Infinity
    for (let across = -60; across <= 60; across++) {
      for (let down = -60; down <= 60; down++) {
        if (!view.locate(9000 + across * 512, 60000 + down * 512, WAVES)) continue
        const { found } = view
        const far = found.depth + view.back.value
        highest = Math.max(highest, region.height(found.across / far, found.above / far))
      }
    }
    assert.ok(highest < region.waves.value + 1e-4, `${highest} over ${region.waves.value}`)
    assert.ok(highest > region.waves.value - 0.002, `${highest} far below ${region.waves.value}`)
  }
})

test('the horizon is where the round land ends, also at the sides', () => {
  const { view, region } = lookFrom(VIEWS[0]!, 1800)
  const { zoom, middle, found } = view
  /** How far flat land stays below the horizon, at the least, in each part of the picture. */
  const below = new Map<number, number>()
  for (let x = -90; x <= 90; x++) {
    for (let y = -90; y <= 90; y++) {
      if (!view.locate(9000 + x * 256, 60000 + y * 256, 0)) continue
      if (found.x < 0 || found.x > 1800) continue
      const side = (found.x / 900 - 1 - middle.value.x) / zoom.value.x
      const slope = region.edge(side)
      const row = (1 - (middle.value.y + slope * zoom.value.y)) * 240
      const column = Math.floor(found.x / 200)
      below.set(column, Math.min(below.get(column) ?? Infinity, found.y - row))
    }
  }
  assert.equal(below.size, 9)
  for (const gap of below.values()) assert.ok(gap > -0.01 && gap < 0.5, String(gap))
})

test('the size of the region does not change while the camera turns', () => {
  const sizes = [0, 100, 777, 1500].map(angle => lookFrom(VIEWS[0]!, 853, angle).region.reach)
  assert.equal(new Set(sizes).size, 1)
})

test('a place of the land keeps its place in a texel of the shadows while the camera moves', () => {
  const texel = 3.7
  const parts = [0, 11.3, 250.9, 4000.1].map(camera => {
    const seen = 1234.5 - camera
    return ((seen - snapped(900, camera, texel)) / texel + 1e6) % 1
  })
  for (const part of parts) assert.ok(Math.abs(part - parts[0]!) < 1e-6)
})

test('land that is far enough to be soft lies above the row that `rowOf` says', () => {
  for (const width of [640, 1800]) {
    const { view, region } = lookFrom(VIEWS[0]!, width)
    const row = region.rowOf(view, 1.3 * EYE) * 480
    assert.ok(row < (width === 640 ? 260 : 481), `${row}`)
    for (let across = -40; across <= 40; across++) {
      for (let down = -40; down <= 40; down++) {
        if (!view.locate(9000 + across * 512, 60000 + down * 512, 0)) continue
        const { x, y, depth } = view.found
        if (depth + EYE < 1.3 * EYE || depth + EYE > region.horizon) continue
        if (x > 0 && x < width && y < 480) assert.ok(y <= row, `${across}, ${down}: ${y} > ${row}`)
      }
    }
  }
})

test('with too many lights the farthest ones go, and those that nearly go are weak', () => {
  const lamps = new Lamps({} as WebGPURenderer, 3, () => ({}) as never)
  lamps.look(lookFrom(VIEWS[0]!, 640).region, 4500, 30000)
  lamps.begin(9000, 60000, 0)
  const steady = { ...LAMP.flame, flicker: 0 }
  // The third one is across the edge of the map
  for (const away of [900, 200, 6000, 400]) lamps.add(9000, 60000 + away, 0, steady)
  assert.equal(lamps.count, 3)
  const ways = [0, 1, 2].map(i => lamps.data[8 * i + 2]!).toSorted((a, b) => a - b)
  assert.deepEqual(ways, [100, 200, 450])
  lamps.begin(9000, 60000, 0)
  // The last but one is nearly as far as the one without room
  for (const away of [400, 8000, 8200, 200]) lamps.add(9000, 60000 + away, 0, steady)
  const { data } = lamps
  const before = data[8 + 4]!
  lamps['fade']()
  assert.equal(data[4], before)
  assert.ok(data[8 + 4]! > 0 && data[8 + 4]! < 0.2 * before)
})

test('flat ground in the sun has the colour of the original', () => {
  const air = new Air()
  air.show(PLAIN)
  const all = air.light.value.clone().multiplyScalar(air.toSun.value.y).add(air.above.value)
  for (const part of all.toArray()) assert.ok(Math.abs(part * PLAIN.exposure - 1) < 0.04, `${part}`)
})

test('the ground of 2D-HD is calm, and says what is water, land and lava', () => {
  /** Every second row of the ground is red, the others are green. Water is blue, hot lava is orange. */
  const heights = Uint8Array.from({ length: 1152 * 256 }, (_, i) => {
    const row = i >> 8
    return row < 110 ? 1 : 2 + ((((i & 255) >> 3) + row) % 2)
  })
  const slopes = Uint8Array.from({ length: 64 * 128 }, (_, i) => (i >> 7 < 32 ? i & 127 : 4))
  const files: Record<string, Uint8Array> = {
    bigf0: heights,
    cliff0: slopes,
    fade0: Uint8Array.from({ length: 64 * 256 }, (_, i) => i & 255),
    disp0: new Uint8Array(256 * 256),
  }
  const pixels = new Uint32Array(256).fill(0xff000000)
  pixels.set([0xffff0000, 0xff0000c0, 0xff00c000, 0xff0080ff], 1)
  class Field extends Painter {
    set(row: number, cliff: number) {
      this.rows.fill(row)
      this.cliffs.fill(cliff)
      this.seen.fill(32)
      this.darkness.fill(128)
    }
  }
  const field = new Field()
  field.isFlat = true
  field.load({ file: (name: string) => files[name]!, pixels } as unknown as Colours)
  const painted = (row: number, cliff: number) => {
    field.set(row, cliff)
    const out = new Uint32Array(32 * 32)
    field.paint(0, out, 0, 32)
    return [0, 8, 16, 24].map(shift => (out[0]! >>> shift) & 255)
  }
  assert.deepEqual(painted(75, 0), [0, 0, 255, 0])
  const [red, green, , land] = painted(400, 0)
  assert.ok(Math.abs(red! - green!) < 30 && red! > 70)
  assert.equal(land, kindOf(1))
  assert.deepEqual(painted(400, 224), [255, 128, 0, 255])
  assert.equal(painted(400, 128)[3], 128)
})

test('cliffs have the colours of the painter, and none of water', () => {
  /** Colours by chance, of the brighter half where there is more light. The lowest rows are water. */
  const heights = Uint8Array.from({ length: ROWS * 256 }, (_, i) =>
    i >> 8 < 110 ? 1 : 2 + (((i * 2654435761) >>> 9) % 62) + ((i & 255) > 127 ? 63 : 0)
  )
  const files: Record<string, Uint8Array> = {
    bigf0: heights,
    cliff0: Uint8Array.from({ length: 64 * 128 }, (_, i) => {
      const own = i & 127
      return own < 2 ? 1 : 2 + ((i * 7) % 62) + (own > 64 ? 63 : 0)
    }),
    fade0: Uint8Array.from({ length: 64 * 256 }, (_, i) => i & 255),
    disp0: Uint8Array.from({ length: SIDE * SIDE }, (_, i) => (i * 2654435761) >>> 13),
  }
  const pixels = Uint32Array.from({ length: 256 }, (_, i) =>
    i === 1 ? 0xffff0000 : (0xff000000 | (i * 0x010201)) >>> 0
  )
  const painter = new Painter()
  painter.isFlat = true
  const details = new DataArrayTexture(new Uint8Array(4 * SIDE * SIDE * LAYERS), SIDE, SIDE, LAYERS)
  const walls = new Walls(details, 0)
  const bytes = details.image.data as Uint8Array
  // Another landscape comes first, so all of it has to be made anew
  for (const colours of [pixels.toReversed(), pixels]) {
    painter.load({ file: (name: string) => files[name]!, pixels: colours } as unknown as Colours)
    const { version } = details
    walls.load(painter, files.disp0!)
    walls.update(painter)
    assert.ok(details.version > version, 'the card gets it')
  }
  // As the shader finds them
  const texel = (picture: number, index: number) =>
    [...bytes.subarray(4 * (picture * SIDE * SIDE + index)).subarray(0, 4)] as const
  // The detail, its light, and how it goes on to the right and below
  const detail = (x: number, y: number) =>
    (files.disp0![(y & (SIDE - 1)) * SIDE + (x & (SIDE - 1))]! << 24) >> 24
  for (const [x, y] of [
    [7, 9],
    [SIDE - 1, SIDE - 1],
  ] as const) {
    const [own, light, slope, grains] = texel(0, y * SIDE + x)
    const [right, below] = texel(1, y * SIDE + x)
    const across = (detail(x + 1, y + 1) - detail(x, y)) >> 2
    assert.equal(own! - 128, detail(x, y))
    assert.equal(slope! - 128, across)
    assert.ok(Math.abs(light! - 128 - 128 * (painter.grainOf(128 + across) - 1)) <= 1)
    assert.ok(Math.abs(2 * (right! - 128) - (detail(x + 1, y) - detail(x, y))) <= 1)
    assert.ok(Math.abs(2 * (below! - 128) - (detail(x, y + 1) - detail(x, y))) <= 1)
    // The painter has 128 x 128 grains. Here each has 16 steps for how bright it is, and for its number
    const grain = 2 * ((y & 127) * 128 + (x & 127))
    assert.ok(Math.abs(0.89 + ((grains! >> 4) * 0.3) / 15 - painter.sands[grain]!) < 0.011)
    assert.equal(grains! & 15, Math.floor(painter.sands[grain + 1]! * 16))
  }
  const lights = Array.from({ length: 999 }, (_, i) => texel(0, i)[1]! - 128)
  assert.ok(Math.min(...lights) < -8, 'some of the detail is dark')
  const tables = LAYERS - 2
  for (const step of [0, 9, 31]) {
    for (const row of [40, 200, 701, ROWS - 1]) {
      for (const dark of [0, 5, 15]) {
        const calm = texel(2, (step * LIGHTS + dark) * ROWS + row)
        const from = Math.max(row, 110)
        const own = painter.calmOf(step, dark << 4).subarray(4 * from, 4 * from + 4)
        assert.deepEqual(calm, [...own], `${step} ${row} ${dark}`)
      }
      const index = (row << 8) + 77
      const ground = texel(tables, index >> 2)[index & 3]!
      const seen = texel(tables, (ROWS * 256) / 4 + step * 128 + ground)
      const colour = files.cliff0![(step << 7) + heights[index]!]!
      const pixel = pixels[colour]!
      const isWater = colour === 1 ? 255 : 0
      const parts = [pixel & 255, (pixel >> 8) & 255, (pixel >> 16) & 255, isWater]
      assert.deepEqual(seen, parts, `${step} ${row}`)
    }
  }
})

test('cliffs follow the land each time it changes', () => {
  const painter = new Painter()
  painter.sandAt = corner => -corner / 64
  const details = new DataArrayTexture(new Uint8Array(4 * SIDE * SIDE * LAYERS), SIDE, SIDE, LAYERS)
  const walls = new Walls(details, 0)
  // Tables are not asked for here
  Reflect.set(walls, 'isLoaded', true)
  const corners = Reflect.get(walls, 'corners') as { image: { data: Uint16Array } }
  for (const row of [150, 1151]) {
    painter.rows[5] = row
    painter.darkness[5] = 200
    painter.cliffs[5] = 77
    painter.version++
    walls.update(painter)
    const own = [...corners.image.data.subarray(20, 24)].map(one => DataUtils.fromHalfFloat(one))
    assert.deepEqual(own, [row, 200, 77, -5 / 64])
  }
})

test('the beach of mission 14 keeps the colour that the owner likes', () => {
  // The first land of its landscape
  const sand = sandOf([35.7, 43.2, 34.5], false)
  sand.forEach((part, i) => assert.ok(Math.abs(part - [82, 93, 74][i]!) < 3, `${sand}`))
})

test('beaches of 2D-HD keep their width, and no ground beside the sea has the colour of water', () => {
  /** Red land and blue water, that reaches higher where a slope is dark. */
  const heights = Uint8Array.from({ length: 1152 * 256 }, (_, i) =>
    i >> 8 < ((i & 255) > 170 ? 170 : 110) ? 1 : 2
  )
  const files: Record<string, Uint8Array> = {
    bigf0: heights,
    cliff0: Uint8Array.from({ length: 64 * 128 }, (_, i) => i & 127),
    fade0: Uint8Array.from({ length: 64 * 256 }, (_, i) => i & 255),
    disp0: new Uint8Array(256 * 256),
  }
  const pixels = new Uint32Array(256).fill(0xff000000)
  pixels.set([0xffff0000, 0xff4080c0], 1)
  const painter = new Painter()
  painter.isFlat = true
  painter.load({ file: (name: string) => files[name]!, pixels, bank: 'c' } as unknown as Colours)
  painter.rows.fill(140)
  painter.darkness.fill(220)
  /** The share of sand, and if there is blue, so far from the sea. */
  const at = (away: number) => {
    painter.away = Float32Array.from({ length: 4 * 128 * 128 }, (_, i) => (i % 4 === 1 ? away : 0))
    const out = new Uint32Array(1024)
    let [sand, blue] = [0, 0]
    for (let cell = 0; cell < 64; cell++) {
      painter.paint((cell % 8) + 128 * (cell >> 3), out, 0, 32)
      for (const one of out) {
        if ((one >>> 24) % 2) sand++
        if (((one >> 16) & 255) > (one & 255)) blue++
      }
    }
    return { sand: sand / 64 / 1024, blue }
  }
  // The owner does not want them any narrower
  assert.ok(at(-1.8).sand > 0.45, `${at(-1.8).sand}`)
  assert.ok(at(-0.8).sand > 0.95)
  assert.equal(at(-3).blue, 0)
  // On steep land sand lies only at the foot, and a flat strip below a cliff is all sand
  const flat = painter.rows.slice()
  painter.rows.forEach((_, i) => (painter.rows[i] = 140 + 200 * (i % 8)))
  assert.ok(at(-0.8).sand < 0.05, `${at(-0.8).sand}`)
  painter.rows.forEach((_, i) => (painter.rows[i] = i % 8 < 4 ? 125 : 740))
  const strip = at(-0.8).sand
  assert.ok(strip > 0.98 * (3 / 8) && strip < 3.4 / 8, `${strip}`)
  painter.rows.set(flat)
  assert.ok(at(-6).blue > 0, 'far from the sea low ground is as in the original')
  // The colour of water comes back little by little, not at the border of a cell
  const red = (away: number) => {
    painter.away = Float32Array.from({ length: 4 * 128 * 128 }, (_, i) => (i % 4 === 1 ? away : 0))
    const cell = new Uint32Array(1024)
    painter.paint(0, cell, 0, 32)
    return cell.reduce((sum, one) => sum + (one & 255), 0) / 1024
  }
  const [near, between, far] = [red(-3), red(-4.5), red(-6)]
  assert.ok(near > between + 5 && between > far + 5, `${near} ${between} ${far}`)
  // Lava that is nearly cold has no hard edge to the rock beside it
  painter.away = Float32Array.from({ length: 4 * 128 * 128 }, (_, i) => (i % 4 === 1 ? -1.9 : 0))
  painter.cliffs.fill(132)
  painter.cliffs.fill(124, 0, 1)
  painter.cliffs.fill(124, 128, 129)
  const cold = new Uint32Array(1024)
  painter.paint(0, cold, 0, 32)
  const columns = Array.from({ length: 32 }, (_, x) => {
    let sum = 0
    for (let y = 0; y < 32; y++) sum += cold[32 * y + x]! & 255
    return sum / 32
  })
  for (let x = 1; x < 32; x++) {
    const jump = Math.abs(columns[x]! - columns[x - 1]!)
    assert.ok(jump < 25, `${x}: ${columns.map(Math.round).join(' ')}`)
  }
  painter.cliffs.fill(0)
  // Water reaches into a cell with lava at one corner, and no sand lies on the lava
  painter.rows.fill(140)
  painter.away = new Float32Array(4 * 128 * 128)
  painter.rows[0] = painter.rows[128] = 0
  painter.cliffs[1] = 255
  const out = new Uint32Array(1024)
  painter.paint(0, out, 0, 32)
  const [corner, sea] = [out[31]!, out[31 * 32]!]
  assert.equal(sea >>> 24, 0)
  assert.ok(corner >>> 24 > 0)
})

test('a swamp on rock is mud, and only lava is all rock and all water', () => {
  const files: Record<string, Uint8Array> = {
    bigf0: Uint8Array.from({ length: 1152 * 256 }, (_, i) => (i >> 8 < 110 ? 1 : 2)),
    cliff0: Uint8Array.from({ length: 64 * 128 }, (_, i) => i & 127),
    fade0: Uint8Array.from({ length: 64 * 256 }, (_, i) => i & 255),
    disp0: new Uint8Array(256 * 256),
  }
  const pixels = new Uint32Array(256).fill(0xff000000)
  pixels.set([0xffff0000, 0xff305070], 1)
  const painter = new Painter()
  painter.isFlat = true
  painter.load({ file: (name: string) => files[name]!, pixels } as unknown as Colours)
  painter.rows.fill(400)
  painter.darkness.fill(128)
  painter['seen'].fill(32)
  const cells = 128 * 128
  const swamps = new Uint8Array(cells)
  const made = new Uint8Array(4 * PARTS * PARTS)
  const ground = Object.create(Materials.prototype) as Materials
  Object.assign(ground, {
    stage: { footprints: { onPixels: [] } },
    bytes: [new Uint8Array(made.length), made],
    table: new Uint8Array(2 * 64 * 1152),
    detail: files.disp0,
    plants: new Uint8Array(cells),
    mean: new Uint8Array(3 * cells),
    swamps,
  })
  const [middle, edge] = [64 * 128 + 64, 64 * 128 + 65]
  /** Rock and water of all texels of a cell. */
  const painted = (cell: number, cliff: number) => {
    painter.cliffs.fill(cliff)
    ground['paint'](painter, cell, 0, PARTS)
    return Array.from({ length: PARTS * PARTS }, (_, i) => [made[4 * i + 2]!, made[4 * i + 3]!])
  }
  const [ROCK, LAVA] = [100, 224]
  assert.ok(painted(middle, ROCK).every(([rock, wet]) => rock === 255 && !wet))
  assert.ok(painted(middle, LAVA).every(([rock, wet]) => rock === 255 && wet === 255))
  for (const y of [-1, 0, 1]) for (const x of [-1, 0, 1]) swamps[middle + 128 * y + x] = 1
  const swamp = painted(middle, ROCK)
  assert.ok(swamp.every(([rock, wet]) => !rock && wet === 255))
  // At its edge there is some of both, and never more than all
  const border = painted(edge, ROCK)
  assert.ok(border.some(([rock, wet]) => rock && wet))
  assert.ok(border.every(([rock, wet]) => rock! + wet! <= 255))
})

test('paths change the colour of the ground, and its relief can do without them', () => {
  const { most, none, step } = PRINTS
  /** All the rows of the ground are brighter from the first row of `fade0` that a footprint asks for. */
  const files: Record<string, Uint8Array> = {
    bigf0: Uint8Array.from({ length: 1152 * 256 }, (_, i) => (i >> 8 < 110 ? 1 : 2 + (i % 5))),
    cliff0: Uint8Array.from({ length: 64 * 128 }, (_, i) => i & 127),
    fade0: Uint8Array.from({ length: 64 * 256 }, (_, i) => (i >> 8 > 32 ? 10 : 0) + (i & 255)),
    disp0: Uint8Array.from({ length: 256 * 256 }, (_, i) => (i * 7) % 90),
  }
  for (const [name, colours] of Object.entries({
    earth: [70, 60, 40],
    rock: [80, 80, 80],
    sand: [190, 170, 120],
  })) {
    const pixels = new Uint32Array(256).fill(0xff400000)
    for (let i = 2; i < 20; i++) {
      const bright = (i > 9 ? 1.25 : 1) * (0.9 + (i % 10) / 40)
      pixels[i] = colours.reduce((all, part, k) => all | ((part * bright) << (8 * k)), 0) >>> 0
    }
    const onPixels: (Uint16Array | undefined)[] = []
    const painter = new Painter({
      onPixels,
      rows: new Uint32Array(128 * 128),
    } as unknown as Footprints)
    painter.isFlat = true
    painter.load({ file: (file: string) => files[file]!, pixels, bank: 'l' } as unknown as Colours)
    painter.rows.fill(400)
    painter.darkness.fill(128)
    painter['seen'].fill(32)
    const paint = () => {
      const out = new Uint32Array(1024)
      painter.paint(0, out, 0, 32)
      return out
    }
    const before = paint()
    onPixels[0] = Uint16Array.from({ length: 1024 }, (_, i) => i % 3)
    const after = paint()
    assert.notDeepEqual(before, after)
    before.forEach((one, i) => {
      const brighter = 1 + ((after[i]! >>> 25) - 64 - none) * step
      assert.ok((after[i]! >>> 25) - 64 <= most)
      const [own, clean] = [(one >> 8) & 255, ((after[i]! >> 8) & 255) / brighter]
      assert.ok(Math.abs(own - clean) < 3, `${name}: ${own}, ${clean}`)
    })
  }
})

test('slopes keep their painted light in 2D-HD, and shadows of buildings do not count', () => {
  const bytes = new Uint8Array(16 * 128 * 128)
  const data = new DataView(bytes.buffer)
  const game = { engine: { bytes, data }, state: { cells: 0 }, globals: { level_flags_2: 0 } }
  const painter = new Painter()
  painter.isFlat = true
  const darknessOf = (corner: number) => {
    painter.look(game as unknown as Game, { fog: false } as Ground, 32)
    return painter.darkness[corner]!
  }
  bytes[16 * 300 + 13] = 220
  assert.equal(darknessOf(300), 128)
  // The ground rises to the right of one corner, and falls to the right of the next
  data.setInt16(16 * 301 + 4, 200, true)
  assert.ok(darknessOf(300) > 200)
  assert.ok(painter.darkness[301]! < 60)
})

test('sand has grains, green ground has grass, and grey or violet ground neither', () => {
  const [sand, grass] = [madeOf(205, 185, 150), madeOf(75, 95, 25)]
  assert.ok(sand[0] > 0.8 && sand[1] < 0.1, String(sand))
  assert.ok(grass[0] < 0.1 && grass[1] > 0.8, String(grass))
  for (const other of [madeOf(70, 68, 66), madeOf(60, 48, 110)]) {
    assert.ok(Math.max(...other) < 0.1, String(other))
  }
})

test('the relief of the ground is flat on average, or far land would lean', () => {
  const detail = Uint8Array.from({ length: 65536 }, (_, i) => (i * i * 7 + (i >> 8) * 31) & 255)
  const relief = new Uint8Array(4 * 65536)
  paintRelief(detail, relief)
  for (const part of [0, 1]) {
    let sum = 0
    for (let i = part; i < relief.length; i += 4) sum += relief[i]!
    assert.ok(Math.abs(sum / 65536 - 128) < 1, `${part}: ${sum / 65536}`)
  }
})

test('the pictures of the ground are flat on average, and fit to themselves at their edges', () => {
  const bytes = paintDetails()
  assert.equal(bytes.length, 4 * SIDE * SIDE * PICTURES)
  for (let picture = 0; picture < CHANCE; picture++) {
    const at = (x: number, y: number, part: number) =>
      bytes[4 * (SIDE * (SIDE * picture + y) + x) + part]!
    const slope = [0, 0]
    /** How much the height changes between two columns, and between the last and the first. */
    let [inside, across] = [0, 0]
    for (let y = 0; y < SIDE; y++) {
      for (let x = 0; x < SIDE; x++) for (const part of [0, 1]) slope[part]! += at(x, y, part) - 128
      inside += Math.abs(at(100, y, 2) - at(101, y, 2))
      across += Math.abs(at(SIDE - 1, y, 2) - at(0, y, 2))
    }
    for (const sum of slope)
      assert.ok(Math.abs(sum / SIDE ** 2) < 1.5, `${picture}: ${sum / SIDE ** 2}`)
    assert.ok(across < 3 * inside + SIDE, `${picture}: ${across}, ${inside}`)
  }
})

test('a cloud stands still in the world while the camera moves, also where the map comes around', () => {
  const clouds = new Clouds(new Air())
  // This place of the map, as each camera sees it, lies at one place among the clouds of each level
  const place = [65530, 40] as const
  const seen = [new Vector2(65500, 100), new Vector2(20, 65480), new Vector2(3000, 62000)].map(
    camera => {
      clouds.look(camera, 0)
      return clouds.at.map(({ value: { x, z } }) =>
        [place[0] - camera.x, place[1] - camera.y].map(
          (way, i) => (((way / 2 + (i ? z : x)) % SPAN) + SPAN) % SPAN
        )
      )
    }
  )
  assert.deepEqual(seen[1], seen[0])
  assert.deepEqual(seen[2], seen[0])
})

test('the levels of the clouds do not touch, and what one plays on is behind veils at most', () => {
  LEVELS.forEach(({ foot, thick }, i) => {
    assert.ok(foot - VARIES >= BOUNDS[i]! && foot + thick + VARIES <= BOUNDS[i + 1]!, `level ${i}`)
  })
  // No land is higher than 1024, and no roof is 400 over it
  assert.ok(BOUNDS[0] > 1424)
  // The camera looks at a place that is EYE away in all views of the game
  assert.ok(VEIL < 0.1 && EYE < NEAR[2])
})

test('the disc of the sun stands where light and shadows say, however the camera turns', () => {
  const [air, disc] = [new Air(), new Vector3()]
  for (const hour of [6.3, 7.5, USUAL, 14, 19.4]) {
    air.show({ ...PLAIN, sun: placeAt(hour) })
    const { value: toSun } = air.toSun
    const stood = new Vector3()
    // Last toward the disc
    for (const angle of [0, 512, 1024, 1536, (air.around * 1024) / Math.PI]) {
      const { view, region } = lookFrom(VIEWS[0]!, 853, angle)
      standing(disc, air.around, air.rise, 0, view, region)
      // It is far away, so it does not move
      if (angle) assert.ok(disc.distanceTo(stood) < 1e-6, `${hour}, ${angle}`)
      stood.copy(disc)
      // The same way around as the light, so each shadow points away from it, and the glitter lies under it
      const apart = Math.atan2(disc.x, disc.z) - Math.atan2(toSun.x, toSun.z)
      assert.ok(Math.abs(Math.sin(apart)) < 1e-6 && Math.cos(apart) > 0, `${hour}, ${angle}`)
      // High up it is exactly there
      if (air.rise > 0.65) assert.ok(disc.distanceTo(toSun) < 1e-6, `${hour}, ${angle}`)
      const [x, y, z] = [view.right, view.up, view.ahead].map(({ value }) => disc.dot(value)) as [
        number,
        number,
        number,
      ]
      // Low down it is as high over the edge of the land, for who looks at it
      if (air.rise > 0.1 || Math.abs(x) > 0.01 || z < 0) continue
      const high = region.height(x / z, y / z)
      assert.ok(Math.abs(high - air.rise) < 0.01, `${hour}: ${high} for ${air.rise}`)
    }
  }
})

test('a star stays over its place of the land while the camera moves, also where the map comes around', () => {
  const radius = 11_392
  const place = [900, 65000] as const
  // The way up at this place of the ball, as each camera sees it, from the middle of the world
  const over = (camera: Vector2) => {
    const [x, z] = [place[0] - camera.x, place[1] - camera.y].map(
      way => (way - 65536 * Math.round(way / 65536)) / 2
    ) as [number, number]
    const way = Math.hypot(x, z)
    const [side, up] = [Math.sin(way / radius), Math.cos(way / radius)]
    return new Vector3((x / way) * side, up, (z / way) * side)
  }
  for (const [x, y] of [
    [1, 0],
    [0, 1],
    [-0.6, 0.8],
  ] as const) {
    // Straight over the place, in steps of less than a unit, with no time that turns them
    const stars = new Stars()
    const at = (step: number) => {
      const far = 0.7 * (step - 5000)
      return new Vector2((place[0] + x * far + 65536) % 65536, (place[1] + y * far + 65536) % 65536)
    }
    stars.look(0, at(0), radius, 0)
    const first = over(at(0)).applyMatrix3(stars.turn.value)
    for (let step = 1; step <= 9000; step++) {
      stars.look(0, at(step), radius, 0)
      if (step % 1000 || step === 5000) continue
      const now = over(at(step)).applyMatrix3(stars.turn.value)
      assert.ok(now.distanceTo(first) < 0.001, `${x}, ${y}, ${step}: ${now.distanceTo(first)}`)
    }
  }
})

test('clouds are the same each time, and much of the sky is free', () => {
  const heaps = paintHeaps()
  assert.deepEqual(heaps, paintHeaps())
  for (const [level, [least, most]] of [
    [0.1, 0.25],
    [0.04, 0.2],
    [0.1, 0.35],
  ].entries()) {
    const covered =
      heaps.filter((high, i) => i % 4 === level && high > 0).length / (heaps.length / 4)
    assert.ok(covered > least! && covered < most!, `${level}: ${covered}`)
  }
})

test('a swarm of sparkles is a few steady lights, however many there are', () => {
  const lamps = new Lamps({} as WebGPURenderer, 48, () => ({}) as never)
  lamps.look(lookFrom(VIEWS[0]!, 640).region, 4500, 30000)
  const light: number[] = []
  // Rings of 32 around the Shaman, of which one comes or goes in each turn
  for (const rings of [3, 7, 6, 7, 5, 7, 4]) {
    lamps.begin(9000, 60000, light.length)
    for (let i = 0; i < rings * 32; i++) {
      const [far, around] = [1900 + 40 * (i >> 5), (i * Math.PI) / 16]
      lamps.add(9000 + far * Math.cos(around), 60000 + far * Math.sin(around), 0, LAMP.magic, 1, i)
    }
    lamps.gather()
    assert.ok(lamps.count > 8 && lamps.count < 40, `${lamps.count}`)
    lamps['fade']()
    let sum = 0
    for (let i = 0; i < lamps.count; i++) sum += lamps.data[8 * i + 4]!
    light.push(sum)
  }
  // The sparkles themselves are more than twice as many
  assert.ok(Math.max(...light) < 1.4 * Math.min(...light), light.join(' '))
})

test('all pictures of an animation shine, or it would blink', () => {
  // The star of a Shaman who comes back, the one behind it, white and golden sparks, the ring of a person
  for (const [first, count] of [
    [1288, 16],
    [1294, 6],
    [314, 8],
    [322, 8],
    [1553, 11],
  ] as const) {
    for (let i = 0; i < count; i++) assert.ok(shineOf(first + i), `${first + i}`)
  }
})

/** How much water mirrors, as it comes back from the picture. */
const kept = (share: number) => {
  const written = DataUtils.fromHalfFloat(DataUtils.toHalfFloat(-(share * FINER + MIRRORS)))
  return (-written - MIRRORS) / FINER
}

test('how much water mirrors has no steps that one could see in a dark sea', () => {
  for (let share = 0.01; share < 1; share += 0.0007) {
    assert.ok(Math.abs(kept(share) - share) < 0.01 * share, `${kept(share)} for ${share}`)
  }
})

test('fire shines, smoke does not', () => {
  assert.equal(shineOf(1120)?.lamp, LAMP.spark)
  assert.equal(shineOf(1385), undefined)
})

test('only people, what rolls or drives, and what really strikes moves the grass', () => {
  const [person, building, vehicle, scenery, effect, shot, plan, mark] = [1, 2, 4, 5, 7, 8, 9, 10]
  assert.ok(treads(person, false))
  assert.ok(treads(vehicle, true) && treads(scenery, true))
  // Trees, parked boats, buildings, plans, and the marks of clicks and orders, which can move
  assert.ok(!treads(vehicle, false) && !treads(scenery, false))
  for (const group of [building, effect, shot, plan, mark]) assert.ok(!treads(group, true))

  // Blasts, a Shaman who comes back, Lightning, Tornado, Swarm, Earthquake
  const strikes = [1, 8, 17, 20, 21, 26, 78]
  for (let model = 0; model < 100; model++) {
    assert.equal(Boolean(forceOf(effect, model)), strikes.includes(model), `effect ${model}`)
    for (const group of [building, scenery, plan, mark, 6]) assert.ok(!forceOf(group, model))
  }
  assert.ok(forceOf(shot, 6) && !forceOf(shot, 1))
  assert.ok(forceOf(vehicle, 0, true) && !forceOf(vehicle, 0) && !forceOf(person, 2))
})

test('the blur reads smaller copies of the picture only when they are made', () => {
  // The last row of the discs with few places must stay on the sharpest copy, or old clouds shine through
  for (let pixels = 0; pixels <= 3.5; pixels += 0.1) assert.equal(levelOf(pixels), 0)
  assert.ok(levelOf(3.7) > 0)
})
