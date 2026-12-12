import { chromium } from '@playwright/test'
import {
  openGame,
  settleOpeningMessages,
  clearSelectionWithEscape,
  bindGame,
} from './browser-game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out, 'Supply a destination directory')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 18)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => window.testScene.world.levelStart[0].phase === 4)
  await clearSelectionWithEscape(page)
  // Keep normal gameplay input. Set only the camera and use picking to locate both anchors.
  const focus = async target =>
    page.evaluate(target => {
      const s = window.testScene
      s.focus(target)
      s.startGroundView(3, Math.PI / 4)
      for (let i = 0; i < 18; i++) s.updateCameraMotion(1 / 24)
      s.onChange()
    }, target)
  const read = () =>
    page.evaluate(() => {
      const s = window.testScene,
        w = s.world
      return {
        turn: w.turn,
        phase: w.levelStart[0].phase,
        marks: Array.from(w.land.flags).flatMap((f, i) =>
          f & 65536 && (w.land.owners[i] & 15) === 1 ? [i] : []
        ),
        mode: w.mode,
        blue: w.buildings.filter(b => b.team === 'blue').map(b => [b.kind, b.x, b.z]),
        message: w.message,
        camera: s.cameraPosition,
      }
    })
  await focus({ x: -29, z: -11 })
  await page.keyboard.press('Insert')
  const hut = page.getByRole('button', { name: /^Hut,/i }).first()
  await hut.click({ timeout: 5000 })
  const before = await read()
  assert.deepEqual(before.blue, [])
  const locate = async ({ x, z }) =>
    page.evaluate(
      ({ rect, x, z }) => {
        const s = window.testScene
        const anchorX = Math.round((x + 8) * 256) & 0xfe00,
          anchorY = Math.round((-z - 8) * 256) & 0xfe00
        for (let r = 0; r <= 435; r += 15)
          for (let dy = -r; dy <= r; dy += 15)
            for (let dx = -r; dx <= r; dx += 15) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
              const clientX = rect.x + rect.width / 2 + dx,
                clientY = rect.y + rect.height / 2 + dy
              const p = s.pick({ clientX, clientY })
              if (
                p &&
                (Math.round((p.x + 8) * 256) & 0xfe00) === anchorX &&
                (Math.round((-p.z - 8) * 256) & 0xfe00) === anchorY
              )
                return [clientX, clientY]
            }
        throw Error(
          'Cannot locate Hut anchor ' +
            JSON.stringify({
              anchorX,
              anchorY,
              camera: s.cameraPosition,
              center: s.pick({
                clientX: rect.x + rect.width / 2,
                clientY: rect.y + rect.height / 2,
              }),
              mode: s.world.mode,
            })
        )
      },
      { rect: await page.locator('.world-viewport canvas.battlefield').boundingBox(), x, z }
    )
  const point = await locate({ x: -29, z: -11 })
  await page.mouse.move(...point)
  await page.waitForTimeout(300)
  await page.screenshot({ path: out + '/preview.png' })
  const preview = await page.evaluate(() => window.testScene.placementState)
  await page.mouse.click(...point)
  await page.waitForTimeout(300)
  const after = await read()
  await page.screenshot({ path: out + '/after.png' })
  console.log(
    JSON.stringify({
      preview,
      turn: after.turn,
      marks: after.marks.length,
      blue: after.blue,
      message: after.message,
    })
  )
  writeFileSync(out + '/state.json', JSON.stringify({ before, after, errors }))
  assert.deepEqual(after.blue, before.blue)
  assert.equal(before.marks.length, 77)
  assert.match(preview, /^hut,59904,512,0,true,/)
  assert.equal(after.message, 'Leave the reincarnation site clear.')
  assert.deepEqual(after.marks, before.marks)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const button = name => menu.getByRole('button', { name, exact: true })
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await page.waitForFunction(() => window.testStore.hasCheckpoint())
  if (await button('Back').isVisible()) await button('Back').click()
  await button('Load Game').click()
  await page.evaluate(() => {
    window.oldWorld = window.testScene.world
  })
  await button('Load checkpoint').click()
  await page.waitForFunction(
    () =>
      window.testSceneRef.current?.world && window.testSceneRef.current.world !== window.oldWorld
  )
  await bindGame(page)
  const loaded = await read()
  assert.deepEqual(loaded.marks, before.marks)
  assert.deepEqual(loaded.blue, [])
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(turn => window.testScene.world.turn > turn, loaded.turn)
  await focus({ x: -41, z: -15 })
  await page.keyboard.press('Insert')
  await hut.click()
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
  await page.screenshot({ path: out + '/loaded.png' })
  const safe = await locate({ x: -41, z: -15 })
  await page.mouse.move(...safe)
  await page.waitForFunction(() =>
    window.testScene.placementState.startsWith('hut,56832,1536,0,false,')
  )
  await page.screenshot({ path: out + '/neighbor.png' })
  await page.mouse.click(...safe)
  await page.waitForFunction(() =>
    window.testScene.world.buildings.some(b => b.team === 'blue' && b.kind === 'hut')
  )
  const neighbor = await read()
  assert.equal(neighbor.blue.length, 1)
  assert.deepEqual(neighbor.marks, before.marks)
  writeFileSync(
    out + '/state.json',
    JSON.stringify({ before, preview, after, loaded, neighbor, errors })
  )
  assert.deepEqual(errors, [])
  console.log(
    'PASS: 77 Blue cells, center veto, current save/load continuation and neighboring Hut'
  )
} finally {
  await browser.close()
}
