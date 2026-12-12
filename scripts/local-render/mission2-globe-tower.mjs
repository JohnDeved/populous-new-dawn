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
  await page.getByRole('button', { name: 'Mission 2', exact: true }).click()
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
  const tower = (report.tower = await page.evaluate(() => {
    const b = window.testScene.world.buildings.find(b => b.id === 22)
    return { x: b.x, z: b.z, id: b.id, team: b.team, kind: b.kind }
  }))
  assert.equal(tower.team, 'green')
  assert.equal(tower.kind, 'tower')
  await input.view(tower)
  await page.keyboard.press('Enter')
  await page.waitForFunction(
    () => window.testScene.overviewActive && !window.testScene.overviewStage,
    null,
    { timeout: 40000 }
  )
  report.capture = await page.evaluate(async () => {
    const s = window.testScene,
      globe = s.globe,
      ctx = globe.canvas.getContext('2d')
    const { globePoint, globeVisible } = await import('/app/globe.ts')
    const { nativePosition } = await import('/app/model.ts')
    const tower = s.world.buildings.find(b => b.id === 22)
    const pos = nativePosition(s.world, tower)
    return new Promise(resolve => {
      const orig = globe.drawMarkers
      globe.drawMarkers = function (view, ...args) {
        delete globe.drawMarkers
        const center = globePoint(view, pos.x, pos.y)
        const paths = [],
          icons = [],
          fills = []
        let path = [],
          batch = []
        const hooks = {
          beginPath: () => {
            path = []
            batch = []
          },
          moveTo: (x, y) => {
            path = [[x, y]]
          },
          lineTo: (x, y) => path.push([x, y]),
          closePath: () => {
            if (path.length === 3 && path[0][0] === center.x && path[0][1] === center.y)
              batch.push(path)
          },
          fill: () => {
            if (batch.length) {
              paths.push(...batch)
              fills.push({ count: batch.length, fill: ctx.fillStyle, alpha: ctx.globalAlpha })
            }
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
        resolve({
          center,
          pos,
          view: { ...view },
          turn: s.world.turn,
          flags: s.world.manaWorld.levelFlags,
          fills,
          paths,
          icons,
          visible: globeVisible(view, pos.x, pos.y),
        })
      }
    })
  })
  save()
  await page.screenshot({ path: join(output, 'tower.png') })
  assert.deepEqual(receipt.errors, [])
  const { center, turn, visible, icons, paths, pos } = report.capture
  assert.equal(visible, true)
  assert.equal(icons.length, 1)
  assert.equal(paths.length, 32)
  for (let i = 0; i < 32; i++) assert.deepEqual(paths[i][2], paths[(i + 1) % 32][1])
  assert.deepEqual(report.capture.fills, [
    { count: 32, fill: '#2fab63', alpha: 48 / 255 },
  ])
  return { center, pos, turn, visible, icons, fills: report.capture.fills, triangles: paths.length }
}
