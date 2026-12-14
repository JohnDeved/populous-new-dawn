import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { createGameStore } from '../app/game-store.ts'
import { resultCanSelect } from '../app/original-result-layout.ts'
import { tick } from '../app/model.ts'
import {
  pageButton,
  pageNode,
  pageSource,
  evaluatePage,
  pageEffect,
} from './support/follower-nearby-page.mjs'

// Execute Home's actual JSX/handlers with the real store. This does not mount
// React, render a scene, or establish naturally earned mission outcomes.
const result = pageNode(node => ts.isJsxSelfClosingElement(node) && node.tagName.getText(pageSource) === 'OriginalResultScreen')
const resultGate = result.parent.parent
assert.ok(ts.isBinaryExpression(resultGate), 'actual Home result visibility condition')
const selector = pageNode(node => ts.isJsxSelfClosingElement(node) && node.tagName.getText(pageSource) === 'WorldSelector')
const selectorDialog = selector.parent
const handlers = ['beginLoad', 'restart', 'continueCampaign', 'openSelector']
  .map(name =>
    pageNode(
      node =>
        (ts.isFunctionDeclaration(node) && node.name?.text === name) ||
        (ts.isVariableStatement(node) &&
          node.declarationList.declarations.some(d => d.name.getText(pageSource) === name))
    ).getText(pageSource)
  )
  .join('\n')

function fixture() {
  const store = createGameStore(), world = store.getWorld()
  world.status = 'lost'
  world.paused = true
  world.outcome.cameraPlaying = false
  const state = { cheatsOpen: true, menu: false, selectorOpen: false, ready: true, error: 'old error', tab: 'buildings', startup: 'playing' }
  let menuOpened = 0, audioResets = 0
  const bindings = {
    store,
    world,
    resultCanSelect,
    useCallback: handler => handler,
    nextMission: 2,
    OriginalResultScreen: 'OriginalResultScreen',
    WorldSelector: 'WorldSelector',
    engine: { current: { nearbyFollowersHudActive: true } }, cancelNearbyInput() {},
    followerPress: { current: null }, menuSession: { current: { world, paused: false } }, pendingMenuCamera: { current: [() => assert.fail('stale camera action')] },
    audio: { current: { reset() { audioResets++ } } }, loadRequest: { current: null },
    openMenu() { menuOpened++ },
    missionNumbers: [1, 2], completedMissions: [], startMission() {}, tutorialLevel: 79, loadCheckpoint() {},
    setStartupCampaign() {}, startupDialog: {}, worldSelectorStyles: { dialog: 'dialog' },
    ...Object.fromEntries(Object.keys(state).map(key => [`set${key[0].toUpperCase()}${key.slice(1)}`, value => { state[key] = value }])),
  }
  const functions = evaluatePage(`function(){${handlers};return {beginLoad,restart,continueCampaign,openSelector}}`, bindings)()
  const render = node => evaluatePage(node.getText(pageSource), { ...bindings, ...functions, ...state })
  return { world, store, state, bindings, render, result: () => render(resultGate),
    selector: () => render(selector), dialog: () => render(selectorDialog),
    counts: () => ({ menuOpened, audioResets }) }
}

function openResultSelector(ui) {
  ui.result().props.onSelectLevel()
  assert.equal(ui.state.selectorOpen, true)
  const modal = {
    ownerDocument: ui.document ?? { activeElement: null },
    open: false,
    showModal() {
      this.open = true
    },
    close() {
      this.open = false
    },
  }
  const cleanup = pageEffect('modal.showModal()', {
    ...ui.bindings, ...ui.state, startupCampaign: false, startupDialog: { current: modal },
  })()
  assert.equal(modal.open, true)
  assert.equal(ui.world.paused, true, 'the level picker temporarily pauses the world')
  return () => {
    cleanup()
    assert.equal(modal.open, false)
  }
}

