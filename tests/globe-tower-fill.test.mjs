import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

const { createWorld, nativePosition } = await loadSceneFixture()
const { GlobeRenderer } = await import('../app/globe-renderer.ts')
const { globeTowerFill } = await import('../app/globe.ts')
const view = { width: 640, height: 480, x: 32043, y: 31993 }
const origin = { x: 32043, y: 31993 }

test('Mission 2 draws the Green Tower area before its existing icon, once per frame', () => {
  const world = createWorld(2)
  const tower = world.buildings.find(b => b.id === 22)
  assert.equal(tower.team, 'green')
  assert.equal(tower.kind, 'tower')
  assert.deepEqual(nativePosition(world, tower), { ...origin, h: 191 })
  const paths = [],
    draws = []
  let segments = [],
    points = []
  const ctx = {
    clearRect() {},
    fillRect() {},
    stroke() {},
    arc() {},
    beginPath() {
      segments = []
    },
    moveTo(x, y) {
      points = [[x, y]]
    },
    lineTo(x, y) {
      points.push([x, y])
    },
    closePath() {
      if (points.length === 3 && points[0][0] === 320 && points[0][1] === 240) segments.push(points)
    },
    fill() {
      if (this.globalAlpha === 128 / 255 && this.fillStyle === 'rgb(51,63,203)')
        draws.push(['spell'])
      if (segments.length) {
        paths.push(...segments)
        draws.push(['fill', this.fillStyle, this.globalAlpha])
      }
    },
    drawImage(_, sx, sy, sw, sh, x, y, w, h) {
      if (x + (w >> 1) === 320 && y + (h >> 1) === 240) draws.push(['icon', this.globalAlpha])
    },
  }
  const palette = new Uint8Array(1024)
  palette.set([51, 63, 203], 220 * 4)
  palette.set([47, 171, 99], 228 * 4)
  const renderer = {
    canvas: { getContext: () => ctx },
    buildingIcons: new Set(),
    icons: { complete: true, naturalWidth: 1 },
    markers: { material: { map: {} } },
    drawEffects() {},
  }
  const draw = () => {
    paths.length = draws.length = 0
    GlobeRenderer.prototype.drawMarkers.call(renderer, view, world, { palette })
    return paths.length
  }
  assert.equal(draw(), 32)
  assert.deepEqual(paths[0], [
    [320, 240],
    [339, 240],
    [339, 236],
  ])
  assert.deepEqual(paths[31][2], paths[0][1])
  assert.deepEqual(draws, [
    ['fill', 'rgb(47,171,99)', 48 / 255],
    ['icon', 1],
  ])
  assert.equal(draw(), 32)
  renderer.spellRange = { ...origin, radius: 1024, tribe: 0 }
  renderer.phase = 0
  assert.equal(draw(), 32)
  assert.deepEqual(
    draws.map(([kind]) => kind),
    ['fill', ...Array(32).fill('spell'), 'icon']
  )
  renderer.spellRange = null
  const cell = (origin.y >> 9) * 128 + (origin.x >> 9)
  world.manaWorld.levelFlags |= 4
  world.land.flags[cell] &= ~8
  assert.equal(draw(), 0)
  world.land.flags[cell] |= 8
  assert.equal(draw(), 32)
  world.manaTribes[3].active = false
  assert.equal(draw(), 0)
  world.manaTribes[3].active = true
  world.manaWorld.playerTribe = 3
  world.land.flags[cell] &= ~8
  assert.equal(draw(), 32, 'the local pass ignores fog and draws one empty Tower area')
  world.land.flags[cell] |= 8
  assert.equal(draw(), 32, 'the non-player pass must not duplicate local coverage')
  assert.deepEqual(
    draws.filter(([kind]) => kind === 'fill'),
    [['fill', 'rgb(47,171,99)', 48 / 255]]
  )
  world.manaWorld.playerTribe = 0
  tower.progress = 0.5
  assert.equal(draw(), 0)
  tower.progress = 1
  tower.hp = 0
  assert.equal(draw(), 0)
})

test('wrapped Tower wedges test both rim endpoints and retain the original winding', () => {
  for (const [dx, count] of [
    [0, 32],
    [20479, 32],
    [20480, 16],
    [21000, 12],
    [23100, 0],
  ]) {
    const shifted = { ...view, x: 65535 }
    const triangle = globeTowerFill(shifted, { x: (65535 + dx) & 65535, y: origin.y }, 3)
    assert.equal(triangle.wedges.length, count)
    assert.equal(triangle.color, 0x33)
  }
})
