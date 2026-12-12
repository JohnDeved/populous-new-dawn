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
  const save = () => writeFileSync(join(output, 'tower.json'), JSON.stringify(report, null, 2))
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 10', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  const ready = await waitForShamanReadiness(page, { timeout: 60000 })
  const input = createMission1VaultInput({
    page,
    signal,
    report,
    save,
    originalShamanId: ready.after.shaman.id,
  })
  const tower = await page.evaluate(() => {
    const b = window.testScene.world.buildings.find(b => b.id === 96)
    return {
      x: b.x,
      z: b.z,
      id: b.id,
      team: b.team,
      kind: b.kind,
      inside: b.admission?.inside ?? 0,
    }
  })
  report.tower = tower
  assert.equal(tower.team, 'blue')
  assert.equal(tower.kind, 'tower')
  assert.equal(tower.inside, 0)
  await input.view(tower)
  async function capture() {
    await page.keyboard.press('Enter')
    await page.waitForFunction(
      () => window.testScene.overviewActive && !window.testScene.overviewStage,
      null,
      { timeout: 40000 }
    )
    return page.evaluate(async () => {
      const s = window.testScene,
        globe = s.globe,
        ctx = globe.canvas.getContext('2d')
      const { globePoint, globeCircle } = await import('/app/globe.ts')
      const { lineQuad } = await import('/app/lightning.ts')
      const { nativePosition } = await import('/app/model.ts')
      const tower = s.world.buildings.find(b => b.id === 96)
      const pos = nativePosition(s.world, tower)
      return new Promise(resolve => {
        const orig = globe.drawMarkers
        globe.drawMarkers = function (view, ...args) {
          delete globe.drawMarkers
          const center = globePoint(view, pos.x, pos.y)
          const fills = [],
            paths = [],
            icons = []
          const expected = globeCircle(view, pos, 0x500, null).map(lineQuad)
          let path = [],
            wedges = []
          const hooks = {
            beginPath: () => {
              path = []
              wedges = []
            },
            moveTo: (x, y) => {
              path = [x, y]
            },
            lineTo: (x, y) => path.push(x, y),
            closePath: () => {
              if (path.length === 6 && path[0] === center.x && path[1] === center.y)
                wedges.push(path)
            },
            fill: () => {
              if (wedges.length)
                fills.push({ wedges, color: ctx.fillStyle, alpha: ctx.globalAlpha })
              const i = expected.findIndex(
                q => q.length === path.length && q.every((n, j) => path[j] === n)
              )
              if (i !== -1) paths.push({ i, fill: ctx.fillStyle, alpha: ctx.globalAlpha })
            },
            drawImage: (img, ...a) => {
              if (
                img === globe.icons &&
                a.length === 8 &&
                Math.abs(a[4] + a[6] / 2 - center.x) < 2 &&
                Math.abs(a[5] + a[7] / 2 - center.y) < 2
              )
                icons.push(a)
            },
          }
          for (const [name, observe] of Object.entries(hooks)) {
            const fn = ctx[name]
            ctx[name] = function (...args) {
              observe(...args)
              return fn.apply(this, args)
            }
          }
          try {
            orig.call(this, view, ...args)
          } finally {
            for (const key of Object.keys(hooks)) delete ctx[key]
          }
          const slot = tower.admission?.occupants[0] ?? 0
          const person = s.world.objectCells.objects.get(slot)
          resolve({
            turn: s.world.turn,
            center,
            pos,
            view: { ...view },
            slot,
            model: person?.model,
            fills,
            inside: tower.admission?.inside ?? 0,
            paths,
            icons,
          })
        }
      })
    })
  }
  await page.keyboard.press('Escape')
  report.empty = await capture()
  save()
  await page.screenshot({ path: join(output, 'empty.png') })
  await page.keyboard.press('Enter')
  await page.waitForFunction(
    () => !window.testScene.overviewActive && !window.testScene.overviewStage,
    null,
    { timeout: 40000 }
  )
  await input.settle()
  for (const [collection, id] of [
    ['units', 115],
    ['buildings', 96],
  ]) {
    const hit = await input.entityPoint(collection, id, null)
    report.actions.push({ label: 'pick', hit })
    save()
    assert.equal(hit.rejection, null)
    await page.mouse.click(hit.x, hit.y)
    if (id === 115)
      assert.deepEqual(await page.evaluate(() => [...window.testScene.world.selected]), [115])
  }
  await page.waitForFunction(
    () => window.testScene.world.buildings.find(b => b.id === 96).admission?.occupants[0] === 115,
    null,
    { timeout: 45000 }
  )
  report.capture = await capture()
  save()
  await page.screenshot({ path: join(output, 'tower.png') })
  assert.deepEqual(receipt.errors, [])
  const { slot, model, icons, paths, turn, center } = report.capture
  assert.equal(slot, 115)
  assert.equal(model, 4)
  assert.equal(icons.length, 1)
  assert.equal(paths.length, 32)
  assert.deepEqual(
    paths,
    Array.from({ length: 32 }, (_, i) => ({ i, fill: '#333fcb', alpha: 1 }))
  )
  assert.equal(report.empty.slot, 0)
  assert.equal(report.empty.icons.length, 1)
  assert.equal(report.empty.paths.length, 0)
  for (const [sample, radius] of [
    [report.empty, 0x400],
    [report.capture, 0xa00],
  ]) {
    assert.equal(sample.fills.length, 1)
    const { color, alpha, wedges } = sample.fills[0]
    assert.equal(color, '#333fcb')
    assert.equal(alpha, 48 / 255)
    assert.equal(wedges.length, 32)
    const { globeCircle } = await import('../../app/globe.ts')
    const lines = globeCircle(sample.view, sample.pos, radius, null)
    assert.deepEqual(
      wedges,
      lines.map(({ x1, y1, x2, y2 }) => [sample.center.x, sample.center.y, x1, y1, x2, y2])
    )
  }
  return {
    slot,
    model,
    icons,
    turn,
    center,
    segments: paths.length,
    empty: report.empty.turn,
    wedges: report.capture.fills[0].wedges.length,
  }
}
