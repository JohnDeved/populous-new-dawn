import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { evaluatePage, pageNode, pageSource } from './support/follower-nearby-page.mjs'
import { createGameStore } from '../app/game-store.ts'
import { command, select } from '../app/model.ts'
import { liveCommandContext, tell } from '../app/live-command.ts'
import { finishLevelStart, createStartedWorld } from './level-start-fixture.mjs'

const point = { x: -105, z: -107 }

test('immediate ground orders and person attacks renew accessible feedback and survive Load', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(2)
  const w = finishLevelStart(store.getWorld())
  select(w, 'shaman')
  const target = w.units.find(u => u.id === 20)
  const shaman = w.units.find(u => u.id === 54)
  const opening = structuredClone(w.messages)
  assert.equal(liveCommandContext(w, point).model, 3)
  for (const [i, modifiers] of [{}, {}, { shiftKey: true }].entries()) {
    assert.ok(command(w, point, modifiers))
    assert.equal(w.message, 'Your followers are on the move.')
    assert.equal(w.orderAnnouncementSerial, i + 1)
    assert.equal(w.messageUntil, w.time + 9)
  }
  assert.equal(liveCommandContext(w, target, { shiftKey: true }).model, 28)
  assert.ok(command(w, target, { shiftKey: true }))
  assert.equal(shaman.target, target.id)
  assert.equal(w.message, 'Your followers march to battle.')
  assert.equal(w.orderAnnouncementSerial, 4)
  assert.deepEqual(w.messages, opening)
  assert.ok(await store.saveCheckpoint())
  assert.ok(store.loadCheckpoint())
  const loaded = store.getWorld()
  assert.equal(loaded.orderAnnouncementSerial, 4)
  assert.equal(loaded.message, w.message)
  assert.equal(loaded.messageUntil, w.messageUntil)
  assert.equal(loaded.units.find(u => u.id === 54).target, target.id)
  assert.deepEqual(loaded.messages, opening)
  loaded.orderAnnouncementSerial = Number.MAX_SAFE_INTEGER
  tell(loaded, loaded.message, 'order')
  assert.equal(loaded.orderAnnouncementSerial, 1)
  tell(loaded, 'No command slots available.')
  assert.equal(loaded.orderAnnouncementSerial, undefined)
  assert.equal(loaded.message, 'No command slots available.')
  assert.equal(loaded.messageUntil, loaded.time + 9)
  store.restart()
  assert.equal(store.getWorld().orderAnnouncementSerial, undefined)
})

test('queued Move retains its visible confirmation even when the words match', () => {
  const w = createStartedWorld(2)
  select(w, 'shaman')
  assert.ok(command(w, point))
  assert.equal(w.orderAnnouncementSerial, 1)
  const sameText = w.message
  assert.ok(command(w, point, { ctrlKey: true }))
  assert.equal(w.orderCursor, 1)
  assert.equal(w.message, sameText)
  assert.equal(w.orderAnnouncementSerial, undefined)
  assert.ok(command(w, point))
  assert.equal(w.orderCursor, 0)
  assert.equal(w.message, sameText)
  assert.equal(w.orderAnnouncementSerial, undefined)
})

test('a malformed order announcement cannot reach the HUD or change browser storage', async () => {
  let checkpoint
  const writer = createGameStore({
    write: async (_, value) => {
      checkpoint = value
      return true
    },
  })
  writer.startMission(2)
  assert.ok(await writer.saveCheckpoint())
  assert.equal(checkpoint.world.orderAnnouncementSerial, undefined)
  const saved = structuredClone(checkpoint)
  for (const invalid of [
    { message: { text: 'Not a status string' } },
    { messageUntil: '9' },
    { messageUntil: Infinity },
    ...[0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1, '1', { toString: 1 }].map(
      orderAnnouncementSerial => ({ orderAnnouncementSerial })
    ),
  ]) {
    checkpoint = structuredClone(saved)
    Object.assign(checkpoint.world, { orderAnnouncementSerial: 1 }, invalid)
    const original = structuredClone(checkpoint)
    let writes = 0
    const reader = createGameStore({
      read: async () => ({ checkpoint, completed: [1, 2], incompatible: false }),
      write: async () => ++writes,
    })
    const active = reader.getWorld()
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(reader.getWorld(), active)
    assert.equal(writes, 0)
    assert.deepEqual(checkpoint, original)
    assert.deepEqual(reader.getCompletedMissions(), [1, 2])
  }
})

test('Home keeps ordinary order text out of banners without hiding later errors or route priority', () => {
  const active = pageNode(
    n => ts.isVariableDeclaration(n) && n.name.getText(pageSource) === 'statusActive'
  )
  const order = pageNode(
    n =>
      ts.isJsxElement(n) &&
      n.openingElement.attributes.properties.some(
        a => ts.isJsxAttribute(a) && a.name.getText(pageSource) === 'data-order-announcement'
      )
  )
  const status = pageNode(
    n =>
      ts.isJsxElement(n) &&
      n.openingElement.attributes.properties.some(
        a => ts.isJsxAttribute(a) && a.initializer?.text === 'game-status'
      )
  )
  const world = createStartedWorld(2)
  select(world, 'shaman')
  const render = evaluatePage(
    `function(world, ready = true, menu = false) {
      const statusActive = ${active.initializer.getText(pageSource)}
      return [${order.getText(pageSource)}, ${status.getText(pageSource)}]
    }`,
    {}
  )
  function presentation(ready = true, menu = false) {
    const [region, banner] = render(world, ready, menu)
    const [span] = region.children
    const [message] = banner.children
    return [span?.children?.[0], span?.props?.key, message?.children?.at(-1)]
  }
  assert.ok(command(world, point))
  const text = world.message
  assert.deepEqual(presentation(), [text, 1, undefined])
  assert.ok(command(world, point))
  assert.deepEqual(presentation(), [text, 2, undefined])
  const empty = [undefined, undefined, undefined]
  assert.deepEqual(presentation(false), empty)
  assert.deepEqual(presentation(true, true), empty)
  world.routeNotice = { flags: 0x200000, message: 603, serial: 1 }
  assert.deepEqual(presentation(), empty)
  world.routeNotice = null
  assert.deepEqual(presentation(), [text, 2, undefined])
  tell(world, 'No command slots available.')
  assert.deepEqual(presentation(), [undefined, undefined, world.message])
  // A checkpoint without an order tag can contain the very same words.
  tell(world, text)
  assert.deepEqual(presentation(), [undefined, undefined, text])
  world.time = world.messageUntil
  assert.deepEqual(presentation(), empty)
})