function winningFixture() {
  const ui = fixture()
  ui.world.status = 'playing'
  ui.world.paused = false
  ui.world.land.landFlags |= 0x2000000
  tick(ui.world, 1 / 12)
  assert.equal(ui.world.status, 'won')
  assert.equal(ui.world.outcome.cameraPlaying, false)
  return ui
}

test('Home gates the lost result on camera completion and wires Restart rather than Continue', () => {
  const ui = fixture()
  ui.world.outcome.cameraPlaying = true
  assert.equal(ui.result(), false)
  ui.world.outcome.cameraPlaying = false
  const rendered = ui.result()
  assert.equal(rendered.props.status, 'lost')
  assert.equal(rendered.props.level, ui.world.outcome.level)
  assert.equal(rendered.props.primaryLabel, 'Restart Level')
  ui.world.status = 'playing'
  assert.equal(ui.result(), false)
})

test('Home reads the live elimination count for the displayed player on both results', () => {
  for (const ui of [fixture(), winningFixture()]) {
    assert.equal(ui.result().props.enemyTribesDestroyed, 0)
    ui.world.outcome.defeatedCounts = [2, 0, 3, 1]
    for (const [tribe, expected] of [2, 0, 3, 1].entries()) {
      ui.world.manaWorld.playerTribe = tribe
      assert.equal(ui.result().props.player, tribe + 1)
      assert.equal(ui.result().props.enemyTribesDestroyed, expected)
    }
  }
})

test('Home returns from result selection by Back and cancel without replacing the lost world or opening pause menu', () => {
  const ui = fixture()
  for (const route of ['back', 'cancel']) {
    const cleanup = openResultSelector(ui)
    if (route === 'back') ui.selector().props.onBack()
    else {
      let prevented = false
      ui.dialog().props.onCancel({ preventDefault() { prevented = true } })
      assert.equal(prevented, true)
    }
    cleanup()
    assert.equal(ui.state.selectorOpen, false)
    assert.equal(ui.store.getWorld(), ui.world)
    assert.equal(ui.world.paused, true)
    assert.equal(ui.result().props.status, 'lost')
    assert.equal(ui.counts().menuOpened, 0)
  }
})

test('Home result Restart replaces the paused terminal world and clears stale menu ownership', () => {
  const ui = fixture()
  ui.result().props.onPrimary()
  const next = ui.store.getWorld()
  assert.notEqual(next, ui.world)
  assert.equal(next.outcome.level, ui.world.outcome.level)
  assert.equal(next.status, 'playing')
  assert.equal(next.paused, false)
  assert.equal(ui.world.status, 'lost')
  assert.equal(ui.world.paused, true)
  assert.equal(ui.bindings.menuSession.current, null)
  assert.deepEqual(ui.bindings.pendingMenuCamera.current, [])
  assert.deepEqual(ui.bindings.loadRequest.current, { kind: 'restart' })
  assert.deepEqual(ui.state, { cheatsOpen: false, menu: false, selectorOpen: false, ready: false, error: '', tab: 'spells', startup: 'playing' })
  assert.equal(ui.counts().audioResets, 1)
})

for (const route of ['back', 'cancel']) {
  test(`returning via ${route} resumes the prior running victory result`, () => {
    const ui = winningFixture()
    const world = ui.world
    const cleanup = openResultSelector(ui)
    if (route === 'back') ui.selector().props.onBack()
    else ui.dialog().props.onCancel({ preventDefault() {} })
    cleanup()
    assert.equal(ui.state.selectorOpen, false)
    assert.equal(ui.store.getWorld(), world)
    assert.equal(ui.result().props.status, 'won')
    const turn = world.turn
    tick(world, 1 / 12)
    assert.equal(world.turn, turn + 1, 'returning to the result must not leave the battlefield frozen')
    assert.equal(ui.counts().menuOpened, 0)
  })
}

