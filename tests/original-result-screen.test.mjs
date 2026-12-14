import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import * as layout from '../app/original-result-layout.ts'

const require = createRequire(import.meta.url)
const native = JSON.parse(readFileSync(new URL('../app/original-result-ui.json', import.meta.url)))
const source = readFileSync(new URL('../app/original-result-screen.tsx', import.meta.url), 'utf8')
const emitted = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
}).outputText
function loadResult(fontReady = false) {
  const component = { exports: {} }
  let stateIndex = 0
  new Function('require', 'module', 'exports', emitted)(
    name => {
      if (name === './original-result-ui.json') return { default: native }
      if (name === './original-result-layout') return layout
      if (name === './original-result-screen.module.css')
        return { default: new Proxy({}, { get: (_, key) => key }) }
      if (name === 'react/jsx-runtime') return require(name)
      if (name === 'react') {
        const react = require(name)
        if (!fontReady) return react
        return {
          ...react,
          useState: initial => react.useState(stateIndex++ === 1 ? true : initial),
        }
      }
      throw new Error(`Unexpected component dependency: ${name}`)
    },
    component,
    component.exports
  )
  return props => {
    stateIndex = 0
    return renderToStaticMarkup(createElement(component.exports.OriginalResultScreen, {
      status: 'won', level: 1, player: 1, time: 125, primaryLabel: 'Continue to Mission 2',
      onPrimary() {}, onSelectLevel() {}, ...props,
    }))
  }
}

const render = loadResult()

test('result time is a pure live-clock formatter with hours and no wrapping or mutation', () => {
  assert.equal(layout.resultTime(125.9), '00:02:05')
  assert.equal(layout.resultTime(3600), '01:00:00')
  assert.equal(layout.resultTime(360000), '100:00:00')
  assert.equal(layout.resultTime(-1), '00:00:00')
  assert.equal(layout.resultTime(NaN), '--:--:--')
})

test('result composition fits the battlefield and reserves room for browser controls', () => {
  for (const [width, height, preferred, controls] of [[544,480,.96,40],[1088,960,1.92,40],[1720,1080,2,40],[828,360,.72,40],[329,844,.61,64]]) {
    const scale = layout.resultScale(width, height, preferred, controls)
    assert.ok(scale > 0 && scale <= preferred)
    assert.ok(384 * scale <= width - 24)
    assert.ok(368 * scale <= height - 2 * (controls + 16))
  }
})

