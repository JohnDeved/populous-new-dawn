// Canonical authored Mission10: Boat -> root71 worship -> linked72 -> checkpoint.
// Accepted100df23 production/assets remain untouched; stop on the first fault.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { bindGame, openGame } from './browser-game.mjs'
import { timberBrowserOptions } from './browser-timber.mjs'

assert.ok(process.env.PND_QUEUE_JOB_ID && process.env.PND_QUEUE_OUTPUT, 'Use the supervised queue')
assert.equal(process.argv.length, 2, 'Canonical acceptance has no static-only or bypass mode')
const output = join(process.env.PND_QUEUE_OUTPUT, 'static149')
mkdirSync(output, { recursive: false })
const report = {
  jobId: process.env.PND_QUEUE_JOB_ID,
  mission: 10,
  status: 'RUNNING',
  currentStage: 'open-Mission10',
  stages: [],
  actions: [],
  progress: [],
  invariance: [],
  errors: [],
  limits: [
    'Real mission, HUD selection, Boat/terrain/head pointer orders and checkpoint controls.',
    'Only camera focus, test-owned RAF and ordinary tick(world,1/12) acceleration are supplied.',
    'Read-only comparison clones never replace or inject live actors, terrain, work, RNG or rewards.',
    'Checkpoint row readback and same-document Load; no fresh-document restore claim.',
    'Root-static evidence retained; no animation cadence or performance claim.',
    'First-fault stop; no static-only substitute for ordinary worship and linked-Totem acceptance.',
  ],
}
const save = () =>
  writeFileSync(join(output, 'evidence.json'), JSON.stringify(report, null, 2) + '\n')
const hash = value => createHash('sha256').update(value).digest('hex')
let browser,
  page,
  boatId,
  partyIds = []
const deadline = setTimeout(
  () => void browser?.close(),
  Math.max(1, Date.parse(process.env.PND_QUEUE_DEADLINE) - Date.now() - 20000)
)
process.once('SIGTERM', () => void browser?.close())

async function hold() {
  await page.evaluate(() => {
    if (!window.__static149Raf) {
      const request = window.requestAnimationFrame.bind(window)
      window.__static149Raf = { held: true }
      window.requestAnimationFrame = callback =>
        window.__static149Raf.held ? 0 : request(callback)
    }
    const scene = window.testScene
    cancelAnimationFrame(scene.frame)
    scene.frame = 0
    scene.previous = null
  })
}
async function render() {
  await page.evaluate(() => {
    const scene = window.testScene
    if (!window.__static149Raf.held || scene.frame) throw new Error('Checker does not own RAF')
    const now = performance.now()
    scene.previous = now
    scene.animate(now)
    cancelAnimationFrame(scene.frame)
    scene.frame = 0
    scene.previous = null
  })
}
async function installSnapshots() {
  await page.evaluate(async () => {
    globalThis.totemRoute = await import('/scripts/browser-stone-head-149.mjs')
    window.__totemDigest = async text =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
      )
        .map(value => value.toString(16).padStart(2, '0'))
        .join('')
    window.__totemSerialize = value =>
      JSON.stringify(value, (_key, item) => {
        if (item instanceof Map) return { type: 'Map', entries: [...item] }
        if (item instanceof Set) return { type: 'Set', entries: [...item] }
        if (ArrayBuffer.isView(item))
          return {
            type: item.constructor.name,
            bytes: Array.from(new Uint8Array(item.buffer, item.byteOffset, item.byteLength)),
          }
        if (item instanceof ArrayBuffer)
          return { type: 'ArrayBuffer', bytes: Array.from(new Uint8Array(item)) }
        if (typeof item === 'number' && !Number.isFinite(item))
          return { type: 'number', value: String(item) }
        return item === undefined ? { type: 'undefined' } : item
      })
    window.__totemContinuity = w => {
      // Units include the numbered groups and previous-order selection snapshot.
      // Compare both the store's exact reconstruction and the player-facing resume.
      const keys = [
        'turn',
        'time',
        'pendingTime',
        'randomState',
        'cosmeticRandom',
        'nextId',
        'effectCounter',
        'status',
        'outcome',
        'paused',
        'worshipAcquisition',
        'selected',
        'units',
        'vehicles',
        'buildings',
        'shrines',
        'gifts',
        'giftCounts',
        'shots',
        'effects',
        'projectiles',
        'manaWorld',
        'manaTribes',
        'castingTribes',
        'spellCasts',
        'killCredits',
        'campaignTimer',
        'ai',
        'campaignAIs',
        'buildingOrders',
        'motionRoutes',
        'objectCells',
        'indexedSearch',
        'stats',
        'respawns',
        'respawnPoints',
      ]
      return window.__totemSerialize(Object.fromEntries(keys.map(key => [key, w[key]])))
    }
  })
}
async function state() {
  return page.evaluate(
    async ({ boatId, partyIds }) => {
      const w = window.testScene.world,
        { currentPersonOrder } = await import('/app/person-orders.ts'),
        { vehicleReady } = await import('/app/vehicle-routing.ts'),
        boat =
          w.vehicles.find(v => v.id === boatId) ??
          w.vehicles.find(v => v.model === 1 && v.team === 'blue'),
        cell = boat && ((boat.y & 65535) >>> 9) * 128 + ((boat.x & 65535) >>> 9)
      return {
        turn: w.turn,
        level: w.outcome.level,
        status: w.status,
        inputMask: w.inputMask,
        paused: w.paused,
        selected: [...w.selected],
        message: w.message,
        lastOrderTurn: w.lastOrderTurn,
        randomState: w.randomState,
        cosmeticRandom: structuredClone(w.cosmeticRandom),
        root: structuredClone(w.shrines.find(s => s.id === 71)),
        linked: structuredClone(w.shrines.find(s => s.id === 72)),
        boat: boat && {
          ...structuredClone(boat),
          ready: vehicleReady(w.land, boat),
          cell,
          category: w.land.categories[cell],
          cellFlags: w.land.flags[cell],
        },
        units: w.units
          .filter(u => partyIds.includes(u.id) || w.selected.includes(u.id))
          .map(u => ({
            id: u.id,
            kind: u.kind,
            team: u.team,
            hp: u.hp,
            x: u.x,
            z: u.z,
            inside: u.inside,
            work: u.work,
            state: u.native?.state,
            command: u.native?.commandStatus,
            vehicle: u.native?.vehicle,
            order: u.native && structuredClone(currentPersonOrder(w.buildingOrders, u.native)),
            path: u.path,
          })),
        rewards: {
          shots: { ...w.shots },
          giftCounts: { ...w.giftCounts },
          gifts: structuredClone(w.gifts),
          earthquakes: w.effects.filter(e => e.earthquake).map(e => ({ id: e.id, x: e.x, z: e.z })),
        },
      }
    },
    { boatId, partyIds }
  )
}
async function stage(label, action) {
  report.currentStage = label
  save()
  const value = await action()
  report.actions.push({ label, passed: true, value })
  save()
  return value
}