test('retired result selector cannot unpause the replacement world', () => {
  const ui = winningFixture()
  const cleanup = openResultSelector(ui)
  ui.store.startMission(2)
  const next = ui.store.getWorld()
  assert.notEqual(next, ui.world)
  ui.store.change(world => { world.paused = true })
  cleanup()
  assert.equal(next.paused, true)
  assert.equal(ui.world.paused, true)
})

test('a remaining flyby bit cannot put Skip introduction under the result controls', () => {
  const button = pageButton(['skip-introduction'])
  const gate = button.parent.parent
  assert.ok(ts.isBinaryExpression(gate))
  const { world } = fixture()
  world.flyby.flags = 77 // Mission 15 timeout, turn 5423
  const skip = () => evaluatePage(gate.getText(pageSource), { ready: true, world })
  for (const status of ['lost', 'won']) {
    world.status = status
    world.outcome.cameraPlaying = false
    assert.ok(!skip())
    world.outcome.cameraPlaying = true
    assert.equal(skip().props.className, 'skip-introduction')
  }
  world.status = 'playing'
  world.outcome.cameraPlaying = false
  assert.equal(skip().props.className, 'skip-introduction')
  world.flyby.flags = 0
  assert.ok(!skip())
})

test('Home passes the live command turn only on the ordinary, actionable statistics screen', () => {
  for (const [ui, flag] of [
    [winningFixture(), 0x2000000],
    [fixture(), 0x4000000],
  ]) {
    const w = ui.world
    w.land.landFlags = flag
    w.turn = 10
    assert.equal(ui.result().props.spaceTurn, undefined)
    for (w.turn = 11; w.turn <= 27; w.turn++) assert.equal(ui.result().props.spaceTurn, w.turn)
    w.land.landFlags |= 8
    assert.equal(ui.result().props.spaceTurn, undefined)
    w.land.landFlags &= ~8
    for (const load of [512, 0x4000000]) {
      w.manaWorld.loadFlags = load
      assert.equal(ui.result().props.spaceTurn, undefined)
    }
    w.manaWorld.loadFlags = 0
    ui.state.ready = false
    assert.equal(ui.result().props.spaceTurn, undefined)
  }
})

test('Mission 15 retains the expired timer until the statistics screen takes over', () => {
  const timer = pageNode(
    node =>
      ts.isJsxSelfClosingElement(node) && node.tagName.getText(pageSource) === 'CampaignCountdown'
  )
  const gate = timer.parent.parent
  assert.ok(ts.isBinaryExpression(gate))
  const { world } = fixture()
  world.campaignTimer = 0
  world.manaWorld.levelFlags = 0
  const render = () =>
    evaluatePage(gate.getText(pageSource), { ready: true, world, CampaignCountdown: 'Countdown' })
  for (const status of ['lost', 'won']) {
    world.status = status
    world.outcome.cameraPlaying = false
    assert.ok(!render())
    world.outcome.cameraPlaying = true
    assert.deepEqual(render().props, { turns: 0, levelFlags: 0 })
  }
  world.status = 'playing'
  world.outcome.cameraPlaying = false
  world.manaWorld.levelFlags = 32
  assert.deepEqual(render().props, { turns: 0, levelFlags: 32 })
})

test('closing the selector restores the result button only after focus falls back to the body', () => {
  for (const route of ['open', 'stale', 'moved', 'background']) {
    const ui = winningFixture()
    let focus = 0
    const doc = { body: {}, activeElement: null }
    const button = {
      ownerDocument: doc,
      isConnected: true,
      closest(query) {
        assert.equal(query, '[data-original-result] button')
        return this
      },
      focus(options) {
        assert.deepEqual(options, { preventScroll: true })
        focus++
      },
    }
    doc.activeElement = route === 'background' ? null : button
    ui.document = doc
    const cleanup = openResultSelector(ui)
    doc.activeElement = route === 'moved' ? {} : doc.body
    button.isConnected = route !== 'stale'
    cleanup()
    assert.equal(focus, Number(route === 'open'))
  }
})
