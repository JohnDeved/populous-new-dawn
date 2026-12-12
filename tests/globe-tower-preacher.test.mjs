import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

const { createWorld, nativePosition } = await loadSceneFixture()
const { command, selectUnit, tick } = await import('../app/model.ts')
const { GlobeRenderer } = await import('../app/globe-renderer.ts')
const { globeCircle } = await import('../app/globe.ts')
const { lineQuad } = await import('../app/lightning.ts')

test('Mission 10 Preacher in the first Tower slot outlines its range before spell range and icon', () => {
  const world = createWorld(10)
  const tower = world.buildings.find(b => b.id === 96)
  const origin = nativePosition(world, tower)
  const view = { width: 1240, height: 1000, x: 10542, y: 64735 }
  const expected = globeCircle(view, origin, 0x500, null).map(lineQuad)
  assert.equal(expected.length, 32)
  const draws = []
  let path = [],
    wedges = []
  const ctx = {
    globalAlpha: 1,
    clearRect() {},
    fillRect() {},
    stroke() {},
    arc() {},
    closePath() {
      if (path.length === 6 && path[0] === 619 && path[1] === 500) wedges.push(path)
    },
    beginPath() {
      path = []
      wedges = []
    },
    moveTo(x, y) {
      path = [x, y]
    },
    lineTo(x, y) {
      path.push(x, y)
    },
    fill() {
      if (wedges.length) draws.push([this.fillStyle, this.globalAlpha, wedges])
      if (
        this.fillStyle === 'rgb(51,63,203)' &&
        path.length === 8 &&
        expected.some(q => q.every((n, i) => n === path[i]))
      )
        draws.push([this.globalAlpha, path])
    },
    drawImage(_, sx, sy, sw, sh, x, y, w, h) {
      if (x + (w >> 1) === 619 && y + (h >> 1) === 500) draws.push(['icon', this.globalAlpha])
    },
  }
  const renderer = {
    canvas: { getContext: () => ctx },
    buildingIcons: new Set(),
    icons: { complete: true, naturalWidth: 1 },
    markers: { material: { map: {} } },
    drawEffects() {},
    phase: 0,
  }
  const palette = new Uint8Array(1024)
  palette.set([51, 63, 203], 220 * 4)
  const draw = () => {
    draws.length = 0
    GlobeRenderer.prototype.drawMarkers.call(renderer, view, world, { palette })
    return draws.slice()
  }
  const icon = ['icon', 1]
  const fill = radius => [
    'rgb(51,63,203)',
    48 / 255,
    globeCircle(view, origin, radius, null).map(l => [619, 500, l.x1, l.y1, l.x2, l.y2]),
  ]
  const empty = fill(0x400),
    occupied = fill(0xa00)
  assert.deepEqual(draw(), [empty, icon])
  selectUnit(world, 115)
  assert.ok(command(world, tower))
  for (let i = 0; i < 30; i++) tick(world, 1 / 12)
  assert.equal(tower.admission.occupants[0], 115)
  const person = world.objectCells.objects.get(115)
  assert.equal(person.model, 4)
  const outline = expected.map(q => [1, q])
  assert.deepEqual(draw(), [occupied, ...outline, icon])
  renderer.spellRange = { ...origin, radius: 0x500, tribe: 0 }
  assert.deepEqual(draw(), [occupied, ...outline, ...expected.map(q => [128 / 255, q]), icon])
  renderer.spellRange = null
  person.flags2 |= 1
  assert.deepEqual(draw(), [empty, icon])
  person.flags2 &= ~1
  for (const [model, cells] of [
    [2, 5],
    [3, 8],
    [5, 10],
    [7, 5],
  ]) {
    person.model = model
    assert.deepEqual(draw(), [fill(cells * 512), icon])
  }
  person.model = 4
  const initialHeight = tower.foundation
  tower.foundation = 410 / 45
  assert.deepEqual(draw(), [fill(6 * 512), ...outline, icon])
  tower.foundation = initialHeight
  tower.admission.inside = 0
  assert.deepEqual(draw(), [empty, ...outline, icon])
  tower.admission.inside = 1
  tower.admission.occupants[1] = 115
  tower.admission.occupants[0] = 0
  assert.deepEqual(draw(), [empty, icon])
  tower.admission.occupants[0] = 115
  tower.admission.occupants[1] = 0
  world.manaWorld.playerTribe = 3
  assert.deepEqual(draw(), [empty, icon])
})