// Compare the complete live world before/after the actual shrine-frame consumer.
// No gameplay keys, work fields, RNG or reward fields are omitted from this proof.
async function presentationInvariant(label) {
  const result = await page.evaluate(async () => {
    const scene = window.testScene,
      w = scene.world,
      serialize = window.__totemSerialize,
      { updateShrinesFrame } = await import('/app/scene-entities.ts'),
      { stoneHead149Model } = await import('/app/stone-head-149-model.ts'),
      before = serialize(w),
      beforeClock = serialize(scene.gameClock),
      geometry = [...scene.shrineMeshes].map(([id, entry]) => [
        id,
        entry.g.children[0].geometry.uuid,
        entry.g.children[0].geometry.getAttribute('position').version,
      ])
    for (let frame = 0; frame < 8; frame++) {
      for (const shrine of w.shrines) stoneHead149Model(shrine, 10)
      updateShrinesFrame(scene)
      scene.renderer.render(scene.scene, scene.camera)
    }
    const afterGeometry = [...scene.shrineMeshes].map(([id, entry]) => [
      id,
      entry.g.children[0].geometry.uuid,
      entry.g.children[0].geometry.getAttribute('position').version,
    ])
    return {
      beforeSha256: await window.__totemDigest(before),
      afterSha256: await window.__totemDigest(serialize(w)),
      clockUnchanged: beforeClock === serialize(scene.gameClock),
      geometryUnchanged: serialize(geometry) === serialize(afterGeometry),
      turn: w.turn,
      randomState: w.randomState,
    }
  })
  const evidence = {
    label,
    turn: result.turn,
    randomState: result.randomState,
    beforeSha256: result.beforeSha256,
    afterSha256: result.afterSha256,
    clockUnchanged: result.clockUnchanged,
    geometryUnchanged: result.geometryUnchanged,
  }
  report.invariance.push(evidence)
  save()
  assert.equal(
    evidence.afterSha256,
    evidence.beforeSha256,
    'Presentation changed live gameplay/work/RNG/reward state'
  )
  assert.equal(evidence.clockUnchanged, true)
  assert.equal(evidence.geometryUnchanged, true)
  return evidence
}

async function continuity() {
  return hash(await page.evaluate(() => window.__totemContinuity(window.testScene.world)))
}

