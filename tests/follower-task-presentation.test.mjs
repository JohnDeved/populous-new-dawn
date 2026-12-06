import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { followerTaskCounts } from '../app/hud-tasks.ts'

function loadComponent(file, components = {}) {
  const url = new URL(`../app/${file}.tsx`, import.meta.url)
  const require = createRequire(url)
  const { outputText } = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  })
  const component = { exports: {} }
  new Function('require', 'module', 'exports', outputText)(
    name => components[name] ?? require(name),
    component,
    component.exports
  )
  return component.exports
}

const { FollowerTasks } = loadComponent('follower-tasks-view', { './hud': loadComponent('hud') })
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
const art = JSON.parse(
  readFileSync(new URL('../app/original-follower-tasks.json', import.meta.url), 'utf8')
)
const person = (id, model, x) => ({
  id,
  model,
  x,
  y: 256,
  category: 2,
  assignment: 0,
  flags3: 0,
  flags4: 0x20000000,
  selectionFlags: 0,
})

function button(name, nearby) {
  const center = { x: 256, y: 256 }
  const counts = followerTaskCounts([person(1, 2, 256), person(2, 3, 20000)], center, nearby)
  const html = renderToStaticMarkup(
    createElement(FollowerTasks, {
      counts,
      nearby,
      center,
      vehicles: [],
      transportPeople: [],
      control: () => ({}),
      transportControl: () => ({}),
    })
  )
  const match = html.match(new RegExp(`<button aria-label="${name}"([^>]*)>([\\s\\S]*?)</button>`))
  assert.ok(match, name)
  return { attrs: match[1], body: match[2] }
}

test('global and nearby totals render their counts and separate normal and pressed icons', () => {
  for (const [nearby, total] of [
    [false, 2],
    [true, 1],
  ]) {
    const { attrs, body } = button('Idle Followers', nearby)
    assert.doesNotMatch(attrs, /\bdisabled\b/)
    assert.match(body, new RegExp(`class="follower-number" role="img" aria-label="${total}"`))
    const [normal, pressed] = [
      ...body.matchAll(/class="follower-task-(?:normal|pressed)">(<i[^>]*>)/g),
    ]
    assert.ok(normal && pressed)
    assert.notEqual(normal[1], pressed[1])
    assert.equal([...body.matchAll(/class="hud-sprite"/g)].length, 2)
  }
})

test('disabled empty task cell keeps its silhouette but draws no zero glyph', () => {
  const empty = button('Idle Spies', false)
  const nonempty = button('Idle Warriors', false)
  for (const { body } of [empty, nonempty]) {
    const { x, y } = art.rects[1085]
    assert.ok(body.includes(`background-position:-${x}px -${y}px`))
    assert.match(body, /class="follower-task-frame"/)
    assert.doesNotMatch(body, /class="follower-task-pressed"/)
  }
  assert.match(empty.attrs, /\bdisabled\b/)
  assert.match(empty.body, /aria-label="0"[^>]*><\/span>/)
  assert.doesNotMatch(nonempty.attrs, /\bdisabled\b/)
  assert.match(nonempty.body, /aria-label="1"[^>]*><i/)
  assert.match(css, /\.follower-tasks button:disabled\{opacity:1\}/)
  assert.match(
    css,
    /\.follower-tasks button:disabled \.follower-task-frame\{opacity:calc\(85 \/ 255\)\}/
  )
})
