import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/world-initialization.ts'
import { campaignRules } from '../app/campaign-command-runtime.ts'
import { withCampaignTribe, headAt } from '../app/campaign-runtime.ts'
import { computerMarkerOrderCount, recallComputerMarkerGuards } from '../app/computer-runtime.ts'
import { allocatePersonOrder } from '../app/person-orders.ts'
import { startLiveOrder } from '../app/live-movement.ts'
import { tick } from '../app/world-turn.ts'
import { missionData } from '../app/mission-data.ts'

test('Mission 15 first-Volcano script requires the Blue cast counter and latches after a qualifying visit', () => {
  const w = createWorld(15)
  const marker = missionData(15).level.markers[20]
  const head = headAt(w, marker & 255, marker >>> 8)
  assert.ok(head)
  w.turn = 20
  const visit = tribe =>
    withCampaignTribe(w, tribe, ai => {
      campaignRules(w)
      return ai.variables[6]
    })
  assert.equal(visit(2), 0)
  assert.equal(Boolean(head.forced), false)
  // Controlled script-layer event, not a naturally earned or cast spell.
  w.spellCasts[0][16] = 1
  w.turn = 21
  assert.equal(visit(2), 0)
  w.turn = 36
  assert.equal(visit(2), 1)
  assert.equal(head.forced, true)
  head.forced = false
  w.turn = 52
  assert.equal(visit(2), 1)
  assert.equal(head.forced, false)
})

test('1093 recalls primary and alternate guards without changing marker entries or unrelated guards', () => {
  const w = createWorld(15)
  const markers = missionData(15).level.markers
  withCampaignTribe(w, 2, ai => {
    Object.assign(ai.markerEntries[2], { marker: 2, secondary: 3 })
    const roster = w.units.filter(u => u.team === 'yellow' && u.hp > 0).slice(0, 3)
    assert.equal(roster.length, 3)
    const guard = (u, model, marker) => {
      const id = allocatePersonOrder(w.buildingOrders)
      assert.ok(id)
      const r = w.buildingOrders.records[id]
      const cell = markers[marker]
      Object.assign(r, { model, a: model === 11 ? cell : (cell & 254) << 8, b: cell & 0xfe00 })
      startLiveOrder(w, u, id)
      return id
    }
    guard(roster[0], 11, 2)
    guard(roster[1], 25, 3)
    const other = guard(roster[2], 11, 4)
    assert.equal(computerMarkerOrderCount(w, 2, 2, 3), 2)
    const entry = structuredClone(ai.markerEntries[2])
    w.selected = [roster[0].id]
    ai.selectionOwner = 5
    const lock = ai.selectionOwner
    const savedRefs = w.buildingOrders.records.map(r => r.references)
    for (const r of w.buildingOrders.records) r.references = 1
    recallComputerMarkerGuards(w, 2, [2, -1, -1, -1])
    assert.equal(computerMarkerOrderCount(w, 2, 2, 3), 2)
    w.buildingOrders.records.forEach((r, i) => {
      r.references = savedRefs[i]
    })
    recallComputerMarkerGuards(w, 2, [2, -1, -1, -1])
    assert.equal(computerMarkerOrderCount(w, 2, 2, 3), 0)
    for (const u of roster.slice(0, 2)) {
      assert.equal(u.native.commandCursor, 0)
      assert.equal(w.buildingOrders.records[u.native.commands[0]].model, 3)
    }
    assert.equal(roster[2].native.commands[0], other)
    assert.deepEqual(ai.markerEntries[2], entry)
    assert.deepEqual(w.selected, [roster[0].id])
    assert.equal(ai.selectionOwner, lock)
  })
})

test('controlled Blue Volcano counter reaches the authored six-Erosion trigger exactly once', () => {
  const w = createWorld(15)
  const marker = missionData(15).level.markers[20]
  const head = headAt(w, marker & 255, marker >>> 8)
  const erosions = () => w.effects.filter(fx => fx.erosion)
  while (w.turn < 5) tick(w, 1 / 12)
  assert.equal(head.uses, 0)
  assert.equal(erosions().length, 0)
  w.spellCasts[0][16] = 1
  while (w.turn < 20) tick(w, 1 / 12)
  assert.equal(head.uses, 0)
  tick(w, 1 / 12)
  assert.equal(head.uses, 1)
  assert.equal(erosions().length, 6)
  assert.equal(new Set(erosions().map(fx => fx.id)).size, 6)
  assert.deepEqual(
    erosions().map(({ x, z }) => ({ x, z })),
    head.effectTargets
  )
  const ids = erosions().map(fx => fx.id)
  while (w.turn < 54) tick(w, 1 / 12)
  assert.equal(head.uses, 1)
  assert.deepEqual(
    erosions().map(fx => fx.id),
    ids
  )
})