// Load Game restores GameStore's session clone. Read the browser's committed row
// separately so a storage acknowledgement cannot substitute for payload evidence.
async function persistedCheckpoint() {
  return page.evaluate(async () => {
    const { CHECKPOINT_VERSION } = await import('/app/checkpoint-format.ts')
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('populous-new-dawn')
      request.onupgradeneeded = () => request.transaction.abort()
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result)
    })
    try {
      if (database.version !== 1) throw new Error('Unexpected checkpoint database version')
      const row = await new Promise((resolve, reject) => {
        const transaction = database.transaction('checkpoints', 'readonly'),
          request = transaction.objectStore('checkpoints').get('latest')
        transaction.onabort = () =>
          reject(transaction.error ?? new Error('Checkpoint read aborted'))
        transaction.oncomplete = () => resolve(request.result)
      })
      if (
        row?.version !== CHECKPOINT_VERSION ||
        row.world?.capacityPolicy?.version !== 1 ||
        row.world.capacityPolicy.mode !== 'scalable'
      )
        throw new Error('Missing current persisted Mission10 checkpoint envelope')
      return {
        version: row.version,
        sha256: await window.__totemDigest(window.__totemContinuity(row.world)),
      }
    } finally {
      database.close()
    }
  })
}
async function checkpoint(name, heading, label, expectedSelection) {
  await render()
  const before = await continuity(),
    beforeState = await state()
  assert.deepEqual(
    beforeState.selected,
    expectedSelection,
    'Unexpected party selection before Save'
  )
  const expectedResumeSha256 = await page.evaluate(async () => {
    const expected = globalThis.totemRoute.expectedResume(globalThis.testScene.world)
    return globalThis.__totemDigest(globalThis.__totemContinuity(expected))
  })
  const previousWorld = await page.evaluateHandle(() => window.testStore.getWorld())
  let persisted, observer, publications
  try {
    const menu = page.getByRole('dialog', { name: 'Game menu', exact: true }),
      savePanel = menu.getByRole('region', { name: 'Save Game', exact: true }),
      saveCommitted = savePanel.getByRole('status').filter({
        has: page.getByText('Checkpoint saved in this browser.', { exact: true }),
      })
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await menu.getByRole('button', { name: 'Save Game', exact: true }).click()
    await savePanel.getByRole('button', { name: 'Save checkpoint', exact: true }).waitFor()
    assert.equal(await saveCommitted.count(), 0, 'Save panel unexpectedly retained an old receipt')
    await savePanel.getByRole('button', { name: 'Save checkpoint', exact: true }).click()
    await saveCommitted.waitFor()
    persisted = await persistedCheckpoint()
    report.actions.push({
      label: label + '-persisted-readback',
      beforeSha256: before,
      ...persisted,
    })
    save()
    assert.equal(
      persisted.sha256,
      before,
      'Persisted checkpoint differs from current route progress'
    )
    await menu.getByRole('button', { name: 'Back', exact: true }).click()
    await menu.getByRole('button', { name: 'Load Game', exact: true }).click()
    observer = await page.evaluateHandle(() =>
      globalThis.totemRoute.watchLoad(globalThis.testStore, globalThis.__totemContinuity)
    )
    await menu
      .getByRole('region', { name: 'Load Game', exact: true })
      .getByRole('button', { name: 'Load checkpoint', exact: true })
      .click()
    await page.waitForFunction(prior => window.testStore.getWorld() !== prior, previousWorld)
    await bindGame(page)
    await page.evaluate(prior => {
      const world = window.testStore.getWorld()
      if (world === prior || window.testScene.world !== world)
        throw new Error('Load did not bind a distinct restored World')
    }, previousWorld)
    publications = await observer.evaluate(async watch => {
      if (!watch.isCurrent()) throw new Error('Load published a different World')
      return Promise.all(
        watch.publications.map(async ({ serialized, ...entry }) => ({
          ...entry,
          sha256: await globalThis.__totemDigest(serialized),
        }))
      )
    })
  } finally {
    if (observer) {
      await observer.evaluate(watch => watch.stop())
      await observer.dispose()
    }
    await previousWorld.dispose()
  }
  await hold()
  const resume = page.getByRole('button', { name: 'Continue Game', exact: false })
  if (await resume.isVisible()) await resume.click()
  await render()
  const after = await continuity(),
    afterState = await state()
  report.actions.push({
    label,
    beforeSha256: before,
    afterSha256: after,
    expectedResumeSha256,
    publications,
    saveCommitted: true,
    persisted,
    distinctRestoredWorld: true,
    before: beforeState,
    after: afterState,
  })
  save()
  const common = { sameWorld: true, turn: beforeState.turn, paused: false }
  assert.deepEqual(
    publications,
    [
      { ...common, selected: beforeState.selected, sha256: before },
      { ...common, selected: [], sha256: expectedResumeSha256 },
    ],
    'Expected exact restoration before the player-facing resume'
  )
  assert.equal(
    after,
    expectedResumeSha256,
    'Checkpoint changed actors/orders, work, RNG, rewards or campaign progress'
  )
  await inspect(name, heading, label + '-restored')
  await presentationInvariant(label + '-presentation')
}

