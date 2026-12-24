import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame } from '../browser-game.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import { checkpointObservation, readCommittedCheckpoint } from './checkpoint-observer.mjs'
import { createMission1VaultInput } from './mission1-vault-input.mjs'

// Save the initial journey before either worker reaches the Tower site.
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
      return saved?.level === 7 && saved.turn === turn
    })
  )
  await choose('Back')
  await choose('Continue Game')
  await open()
  await choose('Load Game')
  await page.evaluate(version => {
    const store = globalThis.testStore,
      old = store.getWorld()
    const off = store.subscribe(() => {
      const current = store.getWorld()
      if (current !== old) {
        off()
        globalThis.builderReplacement = { version, world: structuredClone(current) }
      }
    })
  }, saved.version)
  await choose('Load checkpoint')
  await bindGame(page)
  await page.waitForFunction(
    () =>
      globalThis.builderReplacement &&
      globalThis.testSceneRef.current.world === globalThis.testStore.getWorld()
  )
  const loaded = await page.evaluate(checkpointObservation, {
    observationName: 'builderReplacement',
  })
  await page.evaluate(() => {
    delete globalThis.builderReplacement
  })
  assert.deepEqual(loaded, saved)
  return saved
}

function snapshot() {
  const scene = globalThis.testSceneRef.current,
    w = scene.world
  if (
    w !== globalThis.testStore.getWorld() ||
    w.outcome.level !== 7 ||
    w.status !== 'playing' ||
    !w.paused
  )
    throw new Error('Expected the same paused Mission 7 game')
  const people = w.units.filter(u => u.team === 'yellow' && u.hp > 0)
  const record = u => {
    const p = u.builder?.person ?? u.native
    const slot = p && (p.immediateCommand || p.commands[p.commandCursor])
    const order = slot && w.buildingOrders.records[slot]
    const path = w.pathfinding.people.get(u.id)
    const group = path?.motionGroup
    const refs =
      group &&
      (w.motionRoutes.references?.[group] ??
        new DataView(w.motionRoutes.records.buffer, w.motionRoutes.records.byteOffset).getInt16(
          group * 109,
          true
        ))
    const rect = scene.renderer.domElement.getBoundingClientRect()
    const area = scene.picking.personBounds(u.id, rect)
    const bounds = area && { ...area, x: rect.left + area.x, y: rect.top + area.y }
    const mesh = scene.unitMeshes.get(u.id)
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
      cargo: u.cargo,
      command: [slot, order?.model, order?.a],
      task: [u.work, u.builder?.task, u.builder?.phase, p?.target],
      physical: !!p && u.native === p,
      linked: !!p && w.objectCells.objects.get(u.id) === p && !!(p.flags2 & 0x20000),
      route: [!!p && path === p, group, refs, path?.motionIndex, u.path.length],
      bounds,
      drawn: !!drawn,
      frame: mesh?.userData.frame,
    }
  }
  return {
    turn: w.turn,
    speed: w.speed,
    camera: [scene.cameraPosition.angle, scene.viewPreset, scene.viewPoint.x, scene.viewPoint.z],
    pair: people.filter(p => p.id === 4 || p.id === 8).map(record),
    priests: people.filter(p => p.kind === 'preacher').map(record),
    sites: w.buildings
      .filter(b => b.team === 'yellow')
      .map(b => [b.id, b.kind, b.x, b.z, b.progress, b.logs]),
  }
}

