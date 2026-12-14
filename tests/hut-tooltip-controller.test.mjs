// Actual composed Scene regression; shared controlled fixture retains the real
// opening, picker, frontend visits and tooltip paint decision.
import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import { tooltipCallerFixture as callerFixture } from './support/tooltip-scene.mjs'

const nop = () => {}

test('actual Hut paint waits for admitted controller visits before its first display', async t => {
  const { scene, hut, frame } = await callerFixture(t)
  frame(0)
  assert.equal(
    scene.tooltipElement.hidden,
    true,
    'a zero-tick repaint must not show an immediate ordinary Hut tooltip'
  )
  frame()
  assert.equal(scene.tooltip.draw, 0, 'named acquisition does not immediately draw')
  assert.equal(scene.tooltipElement.hidden, true)
  assert.match(
    scene.tooltip.text,
    /^Small Hut:/,
    'actual controller acquires the imported ID908 name'
  )
  const acquired = { ...scene.tooltip }
  frame(0)
  assert.deepEqual(
    scene.tooltip,
    acquired,
    'another render with no due visit cannot advance the controller'
  )
  let displayed = false
  for (let visits = 0; visits < 30 && !displayed; visits++) {
    frame()
    assert.equal(scene.hoveredObject, hut.id, 'real picker retains the same authored target')
    displayed = scene.tooltip.draw === 1
  }
  assert.equal(displayed, true, 'ordinary same-Hut visits reach first display through updateFlyby')
  assert.match(scene.tooltip.text, /^Small Hut:/)
  assert.equal(
    scene.tooltipElement.hidden,
    false,
    'real renderer presents the resolved controller output'
  )
  assert.match(scene.tooltipElement.attributes['aria-label'], /^Small Hut:/)
})

test('actual animate caller preserves forced tick lifetime, zero-tick frames, pause and camera skips', async t => {
  const { scene, world, hut, frame, tooltipApi, cameraOwns } = await callerFixture(t),
    object = tooltipApi.worldTooltipObject(world, hut.id)
  tooltipApi.showObjectTooltip(scene.tooltip, object, 3)
  frame(0)
  assert.equal(scene.tooltip.remaining, 3)
  cameraOwns(true)
  frame(1 / 24)
  assert.equal(scene.tooltip.remaining, 3, 'existing camera ownership skips the flyby accumulator')
  cameraOwns(false)
  world.paused = true
  frame(1 / 24)
  assert.equal(scene.tooltip.remaining, 3, 'existing pause does not consume forced lifetime')
  world.paused = false
  frame()
  assert.equal(scene.tooltip.remaining, 2)
  assert.equal(scene.tooltip.draw, 1)
  frame()
  assert.equal(scene.tooltip.remaining, 1)
  frame()
  assert.equal(scene.tooltip.remaining, 0)
  assert.equal(scene.tooltip.text, '', 'expiry clears shared text')
  assert.equal(scene.tooltip.draw, 0, 'handled expiry cannot fall through into ordinary drawing')
  tooltipApi.showObjectTooltip(scene.tooltip, object, 3)
  frame(3 / 24)
  assert.equal(
    scene.tooltip.remaining,
    0,
    'three existing catch-up ticks consume exactly three decrements'
  )
  assert.equal(scene.tooltip.text, '')
  assert.equal(scene.tooltip.draw, 0)
})

test('real tooltip renderer does not replace a handled forced expiry with immediate Hut hover', async t => {
  const { scene, world, hut, frame, tooltipApi } = await callerFixture(t)
  tooltipApi.showObjectTooltip(scene.tooltip, tooltipApi.worldTooltipObject(world, hut.id), 1)
  frame()
  assert.equal(scene.tooltip.remaining, 0)
  assert.equal(scene.tooltip.text, '')
  assert.equal(scene.tooltip.draw, 0)
  assert.equal(
    scene.tooltipElement.hidden,
    true,
    'forced expiry owns this tick through the real paint caller'
  )
})

test('existing forced helper retains its public state shape and expiry result', async () => {
  const { createTooltip, showObjectTooltip, stepTooltip } = await import('../app/tooltips.ts'),
    state = createTooltip()
  assert.deepEqual(Object.keys(state), [
    'target',
    'flags',
    'remaining',
    'text',
    'fixed',
    'draw',
    'hold',
    'scroll',
  ])
  showObjectTooltip(
    state,
    {
      id: 7,
      x: 0,
      z: 0,
      type: 2,
      model: 1,
      owner: 0,
      tutorial: 0,
      head: null,
    },
    1
  )
  assert.equal(stepTooltip(state, true, 24), true, 'native expiry is a handled visit')
  assert.equal(state.remaining, 0)
  assert.equal(state.text, '')
  assert.equal(stepTooltip(state, true, 24), false)
})

