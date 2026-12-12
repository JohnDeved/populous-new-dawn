import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { waitForShamanReadiness, settleOpeningMessages, bindGame } from '../browser-game.mjs'
import { createMission1VaultInput } from './mission1-vault-input.mjs'
export default async function ({ page, openMission, output, signal, receipt }) {
  const report = { actions: [], samples: [] }
  const save = () => writeFileSync(join(output, 'vault.json'), JSON.stringify(report, null, 2))
  await openMission(3)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  const ready = await waitForShamanReadiness(page, { timeout: 60000 })
  const id = ready.after.shaman.id
  const input = createMission1VaultInput({ page, signal, report, save, originalShamanId: id })
  const vault = await page.evaluate(() => {
    const v = window.testScene.world.shrines.find(h => h.kind === 'vault' && h.reward === 'temple')
    return { x: v.x, z: v.z, id: v.id, model: v.model }
  })
  report.target = vault
  save()
  for (let i = 0; i < 3; i++) {
    if (
      await page.evaluate(() => {
        const w = window.testScene.world
        return !w.selected.length && !w.mode
      })
    )
      break
    await input.action('clear-selection', () => page.keyboard.press('Escape'))
  }
  await input.button('Select shaman')
  await input.view(vault)
  async function sample(label) {
    const item = await page.evaluate(id => {
      const s = window.testSceneRef.current,
        w = s.world,
        v = w.shrines.find(h => h.id === id),
        g = s.shrineMeshes.get(id)?.g
      return {
        turn: w.turn,
        unlocked: w.unlockedTemple,
        paused: w.paused,
        mask: w.inputMask,
        speed: w.speed,
        model: v?.model,
        active: v?.active,
        uses: v?.uses,
        morph: v?.morph,
        visible: g?.visible,
        mesh: !!g,
        y: g?.position.y,
        descent: v?.descent,
        registered: w.buildingFootprints.has(id),
        cells: Array.from(w.land.buildingIds).reduce((a, num, i) => {
          if ((num & 1023) === id && w.land.flags[i] & 512) a.push(i)
          return a
        }, []),
      }
    }, vault.id)
    report.samples.push({ label, ...item })
    save()
    if (label !== 'progress') await page.screenshot({ path: join(output, label + '.png') })
    return item
  }
  const start = await sample('before')
  assert.equal(start.unlocked, false)
  assert.equal(start.uses, 0)
  assert.equal(vault.id, 92)
  assert.equal(start.cells.length, 9)
  assert.ok(start.visible)
  assert.equal(start.y * 128, 229)
  report.order = await input.clickEntity('shrines', vault.id, 33, false, [id])
  await page.mouse.move(750, 490)
  const deadline = Date.now() + 540000
  let closed, loaded
  const button = name => page.getByRole('button', { name, exact: true })
  async function checkpoint() {
    await button('Pause game').click()
    await page.waitForFunction(() => window.testSceneRef.current.world.paused)
    const saved = await sample('descending')
    assert.equal(saved.descent.wait, 0)
    assert.equal(saved.descent.height, 229 - 6 * (saved.turn - closed - 104))
    assert.equal(saved.y * 128, saved.descent.height)
    assert.equal(saved.model, 155)
    assert.deepEqual(saved.cells, start.cells)
    assert.ok(saved.registered && saved.visible)
    const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
    const item = name => menu.getByRole('button', { name, exact: true })
    await button('Game settings').click()
    await item('Save Game').click()
    await item('Save checkpoint').click()
    await page.waitForFunction(() => window.testStore.hasCheckpoint())
    await page.waitForFunction(
      async ({ turn, height, id }) => {
        const db = await new Promise((ok, fail) => {
          const r = indexedDB.open('populous-new-dawn', 1)
          r.onsuccess = () => ok(r.result)
          r.onerror = () => fail(r.error)
        })
        try {
          const row = await new Promise((ok, fail) => {
            const r = db
              .transaction('checkpoints', 'readonly')
              .objectStore('checkpoints')
              .get('latest')
            r.onsuccess = () => ok(r.result)
            r.onerror = () => fail(r.error)
          })
          return (
            row?.world?.turn === turn &&
            row.world.shrines.find(h => h.id === id)?.descent?.height === height
          )
        } finally {
          db.close()
        }
      },
      { turn: saved.turn, height: saved.descent.height, id: vault.id }
    )
    await item('Back').click()
    await item('Continue Game').click()
    await menu.waitFor({ state: 'hidden' })
    if (await resume.isVisible()) await resume.click()
    await page.waitForFunction(
      turn => window.testSceneRef.current.world.turn >= turn + 12,
      saved.turn
    )
    await button('Game settings').click()
    await item('Load Game').click()
    await page.evaluate(id => {
      const store = window.testStore,
        original = store.getWorld()
      const unsubscribe = store.subscribe(() => {
        const w = store.getWorld()
        if (w === original) return
        const v = w.shrines.find(h => h.id === id)
        window.vaultLoad = {
          turn: w.turn,
          model: v.model,
          uses: v.uses,
          descent: { ...v.descent },
          registered: w.buildingFootprints.has(id),
        }
        unsubscribe()
      })
    }, vault.id)
    await item('Load checkpoint').click()
    await menu.waitFor({ state: 'hidden' })
    await bindGame(page)
    loaded = await page.evaluate(() => window.vaultLoad)
    assert.deepEqual(loaded, {
      turn: saved.turn,
      model: 155,
      uses: 1,
      descent: saved.descent,
      registered: true,
    })
    report.loaded = loaded
    save()
    if (await resume.isVisible()) await resume.click()
    await page.waitForFunction(
      turn => window.testSceneRef.current.world.turn >= turn + 6,
      saved.turn
    )
    const after = await sample('resumed')
    assert.equal(after.descent.height, saved.descent.height - 6 * (after.turn - saved.turn))
    assert.equal(after.y * 128, after.descent.height)
  }
  while (Date.now() < deadline) {
    signal.throwIfAborted()
    const state = await sample('progress')
    assert.deepEqual(receipt.errors, [])
    if (!closed && state.morph?.to === 155) {
      closed = state.morph.started
      await sample('close')
    }
    if (closed && !loaded && state.descent?.wait === 0) await checkpoint()
    if (closed && state.turn >= closed + 600) break
    await page.waitForTimeout(1200)
  }
  const final = await sample('late')
  assert.ok(closed && final.turn >= closed + 600)
  assert.ok(final.unlocked)
  assert.equal(final.uses, 1)
  assert.equal(final.model, 0)
  assert.deepEqual(final.cells, [])
  assert.equal(final.registered, false)
  assert.equal(final.mesh, false)
  assert.ok(loaded)
  assert.deepEqual(receipt.errors, [])
  return { start, closed, loaded, final }
}
