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
export default function preacher(context) {
  return checkTower(context, 4)
}

export async function checkTower({ page, signal, output, receipt }, specialist) {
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
    return page.evaluate(
      async radius => {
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
            const expected = globeCircle(view, pos, radius, null).map(lineQuad)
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
              height: person?.h,
              gameFlags: s.world.manaWorld.gameFlags,
              fills,
              inside: tower.admission?.inside ?? 0,
              paths,
              icons,
            })
          }
        })
      },
      specialist === 4 ? 0x500 : 0xd00
    )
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
  async function send(unit, building) {
    for (const [collection, id] of [
      ['units', unit],
      ['buildings', building],
    ]) {
      // A walking Brave can disappear behind the school. Recheck the
      // same unit after real turns, only before sending any pointer event.
      let hit = await input.entityPoint(collection, id, null)
      const deadline = hit.turn + 48
      while (
        collection === 'units' &&
        hit.rejection &&
        hit.probe?.rejections.wrongTarget === hit.probe?.inspected &&
        hit.probe?.inspected &&
        hit.turn < deadline
      ) {
        report.actions.push({ label: 'occluded', hit })
        save()
        await page.waitForFunction(t => window.testScene.world.turn >= t + 4, hit.turn, {
          timeout: 10000,
        })
        hit = await input.entityPoint(collection, id, null)
      }
      report.actions.push({ label: 'pick', hit })
      save()
      assert.equal(hit.rejection, null)
      await page.mouse.click(hit.x, hit.y)
      if (id === unit)
        assert.deepEqual(await page.evaluate(() => [...window.testScene.world.selected]), [unit])
    }
  }
  let resident = 115
  if (specialist === 6) {
    await send(121, 98)
    await page.waitForFunction(
      () => window.testScene.world.units.find(u => u.id === 121)?.inside === 98,
      null,
      { timeout: 45000 }
    )
    const trained = await page.waitForFunction(
      () => {
        const w = window.testScene.world
        const u = w.units.find(u => u.kind === 'firewarrior' && u.team === 'blue' && u.hp > 0)
        if (w.stats.trained === 1 && u) return { turn: w.turn, id: u.id }
      },
      null,
      { timeout: 175000 }
    )
    report.trained = await trained.jsonValue()
    resident = report.trained.id
    await page.waitForFunction(t => window.testScene.world.turn >= t + 35, report.trained.turn, {
      timeout: 45000,
    })
    if (await page.evaluate(() => window.testScene.world.selected.length > 0))
      await page.keyboard.press('Escape')
  }
  await send(resident, 96)
  await page.waitForFunction(
    id => window.testScene.world.buildings.find(b => b.id === 96).admission?.occupants[0] === id,
    resident,
    { timeout: 80000 }
  )
  report.capture = await capture()
  save()
  await page.screenshot({ path: join(output, 'tower.png') })
  assert.deepEqual(receipt.errors, [])
  const { slot, model, icons, paths, turn, center } = report.capture
  assert.equal(slot, resident)
  assert.equal(model, specialist)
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
    [report.capture, specialist === 4 ? 0xa00 : 0x1000],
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
