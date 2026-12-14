import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { bindGame, settleOpeningMessages, selectShamanByPortrait } from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import hud from '../../app/original-hud.json' with { type: 'json' }

// Compare the screenshot to the original mode-9 layout for English 603 at 1024x768.
// The native clamp applies to the text, so up to three outer pixels can be offscreen.
async function compareFrame(page, png, bounds) {
  const lines = ['One or more of your people', "can't get to this point."]
  const rows = lines.map(line => [...line].map(c => hud.rects['f00t3-' + (c.charCodeAt(0) - 32)]))
  assert.deepEqual(
    rows.map(row => row.reduce((sum, g) => sum + g.w, 0)),
    [267, 217]
  )
  return page.evaluate(
    async ({ encoded, bounds, rows }) => {
      const load = async src => {
        const img = new Image()
        img.src = src
        await img.decode()
        return img
      }
      const [frame, font, shot] = await Promise.all([
        load('/original/tooltip-border.png'),
        load('/original/hud.png'),
        load('data:image/png;base64,' + encoded),
      ])
      const canvas = document.createElement('canvas')
      canvas.width = 283
      canvas.height = 45
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(shot, -bounds.x, -bounds.y)
      const actual = ctx.getImageData(0, 0, 283, 45).data
      ctx.fillStyle = 'rgb(255,37,0)'
      ctx.fillRect(0, 0, 283, 45)
      // Tile the 3x3 HFX map independently, overwriting any partial edge with its corner.
      for (const y of [0, 41])
        for (let x = 4; x < 279; x += 4) ctx.drawImage(frame, 4, y ? 8 : 0, 4, 4, x, y, 4, 4)
      for (const x of [0, 279])
        for (let y = 4; y < 41; y += 4) ctx.drawImage(frame, x ? 8 : 0, 4, 4, 4, x, y, 4, 4)
      for (const x of [0, 279])
        for (const y of [0, 41]) ctx.drawImage(frame, x ? 8 : 0, y ? 8 : 0, 4, 4, x, y, 4, 4)
      for (const [index, row] of rows.entries()) {
        let x = index ? 33 : 8
        for (const g of row) {
          ctx.drawImage(font, g.x, g.y, g.w, g.h, x, index ? 23 : 4, g.w, g.h)
          x += g.w
        }
      }
      const expected = ctx.getImageData(0, 0, 283, 45).data
      let compared = 0,
        different = 0
      for (let y = 0; y < 45; y++)
        for (let x = 0; x < 283; x++) {
          if (x + bounds.x >= shot.width || y + bounds.y >= shot.height) continue
          const i = 4 * (y * 283 + x)
          compared++
          if ([0, 1, 2].some(k => actual[i + k] !== expected[i + k])) different++
        }
      return { compared, different }
    },
    { encoded: png.toString('base64'), bounds, rows }
  )
}