// Only ordinary ticks advance the live world. Each batch is compared with a
// read-only clone receiving the same ticks without the model149 selector calls.
async function until(condition, limit, label, target) {
  let total = 0
  const departed = []
  while (total < limit) {
    const result = await page.evaluate(
      async ({ kind, count, boatId, partyIds, goal }) => {
        const w = window.testScene.world,
          { tick } = await import('/app/model.ts'),
          { stoneHead149Model } = await import('/app/stone-head-149-model.ts'),
          serialize = window.__totemSerialize,
          control = structuredClone(w),
          root = w.shrines.find(s => s.id === 71),
          boat = w.vehicles.find(v => v.id === boatId)
        if (!window.__static149Raf.held || window.testScene.frame || w.paused)
          throw new Error('Normal ticks require unpaused owned RAF')
        const people = () =>
          partyIds.map(id => w.units.find(u => u.id === id && u.hp > 0 && u.team === 'blue'))
        const route = globalThis.totemRoute,
          island = globalThis.totemIsland
        const aboard = () =>
          people().every(u => u && u.native?.vehicle === boatId && boat.passengers.includes(u.id))
        const ready = () => {
          if (kind === 'embark') return w.turn === goal
          if (kind === 'boarded') return aboard()
          // Turn inland within one map-cell diagonal of the actual open-water order.
          if (kind === 'offshore') return aboard() && route.nearOrder(boat, goal)
          if (kind === 'landed')
            return (
              route.landed(island, boat, people()) &&
              !w.units.some(u => u.hp > 0 && u.team === 'green' && route.onIsland(island, u))
            )
          if (kind === 'working') return root.work > 0 && root.followers >= 2 && root.uses === 0
          if (kind === 'reward') return root.uses === 1 && w.shrines.some(s => s.id === 72)
          throw new Error('Unknown normal-route condition')
        }
        const departures = []
        const snapshot = () => route.boatSnapshot(w, island, boat, people())
        let ticks = 0
        while (!ready() && ticks < count && w.status === 'playing' && people().every(Boolean)) {
          tick(control, 1 / 12)
          for (const shrine of w.shrines) stoneHead149Model(shrine, 10)
          const before = kind === 'landed' ? snapshot() : null
          tick(w, 1 / 12)
          if (before && before.count !== boat.passengerCount) {
            const after = snapshot()
            departures.push({ before, after, ids: route.departingCrew(before, after) })
          }
          ticks++
        }
        const live = serialize(w),
          expected = serialize(control)
        return {
          ready: ready(),
          departures,
          ticks,
          equivalent: live === expected,
          liveSha256: await window.__totemDigest(live),
          controlSha256: await window.__totemDigest(expected),
          changedFields:
            live === expected
              ? []
              : Object.keys(w).filter(key => serialize(w[key]) !== serialize(control[key])),
          alive: people().every(Boolean),
          turn: w.turn,
          status: w.status,
          work: root.work,
          followers: root.followers,
          uses: root.uses,
          forced: root.forced,
          randomState: w.randomState,
        }
      },
      { kind: condition, count: Math.min(32, limit - total), boatId, partyIds, goal: target }
    )
    total += result.ticks
    report.progress.push({ label, total, ...result })
    save()
    assert.equal(
      result.equivalent,
      true,
      'Normal simulation diverged with presentation lookup: ' + result.changedFields
    )
    assert.equal(result.forced, false)
    assert.equal(result.status, 'playing', 'Mission ended during ' + label)
    assert.equal(result.alive, true, 'An authored route follower was lost during ' + label)
    await page.evaluate(() => window.testStore.update())
    await render()
    for (const departure of result.departures) departed.push(...departure.ids)
    if (result.ready) {
      if (condition === 'landed')
        assert.deepEqual(
          departed.toSorted((a, b) => a - b),
          partyIds.toSorted((a, b) => a - b)
        )
      return state()
    }
    if (!result.ticks) break
  }
  throw new Error('NORMAL_ROUTE_TIMEOUT: ' + label + ' after ' + total + ' turns')
}

async function pointerEvidence(point) {
  return page.evaluate(async point => {
    const scene = window.testScene,
      e = { clientX: point.x, clientY: point.y },
      object = scene.pickWorldObject(e),
      person = scene.pickUnit(e),
      { liveCommandContext } = await import('/app/live-command.ts'),
      context = object && liveCommandContext(scene.world, object)
    return {
      canvas: document.elementFromPoint(point.x, point.y) === scene.renderer.domElement,
      person: person?.id ?? null,
      object: object?.id ?? null,
      context: context && {
        enabled: context.enabled,
        model: context.model,
        vehicle: context.vehicle?.id,
        shrine: context.shrine?.id,
      },
    }
  }, point)
}

async function selectWarriors() {
  await page
    .getByRole('button', { name: 'Select warrior', exact: true })
    .click({ modifiers: ['Control'] })
}

