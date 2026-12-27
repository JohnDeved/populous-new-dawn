// Needs `python original/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from './built.ts'
import { Game } from './game.ts'

test(
  'memory the rules give back is used again, and a file of pictures gets addresses',
  {
    skip: !isBuilt(),
  },
  () => {
    // One picture of 3 x 2 with its pixels at byte 16
    const pictures = new Uint8Array([80, 83, 70, 66, 1, 0, 0, 0, 3, 0, 2, 0, 16, 0, 0, 0, 7, 7])
    const { rules } = new Game(readProgram(), {
      readFile: path => (path === 'data/hspr0-0.dat' ? pictures : undefined),
    })
    const first = rules.call('malloc_1', 100)
    rules.call('free_1', first)
    assert.equal(rules.call('malloc_1', 60), first)

    // A list with one entry, as in the original's tables
    const list = rules.allocate(0x240)
    const [memory, end] = [list + 0x230, list + 0x234]
    rules.bytes.set(new TextEncoder().encode('data/hspr0-0.dat'), list)
    rules.bytes.set(new TextEncoder().encode('!'), list + 0x120)
    rules.data.setUint32(list + 0x10e, memory, true)
    rules.data.setUint32(list + 0x112, end, true)
    rules.data.setUint16(list + 0x11a, 1, true)
    assert.equal(rules.call('load_resource_list', list), 1)
    const [file, table] = [rules.data.getUint32(memory, true), rules.data.getUint32(end, true)]
    assert.equal(table, file + 8)
    assert.equal(rules.data.getUint32(table, true), file + 16)
    assert.deepEqual([...rules.bytes.subarray(table + 4, table + 8)], [3, 0, 2, 0])
    rules.call('free_sprite_array', list)
    assert.equal(rules.data.getUint32(memory, true), 0)
  }
)
