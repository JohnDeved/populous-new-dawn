import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { createWorld, tick } from '../app/model.ts'
import { TURNS_PER_SECOND } from '../app/world-rules.ts'

const require = createRequire(new URL('../app/campaign-countdown.tsx', import.meta.url))
const source = readFileSync(new URL('../app/campaign-countdown.tsx', import.meta.url), 'utf8')
const emitted = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const component = { exports: {} }
new Function('require', 'exports', emitted)(require, component.exports)
const { CampaignCountdown } = component.exports
const markup = turns => renderToStaticMarkup(createElement(CampaignCountdown, { turns }))
const step = world => tick(world, 1 / TURNS_PER_SECOND)

test('Mission 15 opening shows 07:30 and its first ordinary turn floors to 07:29', () => {
  const world = createWorld(15)
  assert.match(markup(world.campaignTimer), /role="timer"[^>]*>07:30<\/div>/)
  step(world)
  assert.match(markup(world.campaignTimer), />07:29<\/div>/)
  for (let i = 1; i < TURNS_PER_SECOND; i++) step(world)
  assert.match(markup(world.campaignTimer), />07:29<\/div>/)
  step(world)
  assert.match(markup(world.campaignTimer), />07:28<\/div>/)
})

test('a paused Mission 15 keeps both its current turn and displayed time, then resumes', () => {
  const world = createWorld(15)
  world.paused = true
  for (let i = 0; i < 2 * TURNS_PER_SECOND; i++) step(world)
  assert.equal(world.turn, 0)
  assert.equal(world.campaignTimer, 5400)
  assert.match(markup(world.campaignTimer), />07:30<\/div>/)
  world.paused = false
  step(world)
  assert.equal(world.turn, 1)
  assert.match(markup(world.campaignTimer), />07:29<\/div>/)
})

test('the display stays at 00:00 through active expiry rather than hiding or becoming negative', () => {
  const world = createWorld(15)
  world.campaignTimer = 1
  assert.match(markup(world.campaignTimer), />00:00<\/div>/)
  step(world)
  assert.equal(world.campaignTimer, 0)
  assert.match(markup(world.campaignTimer), />00:00<\/div>/)
  step(world)
  assert.match(markup(world.campaignTimer), />00:00<\/div>/)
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
