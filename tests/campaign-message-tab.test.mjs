import assert from 'node:assert/strict'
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

test('live notification component binds all three original frame tables in row-major order', () => {
  const message = Object.freeze({ flags: 0x12, stringId: 641 })
  const tab = mod.exports.CampaignMessageTab({ message })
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
    const ids = art.frames[name].ids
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
    const tab = mod.exports.CampaignMessageTab({ message: Object.freeze({ ...reminder, flags }) })
    assert.equal(tab.props['data-opening'], opening)
    assert.equal(tab.props['data-popup'], popup)
    assert.equal(tab.props.children[1].props.src, '/original/message.png')
  }
})