test('follower total refreshes under a stationary pointer and excludes the Shaman', async t => {
  const { scene, world, frame } = await callerFixture(t)
  const button = {
    getAttribute: name => (name === 'data-tooltip-hud' ? 'population' : null),
    closest: selector => (selector === '[data-tooltip-hud]' ? button : null),
  }
  document.elementFromPoint = () => button
  const people = world.units.filter(
    u => u.team === 'blue' && u.kind !== 'shaman' && !u.ghost && u.hp > 0
  )
  assert.ok(people.length)
  const { populationLimit } = await import('../app/world-state.ts')
  const limit = populationLimit(world, 'blue') - 1
  const expected = n =>
    `Total Followers (${n} of ${limit}): {}select one. Ctrl+{}select 5. Shift+{}select all.`
  frame()
  assert.equal(scene.tooltipElement.hidden, true)
  for (let i = 0; i < scene.tooltipController.session.threshold + 3; i++) frame()
  assert.equal(scene.tooltipCanvas.submissions.at(-1), expected(people.length))
  const owner = scene.tooltipController.key
  people[0].ghost = true
  frame(0)
  assert.equal(
    scene.tooltipElement.hidden,
    true,
    'hide stale count when the pointer sample refreshes'
  )
  assert.equal(scene.tooltipInput.hud.text, expected(people.length - 1))
  frame()
  assert.equal(scene.tooltipController.key, owner)
  assert.equal(scene.tooltipCanvas.submissions.at(-1), expected(people.length - 1))
  assert.equal(
    scene.tooltipElement.attributes['aria-label'],
    expected(people.length - 1).replaceAll('{}', 'Left-click ')
  )
})

test('Shaman hover follows availability under a stationary pointer without hiding mana help', async t => {
  const { scene, world, frame } = await callerFixture(t)
  const shaman = world.units.find(u => u.team === 'blue' && u.kind === 'shaman' && !u.ghost)
  const { hp } = shaman
  for (const control of ['shaman', 'shaman-health', 'mana']) {
    const meter = {
      getAttribute: name => (name === 'data-tooltip-hud' ? control : null),
      closest: selector => (selector === '[data-tooltip-hud]' ? meter : null),
    }
    document.elementFromPoint = () => meter
    for (let i = 0; i < scene.tooltipController.session.threshold + 4; i++) frame()
    assert.equal(scene.tooltipElement.hidden, false)
    for (const state of ['dead', 'ghost', 'restored', 'hidden', 'hidden', 'revealed']) {
      shaman.hp = state === 'dead' ? 0 : hp
      shaman.ghost = state === 'ghost'
      if (state === 'hidden') world.castingTribes[0].flags |= 0x80000
      else world.castingTribes[0].flags &= ~0x80000
      frame(0) // Refresh the pointer sample before the next controller visit.
      const silent = ['dead', 'ghost', 'hidden'].includes(state) && control !== 'mana'
      assert.equal(scene.tooltipInput.hud.text === '', silent, `${control} ${state}`)
      frame()
      if (control !== 'mana' && state === 'hidden') assert.equal(scene.tooltipController.dwell, 0)
      if (control !== 'mana' && state === 'revealed') {
        assert.equal(scene.tooltipController.dwell, 1)
        assert.equal(scene.tooltipElement.hidden, true)
        for (let i = 0; i < scene.tooltipController.session.threshold; i++) frame()
        assert.equal(scene.tooltipElement.hidden, true)
        frame()
      }
      assert.equal(scene.tooltipElement.hidden, silent, `${control} ${state}`)
    }
  }
})

