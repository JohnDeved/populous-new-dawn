// What is kept of the player's choices, and what becomes of values that nobody knows.
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import type { Setting } from './parts.ts'
import { createSettings, isNewPlayer } from './settings.ts'

let kept: Map<string, string>
/** `refuses`: the browser keeps nothing. */
function browser(refuses = false) {
  kept = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (refuses) throw new Error('SecurityError')
      return {
        getItem: (name: string) => kept.get(name) ?? null,
        setItem: (name: string, value: string) => void kept.set(name, value),
        removeItem: (name: string) => void kept.delete(name),
      }
    },
  })
}
beforeEach(() => browser())

/** A setting, and what it was told. */
function setting(more: Partial<Setting> = {}) {
  const told: unknown[] = []
  const set = (value: unknown) => void told.push(value)
  return { name: 'one', page: 'Page', label: 'One', standard: false, ...more, set, told }
}
const store = () => JSON.parse(kept.get('settings') ?? '{}') as unknown
const LEVELS = [
  ['low', 'Low'],
  ['high', 'High'],
] as const

test('a new player gets the standard, and the next visit what he has chosen', () => {
  const [first, again] = [setting(), setting()]
  const settings = createSettings()
  settings.add(first)
  settings.set('one', true)
  assert.deepEqual(first.told, [false, true])
  assert.deepEqual(store(), { one: true })
  createSettings().add(again)
  assert.deepEqual(again.told, [true])
  // The standard needs no place, and can become another one
  settings.set('one', false)
  assert.equal(kept.size, 0)
})

test('what does not fit gives the standard, and stays for who knows it', () => {
  const broken = { one: 'yes', level: 'ultra', part: 7, number: 'many', later: 3 }
  kept.set('settings', JSON.stringify(broken))
  const settings = createSettings()
  settings.add(setting())
  settings.add(setting({ name: 'level', choices: LEVELS, standard: 'high' }))
  settings.add(setting({ name: 'part', range: { from: 0, to: 1, step: 0.1 }, standard: 0.5 }))
  settings.add(setting({ name: 'number', range: { from: 0, to: 1, step: 0.1 }, standard: 1 }))
  const values = ['one', 'level', 'part', 'number'].map(settings.get)
  assert.deepEqual(values, [false, 'high', 0.5, 1])
  settings.set('level', 'ultra')
  assert.equal(settings.get('level'), 'high')
  settings.set('part', 0.2)
  assert.deepEqual(store(), { ...broken, part: 0.2 })
})

test('a store that is no store does no harm', () => {
  for (const text of ['{', '[1]', 'null', '"text"']) {
    kept.set('settings', text)
    const settings = createSettings()
    settings.add(setting())
    settings.set('one', true)
    assert.deepEqual(store(), { one: true })
  }
})

test('a mod can go and come back', () => {
  const settings = createSettings()
  const heard: string[] = []
  const stop = settings.on(name => heard.push(name))
  const before = settings.all
  const remove = settings.add(setting({ name: 'mod' }))
  assert.notEqual(settings.all, before)
  settings.set('mod', true)
  remove()
  assert.equal(settings.all.length, 0)
  settings.add(setting())
  settings.set('one', true)
  assert.deepEqual(store(), { mod: true, one: true })
  assert.deepEqual(heard, ['mod', 'mod', 'mod', 'one', 'one'])
  stop()
  const back = setting({ name: 'mod' })
  settings.add(back)
  assert.deepEqual(back.told, [true])
  assert.equal(heard.length, 5)
})

test('two tabs keep what the other has changed', () => {
  const tabs = [createSettings(), createSettings()]
  for (const settings of tabs) for (const name of ['one', 'two']) settings.add(setting({ name }))
  tabs[0]!.set('one', true)
  tabs[1]!.set('two', true)
  assert.deepEqual(store(), { one: true, two: true })
})

test('without a store a choice lasts until the page closes', () => {
  browser(true)
  const settings = createSettings()
  settings.add(setting())
  settings.set('one', true)
  assert.equal(settings.get('one'), true)
  const later = setting({ name: 'later' })
  settings.set('later', true)
  settings.add(later)
  assert.deepEqual(later.told, [true])
})

test('who has come by the link of a match is still asked how he wants to play', () => {
  assert.ok(isNewPlayer())
  createSettings().set('welcomed', false)
  createSettings().set('player name', 'Ann')
  assert.ok(isNewPlayer())
  createSettings().set('welcomed', true)
  assert.ok(!isNewPlayer())
  browser(true)
  assert.ok(!isNewPlayer())
})
