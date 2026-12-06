import assert from 'node:assert/strict'
import test from 'node:test'
import { MinimapRenderer } from '../app/minimap-renderer.ts'

test('the HUD submits both independently tinted shaman-ring tiles at their shared origin', t => {
  const events = []
  function canvas() {
    const target = { getBoundingClientRect: () => ({ width: 256, height: 256 }) }
    const ctx = {
      drawImage: (...args) => events.push([target, 'image', ...args]),
      fillRect: (...args) => events.push([target, 'fill', ctx.fillStyle, ...args]),
      clearRect() {}, setTransform() {}, resetTransform() {}, putImageData() {},
    }
    target.getContext = () => ctx
    return target
  }
  for (const [k, v] of Object.entries({
    document: { createElement: canvas }, Image: class { complete = true; naturalWidth = 256 },
    ImageData: class {}, DOMMatrix: class { inverse() { return this } },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, k)
    Object.defineProperty(globalThis, k, { value: v, configurable: true })
    t.after(() => old ? Object.defineProperty(globalThis, k, old) : Reflect.deleteProperty(globalThis, k))
  }

  const renderer = new MinimapRenderer(), screen = canvas(), u = { id: 1, kind: 'shaman', team: 'blue', x: -8, z: -8 }
  const world = {
    units: [u], buildings: [], shrines: [], fights: [], landVersion: 0, terrainVersion: 0, turn: 0,
    manaWorld: { levelFlags: 0 }, land: { heights: new Uint16Array(16384), cliffs: new Uint8Array(16384),
      flags: new Uint8Array(16384), shadows: new Uint8Array(16384) },
  }
  const draw = () => {
    events.length = 0
    renderer.draw(screen, world, { colors: new Uint8Array(32768), palette: new Uint8Array(1024) }, {x: 0, y: 0}, 0, 0)
    return events.filter(([target, op, image]) => target === renderer.source && op === 'image' && image !== renderer.terrain)
  }
  const rings = draw()
  assert.equal(rings.length, 2)
  assert.deepEqual(rings.map(e => e.slice(3)), [[126,120], [126,120]])
  const tiles = rings.map(e => e[2])
  assert.notEqual(tiles[0], tiles[1])
  assert.deepEqual(tiles.map(tile => events.find(e => e[0] === tile && e[1] === 'image' && e[2] === renderer.art)?.slice(3)),
    [[121,375,5,5,0,0,5,5], [465,375,5,5,0,0,5,5]])
  assert.deepEqual(tiles.map(tile => events.find(e => e[0] === tile && e[1] === 'fill')?.slice(2)),
    [['#878beb',0,0,5,5], ['#0b0f0b',0,0,5,5]])
  u.kind = 'brave'
  assert.deepEqual(draw(), [])
})
