import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import hud from '../app/original-hud.json' with { type: 'json' }
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { createWorld, tick } from '../app/model.ts'
import { TURNS_PER_SECOND } from '../app/world-rules.ts'

const require = createRequire(new URL('../app/campaign-countdown.tsx', import.meta.url))
function load(name) {
  const source = readFileSync(new URL(`../app/${name}.tsx`, import.meta.url), 'utf8')
  const emitted = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText
  const component = { exports: {} }
  new Function('require', 'exports', emitted)(
    id => (id === './hud' ? load('hud') : require(id)),
    component.exports
  )
  return component.exports
}
const { CampaignCountdown } = load('campaign-countdown')
const markup = (turns, levelFlags = 0) =>
  renderToStaticMarkup(createElement(CampaignCountdown, { turns, levelFlags }))
const step = world => tick(world, 1 / TURNS_PER_SECOND)

test('Mission 15 opening shows 07:30 and its first ordinary turn floors to 07:29', () => {
  const world = createWorld(15)
  assert.match(markup(world.campaignTimer), /role="timer"[^>]*><span class="sr-only">07:30<\/span>/)
  step(world)
  assert.match(markup(world.campaignTimer), />07:29<\/span>/)
  for (let i = 1; i < TURNS_PER_SECOND; i++) step(world)
  assert.match(markup(world.campaignTimer), />07:29<\/span>/)
  step(world)
  assert.match(markup(world.campaignTimer), />07:28<\/span>/)
})

test('a paused Mission 15 keeps both its current turn and displayed time, then resumes', () => {
  const world = createWorld(15)
  world.paused = true
  for (let i = 0; i < 2 * TURNS_PER_SECOND; i++) step(world)
  assert.equal(world.turn, 0)
  assert.equal(world.campaignTimer, 5400)
  assert.match(markup(world.campaignTimer), />07:30<\/span>/)
  world.paused = false
  step(world)
  assert.equal(world.turn, 1)
  assert.match(markup(world.campaignTimer), />07:29<\/span>/)
})

test('the display stays at 00:00 through active expiry rather than hiding or becoming negative', () => {
  const world = createWorld(15)
  world.campaignTimer = 1
  assert.match(markup(world.campaignTimer), />00:00<\/span>/)
  step(world)
  assert.equal(world.campaignTimer, 0)
  assert.match(markup(world.campaignTimer), />00:00<\/span>/)
  step(world)
  assert.match(markup(world.campaignTimer), />00:00<\/span>/)
})

test('the authored rescue poll removes the display; untimed missions never render it', () => {
  const world = createWorld(15)
  for (let i = 0; i < 17; i++) step(world)
  const prison = world.buildings.find(building => building.kind === 'prison')
  assert.ok(prison)
  ensureBuildingDamage(prison).damage = 22001
  for (let i = 0; i < 13; i++) step(world)
  assert.match(markup(world.campaignTimer), /role="timer"/)
  step(world)
  assert.equal(world.campaignTimer, null)
  assert.equal(markup(world.campaignTimer), '')
  assert.equal(markup(createWorld(1).campaignTimer), '')
})

test('all 451 Mission 15 seconds match the F00T3 glyphs, positions and accessible value', () => {
  for (let seconds = 0; seconds <= 450; seconds++) {
    const clock = markup(seconds * 12)
    const label = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
    assert.match(clock, /role="timer" data-campaign-countdown="" aria-label="Mission countdown"/)
    assert.match(
      clock,
      /position:absolute;top:9px;right:11px;z-index:2;pointer-events:none;display:flex;align-items:flex-start/
    )
    assert.equal(clock.replace(/<[^>]*>/g, ''), label)
    const glyphs = [...label].map(character => {
      const r = hud.rects[`f00t3-${character.charCodeAt(0) - 32}`]
      return `<i class="hud-sprite" aria-hidden="true" style="width:${r.w}px;height:${r.h}px;background-position:-${r.x}px -${r.y}px"></i>`
    })
    assert.deepEqual(clock.match(/<i [^>]+><\/i>/g), glyphs, label)
  }
})

test('the display suppression bit is independent of the clock', () => {
  assert.equal(markup(5400, 0x20), '')
  assert.equal(markup(0, 0x20000020), '')
  assert.equal(markup(5400, 0x20000000), markup(5400))
})