// Public campaign input only. Read scene picks to locate an empty patch of
// the disconnected middle island. A nearby building order can fail before
// state 33 and show unrelated Land Bridge advice, so check the real request.
export default async function ({ page, output }) {
  await page.setViewportSize({ width: 1024, height: 768 })
  await openCampaignFromMainMenu(page)
  await page.getByRole('button', { name: 'Start Mission 1', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () => !window.testScene.cameraMotion.active && !window.testScene.world.paused
  )
  await selectShamanByPortrait(page)
  await page.locator('.world-viewport canvas.battlefield').focus()
  await page.mouse.move(600, 384)
  const trace = []
  async function observe(stage) {
    const row = await page.evaluate(() => {
      const s = window.testScene,
        w = s.world,
        c = s.cameraPosition,
        rect = s.renderer.domElement.getBoundingClientRect()
      const u = w.units.find(u => u.kind === 'shaman' && u.team === 'blue')
      const cells = []
      if (c.y >= 58100 && c.y < 64512)
        for (let y = 340; y < 510; y += 16)
          for (let x = 560; x < 986; x += 16) {
            const e = { clientX: x, clientY: y },
              p = s.pick(e)
            if (
              !p ||
              p.x < -0.94 ||
              p.x > -0.06 ||
              p.z < 3.04 ||
              p.z > 3.99 ||
              s.picking.pickPerson(e) ||
              s.pickWorldObject(e)
            )
              continue
            cells.push({ x, y, wx: p.x, wz: p.z })
          }
      cells.sort(
        (a, b) => Math.hypot(a.wx + 0.45, a.wz - 3.78) - Math.hypot(b.wx + 0.45, b.wz - 3.78)
      )
      return {
        turn: w.turn,
        position: { ...c },
        yaw: s.view.angle,
        center: s.pick({ clientX: rect.left + rect.width / 2, clientY: 384 }),
        selected: w.selected,
        id: u.id,
        state: u.native?.state,
        cell: cells[0],
        paused: w.paused,
        mask: w.inputMask,
        modal: s.messageModal,
        lastOrderTurn: w.lastOrderTurn,
        notice: w.routeNotice,
        message: w.message,
      }
    })
    trace.push({ stage, ...row })
    writeFileSync(output + '/steps.json', JSON.stringify(trace, null, 2))
    return row
  }
  let row = await observe('ready')
  for (let n = 0; n < 6 && !row.cell; n++) {
    const key = n === 0 ? 'ArrowUp' : 'Numpad6'
    await page.keyboard.down(key)
    try {
      await page.waitForFunction(
        p => {
          const c = window.testScene.cameraPosition
          return Math.hypot(((c.x - p.x) << 16) >> 16, ((c.y - p.y) << 16) >> 16) > 1700
        },
        row.position,
        { timeout: 7000 }
      )
    } finally {
      await page.keyboard.up(key)
    }
    await page.waitForFunction(
      t => window.testScene.world.turn >= t + 5,
      await page.evaluate(() => window.testScene.world.turn)
    )
    row = await observe('pan')
  }
  await page.screenshot({ path: output + '/aim.png' })
  assert.ok(row.cell, 'middle island not visible')
  assert.deepEqual(row.selected, [row.id])
  assert.equal(row.notice, null)
  const aim = row.cell
  const packed =
    ((Math.round((aim.wx + 8) * 256) >>> 8) & 255) | (Math.round((-aim.wz - 8) * 256) & 65280)
  // A turning Stone Head can cover the same pixel between aiming and
  // releasing. Confirm the ground after capturing the camera, then record
  // the actual release hit. Never retry a dispatched order.
  await page.mouse.move(aim.x, aim.y)
  await page.waitForFunction(
    point => {
      const s = globalThis.testScene,
        e = { clientX: point.x, clientY: point.y },
        p = s.pick(e)
      return (
        p &&
        Math.abs(p.x - point.wx) < 0.001 &&
        Math.abs(p.z - point.wz) < 0.001 &&
        s.picking.pick(e) === null &&
        !s.pickWorldObject(e)
      )
    },
    aim,
    { timeout: 5000 }
  )
  await page.evaluate(() => {
    const canvas = document.querySelector('.world-viewport canvas.battlefield')
    canvas.addEventListener(
      'pointerup',
      e => {
        const w = window.testScene.world
        window.orderEvent = {
          object: globalThis.testScene.pickWorldObject(e)?.id ?? null,
          model: globalThis.testScene.picking.pick(e),
          trusted: e.isTrusted,
          button: e.button,
          x: e.clientX,
          y: e.clientY,
          turn: w.turn,
          selected: [...w.selected],
        }
      },
      { once: true, capture: true }
    )
  })
  await page.mouse.click(aim.x, aim.y)
  try {
    await page.waitForFunction(() => window.testScene.world.routeNotice, null, { timeout: 5000 })
  } finally {
    row = await observe('order')
    await page.screenshot({ path: output + '/order.png' })
  }
  assert.equal(row.notice.message, 603)
  assert.equal(row.state, 33)
  await page.locator('.native-route-tooltip').waitFor({ state: 'visible', timeout: 3500 })
  const observed = await page.evaluate(() => {
    const s = window.testScene,
      w = s.world,
      t = document.querySelector('.native-route-tooltip')
    return {
      event: window.orderEvent,
      cell: w.routeNotice?.cell,
      last: w.lastOrderCell,
      text: t?.getAttribute('aria-label'),
      bounds: t?.getBoundingClientRect().toJSON(),
      animation: t && getComputedStyle(t).animationName,
      hidden: t?.hidden,
      stage: s.tooltip.remaining,
      legacy: !!document.querySelector('.route-notice'),
      announcement: document.querySelector('[data-route-announcement]')?.innerText,
    }
  })
  writeFileSync(output + '/input.json', JSON.stringify({ aim, packed, observed }, null, 2))
  const png = await page.screenshot({ path: output + '/visible.png', scale: 'css' })
  assert.equal(packed, 62471)
  assert.equal(observed.hidden, false)
  assert.equal(observed.text, "One or more of your people can't get to this point.")
  assert.ok(observed.stage >= 1 && observed.stage < 72)
  assert.ok(observed.bounds.x >= 0 && observed.bounds.y >= 0)
  assert.ok(Math.abs(observed.bounds.y - aim.y) < 90)
  const pixels = await compareFrame(page, png, observed.bounds)
  writeFileSync(output + '/pixels.json', JSON.stringify(pixels))
  assert.ok(pixels.compared >= 280 * 42)
  assert.equal(pixels.different, 0)
  assert.deepEqual(observed.event, {
    object: null,
    model: null,
    trusted: true,
    button: 0,
    x: aim.x,
    y: aim.y,
    turn: row.lastOrderTurn,
    selected: [row.id],
  })
  assert.equal(observed.animation, 'none')
  assert.equal(observed.cell, packed)
  assert.equal(observed.last, packed)
  assert.equal(observed.text, observed.announcement)
  assert.equal(observed.legacy, false)
  assert.equal(observed.bounds.width, 283)
  assert.equal(observed.bounds.height, 45)
  // Save an earned notice while the menu holds presentation. A new scene
  // reacquires it after Load. No injected checkpoint, camera or timer values.
  const button = name => page.getByRole('button', { name, exact: true })
  await button('Game settings').click()
  await page.getByRole('dialog', { name: 'Game menu', exact: true }).waitFor()
  const pending = await page.evaluate(() => {
    const w = window.testStore.getWorld()
    return { turn: w.turn, notice: w.routeNotice, last: w.lastOrderCell }
  })
  assert.deepEqual(pending.notice, row.notice)
  await button('Save Game').click()
  await button('Save checkpoint').click()
  const committed = await waitForCheckpointReadback(
    () =>
      page.evaluate(async expected => {
        const db = await new Promise((resolve, reject) => {
          const r = indexedDB.open('populous-new-dawn', 1)
          r.onsuccess = () => resolve(r.result)
          r.onerror = () => reject(r.error)
        })
        try {
          const request = db
            .transaction('checkpoints', 'readonly')
            .objectStore('checkpoints')
            .get('latest')
          const w = await new Promise((resolve, reject) => {
            request.onsuccess = () => resolve(request.result?.world)
            request.onerror = () => reject(request.error)
          })
          return (
            w?.turn === expected.turn &&
            w.lastOrderCell === expected.last &&
            w.routeNotice?.cell === expected.notice.cell &&
            w.routeNotice.message === 603
          )
        } finally {
          db.close()
        }
      }, pending),
    { pause: () => page.waitForTimeout(100) }
  )
  assert.equal(committed, true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('dialog', { name: 'Main menu', exact: true }).waitFor()
  await button('Load Game').click()
  await bindGame(page)
  await page.waitForFunction(
    () => window.testScene.tooltipController?.routeNotice && window.testScene.tooltip.remaining > 0
  )
  const loaded = await page.evaluate(() => {
    const s = window.testScene,
      w = s.world
    return {
      turn: w.turn,
      notice: w.routeNotice,
      last: w.lastOrderCell,
      owned: s.tooltipController.routeNotice === w.routeNotice,
      target: s.tooltip.target,
      remaining: s.tooltip.remaining,
      text: s.tooltip.text,
    }
  })
  writeFileSync(output + '/checkpoint.json', JSON.stringify({ pending, loaded }, null, 2))
  assert.deepEqual(loaded.notice, pending.notice)
  assert.equal(loaded.owned, true)
  assert.equal(loaded.target, packed)
  assert.equal(loaded.last, packed)
  assert.equal(loaded.text, observed.text)
  assert.ok(loaded.turn >= pending.turn)
  await page.waitForFunction(() => window.testScene.world.routeNotice === null, null, {
    timeout: 8000,
  })
  await page.waitForFunction(
    () =>
      !document.querySelector('[data-route-announcement]')?.textContent &&
      !document.querySelector('.native-route-tooltip:not([hidden])')
  )
}
