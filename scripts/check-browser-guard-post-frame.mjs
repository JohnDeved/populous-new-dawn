// The ordinary Mission 1 Guard Post tool drives a preview and a placed post.
// Control camera and draw times, then compare the same WebGL frame with only
// the post material temporarily reset to the old static tile.
import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, clearSelectionWithEscape } from './browser-game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out, 'Supply a destination directory')
mkdirSync(out, { recursive: true })
const tiles = [92, 93, 94, 95, 100, 101, 102, 103, 108]
const expected = tile => [((tile & 7) - 4) / 8, -((tile >> 3) - 11) / 32]
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 1)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await clearSelectionWithEscape(page)
  await page.evaluate(() => {
    const s = window.testScene
    cancelAnimationFrame(s.frame)
    s.focus(s.world.units.find(u => u.kind === 'shaman' && u.team === 'blue'))
    s.startGroundView(3)
    for (let i = 0; i < 18; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
  })
  await page
    .locator('.dock-tabs')
    .getByRole('button', { name: /^buildings/i })
    .click({ timeout: 5000 })
  await page
    .getByRole('button', { name: 'Guard Post, no wood', exact: true })
    .click({ timeout: 5000 })
  const rect = await page.locator('.world-viewport canvas.battlefield').boundingBox()
  await page.mouse.move(rect.x + rect.width / 2 + 60, rect.y + rect.height / 2 + 80)
  const preview = await page.evaluate(() => {
    const s = window.testScene
    for (let i = 0; i < 3; i++) {
      s.animate(s.previous + 40)
      cancelAnimationFrame(s.frame)
    }
    return {
      mode: s.world.mode,
      pointer: s.pointer,
      visible: s.guardPostPreview?.visible,
      tile: s.templeResourceSnapshot.tile,
      offset: s.guardPostPreview?.children[0].userData.templeTileOffset?.value.toArray(),
    }
  })
  assert.equal(preview.mode, 'guardPost')
  assert.ok(preview.visible)
  assert.deepEqual(preview.offset, expected(preview.tile))
  let placed
  for (const [x, y] of [
    [60, 80],
    [-65, 40],
    [50, -56],
    [-48, -53],
    [93, 45],
    [-94, 83],
  ]) {
    await page.mouse.click(rect.x + rect.width / 2 + x, rect.y + rect.height / 2 + y)
    placed = await page.evaluate(() => {
      const s = window.testScene,
        w = s.world
      const post = w.secondaryEffects.slots.find(p => p?.kind === 'guardPost')
      return { post, mode: w.mode, turn: w.turn, paused: w.paused, mask: w.inputMask }
    })
    if (placed.post) break
    if (placed.mode !== 'guardPost')
      await page.getByRole('button', { name: 'Guard Post, no wood', exact: true }).click()
  }
  assert.ok(placed.post)
  await page.locator('.world-viewport canvas.battlefield').focus()
  await page.mouse.move(1100, 810)
  const rows = []
  await page.keyboard.press('Space')
  for (let i = 0; i < 12; i++) {
    const row = await page.evaluate(() => {
      const s = window.testScene,
        w = s.world
      s.animate(s.previous + 100)
      cancelAnimationFrame(s.frame)
      const post = w.secondaryEffects.slots.find(p => p?.kind === 'guardPost')
      const mesh = s.guardPostMeshes.get(post.serial).children[0]
      const { tile, counter, epoch } = s.templeResourceSnapshot
      const offset = mesh.userData.templeTileOffset.value,
        gl = s.renderer.getContext()
      const draw = () => {
        s.view.painter.render(s.renderer, s.scene, s.camera)
        const data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
        gl.readPixels(
          0,
          0,
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          data
        )
        return data
      }
      const normal = draw()
      const x = offset.x,
        y = offset.y
      offset.set(0, 0)
      const still = draw()
      offset.set(x, y)
      const restored = draw()
      let diff = 0,
        repeat = 0
      for (let i = 0; i < normal.length; i += 4) {
        if (
          normal[i] !== still[i] ||
          normal[i + 1] !== still[i + 1] ||
          normal[i + 2] !== still[i + 2]
        )
          diff++
        if (
          normal[i] !== restored[i] ||
          normal[i + 1] !== restored[i + 1] ||
          normal[i + 2] !== restored[i + 2]
        )
          repeat++
      }
      return {
        turn: w.turn,
        age: post.age,
        paused: w.paused,
        diff,
        repeat,
        visible: mesh.parent.visible,
        tile,
        counter,
        epoch,
        current: mesh.userData.templeResourceEpoch,
        offset: offset.toArray(),
      }
    })
    console.log(
      row.turn,
      row.age,
      row.paused,
      row.diff,
      row.repeat,
      row.visible,
      row.tile,
      row.counter,
      row.offset
    )
    rows.push(row)
    if (i < 3) await page.screenshot({ path: out + '/flame-' + i + '.png' })
  }
  writeFileSync(out + '/tiles.json', JSON.stringify({ placed, preview, rows, errors }))
  assert.deepEqual(errors, [])
  assert.equal(new Set(rows.map(r => r.tile)).size, 9)
  for (const [index, r] of rows.entries()) {
    assert.equal(r.counter, (rows[0].counter + index) % 9)
    assert.ok(r.paused && r.visible)
    assert.equal(r.turn, placed.turn)
    assert.equal(r.age, placed.post.age)
    assert.equal(r.current, r.epoch)
    assert.equal(r.tile, tiles[r.counter])
    assert.deepEqual(r.offset, expected(r.tile))
    assert.equal(r.repeat, 0)
    if (r.tile === 92) assert.equal(r.diff, 0)
    else assert.ok(r.diff > 0)
  }
  await page.keyboard.press('Space')
  const resumed = await page.evaluate(() => {
    const s = window.testScene
    s.animate(s.previous + 100)
    cancelAnimationFrame(s.frame)
    const { tile } = s.templeResourceSnapshot
    const mesh = [...s.guardPostMeshes.values()][0].children[0]
    return { turn: s.world.turn, tile, offset: mesh.userData.templeTileOffset.value.toArray() }
  })
  assert.ok(resumed.turn > placed.turn)
  assert.deepEqual(resumed.offset, expected(resumed.tile))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
