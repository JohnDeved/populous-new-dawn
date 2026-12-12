import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  showAllMissions,
  bindGame,
  waitForShamanReadiness,
  settleOpeningMessages,
} from '../browser-game.mjs'
import { createMission1VaultInput } from './mission1-vault-input.mjs'
export default async function ({ page, signal, output, receipt }) {
  const report = { actions: [] }
  const save = () => writeFileSync(join(output, 'spy.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  await showAllMissions(page)
  await button('Mission 13').click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = button('Resume game')
  if (await resume.isVisible()) await resume.click()
  const ready = await waitForShamanReadiness(page, { timeout: 60000 })
  const input = createMission1VaultInput({
    page,
    signal,
    output,
    report,
    save,
    originalShamanId: ready.after.shaman.id,
  })
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const item = name => menu.getByRole('button', { name, exact: true })
  async function sample(label) {
    const state = await page.evaluate(() => {
      const w = window.testScene.world
      return {
        turn: w.turn,
        speed: w.speed,
        paused: w.paused,
        mask: w.inputMask,
        mode: w.mode,
        selected: w.selected,
        status: w.status,
        markers: w.spyTowerMarkers,
        cells: w.land.regions.reduce((a, v) => a + (v & 1), 0),
        units: w.units
          .filter(u => u.team === 'blue' && u.hp > 0)
          .map(u => [u.id, u.kind, u.x, u.z, u.inside]),
        buildings: w.buildings
          .filter(b => b.team === 'blue')
          .map(b => [
            b.id,
            b.kind,
            b.x,
            b.z,
            b.progress,
            b.foundation * 45,
            b.admission?.occupants,
          ]),
      }
    })
    report.actions.push({ label, state })
    save()
    return state
  }
  await sample('opening')
  await button('Game settings').click()
  await item('Options').click()
  await item('Browser compatibility and help').click()
  await item('1× game speed').click()
  await item('Back to Options').click()
  await item('Back').click()
  await item('Continue Game').click()
  if (await resume.isVisible()) await resume.click()
  const clear = async () => {
    if (await page.evaluate(() => window.testScene.world.selected.length))
      await page.keyboard.press('Escape')
  }
  const waitTurns = async turns => {
    const t = await page.evaluate(() => window.testScene.world.turn)
    await page.waitForFunction(t => window.testScene.world.turn >= t, t + turns, { timeout: 50000 })
  }
  async function place(kind, name, x, z) {
    await clear()
    await button('Select brave').click({ modifiers: ['Control'] })
    const start = await sample('workers')
    assert.ok(start.selected.length)
    await input.view({ x, z })
    await sample('view')
    await button('buildings B').click()
    await button(name).click()
    await input.settle()
    await sample('mode')
    const hit = await page.evaluate(
      async ({ x, z, kind }) => {
        const s = window.testScene,
          rect = s.renderer.domElement.getBoundingClientRect()
        const { placementError, buildingPlanPose } = await import('/app/model.ts')
        const w = structuredClone(s.world)
        if (placementError(w, kind, { x, z })) return { reason: placementError(w, kind, { x, z }) }
        const target = buildingPlanPose(w, kind, { x, z })
        const p = s.screen({ x, z })
        for (let r = 0; r <= 65; r += 3)
          for (let a = 0; a < 6.28; a += 0.4) {
            const clientX = Math.round(rect.left + ((p.x + 1) * rect.width) / 2 + r * Math.cos(a)),
              clientY = Math.round(rect.top + ((1 - p.y) * rect.height) / 2 + r * Math.sin(a))
            if (document.elementFromPoint(clientX, clientY) !== s.renderer.domElement) continue
            const pt = s.pick({ clientX, clientY })
            if (!pt) continue
            const pose = buildingPlanPose(w, kind, pt)
            if (pose.anchorX === target.anchorX && pose.anchorY === target.anchorY)
              return { clientX, clientY, pose }
          }
        return { reason: 'No rendered ground' }
      },
      { x, z, kind }
    )
    report.actions.push({ label: 'site', hit })
    save()
    assert.ok(hit.pose)
    await page.mouse.click(hit.clientX, hit.clientY)
    const after = await sample('placed')
    const b = after.buildings.find(o => o[1] === kind)
    assert.ok(b)
    for (let i = 0; i < 20; i++) {
      await waitTurns(75)
      const snap = await sample('progress')
      if (snap.buildings.find(o => o[0] === b[0])?.[4] === 1) return b[0]
    }
    throw Error('Plan stalled')
  }
  const school = await place('spyHut', 'Spy Training Hut, 8 wood', -19, -65)
  await waitTurns(35)
  const tower = await place('tower', 'Guard Tower, 5 wood', -13, -67)
  await waitTurns(35)
  async function send(kind, building) {
    await clear()
    await button('Select ' + kind).click()
    const { selected, units } = await sample('selected')
    assert.equal(selected.length, 1)
    assert.equal(units.find(u => u[0] === selected[0])?.[1], kind)
    const hit = await input.entityPoint('buildings', building, null)
    report.actions.push({ label: 'pick', hit })
    save()
    assert.equal(hit.rejection, null)
    await page.mouse.click(hit.x, hit.y)
    await sample('sent')
    return selected[0]
  }
  const trainee = await send('brave', school)
  await page.waitForFunction(
    ({ trainee, school }) =>
      window.testScene.world.units.find(u => u.id === trainee)?.inside === school,
    { trainee, school },
    { timeout: 65000 }
  )
  await page.waitForFunction(
    () => window.testScene.world.units.some(u => u.team === 'blue' && u.kind === 'spy' && u.hp > 0),
    null,
    { timeout: 130000 }
  )
  await waitTurns(35)
  const spy = (await sample('trained')).units.find(u => u[1] === 'spy')
  assert.equal(await send('spy', tower), spy[0])
  await page.waitForFunction(
    id => window.testScene.world.buildings.find(b => b.id === id).admission?.inside,
    tower,
    { timeout: 80000 }
  )
  await waitTurns(4)
  const final = await sample('occupied')
  await page.screenshot({ path: join(output, 'tower.png') })
  assert.deepEqual(receipt.errors, [])
  assert.equal(final.units.find(u => u[0] === spy[0])[4], tower)
  assert.deepEqual(
    final.markers.filter(m => m.tribe === 0),
    [{ tribe: 0, x: 125, y: 29, radius: 14 }]
  )
  assert.equal(final.cells, 697)
  const readCells = () =>
    page.evaluate(() =>
      Array.from(window.testScene.world.land.regions.keys()).filter(
        i => window.testScene.world.land.regions[i] & 1
      )
    )
  const cells = await readCells()
  const hash = createHash('sha256').update(cells.join(',')).digest('hex')
  assert.equal(hash, 'aa9eb59b9ba87a18f6a91205e1c1b08c81defc80571b39bea1f86fdb38341de3')
  await button('Pause game').click()
  await page.waitForFunction(() => window.testScene.world.paused)
  const paused = await sample('paused')
  await button('Game settings').click()
  await item('Save Game').click()
  await item('Save checkpoint').click()
  await page.waitForFunction(() => window.testStore.hasCheckpoint())
  await item('Back').click()
  await item('Continue Game').click()
  await menu.waitFor({ state: 'hidden' })
  if (await resume.isVisible()) await resume.click()
  await waitTurns(12)
  await button('Game settings').click()
  await item('Load Game').click()
  await page.evaluate(() => {
    const store = window.testStore,
      original = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const w = store.getWorld()
      if (w === original) return
      window.spyLoad = {
        turn: w.turn,
        markers: structuredClone(w.spyTowerMarkers),
        indices: Array.from(w.land.regions.keys()).filter(i => w.land.regions[i] & 1),
      }
      unsubscribe()
    })
  })
  await item('Load checkpoint').click()
  await menu.waitFor({ state: 'hidden' })
  await bindGame(page)
  const loaded = await page.evaluate(() => window.spyLoad)
  assert.equal(loaded.turn, paused.turn)
  assert.deepEqual(loaded.markers, paused.markers)
  assert.deepEqual(loaded.indices, cells)
  await sample('loaded')
  if (await resume.isVisible()) await resume.click()
  await waitTurns(4)
  assert.deepEqual(await readCells(), cells)
  await input.view({ x: -13, z: -67 })
  const occupant = page
    .locator('.tower-panel:not([hidden])')
    .getByRole('button', { name: 'Occupant 1: spy', exact: true })
  await occupant.waitFor({ state: 'visible', timeout: 8000 })
  if ((await occupant.getAttribute('aria-pressed')) !== 'true') await occupant.click()
  assert.deepEqual((await sample('occupant')).selected, [spy[0]])
  let ground
  for (const [x, z] of [
    [-11, -73],
    [-9, -69],
    [-15, -61],
    [-13, -73],
  ]) {
    ground = await input.fixedGround({ x, z })
    if (ground.rejection === null) break
  }
  assert.equal(ground.rejection, null)
  await page.mouse.click(ground.x, ground.y)
  await page.waitForFunction(
    id => window.testScene.world.units.find(u => u.id === id)?.inside === null,
    spy[0],
    { timeout: 10000 }
  )
  await waitTurns(4)
  const released = await sample('released')
  assert.equal(released.cells, 0)
  assert.deepEqual(receipt.errors, [])
  return {
    spy: spy[0],
    tower,
    school,
    occupied: final.turn,
    cells: cells.length,
    hash,
    loaded: loaded.turn,
    released: released.turn,
  }
}