async function boatPoint() {
  await page.evaluate(async boatId => {
    const scene = window.testScene,
      boat = scene.world.vehicles.find(v => v.id === boatId),
      { browserPosition } = await import('/app/model.ts')
    scene.focus(browserPosition(boat))
  }, boatId)
  await render()
  return page.evaluate(boatId => {
    const scene = window.testScene,
      mesh = scene.vehicleMeshes.get(boatId),
      rect = scene.container.getBoundingClientRect()
    if (!mesh?.visible) throw new Error('Authored Boat is not rendered')
    const projected = scene.view.screen(mesh.position, scene.camera),
      x = rect.left + ((projected.x + 1) * rect.width) / 2,
      y = rect.top + ((1 - projected.y) * rect.height) / 2
    for (let dy = -100; dy <= 40; dy += 2)
      for (let dx = -50; dx <= 50; dx += 2) {
        const event = { clientX: x + dx, clientY: y + dy }
        if (
          document.elementFromPoint(event.clientX, event.clientY) === scene.renderer.domElement &&
          !scene.pickUnit(event) &&
          scene.pickWorldObject(event)?.id === boatId
        )
          return { x: event.clientX, y: event.clientY }
      }
    throw new Error('No unoccluded authored Boat pointer hit')
  }, boatId)
}
async function ferryPoint(atSea) {
  const candidates = await page.evaluate(
    ({ boatId, offshore }) => {
      const w = window.testScene.world,
        root = w.shrines.find(s => s.id === 71),
        boat = w.vehicles.find(v => v.id === boatId)
      // Approach the east side by sea. A direct inland order from the starting
      // coast brings the party into combat before it can regroup.
      if (offshore) return [{ target: { x: root.x + 10, z: root.z - 6 } }]
      const island = globalThis.totemRoute.rootIsland(w, boat, root)
      globalThis.totemIsland = island
      return island.candidates.slice(0, 24)
    },
    { boatId, offshore: atSea }
  )
  if (!atSea) {
    report.actions.push({ label: 'source-derived-root-island-landings', candidates })
    save()
    assert.ok(candidates.length, 'No legal Boat landing adjoining the root Totem island')
  }
  for (const destination of candidates) {
    await page.evaluate(target => window.testScene.focus(target), destination.target)
    await render()
    const point = await page.evaluate(
      async ({ candidate, boatId, offshore }) => {
        const scene = window.testScene,
          w = scene.world,
          boat = w.vehicles.find(v => v.id === boatId),
          { nativePosition, supportsFollower } = await import('/app/model.ts'),
          route = globalThis.totemRoute,
          rect = scene.container.getBoundingClientRect()
        for (const radius of [0, 0.25, 0.5, 0.75])
          for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
            const target = {
                x: candidate.target.x + Math.cos(angle) * radius,
                z: candidate.target.z + Math.sin(angle) * radius,
              },
              projected = scene.screen(target),
              event = {
                clientX: Math.round(rect.left + ((projected.x + 1) * rect.width) / 2),
                clientY: Math.round(rect.top + ((1 - projected.y) * rect.height) / 2),
              }
            if (
              document.elementFromPoint(event.clientX, event.clientY) !==
                scene.renderer.domElement ||
              scene.pickUnit(event) ||
              scene.pickWorldObject(event)
            )
              continue
            const picked = scene.pick(event)
            if (!picked || Math.hypot(picked.x - target.x, picked.z - target.z) > 1) continue
            const n = nativePosition(w, picked),
              cell = route.cellIndex(n)
            if (
              offshore
                ? route.openWater(w, boat, n)
                : cell === candidate.cell &&
                  globalThis.totemIsland.ground[cell] &&
                  globalThis.totemIsland.shore.get(candidate.coast) === cell &&
                  supportsFollower(w, picked)
            )
              return {
                x: event.clientX,
                y: event.clientY,
                point: { x: picked.x, z: picked.z },
                native: n,
                cell,
              }
          }
        return null
      },
      { candidate: destination, boatId, offshore: atSea }
    )
    if (point) return point
  }
  throw new Error(
    atSea
      ? 'No unoccluded open-water hit'
      : 'No unoccluded legal landing pointer hit on the root island'
  )
}

async function ferryOrder(offshore) {
  const point = await ferryPoint(offshore),
    before = await state()
  assert.ok(partyIds.every(id => before.boat.passengers.includes(id)))
  assert.equal(before.boat.passengerCount, partyIds.length)
  await page.evaluate(async () => {
    const scene = window.testScene,
      { nativePosition } = await import('/app/model.ts')
    globalThis.totemHits = []
    for (const type of ['pointerdown', 'pointerup']) {
      document.addEventListener(
        type,
        event => {
          const picked = scene.pick(event)
          globalThis.totemHits.push({
            type,
            canvas: event.target === scene.renderer.domElement,
            cell: picked && globalThis.totemRoute.cellIndex(nativePosition(scene.world, picked)),
          })
        },
        { capture: true, once: true }
      )
    }
  })
  await page.mouse.click(point.x, point.y)
  const after = await state(),
    driver = after.units.find(u => u.id === before.boat.passengers[0]),
    hits = await page.evaluate(() => globalThis.totemHits)
  report.actions.push({
    label: offshore ? 'actual-offshore-click' : 'actual-Boat-landing-click',
    point,
    hits,
    before,
    after,
  })
  save()
  assert.deepEqual(
    hits,
    ['pointerdown', 'pointerup'].map(type => ({ type, canvas: true, cell: point.cell }))
  )
  assert.equal(after.turn, before.turn)
  assert.equal(driver?.order?.model, 3, 'NORMAL_FERRY_DISPATCH_REJECTED: ' + after.message)
  assert.equal(driver.command, 3)
  assert.equal(
    ((driver.order.b & 65535) >>> 9) * 128 + ((driver.order.a & 65535) >>> 9),
    point.cell
  )
  return { turn: before.turn, order: driver.order }
}

