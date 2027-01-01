// The player's own keys with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { OwnActions } from '../app/controls/actions.ts'
import { Keys } from '../app/controls/keys.ts'
import { createOwnKeys } from '../app/controls/own-keys.ts'
import type { Bound } from '../app/parts.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()

/** Numbers of actions of the original. */
const [PAUSE, SELECT_1, STATISTICS, SCATTER] = [15, 138, 99, 192]
/** Scan codes. */
const [S, D, P] = [0x1f, 0x20, 0x19]

const BOUND: Record<string, Bound> = {
  a: { label: 'First', key: 'F6' },
  b: { label: 'Second', key: 'Ctrl+J' },
}

test('own keys', { skip }, async t => {
  const files = packedFiles()
  await files.load('core')
  const game = new Game(readProgram(), { readFile: files.read })
  const keys = new Keys(game)
  const actions = new OwnActions()
  const own = createOwnKeys(game, keys, actions)
  game.boot()
  game.engine.call('set_up_menus')
  const table = game.list('default_key_bindings', 'key_binding')
  const codeOf = (action: number) => keys.codeOf(table.find(row => row.action === action)!)
  const find = (name: string) => own.list().find(one => one.name.startsWith(name))!
  const shown = (name: string) => find(name).key
  /** True: the page has taken the key. */
  function give(name: string, code: string, held = {}): boolean {
    const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
    const key = code.at(-1)!.toLowerCase()
    return own.change(find(name).action, { code, key, ...none, ...held } as KeyboardEvent)
  }

  await t.test('from the start every action shows its key', () => {
    assert.deepEqual(
      own.list().filter(({ key }) => !key),
      []
    )
  })

  await t.test('who hears the same key with Ctrl too gives it up', () => {
    assert.ok(give('Pause', 'Digit1', { ctrlKey: true }))
    assert.equal(shown('Pause'), 'Ctrl 1')
    assert.equal(codeOf(SELECT_1), P)
    own.reset()
    assert.equal(codeOf(PAUSE), P)
  })

  await t.test('a key that moves the camera again goes back', () => {
    keys.originalKeys = true
    assert.ok(give('Pause', 'KeyW'))
    // Statistics is on S, which moves the camera too, but then I stands for it
    assert.ok(give('Scatter', 'KeyI'))
    keys.originalKeys = false
    assert.equal(codeOf(PAUSE), P)
    assert.equal(codeOf(SCATTER), D)
    assert.equal(codeOf(STATISTICS), S)
    assert.equal(shown('Toggle level'), 'I')
    own.reset()
  })

  await t.test('without its old key it shows none', () => {
    keys.originalKeys = true
    assert.ok(give('Pause', 'KeyW'))
    assert.ok(give('Chat', 'KeyP'))
    keys.originalKeys = false
    assert.equal(shown('Pause'), '')
    assert.equal(shown('Chat'), 'P')
    assert.ok(!give('Pause', 'KeyW'))
    assert.ok(give('Pause', 'KeyU'))
    assert.equal(shown('Pause'), 'U')
    own.reset()
  })

  await t.test('keys of mods stand behind them, and belong to nobody else', () => {
    const both = ['a', 'b'].map(name => ({ name, undo: actions.bind(name, BOUND[name]!) }))
    assert.deepEqual(own.list().slice(-2), [
      { action: 'a', name: 'First', key: 'F6', second: '' },
      { action: 'b', name: 'Second', key: 'Ctrl+J', second: '' },
    ])
    // P is the pause of the game, and Ctrl J the second one's
    assert.ok(!give('First', 'KeyP'))
    assert.ok(give('First', 'KeyJ', { ctrlKey: true }))
    assert.deepEqual([shown('First'), shown('Second')], ['Ctrl+J', 'F6'])
    assert.ok(!give('Pause', 'KeyJ', { ctrlKey: true }))
    own.reset()
    assert.deepEqual([shown('First'), shown('Second')], ['F6', 'Ctrl+J'])
    for (const { undo } of both) undo()
    assert.ok(!own.list().some(({ name }) => name === 'First'))
  })
})