test('actual result component renders source headings and ten explicitly unavailable counters', () => {
  const html = render()
  assert.ok(html.includes('01 : The Journey Begins'))
  assert.ok(html.includes('Player 1.'))
  assert.ok(html.includes('Level Status: Completed'))
  assert.ok(html.includes('Level Won'))
  assert.ok(html.includes('00:02:05'))
  assert.equal((html.match(/role="group" aria-label="[^"]+: unavailable"/g) ?? []).length, 10)
  for (const row of native.nativeRows) assert.ok(html.includes(`${row.label}: unavailable`))
  assert.ok(html.includes('statistics not yet recorded'))
  assert.ok(html.includes('Continue to Mission 2'))
  assert.ok(html.includes('Select Level'))
  assert.ok(!html.includes('SPELLS CAST') && !html.includes('BUILDINGS RAISED'))
  assert.ok(!html.includes('Press Space Bar') && !html.includes('Level Complete'))
})

test('only Enemy Tribes Destroyed displays the supplied count, including zero on defeat', () => {
  const bitmap = loadResult(true)
  for (const [status, count] of [['lost', 0], ['won', 1], ['lost', 2], ['won', 3]]) {
    const props = { status, enemyTribesDestroyed: count }
    const label = 'Enemy Tribes Destroyed: ' + count
    const fallback = render(props)
    assert.ok(fallback.includes(label))
    assert.ok(fallback.includes('<span class="fallback">' + count + '</span>'))
    const html = bitmap(props)
    for (const row of native.nativeRows) {
      const expected = row.counterIndex === 2 ? label : row.label + ': unavailable'
      assert.ok(html.includes('role="group" aria-label="' + expected + '"'), expected)
    }
    const glyph = native.font.rects[48 + count - 32]
    const x = 289 + Math.trunc((86 - glyph.advance) / 2)
    const group = html.split('aria-label="' + label + '"')[1].split('</div>')[0]
    const value = group.split('left:' + x + 'px;top:144px" role="img" aria-label="' + count + '"')[1]
    assert.ok(value?.includes('background-position:-' + glyph.x + 'px -' + glyph.y + 'px'))
  }
})

test('loss and terminal/tutorial actions retain the explicit parent-decided consequence', () => {
  const lost = render({ status: 'lost', primaryLabel: 'Restart Level' })
  assert.ok(lost.includes('Level Status: Failed') && lost.includes('Level Lost'))
  assert.ok(lost.includes('Restart Level') && !lost.includes('Continue to Mission'))
  const terminal = render({ level: 23, primaryLabel: 'Restart Level' })
  assert.ok(terminal.includes('23 : Inferno') && !terminal.includes('Mission 24'))
  const tutorial = render({ level: 79, primaryLabel: 'Restart Level' })
  assert.ok(tutorial.includes('Tutorial') && !tutorial.includes('79 :'))
})

test('pending-font headings center their actual text while statistic columns keep their anchors', () => {
  for (const status of ['won', 'lost']) for (const level of [1, 14]) {
    const html = render({ status, level })
    const lines = [...html.matchAll(/<span class="line" style="([^"]+)" role="img" aria-label="([^"]+)">/g)]
    const headings = lines.slice(0, 3)
    assert.deepEqual(headings.map(line => line[2]), [native.titles[level], 'Player 1.',
      status === 'won' ? 'Level Status: Completed' : 'Level Status: Failed'])
    for (const [i, line] of headings.entries()) {
      assert.equal(line[1], `left:192px;top:${[13, 31, 49][i]}px;transform:translateX(-50%)`)
    }
    assert.ok(html.includes('data-font-ready="false"'))
    assert.equal(lines[3][2], 'Time Taken')
    assert.equal(lines[3][1], 'left:17px;top:76px')
    assert.ok(lines.slice(3).every(line => !line[1].includes('transform')))
  }
})

test('source panel metadata retains independently checked native geometry and glyph bounds', () => {
  assert.equal(native.layout640.panelWidth,384)
  assert.equal(native.layout640.panelHeight,368)
  assert.deepEqual(native.nativeRows.map(row => row.y),[101,119,144,162,180,198,223,241,259,284])
  assert.deepEqual(native.nativeRows.map(row => row.labelId),[741,742,743,744,745,746,747,748,749,750])
  for (const glyph of native.font.rects) {
    assert.ok(glyph.x >= 0 && glyph.y >= 0 && glyph.x + glyph.w <= native.font.width && glyph.y + glyph.h <= native.font.height)
    assert.equal(glyph.advance,glyph.w)
  }
})

test('bitmap-ready result headings use the sum of rendered glyph advances', () => {
  const bitmapRender = loadResult(true)
  let checked = 0
  const { headingY, playerY, statusY, contentInset, contentWidth } = native.layout640
  for (const status of ['won', 'lost']) for (const level of [1, 8, 15, 23, 79, 123]) for (const player of [1, 4]) {
    const html = bitmapRender({ status, level, player })
    assert.match(html, /data-font-ready="true"/)
    for (const [, style, content] of html.matchAll(/<span class="line" style="([^"]*)" role="img" aria-label="[^"]*">(<span class="text"[^>]*>.*?<\/span>)/g)) {
      const top = Number(style.match(/top:(\d+)px/)?.[1])
      if (![headingY, playerY, statusY].includes(top)) continue
      const widths = [...content.matchAll(/<i class="glyph" style="width:(\d+)px/g)].map(match => Number(match[1]))
      assert.ok(widths.length)
      const left = Number(style.match(/left:(\d+)px/)?.[1])
      assert.equal(left, contentInset[0] + Math.trunc((contentWidth - widths.reduce((a, b) => a + b, 0)) / 2))
      checked++
    }
  }
  assert.equal(checked, 72)
})

test('the browser result controls retain their names and use original lettering when available', () => {
  for (const primaryLabel of ['Restart Level', 'Continue to Mission 22']) {
    const html = loadResult(true)({ primaryLabel })
    const [, controls] = html.split('aria-label="Browser result controls"')
    const buttons = [...controls.matchAll(/<button[^>]*>(.*?)<\/button>/g)]
    assert.equal(buttons.length, 2)
    for (const [i, label] of [primaryLabel, 'Select Level'].entries()) {
      const [, content] = buttons[i]
      assert.equal(content.replace(/<[^>]*>/g, ''), label)
      assert.ok(content.includes('<span class="text" aria-hidden="true">'))
      const coords = [...content.matchAll(/background-position:-(\d+)px -(\d+)px/g)]
      assert.deepEqual(
        coords.map(m => [Number(m[1]), Number(m[2])]),
        [...label].map(c => {
          const { x, y } = native.font.rects[c.charCodeAt(0) - 32]
          return [x, y]
        })
      )
    }
    const [, note] = controls.match(/<p [^>]+>(.*?)<\/p>/)
    assert.equal(note.replace(/<[^>]*>/g, ''), '- = statistics not yet recorded')
    assert.equal(
      (note.match(/class="glyph"/g) ?? []).length,
      '- = statisticsnot yet recorded'.length
    )
  }
})

test('original result prompt uses F00T3 at local (123,372) on its four-turn phase', () => {
  for (const bitmap of [true, false]) {
    const renderFrame = loadResult(bitmap)
    for (let spaceTurn = 11; spaceTurn <= 27; spaceTurn++) {
      const html = renderFrame({ spaceTurn })
      assert.ok(html.includes('aria-keyshortcuts="Space"'))
      assert.equal(html.includes('aria-label="Press Space Bar"'), !!(spaceTurn & 4))
      if (bitmap && spaceTurn & 4)
        assert.ok(
          html.includes('style="left:123px;top:372px" role="img" aria-label="Press Space Bar"')
        )
    }
  }
  for (const [w, h, buttons] of [
    [544, 480, 38],
    [1088, 960, 38],
    [300, 360, 122],
  ]) {
    const scale = layout.resultScale(w, h, 2, buttons, true)
    assert.ok(h / 2 + (372 + 19 - 184) * scale <= h - buttons - 16 + 1e-8)
  }
})
