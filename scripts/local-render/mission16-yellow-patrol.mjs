import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame } from '../browser-game.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import { checkpointObservation, readCommittedCheckpoint } from './checkpoint-observer.mjs'
import { createMission1VaultInput } from './mission1-vault-input.mjs'

// A fresh game and a real save from the Temple, before the first conversion.
async function reload(page, turn) {
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const choose = name => menu.getByRole('button', { name, exact: true }).click()
  const open = () => page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await open()
  await choose('Save Game')
  await choose('Save checkpoint')
  let saved
  assert.ok(
    await waitForCheckpointReadback(async () => {
      saved = await readCommittedCheckpoint(page)
      return saved?.level === 16 && saved.turn === turn
    })
  )
  await choose('Back')
  await choose('Continue Game')
  await open()
  await choose('Load Game')
  await page.evaluate(version => {
    const store = window.testStore,
      old = store.getWorld()
    const off = store.subscribe(() => {
      const current = store.getWorld()
      if (current !== old) {
        off()
        window.yellowReplacement = { version, world: structuredClone(current) }
      }
    })
  }, saved.version)
  await choose('Load checkpoint')
  await bindGame(page)
  await page.waitForFunction(
    () =>
      window.yellowReplacement && window.testSceneRef.current.world === window.testStore.getWorld()
  )
  const loaded = await page.evaluate(checkpointObservation, {
    observationName: 'yellowReplacement',
  })
  await page.evaluate(() => {
    delete window.yellowReplacement
  })
  assert.deepEqual(loaded, saved)
  return saved
}

function snapshot() {
  const scene = window.testSceneRef.current,
    w = scene.world
  if (
    w !== window.testStore.getWorld() ||
    w.outcome.level !== 16 ||
    w.status !== 'playing' ||
    !w.paused
  )
    throw Error('Expected the same paused Mission 16 game')
  const school = w.buildings.find(b => b.id === 285)
  const people = w.units.filter(u => u.team === 'yellow' && u.hp > 0)
  const record = u => {
    const p = u.entry?.person ?? u.native ?? u.flight ?? u.fight?.motion
    const slot = p && (p.immediateCommand || p.commands[p.commandCursor])
    const order = slot && w.buildingOrders.records[slot]
    const mesh = scene.unitMeshes.get(u.id)
    const rect = scene.renderer.domElement.getBoundingClientRect()
    const area = scene.picking.personBounds(u.id, rect)
    const bounds = area && { ...area, x: rect.left + area.x, y: rect.top + area.y }
    const drawn =
      mesh?.visible &&
      mesh.userData.layers?.some(layer => layer.visible && scene.view.painter.source(layer))
    return {
      id: u.id,
      x: u.x,
      z: u.z,
      inside: u.inside,
      hp: u.hp,
      kind: u.kind,
      registered: !!p && w.objectCells.objects.get(u.id) === p,
      slot,
      order: order?.model,
      target: order?.a,
      bounds,
      drawn: !!drawn,
      frame: mesh?.userData.frame,
    }
  }
  return {
    turn: w.turn,
    camera: [scene.cameraPosition.angle, scene.viewPreset, scene.viewPoint.x, scene.viewPoint.z],
    school: [school.kind, school.team, school.progress],
    occupants: school.admission?.occupants.filter(Boolean) ?? [],
    students: people.filter(u => u.inside === school.id).map(record),
    priests: people.filter(u => u.kind === 'preacher').map(record),
    towers: w.buildings
      .filter(b => b.kind === 'tower' && (b.team === 'yellow' || b.team === 'red'))
      .map(b => [b.id, ...(b.admission?.occupants.filter(Boolean) ?? [])])
      .sort((a, b) => a[0] - b[0]),
  }
}

// The type-24 request can start and finish between two rendered frames.
// Observe its first turn without changing the speed or stepping the clock.
function observeRequest() {
  const scene = window.testSceneRef.current,
    clock = scene.gameClock,
    previous = clock.afterTurn
  const w = scene.world
  const inspect = function (...args) {
    const result = previous?.apply(this, args)
    const request = w.campaignAIs[2].tasks.find(t => t.flags & 1 && t.type === 24)
    if (request && !window.yellowPatrol)
      window.yellowPatrol = { turn: w.turn, markers: request.route.slice(0, 3).map(p => p.marker) }
    return result
  }
  clock.afterTurn = inspect
  window.finishYellowWatch = () => {
    if (clock.afterTurn !== inspect || scene !== window.testSceneRef.current || scene.world !== w)
      throw Error('Mission or clock changed during observation')
    clock.afterTurn = previous
    const request = window.yellowPatrol ?? null
    delete window.yellowPatrol
    delete window.finishYellowWatch
    return request
  }
}

async function frame(page, input, target) {
  const center = await page.evaluate(() => {
    const p = window.testSceneRef.current.viewPoint
    return { x: p.x, z: p.z }
  })
  const wrap = d => ((d + 384) % 256) - 128
  const dx = wrap(target.x - center.x),
    dz = wrap(target.z - center.z)
  if (Math.hypot(dx, dz) > 86) await input.view({ x: center.x + dx / 2, z: center.z + dz / 2 })
  await input.view(target)
  await page.mouse.move(1300, 154)
  if (await page.evaluate(() => window.testSceneRef.current.viewPreset !== 3)) {
    await page.mouse.wheel(0, -120)
    await page.waitForFunction(
      () =>
        window.testSceneRef.current.viewPreset === 3 && !window.testSceneRef.current.viewTransition
    )
  }
  await input.settle()
  await page.evaluate(
    () =>
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  )
}