test('HUD control changes hide retired text and restart dwell for each control', async t => {
  const { scene, frame } = await callerFixture(t)
  scene.world.unlockedGuardPost = true
  scene.navigationPointer = { x: 45, y: 98, buttons: 0 }
  let previous
  for (const [tab, text, label = text] of [
    ['spells', 'Spells Panel: Available spells.'],
    ['followers', 'Follower Panel: Shows your Followers and their tasks.'],
    ['nearby', 'Commandee Toggle: Toggle between on-screen or global Followers.'],
    ['shaman', 'Shaman: {}select. |}zoom.', 'Shaman: Left-click select. Right-click zoom.'],
    ['shaman-health', 'The health of the Shaman.'],
    ['mana', 'Spell Charge Rate: How efficiently your spells are charging with Mana. See the Encyclopaedia entry for more information.'],
    ...['Braves', 'Warriors', 'Firewarriors', 'Preachers', 'Spies'].map((name, i) => {
      const text = `${name}: {}select one. Ctrl+{}select 5. Shift+{}select all.`
      return [
        ['brave', 'warrior', 'firewarrior', 'preacher', 'spy'][i],
        text,
        text.replaceAll('{}', 'Left-click '),
      ]
    }),
    ['buildings', 'Buildings Panel: Available buildings.'],
    ['hut', 'Hut: {}select. |}zoom to Huts.', 'Hut: Left-click select. Right-click zoom to Huts.'],
    ['guardPost', 'Guard Post: {}select. |}zoom to Guard Posts.', 'Guard Post: Left-click select. Right-click zoom to Guard Posts.'],
  ]) {
    const button = {
      getAttribute: name => (name === 'data-tooltip-hud' ? tab : null),
      closest: selector => (selector === '[data-tooltip-hud]' ? button : null),
    }
    document.elementFromPoint = () => button
    frame(0)
    assert.equal(scene.tooltipElement.hidden, true, tab)
    frame()
    assert.equal(scene.tooltipController.category, 'hud', tab)
    assert.notEqual(scene.tooltipController.key, previous)
    previous = scene.tooltipController.key
    assert.equal(scene.tooltipElement.hidden, true, 'acquisition waits for dwell')
    for (let i = 0; i < scene.tooltipController.session.threshold + 3; i++) frame()
    assert.equal(scene.tooltipElement.hidden, false)
    assert.equal(scene.tooltipElement.attributes['aria-label'], label)
    assert.equal(scene.tooltipCanvas.submissions.at(-1), text)
  }
  document.elementFromPoint = () => null
  frame(0)
  assert.equal(scene.tooltipElement.hidden, true)
})

test('all twenty stocked controls request their native model text, including special rewards', async t => {
  const { scene, world, frame, tooltipApi } = await callerFixture(t)
  const { SPELLS } = await import('../app/world-rules.ts')
  // 0044b130 → 0055b5c0, by model 2 through 21 in check-native-hud-insert.py.
  const ids = [
    814, 815, 816, 817, 818, 819, 820, 821, 822, 823, 824, 825, 826, 827, 828, 829, 832, 830, 833,
    831,
  ]
  const nativeNames = { convertWild: 'Convert', erosion: 'Erode', angel: 'Angel Of Death' }
  scene.navigationPointer = { x: 45, y: 450, buttons: 0 }
  assert.equal(SPELLS.length, ids.length)
  for (const [i, id] of ids.entries()) {
    const spell = SPELLS.find(s => s.model === i + 2)
    const button = {
      getAttribute: name => (name === 'data-tooltip-hud' ? spell.id : null),
      closest: selector => (selector === '[data-tooltip-hud]' ? button : null),
    }
    document.elementFromPoint = () => button
    world.shots[spell.id] = 1
    frame(0)
    assert.equal(scene.tooltipInput.route, 'hud')
    assert.equal(scene.tooltipInput.hud.text, tooltipApi.tooltipPalette.strings[id], spell.id)
    assert.equal(
      scene.tooltipInput.hud.text,
      `${nativeNames[spell.id] ?? spell.name}: {}select. |}toggle on/off.`
    )
  }
})

test('stationary spell hover hides stale instructions as the last shot arrives or is spent', async t => {
  const { scene, world, frame } = await callerFixture(t)
  const button = {
    getAttribute: name => (name === 'data-tooltip-hud' ? 'lightning' : null),
    closest: selector => (selector === '[data-tooltip-hud]' ? button : null),
  }
  document.elementFromPoint = () => button
  scene.navigationPointer = { x: 45, y: 364, buttons: 0 }
  frame()
  for (let i = 0; i < scene.tooltipController.session.threshold + 3; i++) frame()
  const key = scene.tooltipController.key
  const unknown = 'This spell is not available yet.'
  const lightning = 'Lightning: {}select. |}toggle on/off.'
  assert.equal(scene.tooltipCanvas.submissions.at(-1), unknown)
  for (const [shots, expected] of [
    [1, lightning],
    [0, unknown],
  ]) {
    world.shots.lightning = shots
    frame(0)
    assert.equal(scene.tooltipElement.hidden, true)
    frame()
    assert.equal(scene.tooltipController.key, key)
    assert.equal(scene.tooltipElement.hidden, false)
    assert.equal(scene.tooltipCanvas.submissions.at(-1), expected)
  }
  const player = world.manaWorld.playerTribe
  const other = (player + 1) % 4
  world.manaTribes[player].spellOwner = other
  world.manaWorld.spells[other].available |= 1 << 3
  world.manaWorld.gameFlags |= 32
  frame(0)
  assert.equal(scene.tooltipInput.hud.text, lightning, 'disabled controls still have help')
  world.manaTribes[player].spellOwner = player
  frame(0)
  assert.equal(scene.tooltipInput.hud.text, unknown)
})

