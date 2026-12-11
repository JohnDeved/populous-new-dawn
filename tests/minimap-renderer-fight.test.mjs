import assert from 'node:assert/strict'
import test from 'node:test'
import { MinimapRenderer } from '../app/minimap-renderer.ts'

test('HUD paints only visible model-8 fights in the native blink phase', t => {
  const calls = []
  let terrainUploads = 0
  const makeCanvas = () => {
    const context = {
      drawImage: (...args) => calls.push(args),
      putImageData() {
        terrainUploads++
      },
      clearRect() {},
      setTransform() {},
      resetTransform() {},
    }
    return {
      getContext: () => context,
      getBoundingClientRect: () => ({ width: 256, height: 256 }),
    }
  }
  const install = (name, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else Reflect.deleteProperty(globalThis, name)
    })
  }
  install('document', { createElement: makeCanvas })
  install(
    'Image',
    class {
      complete = true
      naturalWidth = 256
    }
  )
  install('ImageData', class {})
  install(
    'DOMMatrix',
    class {
      inverse() {
        return this
      }
    }
  )
  const renderer = new MinimapRenderer(),
    canvas = makeCanvas(),
    flags = new Uint8Array(128 * 128),
    fight = { id: 1, x: -20, z: 4, angle: 0, members: [2, 3] },
    world = {
      units: [],
      buildings: [],
      shrines: [],
      fights: [fight],
      landVersion: 0,
      terrainVersion: 0,
      turn: 2295,
      manaWorld: { levelFlags: 0 },
      land: {
        flags,
        heights: new Uint16Array(flags.length),
        cliffs: new Uint8Array(flags.length),
        shadows: new Uint8Array(flags.length),
      },
    },
    textures = { colors: new Uint8Array(32768), palette: new Uint8Array(1024) }
  const blits = visibilityRevision => {
    calls.length = 0
    renderer.draw(canvas, world, textures, { x: 0, y: 0 }, 0, 0, visibilityRevision)
    return calls.filter(([image]) => image === renderer.art).map(args => args.slice(1))
  }
  const expected = [[93, 375, 19, 14, 107, 127, 19, 14]]
  assert.deepEqual(blits(), expected)
  world.turn = 2296
  assert.deepEqual(blits(), [])
  world.turn = 2295
  fight.encounter = [2, 3]
  assert.deepEqual(blits(), [])
  delete fight.encounter
  world.manaWorld.levelFlags = 4
  flags[0] = 8 // An unrelated revealed cell does not reveal the fight.
  assert.deepEqual(blits(), [])
  flags[122 * 128 + 122] = 9 // Packed x/y wrap to 0xf400; bit 8 is not exclusive.
  assert.deepEqual(blits(), expected)

  // Marker visibility is sampled each draw. Only a companion visibility
  // revision invalidates the fogged terrain bitmap on a visibility-only edit.
  assert.equal(terrainUploads, 2)
  assert.deepEqual(blits(1), expected)
  assert.equal(terrainUploads, 3)
  assert.deepEqual(blits(1), expected)
  assert.equal(terrainUploads, 3)
  flags[122 * 128 + 122] = 1
  assert.deepEqual(blits(1), [])
  assert.equal(terrainUploads, 3)
  assert.deepEqual(blits(2), [])
  assert.equal(terrainUploads, 4)
  world.manaWorld.levelFlags = 0
  assert.deepEqual(blits(2), expected)
  assert.equal(terrainUploads, 5)
  assert.deepEqual(blits(3), expected)
  assert.equal(terrainUploads, 5)
})
