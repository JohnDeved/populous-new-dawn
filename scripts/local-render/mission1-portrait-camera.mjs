import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'
export default async function ({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 1', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.mouse.move(800, 490)
  await page.waitForFunction(
    () =>
      !window.testScene.world.paused &&
      !window.testScene.world.inputMask &&
      !window.testScene.cameraMotion.active
  )
  await page.evaluate(() => {
    window.modeInputs = []
    document.addEventListener(
      'keydown',
      e =>
        window.modeInputs.push({
          code: e.code,
          shift: e.shiftKey,
          location: e.location,
          trusted: e.isTrusted,
        }),
      true
    )
  })
  const rows = []
  async function snapshot(label) {
    const row = await page.evaluate(() => {
      const s = window.testSceneRef.current,
        w = s.world,
        u = w.units.find(u => u.kind === 'shaman' && u.team === 'blue'),
        p = u.native
      return {
        turn: w.turn,
        camera: { ...s.cameraPosition },
        shaman: {
          id: u.id,
          x: u.x,
          z: u.z,
          hp: u.hp,
          native: p && {
            x: p.x,
            y: p.y,
            angle: p.angle,
            heading: p.heading,
            state: p.state,
            speed: p.speed,
            velocity: p.velocity,
            assignment: p.assignment,
            flags2: p.flags2,
            flags3: p.flags3,
          },
        },
        selected: w.selected,
        focus: document.activeElement.tagName,
        events: window.modeInputs,
        paused: w.paused,
        mask: w.inputMask,
      }
    })
    rows.push({ label, ...row })
    writeFileSync(join(output, 'steps.json'), JSON.stringify(rows))
    await page.screenshot({ path: join(output, label + '.png') })
    return row
  }
  const portrait = page.getByRole('button', { name: 'Select shaman', exact: true })
  const start = await snapshot('opening')
  await page.keyboard.down('ArrowUp')
  try {
    await page.waitForFunction(({ x, y }) => {
      const c = window.testScene.cameraPosition
      return Math.hypot(((c.x - x) << 16) >> 16, ((c.y - y) << 16) >> 16) > 3200
    }, start.camera)
  } finally {
    await page.keyboard.up('ArrowUp')
  }
  await page.waitForFunction(
    turn => window.testScene.world.turn >= turn + 12,
    await page.evaluate(() => window.testScene.world.turn)
  )
  await page.locator('.world-viewport canvas.battlefield').focus()
  const unregistered = await snapshot('unregistered')
  await page.keyboard.press('Backslash')
  await page.waitForFunction(turn => window.testScene.world.turn >= turn + 12, unregistered.turn)
  assert.deepEqual((await snapshot('unarmed')).camera, unregistered.camera)
  await portrait.click()
  await page.locator('.world-viewport canvas.battlefield').focus()
  const before = await snapshot('registered')
  assert.ok(before.selected.includes(before.shaman.id))
  assert.notDeepEqual(
    [before.camera.x, before.camera.y],
    [before.shaman.native.x, before.shaman.native.y]
  )
  assert.equal(before.focus, 'CANVAS')
  await page.evaluate(() => {
    const s = window.testSceneRef.current,
      original = s.commitSky
    window.portraitVisits = []
    s.commitSky = function (...args) {
      if (this.trackingPortrait)
        window.portraitVisits.push({ ...this.cameraPosition, visit: this.portraitCamera.visits })
      return original.apply(this, args)
    }
  })
  const terrain = await page.evaluate(() => {
    const { heights, flags } = window.testScene.world.land
    return { heights: Array.from(heights), flags: Array.from(flags, v => v & 1) }
  })
  writeFileSync(join(output, 'terrain.json'), JSON.stringify(terrain))
  await page.keyboard.press('Backslash')
  await page.waitForFunction(turn => window.testScene.world.turn >= turn + 24, before.turn)
  const after = await snapshot('backslash')
  assert.deepEqual(after.events.at(-1), {
    code: 'Backslash',
    shift: false,
    location: 0,
    trusted: true,
  })
  const visits = await page.evaluate(() => {
    const scene = window.testSceneRef.current
    delete scene.commitSky
    if (scene.trackingPortrait) throw new Error('Camera still following after eight visits')
    return window.portraitVisits
  })
  writeFileSync(join(output, 'visits.json'), JSON.stringify(visits))
  assert.equal(visits.length, 8)
  assert.deepEqual(
    [after.camera.x, after.camera.y],
    [before.shaman.native.x, before.shaman.native.y]
  )
  assert.deepEqual(after.selected, before.selected)
  await portrait.click({ button: 'right' })
  await page.waitForFunction(() => !window.testScene.cameraMotion.active)
  const control = await snapshot('focus')
  assert.deepEqual(
    [control.camera.x, control.camera.y],
    [before.shaman.native.x, before.shaman.native.y]
  )
  return rows.map(({ label, turn, camera, shaman, focus }) => ({
    label,
    turn,
    camera,
    shaman,
    focus,
  }))
}