// A frame may contain both the retry request and the following route search.
// Keep the existing clock callback and observe the order after each real turn.
function observeBuilders() {
  const scene = globalThis.testSceneRef.current,
    clock = scene.gameClock,
    previous = clock.afterTurn,
    w = scene.world
  const visit = { start: w.turn, through: w.turn }
  const inspect = function (...args) {
    const result = previous?.apply(this, args)
    if (w.turn !== visit.through + 1) throw new Error('Lost a construction turn')
    visit.through = w.turn
    if (!visit.tower) {
      const u = w.units.find(unit => unit.id === 8)
      const p = u?.builder?.person
      const tower = w.buildings.find(b => b.id === 1023)
      if (p && u.work === 1023) {
        const path = w.pathfinding.people.get(u.id)
        const state = () => ({
          turn: w.turn,
          task: u.builder.task,
          phase: u.builder.phase,
          target: p.target,
          goal: [p.goalX, p.goalY],
          group: path?.motionGroup,
          retry: p.flags2 >>> 31,
          physical:
            u.native === p && w.objectCells.objects.get(u.id) === p && !!(p.flags2 & 0x20000),
          ownsRoute: path === p,
          x: u.x,
          z: u.z,
          cargo: u.cargo,
          logs: tower.logs,
        })
        visit.startOrder ??= state()
        if (p.flags2 & 0x800) visit.turning ??= state()
        if (visit.retry && !visit.next) visit.next = state()
        if (p.flags2 >>> 31) visit.retry ??= state()
        if (visit.retry && u.cargo > 0) visit.carry ??= state()
        if (visit.carry && u.cargo === 0 && tower.logs > visit.carry.logs)
          visit.delivery ??= state()
      }
      if (tower?.progress === 1) visit.tower = w.turn
    }
    if (
      !visit.temple &&
      w.buildings.some(b => b.team === 'yellow' && b.kind === 'temple' && b.progress === 1)
    )
      visit.temple = w.turn
    if (!visit.trained || w.turn === 8000) {
      const priests = w.units
        .filter(u => u.team === 'yellow' && u.kind === 'preacher' && u.hp > 0)
        .map(u => u.id)
      if (priests.length) visit.trained ??= { turn: w.turn, priests }
      if (w.turn === 8000) visit.settlement = priests
    }
    return result
  }
  clock.afterTurn = inspect
  globalThis.finishBuilderWatch = () => {
    if (
      clock.afterTurn !== inspect ||
      scene !== globalThis.testSceneRef.current ||
      scene.world !== w
    )
      throw new Error('Mission or clock changed during observation')
    clock.afterTurn = previous
    delete globalThis.finishBuilderWatch
    return visit
  }
}

const wrap = d => ((d + 384) % 256) - 128

async function frame(page, input, target) {
  const center = await page.evaluate(() => {
    const p = globalThis.testSceneRef.current.viewPoint
    return { x: p.x, z: p.z }
  })
  const dx = wrap(target.x - center.x),
    dz = wrap(target.z - center.z)
  if (Math.hypot(dx, dz) > 86) await input.view({ x: center.x + dx / 2, z: center.z + dz / 2 })
  await input.view(target)
  await page.mouse.move(1300, 154)
  if (await page.evaluate(() => globalThis.testSceneRef.current.viewPreset !== 3)) {
    await page.mouse.wheel(0, -120)
    await page.waitForFunction(
      () =>
        globalThis.testSceneRef.current.viewPreset === 3 &&
        !globalThis.testSceneRef.current.viewTransition
    )
  }
  await input.settle()
  await page.evaluate(
    () =>
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  )
}

async function doubleSpeed(page) {
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const choose = name => menu.getByRole('button', { name, exact: true }).click()
  await page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await choose('Options')
  await choose('Browser compatibility and help')
  await choose('1× game speed')
  await menu.getByRole('button', { name: '2× game speed', exact: true }).waitFor()
  await choose('Back to Options')
  await choose('Back')
  await choose('Continue Game')
}