async function inspect(name, heading, label) {
  await page.evaluate(name => {
    const scene = window.testScene,
      head = scene.world.shrines.find(head => head.name === name)
    if (!head) throw new Error('Missing authored head: ' + name)
    scene.focus(head)
  }, name)
  await render()
  const evidence = await page.evaluate(async name => {
    const scene = window.testScene,
      head = scene.world.shrines.find(head => head.name === name),
      root = scene.shrineMeshes.get(head.id).g,
      mesh = root.children[0],
      { nativeModels } = await import('/app/scene-assets.ts'),
      { modelStage, modelDepthBias, modelTextureModes } = await import('/app/model-faces.ts'),
      stage = modelStage(nativeModels[149], 4),
      attr = key => Array.from(mesh.geometry.getAttribute(key).array),
      exact = (actual, expected) =>
        JSON.stringify(actual) === JSON.stringify(Array.from(new Float32Array(expected))),
      renderer = scene.renderer,
      gl = renderer.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info'),
      length = gl.drawingBufferWidth * gl.drawingBufferHeight * 4,
      before = new Uint8Array(length),
      after = new Uint8Array(length)
    renderer.render(scene.scene, scene.camera)
    gl.readPixels(
      0,
      0,
      gl.drawingBufferWidth,
      gl.drawingBufferHeight,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      before
    )
    const visible = root.visible
    root.visible = false
    renderer.render(scene.scene, scene.camera)
    gl.readPixels(
      0,
      0,
      gl.drawingBufferWidth,
      gl.drawingBufferHeight,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      after
    )
    root.visible = visible
    renderer.render(scene.scene, scene.camera)
    let pixels = 0
    for (let i = 0; i < length; i += 4)
      if (
        before[i] !== after[i] ||
        before[i + 1] !== after[i + 1] ||
        before[i + 2] !== after[i + 2]
      )
        pixels++
    const rect = scene.container.getBoundingClientRect()
    let pick = null
    for (const polygon of scene.picking.model(mesh, 'static149-' + head.id)) {
      if (polygon.kind !== 'model') continue
      const clientX = rect.left + polygon.points.reduce((sum, point) => sum + point.x, 0) / 3,
        clientY = rect.top + polygon.points.reduce((sum, point) => sum + point.y, 0) / 3
      if (document.elementFromPoint(clientX, clientY) !== renderer.domElement) continue
      if (scene.picking.pick({ clientX, clientY }) === head.id) {
        pick = { x: clientX, y: clientY }
        break
      }
    }
    return {
      name,
      id: head.id,
      controllerModel: head.model,
      nativeModel: mesh.userData.nativeModel,
      heading: root.userData.nativeHeading,
      rotationY: root.rotation.y,
      visible,
      pixels,
      pick,
      scale: mesh.userData.nativeScale,
      vertices: mesh.geometry.getAttribute('position').count,
      geometry: mesh.geometry.uuid,
      positionVersion: mesh.geometry.getAttribute('position').version,
      exactPositions: exact(attr('position'), stage.p),
      exactUV: exact(attr('uv'), stage.uv),
      exactBias: exact(attr('painterBias'), modelDepthBias(nativeModels[149], 4)),
      exactModes: exact(attr('textureMode'), modelTextureModes(nativeModels[149], 4)),
      atlas: {
        width: mesh.material.map.image.width,
        height: mesh.material.map.image.height,
        requested: scene.environment.landscape.requested,
        bank: scene.environment.landscape.bank,
        modelAtlas: scene.environment.landscape.modelAtlas,
        src: mesh.material.map.image.src,
      },
      state: structuredClone(head),
      turn: scene.world.turn,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    }
  }, name)
  report.stages.push({ label, ...evidence })
  save()
  assert.equal(evidence.nativeModel, 149)
  assert.equal(evidence.controllerModel, 45)
  assert.equal(evidence.heading, heading)
  assert.ok(Math.abs(evidence.rotationY + (heading * Math.PI) / 1024) < 1e-9)
  assert.equal(evidence.scale, 160)
  assert.equal(evidence.vertices, 258)
  for (const key of ['exactPositions', 'exactUV', 'exactBias', 'exactModes', 'visible'])
    assert.equal(evidence[key], true, key)
  assert.deepEqual([evidence.atlas.width, evidence.atlas.height], [256, 1024])
  assert.equal(evidence.atlas.requested, 25)
  assert.equal(evidence.atlas.bank, 'p')
  assert.equal(evidence.atlas.modelAtlas, 'atlas-p')
  assert.equal(evidence.atlas.src, new URL('/original/atlas-p.png', page.url()).href)
  assert.ok(evidence.pixels > 20, 'Static149 must produce real GPU pixels')
  assert.ok(evidence.pick, 'Authored model149 must expose a real canvas hit')
  await page.mouse.move(evidence.pick.x, evidence.pick.y)
  await render()
  assert.equal(await page.evaluate(() => window.testScene.hoveredObject), evidence.id)
  await page.screenshot({
    path: join(output, label + '.png'),
  })
  save()
  return evidence
}

