import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

const { createWorld } = await loadSceneFixture()
const { GlobeRenderer } = await import('../app/globe-renderer.ts')

function fixture() {
  const world = createWorld(10)
  world.trees = []
  world.buildings = []
  world.units = []
  world.shrines = []
  world.land.flags.fill(0)
  world.land.regions.fill(0)
  world.manaWorld.playerTribe = 0
  const insect = { x: 0, y: 0, jitter: [128, 0, 0, 128, -128, 0, 0, -128, 0, 0] }
  const swarm = { tribe: 0, insects: [insect] }
  world.effects = [{ swarm }]
  const calls = []
  const ctx = {
    clearRect() {},
    fillRect(...rect) {
      calls.push([...rect, this.fillStyle, this.globalAlpha])
    },
  }
  const renderer = {
    canvas: { getContext: () => ctx },
    buildingIcons: new Set(),
    icons: { complete: false },
    markers: { material: { map: {} } },
    drawEffects() {
      calls.push('effects')
    },
  }
  const palette = new Uint8Array(1024)
  palette.set([11, 15, 11], 172 * 4)
  function draw(width = 1240, x = 0) {
    calls.length = 0
    GlobeRenderer.prototype.drawMarkers.call(renderer, { x, y: 0, width, height: 1000 }, world, {
      palette,
    })
    assert.equal(calls.pop(), 'effects')
    return calls
  }
  return { draw, world, insect, swarm }
}

test('0041e207 projects the five signed offsets and center onto the globe without changing the child', () => {
  const { draw, world, swarm, insect } = fixture()
  const original = structuredClone(swarm),
    rng = world.randomState
  for (const [width, size] of [
    [320, 1],
    [321, 2],
    [1240, 2],
  ]) {
    const x = width >> 1
    assert.deepEqual(
      draw(width),
      [
        [x, 500],
        [x, 505],
        [x - 5, 500],
        [x, 495],
        [x + 5, 500],
        [x, 500],
      ].map(([px, py]) => [px, py, size, size, 'rgb(11,15,11)', 1])
    )
  }
  assert.deepEqual(swarm, original)
  assert.equal(world.randomState, rng)
  assert.deepEqual(draw(1240, 32768), [])
  insect.hidden = true
  assert.deepEqual(draw(), [])
  insect.hidden = false
  swarm.insects = []
  assert.deepEqual(draw(), [])
  delete swarm.insects
  assert.deepEqual(draw(), [])
})

test('004f1280 checks fog and owner region on each child cell before applying offsets', () => {
  const { draw, world, swarm, insect } = fixture()
  world.manaWorld.levelFlags |= 4
  world.land.regions[0] = 1
  assert.equal(draw().length, 6)
  swarm.tribe = 1
  assert.deepEqual(draw(), [])
  world.land.flags[0] |= 8
  assert.equal(draw().length, 6)
  world.land.regions[0] = 2
  assert.deepEqual(draw(), [])
  world.manaWorld.levelFlags &= ~4
  assert.deepEqual(draw(), [])
  swarm.insects.push({ ...insect, x: 512 })
  assert.equal(draw().length, 6)
  world.land.regions[0] = 32
  assert.equal(draw().length, 12)
})
