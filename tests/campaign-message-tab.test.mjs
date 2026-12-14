import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { inflateSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'
import * as messages from '../app/messages.ts'
import art from '../decomp/research/native-help/query-control.json' with { type: 'json' }

// Exercise the live tab component without importing a CSS module in Node.
const require = createRequire(import.meta.url)
const source = readFileSync(new URL('../app/campaign-message-tab.tsx', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
  },
}).outputText
const mod = { exports: {} }
new Function('require', 'exports', compiled)(name => {
  if (name.endsWith('.module.css')) return { tab: 'tab' }
  if (name === './messages') return messages
  return require(name)
}, mod.exports)
const { CampaignMessageTab: renderTab } = mod.exports

test('live notification component binds all three original frame tables in row-major order', () => {
  const message = Object.freeze({ flags: 0x12, stringId: 641 })
  const tab = renderTab({ message })
  const [pieces, icon] = tab.props.children
  assert.equal(tab.props['aria-hidden'], 'true')
  assert.equal(tab.props['data-opening'], true)
  assert.equal(tab.props['data-popup'], true)
  assert.equal(icon.props.src, '/original/message-type1.png')
  for (const [name, field] of [
    ['normal', '--normal'],
    ['hover', '--hover'],
    ['held', '--active'],
  ]) {
    const { ids } = art.frames[name]
    assert.deepEqual(
      pieces.map(p => p.props.style[field]),
      ids.map(id => `url('${art.icons[id].url}')`)
    )
  }
})

test('consuming the activation flag leaves modal ownership and the reminder icon independent', () => {
  const reminder = { stringId: messages.PAUSED_MANA_HINT_STRING_ID, nativeId: -255 }
  for (const [flags, opening, popup] of [
    [0x10, undefined, true],
    [2, true, undefined],
    [0, undefined, undefined],
  ]) {
    const tab = renderTab({ message: Object.freeze({ ...reminder, flags }) })
    assert.equal(tab.props['data-opening'], opening)
    assert.equal(tab.props['data-popup'], popup)
    assert.equal(tab.props.children[1].props.src, '/original/message.png')
  }
})

test('only flag 0x20 marks a location independently of opening, icon and view payload', () => {
  for (const [flags, stringId, src] of [
    [0x36d1, 644, '/original/message.png'],
    [0x0c0050, 641, '/original/message-type1.png'],
  ]) {
    for (const positioned of [false, true]) {
      const message = Object.freeze({
        stringId,
        flags: flags | (positioned ? 0x20 : 0),
        view: positioned ? undefined : { cell: 0x60cc, payload: 308 },
      })
      const tab = renderTab({ message })
      assert.equal(tab.props['data-positioned'], positioned || undefined)
      assert.equal(tab.props.children[1].props.src, src)
      assert.equal(tab.props['data-opening'], undefined)
      assert.equal(tab.props['data-popup'], true)
    }
  }
})

test('the 10px position badge has the original HFX 177 pixels', () => {
  const png = readFileSync(new URL('../public/original/message-position.png', import.meta.url))
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [10, 10, 8, 6])
  const blocks = []
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    if (png.toString('ascii', at + 4, at + 8) === 'IDAT')
      blocks.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)))
  }
  const raw = inflateSync(Buffer.concat(blocks))
  assert.equal(raw.length, 410)
  const hash = createHash('sha256')
  for (let i = 0; i < raw.length; i += 41) {
    assert.equal(raw[i], 0)
    hash.update(raw.subarray(i + 1, i + 41))
  }
  assert.equal(
    hash.digest('hex'),
    '53511386253054f177b780e6a488fb8b37f9304043ba1f28b07aec0d6921a253'
  )
})