test('composed HUD history, forced overlap and catch-up retain real visit order', async t => {
  const { scene, world, hut, frame, tooltipApi } = await callerFixture(t)
  const hud = {
    getAttribute: () => 'blast',
    closest: selector => (selector === '[data-tooltip-hud]' ? hud : null),
  }
  document.elementFromPoint = () => hud
  scene.navigationPointer = { x: 40, y: 100, buttons: 0 }
  frame(0)
  frame()
  frame()
  const owner = scene.tooltipController,
    key = owner.key
  assert.equal(owner.category, 'hud')
  assert.equal(scene.tooltipElement.hidden, true, 'acquisition still requires dwell')
  assert.match(key, /^hud:/, 'use live control lifetime identity, never action14 as dwell key')
  const threshold = owner.session.threshold
  for (let i = 0; i < threshold + 3; i++) frame()
  assert.equal(owner.key, key)
  assert.equal(scene.tooltip.text, 'Blast: {}select. |}toggle on/off.')
  const element = scene.tooltipElement
  assert.equal(owner.output.kind, 'hud')
  assert.equal(element.hidden, false)
  assert.equal(element.attributes['aria-label'], 'Blast: Left-click select. Right-click toggle on/off.')
  assert.equal(scene.tooltipCanvas.submissions.at(-1), scene.tooltip.text)
  // 800×600, pointer (40,100). The content clamps to x=0, not to the world viewport.
  assert.deepEqual([element.style.left, element.style.top], ['-4px', '116px'])
  const dwell = owner.dwell
  document.elementFromPoint = () => null
  frame(0)
  assert.equal(element.hidden, true, 'leave hides the previous output before another visit')
  document.elementFromPoint = () => hud
  frame(0)
  assert.equal(element.hidden, false)
  assert.equal(owner.dwell, dwell)
  const replacement = { ...hud, closest: () => replacement }
  document.elementFromPoint = () => replacement
  frame(0)
  assert.equal(element.hidden, true, 'a remounted control cannot show retired output')
  document.elementFromPoint = () => hud
  frame(0)
  assert.equal(element.hidden, false)
  scene.acquireForcedTooltip(tooltipApi.worldTooltipObject(world, hut.id), threshold + 8)
  for (let i = 0; i < threshold + 3; i++) frame()
  assert.equal(scene.tooltip.remaining, 5)
  assert.equal(
    scene.tooltip.text,
    'Blast: {}select. |}toggle on/off.',
    'mature HUD writes the same forced text owner'
  )
  assert.equal(owner.output.kind, 'forced')
  assert.equal(owner.output.draw, 1)
  const visits = [],
    original = scene.updateTooltipController.bind(scene),
    before = owner.session.visits
  scene.updateTooltipController = now => {
    original(now)
    visits.push(structuredClone(owner.lastVisit))
  }
  frame(3 / 24)
  assert.equal(visits.length, 3)
  assert.deepEqual(
    visits.map(visit => visit.forced.remaining),
    [4, 3, 2]
  )
  assert.equal(
    new Set(visits.map(visit => visit.now)).size,
    1,
    'catch-up observes the actual RAF timestamp'
  )
  assert.equal(owner.session.visits - before, 3)
  frame(2 / 24)
  assert.equal(scene.tooltip.remaining, 0)
  assert.equal(owner.lastVisit.forced.handled, true)
  assert.equal(scene.tooltipElement.hidden, true)
  assert.equal(owner.category, 'none')
})

test('actual right-button callers retain down/up order and cancel skipped-frame input', async t => {
  const { scene, hut, frame, point, cameraOwns } = await callerFixture(t),
    { pointerDown, pointerUp } = await import('../app/scene-input-runtime.ts')
  const event = buttons => ({
    ...point,
    button: 2,
    buttons,
    pointerId: 3,
    currentTarget: scene.renderer.domElement,
  })
  const before = scene.objectPanels.buildingRecords.get(hut.id),
    panelFrame = scene.objectPanels.frame,
    randomState = scene.world.randomState,
    markers = scene.world.effects.filter(effect => effect.kind === 'orderMarker').length,
    sounds = []
  scene.onSound = cue => sounds.push(cue)
  pointerDown(scene, event(2))
  pointerUp(scene, event(0))
  frame(0)
  assert.deepEqual(
    scene.tooltipInspectionInputs.map(input => input.kind),
    ['down', 'up']
  )
  frame()
  assert.deepEqual(scene.tooltipController.lastVisit.inspection.slice(-2), [
    before ? 'explicit:reused' : 'explicit:created',
    'release',
  ])
  const record = scene.objectPanels.buildingRecords.get(hut.id)
  assert.ok(record)
  if (before) assert.equal(record, before)
  else assert.deepEqual(record, { phase: 0, remaining: 2, hold: 16, automatic: false })
  assert.equal(scene.objectPanels.buildingHeldPointer, null)
  assert.equal(
    scene.world.effects.filter(effect => effect.kind === 'orderMarker').length,
    markers + 1
  )
  assert.deepEqual(sounds, [0x6a], 'one admitted press emits feedback; release does not')
  assert.equal(scene.world.randomState, randomState, 'inspection feedback consumes no gameplay RNG')
  assert.equal(
    scene.objectPanels.frame,
    panelFrame,
    'Hut allocation never resets unrelated panel clock'
  )
  const owner = scene.tooltipController
  assert.equal(
    owner.dwell,
    owner.session.threshold + 1,
    'fresh creation accelerates shared dwell after ordinary acquisition'
  )
  const reservations = scene.world.secondaryEffects.reservations.filter(
    value => value === `building-panel:${hut.id}`
  )
  assert.equal(reservations.length, 1, 'retained record reserves once before DOM creation')
  pointerDown(scene, event(2))
  cameraOwns(true)
  frame()
  assert.deepEqual(scene.tooltipInspectionInputs, [])
  assert.equal(scene.objectPanels.buildingHeldPointer, null)
  cameraOwns(false)
  frame()
  assert.ok(
    !owner.lastVisit.inspection.some(result => result.startsWith('explicit:')),
    'old click cannot replay after skipped processing'
  )
})