async function rotate(page, angle) {
  const prior = await page.evaluate(() => window.testSceneRef.current.cameraPosition.angle)
  const dx = ((angle - prior + 3072) % 2048) - 1024
  if (!dx) return
  const x = dx < 0 ? 1320 : 286,
    y = 154
  await page.mouse.move(x, y)
  assert.ok(
    await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y) === window.testSceneRef.current.renderer.domElement,
      { x, y }
    )
  )
  await page.mouse.down({ button: 'right' })
  try {
    await page.mouse.move(x + dx, y)
  } finally {
    await page.mouse.up({ button: 'right' })
  }
  await page.waitForFunction(a => window.testSceneRef.current.cameraPosition.angle === a, angle)
  await page.mouse.move(1311, 602)
  await page.evaluate(
    () =>
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  )
}

function verify(r) {
  const { training, trained, patrol, sermon } = r
  assert.deepEqual(training.school, ['temple', 'yellow', 1])
  assert.equal(training.priests.length, 0)
  assert.deepEqual(
    training.students.map(p => p.id).sort((a, b) => a - b),
    [103, 105],
    'Both Yellow Braves must enter Temple 285'
  )
  assert.deepEqual(training.students.map(p => p.id).sort(), [...training.occupants].sort())
  for (const u of training.students)
    assert.deepEqual([u.kind, u.registered, u.order, u.target], ['brave', true, 8, 285])
  assert.equal(r.checkpoint.turn, training.turn)
  assert.ok(trained.turn < 640 && trained.turn > training.turn)
  assert.deepEqual(r.request, { turn: 640, markers: [17, 19, 20] })
  const ids = trained.priests.map(p => p.id)
  assert.equal(new Set(ids).size, 3)
  for (const state of [trained, patrol, sermon]) {
    assert.equal(state.towers.length, 11)
    assert.ok(state.towers.every(group => group.length === 2))
    assert.equal(new Set(state.towers.map(([, id]) => id)).size, 11)
    assert.deepEqual(state.towers, trained.towers)
    assert.deepEqual(
      state.priests.map(p => p.id),
      ids
    )
    assert.ok(state.priests.every(p => p.registered && p.hp > 0 && p.inside === null && p.slot > 0))
  }
  assert.ok(trained.priests.every(p => p.order === 17))
  for (const state of [patrol, sermon])
    assert.deepEqual(state.priests.map(p => p.order).sort(), [11, 11, 25])
  const walker = patrol.priests.find(p => p.order === 25)
  const later = sermon.priests.find(p => p.id === walker.id)
  assert.equal(later.order, 25)
  assert.ok(Math.hypot(later.x - walker.x, later.z - walker.z) > 1)
  const { x, y, width, height } = r.clip
  const framed = ({ drawn, bounds: b }) =>
    drawn && b && b.x >= x && b.y >= y && b.x + b.width <= x + width && b.y + b.height <= y + height
  assert.deepEqual(trained.camera.slice(0, 2), [1024, 3])
  assert.ok(trained.priests.every(framed))
  assert.ok(framed(walker))
  assert.ok(sermon.priests.some(p => p.order === 11 && p.x === -81 && p.z === 29 && framed(p)))
}

export default async function mission16YellowPatrol({
  page,
  output,
  openMission,
  receipt,
  signal,
}) {
  const report = { actions: [] }
  const save = () => writeFileSync(join(output, 'yellow.json'), JSON.stringify(report, null, 2))
  const input = createMission1VaultInput({ page, signal, report, save, originalShamanId: null })
  const visit = async (label, turn, point) => {
    await input.resume()
    await page.waitForFunction(n => window.testSceneRef.current.world.turn >= n, turn, {
      timeout: 145000,
    })
    await input.pause()
    await frame(page, input, point)
    // The stone arch hides the Temple exit from the starting bearing.
    if (label === 'trained') await rotate(page, 1024)
    report[label] = await page.evaluate(snapshot)
    save()
    await page.screenshot({ path: join(output, label + '.png'), clip: report.clip })
    if (label === 'trained') await rotate(page, 0)
  }
  page.setDefaultTimeout(50000)
  report.clip = { x: 462, y: 300, width: 700, height: 442 }
  await openMission(16, { settleMessages: true })
  const temple = { x: -67, z: 35 }
  await visit('training', 172, temple)
  report.checkpoint = await reload(page, report.training.turn)
  save()
  await page.evaluate(observeRequest)
  try {
    await visit('trained', 491, { x: -69, z: 35 })
    await visit('patrol', 812, { x: -63, z: 70 })
  } finally {
    report.request = await page.evaluate(() => window.finishYellowWatch())
    save()
  }
  await visit('sermon', 990, { x: -81, z: 29 })
  verify(report)
  assert.deepEqual(receipt.errors, [])
  return report
}
