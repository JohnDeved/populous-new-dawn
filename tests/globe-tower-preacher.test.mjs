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
  let path = []
  const ctx = {
    globalAlpha: 1,
    clearRect() {},
    fillRect() {},
    stroke() {},
    arc() {},
    closePath() {},
    beginPath() {
      path = []
    },
    moveTo(x, y) {
      path = [x, y]
    },
    lineTo(x, y) {
      path.push(x, y)
    },
    fill() {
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
  assert.deepEqual(draw(), [icon])
  selectUnit(world, 115)
  assert.ok(command(world, tower))
  for (let i = 0; i < 30; i++) tick(world, 1 / 12)
  assert.equal(tower.admission.occupants[0], 115)
  const person = world.objectCells.objects.get(115)
  assert.equal(person.model, 4)
  const outline = expected.map(q => [1, q])
  assert.deepEqual(draw(), [...outline, icon])
  renderer.spellRange = { ...origin, radius: 0x500, tribe: 0 }
  assert.deepEqual(draw(), [...outline, ...expected.map(q => [128 / 255, q]), icon])
  renderer.spellRange = null
  person.flags2 |= 1
  assert.deepEqual(draw(), [icon])
  person.flags2 &= ~1
  person.model = 3
  assert.deepEqual(draw(), [icon])
  person.model = 4
  tower.admission.occupants[1] = 115
  tower.admission.occupants[0] = 0
  assert.deepEqual(draw(), [icon])
  tower.admission.occupants[0] = 115
  tower.admission.occupants[1] = 0
  world.manaWorld.playerTribe = 3
  assert.deepEqual(draw(), [icon])
})