test('retained pick geometry rechecks live object data before a due controller tick', async t => {
  const { scene, hut, frame } = await callerFixture(t)
  assert.equal(scene.tooltipInput.object.id, hut.id)
  const cell = scene.tooltipInput.cell
  hut.hp = 0 // Controlled invalidation between actual pointer publication and consumption.
  frame()
  assert.notEqual(scene.tooltipController.lastVisit.route, 'object')
  assert.equal(scene.tooltipController.lastVisit.firstDisplay, null)
  assert.equal(scene.tooltipElement.hidden, true)
  assert.ok(cell !== null, 'the valid cell survives loss of the sampled object')
  assert.equal(scene.objectPanels.buildingRecords.has(hut.id), false)
  scene.picking.pick = () => null
  const { browserPosition } = await import('../app/model.ts')
  scene.pick = () => browserPosition({ x: (cell & 255) << 8, y: cell & 0xff00 })
  scene.pointerState = '' // A new supplied terrain geometry publication.
  frame(0)
  assert.equal(scene.tooltipInput.cell, cell)
  const index = (cell >> 9) * 128 + ((cell & 255) >> 1)
  scene.world.land.flags[index] |= 0x400
  frame()
  assert.equal(scene.tooltipController.lastVisit.route, 'unmapped-cell')
  assert.ok(
    scene.tooltipController.unsupportedHistory.includes('unmapped-cell'),
    'current cell-name eligibility must qualify the consumed route'
  )
})

test('Hut record adapter preserves reuse, failure retirement, secondary capacity and transient restore', async t => {
  const { scene, world, hut, api } = await callerFixture(t),
    { allocateSecondaryEffect } = await import('../app/secondary-effects.ts'),
    { syncSecondaryReservations } = await import('../app/scene-secondary-effects.ts'),
    { ObjectPanels } = await import('../app/object-panels.ts'),
    { createTooltipController } = await import('../app/tooltip-controller.ts')
  const second = world.buildings.find(
    b => b.id !== hut.id && b.kind === 'hut' && b.team === 'blue' && b.progress >= 1
  )
  assert.ok(second)
  assert.equal(scene.objectPanels.inspectBuilding(hut.id, 'explicit', 5), 'explicit:created')
  const record = scene.objectPanels.buildingRecords.get(hut.id),
    owner = scene.tooltipController
  scene.objectPanels.stepBuildingInspections(false)
  assert.deepEqual(record, { phase: 0, remaining: 2, hold: 16, automatic: false })
  const snapshot = structuredClone(record),
    dwell = owner.dwell
  assert.equal(scene.objectPanels.inspectBuilding(hut.id, 'explicit', 5), 'explicit:reused')
  assert.equal(scene.objectPanels.buildingRecords.get(hut.id), record)
  assert.deepEqual(record, snapshot)
  assert.equal(owner.dwell, dwell)
  // Controlled occupancy of the same supported inventory: no invented World entities.
  for (let i = 0; i < 31; i++) scene.objectPanels.panels.set(100000 + i, {})
  assert.equal(scene.objectPanels.inspectBuilding(second.id, 'hover'), 'hover:rejected-capacity')
  assert.equal(record.hold, 0, 'same-class retirement precedes failed allocation')
  assert.equal(record.remaining, 0)
  assert.equal(owner.dwell, dwell, 'failure does not accelerate')
  scene.objectPanels.panels.clear()
  syncSecondaryReservations(scene)
  while (
    allocateSecondaryEffect(world.secondaryEffects, {
      kind: 'orderMarker',
      effect: 0,
      counter: 0,
    }) !== null
  ) {
    // Fill through the actual capacity adapter until it rejects allocation.
  }
  assert.equal(scene.objectPanels.inspectBuilding(second.id, 'hover'), 'hover:rejected-capacity')
  assert.equal(
    scene.objectPanels.inspectBuilding(hut.id, 'explicit', 5),
    'explicit:reused',
    'reuse succeeds at capacity'
  )
  const session = owner.session,
    checkpoint = structuredClone(world),
    restored = api.migrateCheckpoint(checkpoint)
  assert.deepEqual(
    restored.secondaryEffects.reservations,
    [],
    'load clears transient reservation adapter'
  )
  const next = {
    world: restored,
    tooltip: (await import('../app/tooltips.ts')).createTooltip(),
    tooltipSession: session,
    buildingPanels: new Map(),
    cursor: { visible: false },
  }
  next.tooltipController = createTooltipController(next.tooltip, session)
  next.objectPanels = new ObjectPanels(next)
  syncSecondaryReservations(next)
  assert.equal(next.tooltipController.session, session)
  assert.equal(next.tooltipController.session.threshold, owner.session.threshold)
  assert.equal(next.tooltipController.category, 'none')
  assert.equal(next.objectPanels.buildingRecords.size, 0)
  assert.deepEqual(next.world.secondaryEffects.reservations, [])
})