try {
  browser = await chromium.launch(timberBrowserOptions(process.env.POPULOUS_BROWSER))
  const opened = await openGame(browser, 10)
  page = opened.page
  report.errors = opened.errors
  page.setDefaultTimeout(20000)
  await hold()
  await installSnapshots()
  const initial = await state()
  boatId = initial.boat?.id
  assert.equal(initial.level, 10)
  assert.equal(initial.root?.id, 71)
  assert.equal(initial.root.linkedShrine?.id, 72)
  assert.equal(initial.linked, undefined)
  assert.equal(initial.root.uses, 0)
  assert.ok(boatId && initial.boat.active)
  await stage('root-static', async () => {
    const root = await inspect('Totem Pole', 0, 'root-static')
    await presentationInvariant('root-static')
    return { id: root.id, pixels: root.pixels, heading: root.heading }
  })
  await stage('normal-authored-party-selection', async () => {
    const before = await state(),
      intended = await page.evaluate(() =>
        window.testScene.world.units
          .filter(u => u.team === 'blue' && u.kind === 'warrior' && u.hp > 0)
          .map(u => u.id)
      )
    // HUD selection is additive: cancel the initial Shaman through the real UI.
    await page.keyboard.press('Escape')
    const cleared = await state()
    report.actions.push({ label: 'real-UI-selection-clear', before, cleared, intended })
    save()
    assert.deepEqual(cleared.selected, [], 'Escape must clear the existing selection')
    assert.equal(cleared.turn, before.turn, 'Selection must not advance gameplay')
    // Mission10 authors four Blue model3 warriors; all fit the original Boat.
    await selectWarriors()
    partyIds = await page.evaluate(() => [...window.testScene.world.selected])
    const selected = await state()
    report.actions.push({ label: 'intended-Warrior-party', intended, selected })
    save()
    assert.deepEqual(
      partyIds.toSorted((a, b) => a - b),
      intended.toSorted((a, b) => a - b)
    )
    assert.equal(selected.turn, before.turn, 'Party proof must precede acceleration')
    assert.equal(partyIds.length, 4, 'Select all four authored Warriors within Boat capacity')
    assert.ok(selected.units.every(u => u.team === 'blue' && u.kind === 'warrior' && u.hp > 0))
    return selected
  })
  await stage('normal-Boat-boarding-dispatch', async () => {
    // openGame returns at different turns on different machines. Issue the
    // normal boarding order ten game seconds in, without resetting clocks or RNG.
    const boardingTurn = 120
    assert.ok(initial.turn <= boardingTurn, 'Missed the ten-second boarding turn')
    const dispatch = await until('embark', boardingTurn, 'reach boarding turn', boardingTurn)
    assert.equal(dispatch.turn, boardingTurn)
    assert.deepEqual(dispatch.selected, partyIds)
    const point = await boatPoint(),
      before = await state(),
      pointer = await pointerEvidence(point)
    report.actions.push({ label: 'Boat-pointer-before-dispatch', pointer })
    save()
    assert.equal(pointer.object, boatId)
    assert.equal(pointer.person, null)
    assert.equal(pointer.canvas, true)
    await page.mouse.click(point.x, point.y)
    const after = await state()
    report.actions.push({ label: 'actual-Boat-click', point, before, after })
    save()
    assert.equal(after.turn, before.turn)
    assert.ok(
      after.units.filter(u => u.order?.model === 22 && u.order.a === boatId).length >= 2,
      'NORMAL_BOARDING_DISPATCH_REJECTED: ' + after.message
    )
    return until(
      'boarded',
      2048 - (boardingTurn - initial.turn),
      'authored followers board the provided Boat'
    )
  })
  await stage('normal-Boat-crossing-and-landing', async () => {
    const water = await ferryOrder(true)
    const approach = await until(
      'offshore',
      4096,
      'sail offshore with the complete party',
      water.order
    )
    const spent = approach.turn - water.turn
    assert.ok(spent > 0 && spent < 4096)
    await ferryOrder(false)
    return until('landed', 4096 - spent, 'ordinary crossing and disembark on root island')
  })
  await stage('normal-root71-worship-dispatch', async () => {
    // The defenders interrupt selection. Escape with an empty selection opens
    // the menu, so clear only a remaining partial selection before regrouping.
    const arrival = await state()
    if (!partyIds.every(id => arrival.selected.includes(id))) {
      if (arrival.selected.length) await page.keyboard.press('Escape')
      assert.deepEqual((await state()).selected, [])
      await selectWarriors()
    }
    const regrouped = await state()
    report.actions.push({ label: 'regroup-after-landing', arrival, regrouped })
    save()
    assert.equal(regrouped.turn, arrival.turn)
    assert.deepEqual(
      regrouped.selected.toSorted((a, b) => a - b),
      partyIds.toSorted((a, b) => a - b)
    )
    const root = await inspect('Totem Pole', 0, 'root-before-worship'),
      before = await state(),
      pointer = await pointerEvidence(root.pick),
      rootOrder = u =>
        partyIds.includes(u.id) && (u.work === 71 || (u.order?.model === 27 && u.order.a === 71))
    assert.ok(partyIds.every(id => before.selected.includes(id)))
    assert.equal(pointer.canvas, true)
    assert.equal(pointer.person, null)
    assert.equal(pointer.object, 71)
    assert.deepEqual(
      [pointer.context?.enabled, pointer.context?.model, pointer.context?.shrine],
      [true, 27, 71]
    )
    assert.equal(before.units.some(rootOrder), false, 'Root71 was already ordered before the click')
    await page.mouse.click(root.pick.x, root.pick.y)
    const after = await state()
    report.actions.push({ label: 'actual-root71-click', point: root.pick, pointer, before, after })
    save()
    assert.equal(after.turn, before.turn)
    assert.ok(
      after.units.filter(rootOrder).length >= 2,
      'NORMAL_ROOT_DISPATCH_REJECTED: ' + after.message
    )
    const working = await until('working', 2048, 'ordinary approach and at least two worshippers')
    assert.ok(working.root.work > 0 && working.root.uses === 0 && working.root.followers >= 2)
    await presentationInvariant('mid-worship')
    return working
  })
  await stage('mid-worship-checkpoint-continuity', () =>
    checkpoint('Totem Pole', 0, 'mid-worship-checkpoint', partyIds)
  )
  await stage('normal-root-reward-and-linked-reveal', async () => {
    const before = await state(),
      result = await until('reward', 2048, 'unforced root71 worship completion')
    assert.equal(result.root.uses, 1)
    assert.equal(result.root.remaining, 0)
    assert.equal(result.root.work, 0)
    assert.equal(result.root.active, false)
    assert.equal(result.root.forced, false)
    assert.equal(result.root.linkedShrine, undefined)
    assert.equal(result.linked.id, 72)
    assert.equal(result.linked.work, 0)
    assert.equal(result.linked.uses, 0)
    const created = result.rewards.earthquakes.filter(
      e => !before.rewards.earthquakes.some(prior => prior.id === e.id)
    )
    assert.deepEqual(
      created.map(({ x, z }) => ({ x, z })),
      before.root.earthquakeTargets
    )
    const retired = await page.evaluate(() => {
      const s = window.testScene,
        root = s.world.shrines.find(h => h.id === 71),
        group = s.shrineMeshes.get(71).g,
        rect = s.container.getBoundingClientRect(),
        v = s.screen(root),
        e = {
          clientX: rect.left + ((v.x + 1) * rect.width) / 2,
          clientY: rect.top + ((1 - v.y) * rect.height) / 2,
        }
      return { visible: group.visible, picked: s.pickWorldObject(e)?.id ?? null }
    })
    assert.equal(retired.visible, false)
    assert.notEqual(retired.picked, 71)
    const linked = await inspect('Erosion Totem Pole', 1024, 'linked-post-reward')
    assert.equal(linked.id, 72)
    await presentationInvariant('post-reward-linked')
    return { root: result.root, linked: result.linked, earthquakes: created, retired }
  })
  await stage('post-reward-checkpoint-continuity', () =>
    checkpoint('Erosion Totem Pole', 1024, 'post-reward-checkpoint', [])
  )
  assert.deepEqual(report.errors, [])
  report.status = 'PASS_STATIC_149_AUTHORED_MISSION10'
} catch (error) {
  report.status = 'BLOCKED_STATIC_149_AUTHORED_MISSION10'
  report.firstFault = { stage: report.currentStage, error: error.stack ?? String(error) }
  if (page && !page.isClosed()) {
    report.firstFault.state = await state().catch(fault => ({ diagnosticError: fault.message }))
    await page.screenshot({ path: join(output, 'first-fault.png') }).catch(() => {})
  }
  process.exitCode = 1
} finally {
  clearTimeout(deadline)
  await browser?.close()
  report.browserClosed = true
  save()
  console.log(
    JSON.stringify(
      {
        status: report.status,
        firstFault: report.firstFault,
        stages: report.stages.length,
        output,
      },
      null,
      2
    )
  )
}
