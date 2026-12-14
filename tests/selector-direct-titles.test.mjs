import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import React from 'react'
import ts from 'typescript'

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const sheet = 'public/original/world-selector/text/'
const art = JSON.parse(read(`${sheet}runtime.json`))
const audit = JSON.parse(read(`${sheet}provenance.json`))
const { titles, provenance } = JSON.parse(read('app/original-result-ui.json'))
const source = ts.createSourceFile(
  'world-selector-text.tsx',
  read('app/world-selector-text.tsx'),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX
)
const label = source.statements.find(
  item => ts.isFunctionDeclaration(item) && item.name?.text === 'SelectorLabel'
)
assert.ok(label)
const code = ts.transpileModule(label.getText(source).replace(/^export /, ''), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
}).outputText
const render = new Function('React', 'art', 'styles', `${code}\nreturn SelectorLabel`)(React, art, {
  letters: 'letters',
  visuallyHidden: 'visuallyHidden',
})

test('all 23 mission labels draw each Western glyph at its original advance', () => {
  assert.deepEqual(
    Object.keys(titles),
    Array.from({ length: 23 }, (_, i) => String(i + 1))
  )
  const widths = []
  for (const [level, text] of Object.entries(titles)) {
    assert.ok(text.startsWith(`${level.padStart(2, '0')} : `))
    assert.ok(Number.isInteger(provenance.titleSources[level].languageId))
    if (Number(level) <= 3) assert.equal(text, art.banks[level].title.text)
    const result = render({ text, ready: true })
    const [accessible, letters] = result.props.children
    assert.equal(accessible.props.children, text)
    assert.equal(letters.length, text.length)
    let advance = 0
    for (const [i, letter] of letters.entries()) {
      const glyph = audit.fonts.title.glyphs[text.charCodeAt(i) - 32]
      assert.equal(letter.props['aria-hidden'], 'true')
      assert.deepEqual(letter.props.style, {
        width: glyph.advance,
        height: audit.fonts.title.cellHeight,
        backgroundPosition: `-${glyph.x}px -${glyph.y}px`,
      })
      advance += glyph.advance
    }
    widths.push(advance)
  }
  // 0047e8a4..0047e9c9 through the Western advance callback, with original records.
  assert.deepEqual(
    widths,
    [
      200, 139, 170, 193, 205, 182, 158, 206, 175, 182, 199, 170, 212, 253, 150, 129, 167, 142, 161,
      149, 181, 87, 106,
    ]
  )
})

test('normal and highlighted letters share only the verified range and fall back to readable text', () => {
  const high = audit.highlight
  assert.equal(high.source, 'data/fenew/fehi20we.spr')
  assert.equal(
    audit.inputs[high.source],
    'dcc45ab8bcd59f7cd07243f6cddc92b7c7d82f8999312a73076b15e8a31dac6a'
  )
  assert.deepEqual([high.first, high.last], [32, 122])
  assert.equal(art.titleFont.widths.length, high.last - high.first + 1)
  for (const key of ['width', 'height']) assert.equal(high[key], audit.banks[1].atlases.title[key])
  assert.deepEqual(
    art.titleFont.widths,
    audit.fonts.title.glyphs.slice(0, 91).map(g => g.advance)
  )
  assert.equal(
    new Set(Object.values(audit.banks).map(bank => bank.atlases.title.rgbaSha256)).size,
    1
  )
  for (const text of ['Browser controls', 'Exit fullscreen', 'Completed', titles[14]]) {
    assert.equal(render({ text, ready: false }).props.children, text)
    assert.equal(render({ text, ready: true }).props['data-selector-label'], text)
  }
  for (const text of ['{', 'é', '\n'])
    assert.equal(render({ text, ready: true }).props.children, text)
})