test('retained Hut controls remain usable while hovered or keyboard-focused', async t => {
  const { scene, hut, frame } = await callerFixture(t)
  scene.objectPanels.inspectBuilding(hut.id, 'hover')
  scene.objectPanels.releaseBuildingInspection()
  const record = scene.objectPanels.buildingRecords.get(hut.id)
  for (let i = 0; i < 4; i++) scene.objectPanels.stepBuildingInspections(false)
  assert.equal(record.phase, 1)
  let hovered = true,
    focused = false
  const panel = { hidden: false, matches: () => hovered, contains: () => focused, remove: nop }
  scene.buildingPanels.set(hut.id, panel)
  const before = structuredClone(record)
  scene.pointerScreen = null
  frame(0)
  for (let i = 0; i < 30; i++) frame()
  assert.equal(scene.objectPanels.buildingRecords.get(hut.id), record)
  assert.deepEqual(record, before)
  hovered = false
  focused = true
  for (let i = 0; i < 30; i++) frame()
  assert.equal(scene.objectPanels.buildingRecords.get(hut.id), record)
  focused = false
  for (let i = 0; i < 30; i++) frame()
  assert.equal(scene.objectPanels.buildingRecords.has(hut.id), false)
  assert.ok(!scene.world.secondaryEffects.reservations.includes(`building-panel:${hut.id}`))
})

test('shared object/cell helpers preserve flags and every existing named-class dispatch', async () => {
  await loadSceneFixture()
  const api = await import('../app/tooltip-controller.ts'),
    old = await import('../app/tooltips.ts')
  const state = old.createTooltip(),
    owner = api.createTooltipController(state, api.createTooltipSession())
  for (const [type, model, head] of [
    [2, 4, null],
    [2, 5, null],
    [5, 9, { type: 3, flags: 0 }],
    [4, 1, null],
  ]) {
    const object = { id: type * 100 + model, x: 0, z: 0, type, model, owner: 0, tutorial: 0, head },
      previous = old.createTooltip()
    old.showObjectTooltip(previous, object, 1)
    state.flags = 0x41
    api.visitObjectTooltip(owner, state, object)
    assert.equal(state.text, previous.text)
    assert.ok(state.text, `existing type${type}/model${model} keeps its name`)
    assert.equal(state.flags, 0x41, 'object acquisition preserves shared flags')
    for (let i = 0; i < owner.session.threshold + 15 && !state.draw; i++)
      api.visitObjectTooltip(owner, state, object)
    assert.equal(state.draw, 1)
    state.draw = 0
  }
  api.visitBlankCellTooltip(owner, state, 2)
  assert.equal(state.flags, 0x40, 'blank-cell acquisition clears only pending bit1')
})

