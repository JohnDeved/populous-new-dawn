// The page Define Keys with the real rules. Needs `python original/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { createFiles } from '../app/files/files.ts'
import { Keys } from '../app/controls/keys.ts'
import { ownKeys } from '../app/controls/own-keys.ts'

const skip = !isBuilt() || !isPacked()

/** Numbers of actions of the original. */
const [PAUSE, SELECT_1, STATISTICS, SCATTER] = [15, 138, 99, 192]
/** Scan codes. */
const [ONE, W, S, P, T, I] = [0x02, 0x11, 0x1f, 0x19, 0x14, 0x17]
/** `menu_modifiers`. */
const CTRL = 2
const ENTER = 1

test('own keys', { skip }, async t => {
  const files = createFiles(async name => new Response(readPack(name)))
  await files.load('core')
  const game = new Game(readProgram(), { readFile: files.read })
  const keys = new Keys(game)
  ownKeys(game, keys)
  game.boot()
  const { globals, rules, events } = game
  rules.call('set_up_menus')
  const table = game.list('default_key_bindings', 'key_binding')
  const keyOf = (action: number) => keys.codeOf(table.find(row => row.action === action)!)
  const open = () => events.tell('take_device_row', 0)
  open()
  const list = game.list('menus', 'menu')[5]!
  const box = game.view('menu_list', game.view('menu_row', list.rows + 8).item)
  const texts = () =>
    Array.from({ length: box.count }, (_, i) =>
      game.words(box.entries + i * game.sizeOf('menu_entry'))
    )
  const place = (row: string) => texts().findIndex(text => text.startsWith(row))
  const shown = (row: string) => texts()[place(row)]!.split('\t')[1]
  /** True: the page has taken the key. */
  function give(row: string, code: number, held = 0): boolean {
    box.chosen = place(row)
    globals.menu_key_pressed = ENTER
    events.tell('take_palette_row', box.address)
    globals.menu_modifiers = held
    rules.call('menu_key', code, 1)
    const taken = globals.typed_text === 0
    if (!taken) rules.call('menu_key', 1, 1)
    return taken
  }
  const reset = () => events.tell('take_palette_row', 0)

  await t.test('who hears the same key with Ctrl too gives it up', () => {
    assert.ok(give('Pause', ONE, CTRL))
    assert.equal(shown('Pause'), 'Ctrl 1')
    assert.equal(keyOf(SELECT_1), P)
    reset()
    assert.equal(keyOf(PAUSE), P)
  })

  await t.test('a key that moves the camera again goes back', () => {
    keys.originalKeys = true
    assert.ok(give('Pause', W))
    // Statistics is on S, which moves the camera too, but then I stands for it
    assert.ok(give('Scatter', I))
    keys.originalKeys = false
    open()
    assert.equal(keyOf(PAUSE), P)
    assert.equal(keyOf(SCATTER), 0x20)
    assert.equal(keyOf(STATISTICS), S)
    assert.equal(shown('Toggle level'), 'I')
    reset()
  })

  await t.test('without its old key it shows none', () => {
    keys.originalKeys = true
    assert.ok(give('Pause', W))
    assert.ok(give('Chat', P))
    keys.originalKeys = false
    open()
    assert.equal(shown('Pause'), '')
    assert.equal(shown('Chat'), 'P')
    assert.ok(give('Pause', T))
    assert.equal(shown('Pause'), 'T')
    reset()
  })
})
