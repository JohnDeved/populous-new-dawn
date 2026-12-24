import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { messageBoxRequested, openMessageBox, showMessageBox } from '../app/campaign-message-modal.ts'
import { addMessage, closeReincarnationHint, createMessages, stepMessages } from '../app/messages.ts'

// Execute the actual source callbacks with supplied store/DOM leaves, not React.
const source = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8')
function extract(start, end) {
  assert.equal(source.split(start).length, 2)
  const offset = source.indexOf(start) + start.length
  const code = source.slice(offset, source.indexOf(end, offset)).trim() + '}'
  return stripTypeScriptTypes(`(${code})`)
}
const focusCode = extract('aria-label="Read campaign message"\n                  onClick={', '\n                  }')
const dismissCode = extract('onDismiss={', '\n                  }')
function fixture() {
  const message = { serial: 9, stringId: 641, flags: 0xd1, view: { cell: 7 } }
  const world = { messages: { slots: [message] } }
  let current = world
  const engine = { current: { world, focus: (...args) => events.push(['focus', ...args]) } }
  const events = [], details = { open: false }
  const messageDetails = { current: new Map([[message.serial, details]]) }
  const messageSession = { current: null }
  const event = { currentTarget: { parentElement: details }, preventDefault: () => events.push(['preventDefault']) }
  const bindings = { message, world, slot: 0, engine, store: { getWorld: () => current },
    closeReincarnationHint, messageDetails, messageSession, messageBoxRequested, openMessageBox,
    syncMessageModal: () => events.push(['sync']),
    messageViewPoint: value => value.view ? { x: 3, z: 4 } : null,
    removeMessage: (state, slot) => { state.slots[slot] = null; events.push(['remove']) },
    update: () => events.push(['update']) }
  const evaluate = code => new Function(...Object.keys(bindings), `return ${code}`)(...Object.values(bindings))
  const summary = name => evaluate(extract(`\n                  ${name}={`, '\n                  }'))
  return { message, world, engine, events, details, event, messageDetails, messageSession, summary,
    replaceWorld: value => { current = value }, focus: evaluate(focusCode), dismiss: evaluate(dismissCode) }
}
for (const action of ['focus', 'dismiss']) {
  test(`${action} rejects replaced or expired slot, including matching serial`, () => {
    for (const replacement of [null, { serial: 9, stringId: 641, view: { cell: 7 } }]) {
      const f = fixture(); f.world.messages.slots[0] = replacement
      f[action](f.event)
      assert.equal(f.world.messages.slots[0], replacement)
      assert.deepEqual(f.events, action === 'focus' ? [['preventDefault']] : [])
    }
  })
  test(`${action} rejects replaced world even with shared message identity`, () => {
    const f = fixture(); f.replaceWorld({ messages: { slots: [f.message] } })
    f[action](f.event)
    assert.equal(f.world.messages.slots[0], f.message)
    assert.deepEqual(f.events, action === 'focus' ? [['preventDefault']] : [])
  })
}
test('current dismissal removes only its current slot and publishes once', () => {
  const f = fixture(); f.dismiss()
  assert.equal(f.world.messages.slots[0], null)
  assert.deepEqual(f.events, [['remove'], ['update']])
  f.dismiss(); assert.equal(f.events.length, 2)
})
test('OK closes the reincarnation hint and the next display visit retires it', () => {
  const f = fixture()
  Object.assign(f.message, { stringId: 593, flags: 0x802d1, lifetime: 38 })
  f.details.open = true
  f.dismiss()
  assert.equal(f.details.open, false)
  assert.deepEqual(f.events, [['sync'], ['update']])
  assert.equal(f.world.messages.slots[0], f.message)
  assert.equal(f.message.flags, 0x802d9)
  stepMessages(f.world.messages)
  assert.equal(f.world.messages.slots[0], null)
})
test('focus ignores absent or foreign scene while retaining current disclosure', () => {
  for (const scene of [null, { world: {} }]) {
    const f = fixture(); f.engine.current = scene; f.focus(f.event)
    assert.deepEqual(f.events, [])
    f.details.open = true; f.focus(f.event); assert.deepEqual(f.events, [])
    f.details.open = false; delete f.message.view; f.focus(f.event); assert.deepEqual(f.events, [])
  }
})
test('current unopened message focuses normally; closing and text-only messages do not', () => {
  const f = fixture(); f.focus(f.event)
  assert.deepEqual(f.events, [['focus', { x: 3, z: 4 }, { animate: true }]])
  f.events.length = 0; f.details.open = true; f.focus(f.event); assert.deepEqual(f.events, [])
  f.details.open = false; delete f.message.view; f.focus(f.event); assert.deepEqual(f.events, [])
})

const consumed = [['preventDefault'], ['stopPropagation']]
function press(f, button = 2, shiftKey = true) {
  f.summary('onPointerDown')({
    ...f.event, button, shiftKey, stopPropagation: () => f.events.push(['stopPropagation']),
  })
}

