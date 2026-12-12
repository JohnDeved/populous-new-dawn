// All missions, with camera and elapsed time controlled. No authored state is edited.
import { chromium } from '@playwright/test'
import { showAllMissions, bindGame, settleOpeningMessages } from './browser-game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out, 'Supply a new output directory')
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
try {
  for (const [mission, slots] of [
    [9, [158, 164]],
    [18, [290]],
  ]) {
    const page = await b.newPage({ viewport: { width: 1440, height: 1000 } })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto(process.env.POPULOUS_URL, { waitUntil: 'networkidle' })
    await showAllMissions(page)
    await page.getByRole('button', { name: 'Mission ' + mission, exact: true }).focus()
    await page.keyboard.press('Enter')
    await bindGame(page)
    const start = await page.evaluate(() => {
      const w = window.testScene.world
      return {
        level: w.outcome.level,
        turn: w.turn,
        burning: w.trees.filter(t => t.burn).map(t => t.authoredSlot),
      }
    })
    assert.equal(start.level, mission)
    assert.deepEqual(start.burning, slots)
    await page.evaluate(() => document.querySelector('.skip-introduction')?.click())
    await settleOpeningMessages(page)
    const install = () =>
      page.evaluate(async slots => {
        const s = window.testScene,
          w = s.world
        cancelAnimationFrame(s.frame)
        // Freeze during menu transitions and renderer setup, including after Load.
        w.speed = 0
        const { tick } = await import('/app/model.ts')
        const trees = slots.map(slot => w.trees.find(t => t.authoredSlot === slot))
        s.focus(trees[0])
        for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
        s.onChange()
        window.observeBurn = (advance = false) => {
          if (advance) tick(w, 1 / 12)
          s.animate(s.previous ?? performance.now())
          cancelAnimationFrame(s.frame)
          const fires = w.effects.filter(f => f.fire)
          return {
            turn: w.turn,
            paused: w.paused,
            count: fires.length,
            trees: trees.map(t => {
              const fx = fires.find(f => f.x === t.x && f.z === t.z)
              const mesh = s.fxMeshes.get(fx?.id)
              const uv = mesh?.children[0]?.geometry.getAttribute('uv')
              // Recover the atlas cell actually submitted on the first vertex.
              const tile = Math.floor(uv?.getX(0) * 8) + 8 * Math.floor((1 - uv?.getY(0)) * 32)
              return [
                t.authoredSlot,
                t.logs,
                t.burn?.remaining,
                fx?.id,
                fx?.fire.remaining,
                fx?.fire.frame,
                mesh?.visible,
                mesh?.children[0]?.userData.nativeSize,
                fx?.fire.scale,
                tile,
              ]
            }),
          }
        }
        return window.observeBurn()
      }, slots)
    const step = () => page.evaluate(() => window.observeBurn(true))
    const first = await install()
    assert.ok(!first.paused && first.turn > 0 && first.turn <= 20, JSON.stringify(first))
    const opening = [first]
    for (let turn = first.turn; turn < 20; turn++) opening.push(await step())
    const button = (container, name) => container.getByRole('button', { name, exact: true })
    const menu = page.getByRole('dialog', { name: 'Game menu' })
    await button(page, 'Menu').click()
    await button(menu, 'Save Game').click()
    await button(menu, 'Save checkpoint').click()
    await page.waitForFunction(() => window.testStore.hasCheckpoint())
    await button(menu, 'Back').click()
    await button(menu, 'Continue Game').click()
    const run = async () => {
      const rows = [await install()]
      for (let i = 0; i < 20; i++) rows.push(await step())
      return rows
    }
    const samples = await run()
    await page.screenshot({ path: out + '/m' + mission + '.png' })
    await button(page, 'Menu').click()
    await button(menu, 'Load Game').click()
    await button(menu, 'Load checkpoint').click()
    await menu.waitFor({ state: 'hidden' })
    await bindGame(page)
    const restored = await run()
    writeFileSync(
      out + '/m' + mission + '.json',
      JSON.stringify({ start, opening, samples, restored, errors })
    )
    const tiles = [92, 93, 94, 95, 100, 101, 102, 103, 108]
    for (const row of [...opening, ...samples]) {
      for (const [i, tree] of row.trees.entries()) {
        const firstFrame = opening[0].trees[i][5]
        const expected = (firstFrame + row.turn - opening[0].turn) % tiles.length
        assert.equal(tree[5], expected)
        assert.equal(tree[9], tiles[expected])
      }
    }
    assert.deepEqual(await page.evaluate(() => window.observeBurn()), restored.at(-1))
    if (mission === 18) {
      // Continue the same menu restore. Skip intermediate renders only.
      const later = await page.evaluate(async () => {
        const { tick } = await import('/app/model.ts')
        const w = window.testScene.world
        const preacher = w.units.find(u => u.id === 430)
        const rows = []
        for (const turn of [1034, 1478, 1830, 1837]) {
          while (w.turn < turn) tick(w, 1 / 12)
          const dock = w.buildings.find(b => b.id === 1022)
          rows.push([w.turn, dock?.dockLaneStart, preacher.native.speed, preacher.native.substate])
        }
        return rows
      })
      writeFileSync(out + '/later.json', JSON.stringify(later))
      assert.equal(later[0][1], 1034)
      assert.equal(later[1][2], 58)
      assert.equal(later[2][3], 2)
      assert.equal(later[3][3], 3)
    }
    assert.deepEqual(errors, [])
    assert.equal(samples[0].turn, 20)
    assert.equal(samples.at(-1).turn, 40)
    assert.deepEqual(restored, samples)
    for (const row of [...opening, ...samples]) {
      assert.equal(row.count, slots.length)
      const remaining = 77 - row.turn
      for (const [
        index,
        [slot, logs, timer, id, life, frame, visible, scale, expected],
      ] of row.trees.entries()) {
        assert.equal(slot, slots[index])
        assert.equal(logs, (404 - 4 * row.turn) / 100)
        assert.equal(timer, remaining)
        assert.ok(id > 0 && visible)
        assert.equal(life, remaining)
        assert.ok(frame >= 0 && frame < 9)
        assert.equal(scale, expected)
      }
    }
    console.log(
      'PASS: Mission ' +
        mission +
        ' slots ' +
        slots +
        ', ' +
        samples.length +
        ' matching frames from Game settings Load at turn 20'
    )
    await page.close()
  }
} finally {
  await b.close()
}