test('a named non-Hut winner cannot allocate the Hut beneath its retained cell', async t => {
  const { scene, world, hut, frame } = await callerFixture(t)
  const shrine = world.shrines.find(head => head.kind !== 'vault')
  assert.ok(shrine)
  // Supply only the pick/terrain boundary; production publication, live naming,
  // shared visits and first-display dispatch still run through actual animate.
  scene.picking.pick = () => shrine.id
  scene.pointerState = '' // Publish the supplied new pick geometry.
  scene.pick = () => hut
  scene.acquireForcedTooltip(null, 0)
  frame(0)
  assert.equal(scene.tooltipInput.picked, shrine.id)
  assert.equal(scene.tooltipInput.inspectionTarget, null)
  const oldRecord = scene.objectPanels.buildingRecords.get(hut.id)
  frame()
  assert.match(scene.tooltip.text, /^Stone Head:/, 'the selected real head has a named acquisition')
  frame()
  const threshold = scene.tooltipController.session.threshold
  assert.ok(threshold >= 12, 'read T only after its actual lazy initializer ran')
  for (let i = 0; i < threshold + 15 && !scene.tooltip.draw; i++) frame()
  assert.equal(scene.tooltip.draw, 1)
  assert.match(scene.tooltip.text, /^Stone Head:/)
  assert.equal(scene.objectPanels.buildingRecords.get(hut.id), oldRecord)
  assert.deepEqual(scene.tooltipController.lastVisit.inspection, ['hover:rejected'])
})

test('pause, dialog, hidden and input-lock guards cancel pending and held browser inspection', async t => {
  const { scene, world, hut, frame, point } = await callerFixture(t),
    { pointerDown } = await import('../app/scene-input-runtime.ts')
  const event = {
    ...point,
    button: 2,
    buttons: 2,
    pointerId: 7,
    currentTarget: scene.renderer.domElement,
  }
  const query = document.querySelector
  for (const guard of ['pause', 'dialog', 'hidden', 'input']) {
    pointerDown(scene, event)
    assert.equal(scene.tooltipInspectionInputs.length, 1)
    if (guard === 'pause') world.paused = true
    if (guard === 'dialog') document.querySelector = () => ({})
    if (guard === 'hidden') document.hidden = true
    if (guard === 'input') world.inputMask = 64
    const before = {
      category: scene.tooltipController.category,
      dwell: scene.tooltipController.dwell,
    }
    frame(0)
    assert.deepEqual(scene.tooltipInspectionInputs, [], guard)
    assert.equal(scene.objectPanels.buildingHeldPointer, null, guard)
    assert.deepEqual(
      { category: scene.tooltipController.category, dwell: scene.tooltipController.dwell },
      before
    )
    world.paused = false
    world.inputMask = 0
    document.hidden = false
    document.querySelector = query
    frame()
    assert.ok(
      !scene.tooltipController.lastVisit.inspection.some(result => result.startsWith('explicit:')),
      guard
    )
  }
  pointerDown(scene, event)
  frame()
  assert.equal(scene.objectPanels.buildingHeldPointer, 7)
  const record = scene.objectPanels.buildingRecords.get(hut.id)
  world.paused = true
  frame(0)
  assert.equal(scene.objectPanels.buildingHeldPointer, null)
  assert.equal(
    scene.objectPanels.buildingRecords.get(hut.id),
    record,
    'guard cancellation retains the record'
  )
})

test('actual pointer publication retains the existing world geometry cache and refreshes DOM ownership', async t => {
  const { scene, frame, point } = await callerFixture(t),
    { pointerMove } = await import('../app/scene-input-runtime.ts')
  let picks = 0
  const original = scene.picking.pick.bind(scene.picking)
  scene.picking.pick = event => {
    picks++
    return original(event)
  }
  frame(0)
  frame(0)
  assert.equal(picks, 0, 'stable world frames reuse the existing pointer/view geometry key')
  pointerMove(scene, { ...point, clientX: point.clientX + 1, buttons: 0 })
  frame(0)
  assert.ok(picks > 0, 'a changed pointer key publishes actual geometry again')
  const count = picks,
    hud = {
      getAttribute: () => 'blast',
      closest: selector => (selector === '[data-tooltip-hud]' ? hud : null),
    }
  document.elementFromPoint = () => hud
  frame(0)
  assert.equal(scene.tooltipInput.route, 'hud')
  assert.equal(picks, count, 'DOM ownership refreshes without a world re-pick')
  document.elementFromPoint = () => null
  frame(0)
  assert.ok(picks > count, 'HUD-to-world entry republishes geometry even with the same key')
})

