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
  const save = () => writeFileSync(join(output, 'swarm.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  await showAllMissions(page)
  await button('Mission 10').click()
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
  await button('Game settings').click()
  await item('Options').click()
  await item('Browser compatibility and help').click()
  await item('1× game speed').click()
  await item('Back to Options').click()
  await item('Back').click()
  await item('Continue Game').click()
  if (await resume.isVisible()) await resume.click()

  const spell = page.getByRole('button', { name: /^Swarm, \d+ shots$/ })
  const sample = async label => {
    const state = await page.evaluate(() => {
      const w = window.testScene.world
      return {
        turn: w.turn,
        selected: w.selected,
        stock: w.shots.swarm,
        focus: w.manaTribes[0].chargeFocusModel,
        mode: w.mode,
        fx: w.effects
          .filter(f => f.swarm)
          .map(f => [f.id, f.swarm.tribe, f.swarm.insects?.length, f.swarm.remaining]),
      }
    })
    report.actions.push({ label, state })
    save()
    return state
  }
  assert.equal((await sample('start')).stock, 0)
  await spell.click({ button: 'right', modifiers: ['Control'] })
  assert.equal((await sample('focus')).focus, 5)
  await page.waitForFunction(() => window.testScene.world.shots.swarm === 1, null, {
    timeout: 120000,
  })
  await button('Select shaman').click()
  await input.view({ x: 29, z: -5 })
  await spell.click()
  const stock = await sample('charged')
  assert.equal(stock.stock, 1)
  assert.equal(stock.mode, 'swarm')
  for (const [x, z] of [
    [31, -9],
    [29, -9],
    [33, -5],
    [25, -7],
    [27, -3],
    [31, -3],
    [29, -3],
  ]) {
    const hit = (report.hit = await input.fixedGround({ x, z }, 'swarm'))
    save()
    if (!hit.rejection) break
  }
  assert.equal(report.hit.rejection, null)
  await input.castInput(report.hit, 'swarm')
  await page.waitForFunction(() =>
    window.testScene.world.effects.some(f => f.swarm?.tribe === 0 && f.swarm.insects?.length === 60)
  )
  const active = await sample('active')
  assert.equal(active.stock, 0)
  await page.keyboard.press('Enter')
  await page.waitForFunction(
    () => window.testScene.overviewActive && !window.testScene.overviewStage,
    null,
    { timeout: 40000 }
  )
  const capture = () =>
    page.evaluate(async () => {
      const s = window.testScene,
        g = s.globe,
        ctx = g.canvas.getContext('2d')
      const { globePoint } = await import('/app/globe.ts')
      return new Promise(resolve => {
        const orig = g.drawMarkers
        g.drawMarkers = function (view, ...args) {
          delete g.drawMarkers
          const rect = ctx.fillRect,
            draws = []
          ctx.fillRect = function (x, y, w, h) {
            if (w === h && (w === 1 || w === 2))
              draws.push([x, y, w, h, ctx.fillStyle, ctx.globalAlpha])
            return rect.call(this, x, y, w, h)
          }
          try {
            orig.call(this, view, ...args)
          } finally {
            delete ctx.fillRect
          }
          const swarm = s.world.effects.find(f => f.swarm?.tribe === 0)?.swarm
          const points = []
          for (const insect of swarm?.insects ?? []) {
            for (let i = -2; i < 10; i += 2) {
              const x = insect.x + (i < 0 ? 0 : insect.jitter[i]),
                y = insect.y + (i < 0 ? 0 : insect.jitter[i + 1])
              const p = globePoint(view, x, y)
              points.push([p.x, p.y])
            }
          }
          resolve({
            turn: s.world.turn,
            view: { ...view },
            remaining: swarm?.remaining,
            points,
            draws,
          })
        }
      })
    })
  report.active = await capture()
  save()
  await page.screenshot({ path: join(output, 'swarm.png') })
  assert.equal(report.active.points.length, 360)
  assert.equal(report.active.draws.length, 360)
  const expected = report.active.points.map(([x, y]) => [x, y, 2, 2, '#0b0f0b', 1])
  assert.deepEqual(report.active.draws.toSorted(), expected.toSorted())
  await page.waitForFunction(
    () => !window.testScene.world.effects.some(f => f.swarm?.tribe === 0),
    null,
    { timeout: 40000 }
  )
  report.expired = await capture()
  save()
  await page.screenshot({ path: join(output, 'expired.png') })
  assert.deepEqual(report.expired.points, [])
  assert.deepEqual(report.expired.draws, [])
  assert.deepEqual(receipt.errors, [])
  return {
    active: report.active.turn,
    expired: report.expired.turn,
    draws: report.active.draws.length,
  }
}