test('Shift+secondary removes just the live removable badge on press and publishes once', () => {
  const f = fixture()
  const sibling = { ...f.message, serial: 10 }
  f.world.messages.slots.push(sibling)
  press(f)
  assert.deepEqual(f.world.messages.slots, [null, sibling])
  assert.equal(f.details.open, false)
  assert.deepEqual(f.events, [...consumed, ['remove'], ['update']])
  f.events.length = 0
  press(f)
  assert.deepEqual(f.events, consumed)
})
for (const modal of ['requested', 'open before toggle', 'session']) {
  test(`Shift+secondary cannot dismiss a badge while a message box owns input (${modal})`, () => {
    for (const owner of ['target', 'sibling']) {
      const f = fixture(), sibling = { ...f.message, serial: 10 }
      const siblingBox = { open: false }
      f.world.messages.slots.push(sibling)
      f.messageDetails.current.set(sibling.serial, siblingBox)
      const message = owner === 'target' ? f.message : sibling
      const box = owner === 'target' ? f.details : siblingBox
      if (modal === 'requested') message.flags |= 2
      else if (modal === 'open before toggle') box.open = true
      else f.messageSession.current = { world: f.world, paused: false }
      press(f)
      assert.equal(f.world.messages.slots[0], f.message)
      assert.equal(f.world.messages.slots[1], sibling)
      assert.equal(box.open, modal === 'open before toggle')
      assert.deepEqual(f.events, consumed)
    }
  })
}
test('protected badges consume the gesture without removing, disclosing or focusing', () => {
  for (const profile of [
    { flags: 0x50 }, // Mission 2 type 1
    { flags: 0x200d0, nativeId: -255, stringId: 1187 }, // Paused mana
  ]) {
    const f = fixture()
    Object.assign(f.message, profile)
    press(f)
    assert.equal(f.world.messages.slots[0], f.message)
    assert.equal(f.details.open, false)
    assert.deepEqual(f.events, consumed)
  }
})
test('only Shift+secondary consumes the context menu and other presses stay untouched', () => {
  for (const [button, shiftKey] of [[2, false], [0, false], [0, true], [1, true], [2, true]]) {
    const f = fixture()
    const modified = button === 2 && shiftKey
    if (!modified) press(f, button, shiftKey)
    f.summary('onContextMenu')({ ...f.event, button, shiftKey })
    assert.equal(f.world.messages.slots[0], f.message)
    assert.deepEqual(f.events, modified ? [['preventDefault']] : [])
  }
})
test('secondary shortcut rejects expired and replaced owners even with the same serial', () => {
  for (const stale of ['expired', 'slot', 'world', 'element']) {
    const f = fixture()
    if (stale === 'expired') f.world.messages.slots[0] = null
    if (stale === 'slot') f.world.messages.slots[0] = { ...f.message }
    if (stale === 'world') f.replaceWorld({ messages: f.world.messages })
    if (stale === 'element') f.messageDetails.current.set(f.message.serial, { open: false })
    const before = f.world.messages.slots[0]
    press(f)
    assert.equal(f.world.messages.slots[0], before)
    assert.deepEqual(f.events, consumed)
  }
})

const toggleCode = extract('onToggle={', '\n                }')
function disclosureFixture() {
  const world = { messages: createMessages() }
  const slot = addMessage(world.messages, 641, () => 0)
  const message = world.messages.slots[slot]
  const shownSlot = addMessage(world.messages, 642, () => 0)
  const shown = world.messages.slots[shownSlot]
  const staleBox = { open: true }, currentBox = { open: true }
  const owners = new Map([[message.serial, staleBox], [shown.serial, currentBox]])
  let currentWorld = world
  let synced = 0
  const bindings = { message, world, slot, messageDetails: { current: owners },
    store: { getWorld: () => currentWorld }, showMessageBox,
    closeReincarnationHint, syncMessageModal: () => { synced++ } }
  const callback = new Function(...Object.keys(bindings), `return ${toggleCode}`)(...Object.values(bindings))
  return { world, message, slot, staleBox, currentBox, owners,
    replaceWorld: value => { currentWorld = value },
    run: () => { callback({ currentTarget: staleBox }); return synced } }
}

test('a closing disclosure retires only its own reincarnation hint', () => {
  const f = disclosureFixture()
  Object.assign(f.message, { stringId: 593, flags: 0x802d1, lifetime: 38 })
  f.staleBox.open = false
  const [, other] = f.world.messages.slots
  assert.equal(f.run(), 1)
  assert.equal(f.message.flags, 0x802d9)
  stepMessages(f.world.messages)
  assert.equal(f.world.messages.slots[f.slot], null)
  assert.equal(f.world.messages.slots[1], other)
})
test('a queued disclosure from a just-expired message cannot close the live message', () => {
  const f = disclosureFixture()
  f.message.lifetime = 1
  stepMessages(f.world.messages)
  assert.equal(f.world.messages.slots[f.slot], null, 'real presentation step retired the message')
  const synced = f.run()
  assert.equal(f.currentBox.open, true, 'the real one-box operation must not retire the current one')
  assert.equal(synced, 0, 'obsolete toggle must not synchronize the visible modal')
})

for (const changed of ['world', 'element']) {
  test(`queued disclosure from a replaced ${changed} cannot own the modal`, () => {
    const f = disclosureFixture()
    if (changed === 'world') f.replaceWorld({ messages: f.world.messages })
    else f.owners.set(f.message.serial, { open: false })
    const synced = f.run()
    assert.equal(f.currentBox.open, true, changed)
    assert.equal(synced, 0, changed)
  })
}

test('current disclosure replaces the previous box and still syncs on close', () => {
  const f = disclosureFixture()
  assert.equal(f.run(), 1)
  assert.equal(f.currentBox.open, false)
  assert.equal(f.staleBox.open, true)
  f.staleBox.open = false
  assert.equal(f.run(), 2)
})
