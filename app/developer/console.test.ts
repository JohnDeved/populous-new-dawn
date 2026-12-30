import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listen, wordsOf } from './console.ts'

test('of an address only the name of the file and the line stay', () => {
  for (const [given, wanted] of [
    ['at f (https://my-host.example/a/b/app.js?v=1:2:3)', 'at f (app.js:2:3)'],
    ['https://my-host.example', ''],
    ['https://my-host.example?token=abc', ''],
    ['http://localhost:5173/?mods=https://joe.example/m', ''],
    ['file:///home/joe/index.html', 'index.html'],
    ['wasm://wasm/engine.wasm-0050', 'wasm://wasm/engine.wasm-0050'],
  ])
    assert.equal(wordsOf(given), wanted)
})

test('whoever writes to the console gets no error for it', t => {
  const written = t.mock.method(console, 'error', () => {})
  const { warn } = console
  t.after(() => void (console.warn = warn))
  // Node has none
  Object.assign(globalThis, { addEventListener() {} })
  const lines = listen()
  const wordless = Object.assign(Object.create(null) as object, { itself: {} })
  wordless.itself = wordless
  for (const given of [wordless, Object.assign(new Error('x'), { stack: null }), Symbol('a'), 'b'])
    console.error(given)
  assert.equal(written.mock.callCount(), 4)
  assert.match(lines.at(-1)!, /error: b$/)
})