test('ordinary Hut tooltip yields to a newly intercepting panel before the next visit', async t => {
  const { scene, world, hut, frame } = await callerFixture(t)
  for (let visits = 0; visits < 35 && scene.tooltipElement.hidden; visits++) frame()
  assert.equal(scene.tooltipElement.hidden, false, 'real picker and dwell show the authored Hut')
  const { session, dwell } = scene.tooltipController,
    visits = session.visits,
    previousHit = document.elementFromPoint
  const panel = {
    closest: selector => (selector === '.training-panel,.person-panel' ? panel : null),
  }
  document.elementFromPoint = () => panel
  t.after(() => {
    if (typeof document !== 'undefined') document.elementFromPoint = previousHit
  })
  frame(0)
  assert.equal(scene.tooltipInput.route, 'unmapped-panel', 'same pointer is now over another surface')
  assert.equal(session.visits, visits, 'a repaint may not add a controller visit')
  assert.equal(scene.tooltipController.dwell, dwell, 'presentation does not consume retained dwell')
  assert.equal(scene.tooltipElement.hidden, true, 'old world tooltip must not paint over the panel')
  document.elementFromPoint = previousHit
  frame(0)
  assert.equal(scene.tooltipInput.picked, hut.id)
  assert.equal(scene.tooltipElement.hidden, false, 'same object can paint again without a made-up dwell')
  const other = world.buildings.find(building => building.id !== hut.id && building.hp > 0)
  assert.ok(other)
  const pick = scene.picking.pick.bind(scene.picking)
  scene.picking.pick = () => other.id
  scene.pointerState = '' // Refresh only the supplied hit; keep the controller untouched.
  frame(0)
  assert.equal(scene.tooltipInput.route, 'world')
  assert.equal(scene.tooltipInput.picked, other.id)
  assert.equal(session.visits, visits)
  assert.equal(scene.tooltipElement.hidden, true, 'a different world target cannot draw the old name')
  scene.picking.pick = pick
})

test('right release resets hover on placement cancellation only, before notification', async t => {
  const { scene, world, hut, frame, point } = await callerFixture(t)
  const { pointerDown, pointerUp } = await import('../app/scene-input-runtime.ts')
  const owner = scene.tooltipController
  for (let i = 0; i < owner.session.threshold + 2; i++) frame()
  assert.equal(owner.key, hut.id)
  assert.equal(scene.tooltip.draw, 1)
  const event = {
    ...point,
    pointerId: 4,
    button: 2,
    buttons: 2,
    currentTarget: scene.renderer.domElement,
  }
  const up = { ...event, buttons: 0 }
  const read = () => [world.mode, owner.category, owner.key, owner.dwell, scene.tooltip.text]
  const notifications = []
  scene.onChange = () => notifications.push(read())
  world.mode = 'hut'
  const before = read()
  pointerDown(scene, event)
  pointerUp(scene, { ...up, pointerId: 5 })
  assert.equal(scene.pointerGesture.pointerId, 4)
  assert.deepEqual(read(), before)
  world.inputMask = 1
  pointerUp(scene, up)
  assert.deepEqual(read(), before)
  assert.deepEqual(notifications, [])
  world.inputMask = 0
  for (const mode of [null, 'blast']) {
    world.mode = mode
    pointerDown(scene, event)
    pointerUp(scene, up)
    assert.deepEqual(notifications.splice(0), [[null, ...before.slice(1)]])
  }
  world.mode = 'hut'
  pointerDown(scene, event)
  const { draw, hold, scroll } = scene.tooltip
  const { output, session, owners } = structuredClone(owner)
  Object.assign(scene.tooltip, { flags: 77, target: 45, remaining: 30, fixed: 1 })
  pointerUp(scene, up)
  assert.deepEqual(notifications, [[null, 'none', null, 0, '']])
  assert.deepEqual(scene.tooltip, {
    draw,
    hold,
    scroll,
    flags: 0,
    target: 0,
    remaining: 0,
    fixed: 0,
    text: '',
  })
  assert.deepEqual(owner.output, output)
  assert.deepEqual(owner.session, session)
  assert.deepEqual(owner.owners, owners)
  frame()
  assert.equal(owner.key, hut.id)
  assert.equal(owner.dwell, 0)
  assert.equal(scene.tooltipElement.hidden, true)
})

test('camera drags and held chords preserve the current tooltip timer', async t => {
  const { scene, world, frame, point } = await callerFixture(t)
  const { pointerDown, pointerUp } = await import('../app/scene-input-runtime.ts')
  frame()
  frame()
  const owner = scene.tooltipController
  const read = () => [owner.category, owner.key, owner.dwell, scene.tooltip.text]
  const before = read()
  assert.equal(before[0], 'object')
  assert.ok(owner.dwell > 0)
  const down = {
    ...point,
    pointerId: 4,
    button: 2,
    buttons: 2,
    currentTarget: scene.renderer.domElement,
  }
  for (const [moved, buttons, dx] of [
    [false, 0, 8],
    [true, 0, 0],
    [false, 1, 0],
  ]) {
    world.mode = 'guardPost'
    pointerDown(scene, down)
    scene.pointerGesture.moved = moved // A drag may return to its starting point.
    pointerUp(scene, { ...down, buttons, clientX: down.clientX + dx })
    assert.deepEqual(read(), before)
  }
  world.mode = 'guardPost'
  pointerDown(scene, down)
  pointerUp(scene, { ...down, buttons: 0, shiftKey: true })
  assert.equal(world.mode, null)
  assert.deepEqual(read(), ['none', null, 0, ''])
})