function verify({ journey, wood, tower, temple, checkpoint, visit, clip }) {
  assert.equal(checkpoint.turn, journey.turn)
  assert.deepEqual(
    journey.pair.map(u => u.id),
    [4, 8]
  )
  const [first, second] = journey.pair
  assert.ok(first.route[1] > 0)
  for (const u of journey.pair) {
    assert.equal(u.kind, 'brave')
    assert.deepEqual(u.command.slice(1), [6, 1023])
    assert.deepEqual(u.task.slice(0, 3), [1023, 1, 15])
    assert.ok(u.physical && u.linked && u.route[0])
    assert.equal(u.route[1], first.route[1])
    assert.equal(u.route[2], 2)
    assert.ok(u.route[4] > 0)
  }
  assert.equal(visit.startOrder.turn, visit.start + 1)
  assert.ok(visit.startOrder.physical && visit.startOrder.ownsRoute)
  assert.equal(visit.startOrder.group, second.route[1])
  assert.equal(visit.turning.turn, 655)
  assert.equal(visit.retry.turn, 802)
  assert.equal(visit.next.turn, visit.retry.turn + 1)
  assert.ok(visit.retry.group > 0)
  assert.deepEqual([visit.retry.retry, visit.next.retry, visit.next.group], [1, 0, 0])
  assert.deepEqual(visit.retry.goal, visit.next.goal)
  assert.ok(
    [visit.turning, visit.retry, visit.next].every(
      s => s.physical && s.ownsRoute && s.task === 7 && s.phase === 2
    )
  )
  assert.ok(visit.next.turn < visit.carry.turn && visit.carry.turn < visit.delivery.turn)
  assert.ok(visit.carry.physical && visit.delivery.physical)
  assert.equal(visit.carry.target, 44)
  assert.equal(visit.delivery.target, visit.carry.target)
  assert.equal(visit.delivery.logs, visit.carry.logs + 1)
  assert.equal(visit.carry.cargo, 1)
  assert.equal(visit.delivery.cargo, 0)
  assert.equal(visit.tower, 1018)
  assert.ok(visit.delivery.turn < visit.tower)
  assert.equal(tower.sites.find(([id]) => id === 1023)[4], 1)
  assert.equal(visit.temple, 7429)
  assert.equal(visit.trained.turn, 7684)
  assert.equal(visit.trained.priests.length, 2)
  assert.equal(visit.settlement.length, 4)
  assert.ok(visit.trained.priests.every(id => visit.settlement.includes(id)))
  assert.equal(temple.speed, 2)
  assert.ok(temple.sites.some(([, kind, , , progress]) => kind === 'temple' && progress === 1))
  assert.equal(visit.through, temple.turn)
  const { x, y, width, height } = clip
  const framed = ({ drawn, bounds: b }) =>
    drawn && b && b.x >= x && b.y >= y && b.x + b.width <= x + width && b.y + b.height <= y + height
  assert.ok(journey.pair.every(framed))
  assert.ok(wood.pair.some(u => u.id === 8 && u.physical && u.linked && u.cargo === 1 && framed(u)))
  assert.ok(temple.priests.some(u => visit.settlement.includes(u.id) && framed(u)))
}

export default async function mission7BuilderRecovery({
  page,
  output,
  openMission,
  receipt,
  signal,
}) {
  const report = { actions: [], clip: { x: 462, y: 300, width: 700, height: 442 } }
  const save = () => writeFileSync(join(output, 'builder.json'), JSON.stringify(report, null, 2))
  const input = createMission1VaultInput({ page, signal, report, save, originalShamanId: null })
  const visit = async (label, turn, point) => {
    await input.resume()
    await page.waitForFunction(n => globalThis.testSceneRef.current.world.turn >= n, turn, {
      timeout: turn === 8000 ? 690000 : 105000,
    })
    await input.pause()
    await frame(page, input, point)
    report[label] = await page.evaluate(snapshot)
    save()
    await page.screenshot({ path: join(output, `${label}.png`), clip: report.clip })
  }
  page.setDefaultTimeout(50000)
  await openMission(7, { settleMessages: true })
  await visit('journey', 293, { x: 71, z: -78 })
  report.checkpoint = await reload(page, report.journey.turn)
  save()
  await page.evaluate(observeBuilders)
  try {
    await visit('wood', 866, { x: 121, z: -92 })
    await visit('tower', 1038, { x: 117, z: -91 })
    await doubleSpeed(page)
    await visit('temple', 8000, { x: 117, z: -106 })
  } finally {
    report.visit = await page.evaluate(() => globalThis.finishBuilderWatch())
    save()
  }
  verify(report)
  assert.deepEqual(receipt.errors, [])
  return report
}
