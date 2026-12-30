// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from './built.ts'
import { Game } from './game.ts'

test(
  'memory the engine gives back is used again, and a file of pictures gets addresses',
  {
    skip: !isBuilt(),
  },
  () => {
    // One picture of 3 x 2 with its pixels at byte 16
    const pictures = new Uint8Array([80, 83, 70, 66, 1, 0, 0, 0, 3, 0, 2, 0, 16, 0, 0, 0, 7, 7])
    const { engine } = new Game(readProgram(), {
      readFile: path => (path === 'data/hspr0-0.dat' ? pictures : undefined),
    })
    const first = engine.call('malloc_1', 100)
    engine.call('free_1', first)
    assert.equal(engine.call('malloc_1', 60), first)

    // A list with one entry, as in the original's tables
    const list = engine.allocate(0x240)
    const [memory, end] = [list + 0x230, list + 0x234]
    engine.bytes.set(new TextEncoder().encode('data/hspr0-0.dat'), list)
    engine.bytes.set(new TextEncoder().encode('!'), list + 0x120)
    engine.data.setUint32(list + 0x10e, memory, true)
    engine.data.setUint32(list + 0x112, end, true)
    engine.data.setUint16(list + 0x11a, 1, true)
    assert.equal(engine.call('load_resource_list', list), 1)
    const [file, table] = [engine.data.getUint32(memory, true), engine.data.getUint32(end, true)]
    assert.equal(table, file + 8)
    assert.equal(engine.data.getUint32(table, true), file + 16)
    assert.deepEqual([...engine.bytes.subarray(table + 4, table + 8)], [3, 0, 2, 0])
    engine.call('free_sprite_array', list)
    assert.equal(engine.data.getUint32(memory, true), 0)
  }
)
