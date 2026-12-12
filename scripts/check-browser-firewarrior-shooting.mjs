// #214. Use stock Mission 10. Only the camera and turn clock are controlled.
import { chromium } from '@playwright/test'
import { bindGame, openGame, settleOpeningMessages } from './browser-game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out, 'Supply an output directory')
mkdirSync(out, { recursive: true })
async function run(b, bridge) {
  const { page, errors } = await openGame(b, 10)
  await settleOpeningMessages(page)
  const install = async () =>
    page.evaluate(async () => {
      const s = window.testScene,
        w = s.world
      cancelAnimationFrame(s.frame)
      w.speed = 0
      const { tick } = await import('/app/model.ts'),
        { default: units } = await import('/app/original-units.json')
      window.tickTurn = () => tick(w, 1 / 12)
      window.showVolley = p => {
        if (p) {
          s.focus(p)
          for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
        }
        s.onChange()
        s.animate(s.previous)
        cancelAnimationFrame(s.frame)
      }
      window.volleySource = () => w.units.find(u => u.kind === 'firewarrior' && u.team === 'blue')
      window.sampleShot = () => {
        const u = window.volleySource(),
          g = u && s.unitMeshes.get(u.id),
          d = g?.userData,
          p = u?.native
        return {
          t: w.turn,
          id: u?.id,
          x: u?.x,
          z: u?.z,
          selected: w.selected,
          target: u?.target,
          order: p?.commandStatus,
          object: p?.object,
          height: p?.h,
          cool: u?.cooldown,
          fight: u?.fighting,
          draw: d?.draw,
          state: d?.state,
          visible: g?.visible,
          frame: d?.frame,
          volley: u?.directFire,
          art: units.frames[d?.frame]?.source,
          shots: w.effects
            .filter(f => f.firewarriorShot?.source === u?.id && f.firewarriorShot)
            .map(f => f.id),
        }
      }
      return [w.turn, w.paused]
    })
  console.log(await install())
  const click = async (id, kind, ctrl = false, spell = false) => {
    const pt = await page.evaluate(
      ({ id, kind, spell }) => {
        const s = window.testScene,
          w = s.world,
          obj =
            kind === 'ground'
              ? id
              : (kind === 'building' ? w.buildings : w.units).find(a => a.id === id)
        if (kind === 'ground' || id === 66) {
          s.cameraPosition.angle = 1024
          s.cameraBearing = Math.PI
        }
        window.showVolley(obj)
        s.renderer.render(s.scene, s.camera)
        const r = s.container.getBoundingClientRect(),
          p = s.screen(obj)
        let best,
          score = Infinity
        for (let dy = -65; dy <= 105; dy += kind === 'ground' ? 1 : 2)
          for (let dx = -36; dx <= 36; dx += kind === 'ground' ? 1 : 2) {
            const x = r.left + ((p.x + 1) * r.width) / 2 + dx,
              y = r.top + ((1 - p.y) * r.height) / 2 + dy,
              e = { clientX: x, clientY: y }
            if (document.elementFromPoint(x, y) !== s.renderer.domElement) continue
            const u =
              id === 66
                ? { id: s.picking.pickPerson({ clientX: Math.floor(x), clientY: Math.floor(y) }) }
                : s.pickUnit(e)
            if (
              (kind === 'unit' && u?.id === id) ||
              (!u && kind === 'building' && s.pickWorldObject(e)?.id === id)
            )
              return { x, y }
            if (kind === 'ground' && (spell || (!u && !s.pickWorldObject(e)))) {
              const q = s.pick(e)
              if (!q || (id.x > 14 && (q.x < 14 || q.z > 0))) continue
              const delta = Math.hypot(q.x - id.x, q.z - id.z)
              if (delta < 0.028) return { x, y, q }
              if (delta < score) {
                score = delta
                best = { x, y, q }
              }
            }
          }
        if (best && score < 0.25) return best
        return {
          error: [
            id,
            p,
            w.turn,
            w.selected,
            s.unitMeshes.get(id)?.visible,
            obj.hp,
            obj.inside,
            obj.lift,
            obj.invisibility,
          ],
        }
      },
      { id, kind, spell }
    )
    if (pt.error) {
      await page.screenshot({ path: out + '/error.png' })
      throw Error(JSON.stringify(pt.error))
    }
    // Camera focus cancels armed spells. Select the card after centering.
    if (spell) await page.getByRole('button', { name: /Land Bridge, [1-9] shots/ }).click()
    if (ctrl) await page.keyboard.down('Control')
    await page.mouse.click(pt.x, pt.y)
    if (ctrl) await page.keyboard.up('Control')
  }
  await click(121, 'unit')
  await click(98, 'building')
  await page.evaluate(() => {
    const source = window.volleySource
    if (window.testScene.world.units.find(u => u.id === 121)?.work !== 98)
      throw Error('Missing training order')
    for (let i = 0; i < 500 && (!source() || source().inside !== null); i++) window.tickTurn()
    if (!source() || source().inside !== null) throw Error('Training timed out')
    window.showVolley(source())
  })
  if (bridge) {
    await page.getByRole('button', { name: 'Select shaman', exact: true }).click()
    await click({ x: 14.05, z: -0.05 }, 'ground')
    await page.evaluate(() => {
      const w = window.testScene.world
      for (let i = 0; i < 5000 && !w.shots.bridge; i++) window.tickTurn()
      if (!w.shots.bridge) throw Error('Land Bridge did not charge')
      window.showVolley()
    })
    await click({ x: 5, z: 3 }, 'ground', false, true)
    await page.evaluate(() => {
      const w = window.testScene.world
      if (w.shots.bridge) throw Error('Land Bridge was not cast')
      for (let i = 0; i < 220; i++) window.tickTurn()
      window.showVolley(window.volleySource())
    })
    await page.keyboard.press('Escape')
  }
  await page.getByLabel('Select firewarrior').click({ timeout: 4000 })
  await click(bridge ? { x: 6, z: -7.5 } : { x: 14.05, z: -0.05 }, 'ground')
  await page.evaluate(bridge => {
    const t = window.testScene.world.units.find(t => t.id === 66),
      u = window.volleySource()
    for (let i = 0; i < 550; i++) {
      window.tickTurn()
      if (Math.hypot(u.x - t.x, u.z - t.z) < 11 && (!bridge || u.native.h >= 256)) break
    }
    window.showVolley(u)
  }, bridge)
  async function selectShooter() {
    if (
      !(await page.evaluate(() =>
        window.testScene.world.selected.includes(window.volleySource().id)
      ))
    )
      await page.getByLabel('Select firewarrior').click({ timeout: 4000 })
  }
  await selectShooter()
  await click(66, 'unit', true)
  // Export only the terrain and actors needed by the original gate comparison.
  const capture = () =>
    page.evaluate(() => {
      const w = window.testScene.world
      function actor(u) {
        const { x, y, h, model, state, tribe, flags2, flags4, speed, counter } = u.native
        const { substate, object, f1, f2, draw } = u.native
        const position = { x, y, h, model, state, tribe, flags2, flags4, speed, counter }
        return { ...position, substate, object, f1, f2, draw }
      }
      const source = window.volleySource()
      return {
        turn: w.turn,
        gameFlags: w.manaWorld.gameFlags,
        source: actor(source),
        target: actor(w.units.find(u => u.id === source.target)),
        cooldown: Math.round(source.cooldown * 12),
        heights: Array.from(w.land.heights),
        flags: Array.from(w.land.flags),
      }
    })
  const input = await capture()
  writeFileSync(out + (bridge ? '/bridge-input.json' : '/bank-input.json'), JSON.stringify(input))
  const button = (c, name) => c.getByRole('button', { name, exact: true })
  const menu = page.getByRole('dialog', { name: 'Game menu' })
  async function saveGame() {
    await button(page, 'Menu').click()
    await button(menu, 'Save Game').click()
    await button(menu, 'Save checkpoint').click()
    await page.waitForFunction(() => window.testStore.hasCheckpoint())
    await button(menu, 'Back').click()
    await button(menu, 'Continue Game').click({ timeout: 3000 })
    await page.evaluate(() => cancelAnimationFrame(window.testScene.frame))
  }
  async function loadGame() {
    await button(page, 'Menu').click()
    await button(menu, 'Load Game').click()
    await button(menu, 'Load checkpoint').click()
    await menu.waitFor({ state: 'hidden' })
    await bindGame(page)
    console.log('loaded', await install())
  }
  let saved = false
  const rows = [
    await page.evaluate(() => {
      window.showVolley(window.volleySource())
      return window.sampleShot()
    }),
  ]
  for (let i = 0; i < 40; i++) {
    const r = await page.evaluate(() => {
      window.tickTurn()
      window.showVolley()
      return window.sampleShot()
    })
    rows.push(r)
    if (!bridge && i === 10) await page.screenshot({ path: out + '/bank.png' })
    if (!saved && r.volley && r.t - r.volley.turn === 2) {
      saved = true
      await saveGame()
    }
    if (r.shots.length && r.cool > 1.65)
      await page.screenshot({ path: out + '/fire-' + r.t + '.png' })
  }
  if (!bridge) {
    writeFileSync(out + '/bank.json', JSON.stringify({ rows, errors }))
    assert.deepEqual(errors, [])
    assert.ok(rows[0].cool > 0 && rows[0].height < 256)
    assert.equal(rows.at(-1).cool, 0)
    assert.ok(
      rows.every(
        r =>
          r.visible && r.order === 28 && r.target === 66 && !r.fight && !r.volley && !r.shots.length
      )
    )
    await page.context().close()
    return
  }
  assert.ok(saved, 'missing first volley')
  await loadGame()
  const replay = await page.evaluate(() => {
    const s = window.testScene
    s.cameraPosition.angle = 1024
    s.cameraBearing = Math.PI
    window.showVolley(window.volleySource())
    const a = [window.sampleShot()]
    for (let i = 0; i < 12; i++) {
      window.tickTurn()
      window.showVolley()
      a.push(window.sampleShot())
    }
    return a
  })
  writeFileSync(out + '/trace.json', JSON.stringify({ rows, replay, errors }))
  const start = rows.find(f => f.volley)
  assert.ok(start && start.order === 28 && start.target === 66 && start.shots.length === 2)
  const seq = rows.filter(r => r.volley?.turn === start.t)
  assert.ok(seq.slice(0, 7).every(r => r.visible && r.state === 'firing'))
  assert.ok(rows.some(r => r.volley?.turn > start.t && r.draw === 13 && r.art === 105))
  assert.deepEqual(
    seq.slice(0, 8).map(r => r.draw),
    [13, 13, 13, 13, 13, 13, 13, 18]
  )
  assert.deepEqual(
    seq.slice(0, 7).map(r => r.art),
    [105, 105, 106, 107, 108, 105, 105]
  )
  assert.equal(replay[0].t, seq[2].t)
  const projection = r => [
    r.t,
    r.volley,
    r.shots,
    r.draw,
    r.state,
    r.target,
    r.cool,
    r.order,
    r.visible,
    r.state === 'firing' ? r.art : null,
  ]
  assert.deepEqual(replay.map(projection), seq.slice(2, 15).map(projection))
  console.log(
    JSON.stringify(
      rows
        .filter(r => r.shots.length)
        .slice(0, 8)
        .map(r => [r.t, r.order, r.draw, r.art])
    )
  )

  assert.deepEqual(errors, [])
  assert.ok(rows.some(r => r.shots.length && r.fight))
  // Replace the direct volley with a ground order. The first click can
  // finish the Ctrl queue. Reissue command 28 while the shot is reloading.
  const step = n =>
    page.evaluate(n => {
      for (let i = 0; i < n; i++) window.tickTurn()
      window.showVolley(window.volleySource())
      return window.sampleShot()
    }, n)
  await selectShooter()
  await click({ x: 6, z: -7.5 }, 'ground')
  await step(1)
  await selectShooter()
  await click(66, 'unit', true)
  const waitInput = await capture()
  writeFileSync(out + '/wait-input.json', JSON.stringify(waitInput))
  const wait = [await step(0)]
  for (let i = 0; i < waitInput.cooldown + 5; i++) {
    wait.push(await step(1))
    if ([0, 2, 6, waitInput.cooldown].includes(i))
      await page.screenshot({ path: out + '/wait-' + i + '.png' })
    if (i === 3) await saveGame()
  }
  await loadGame()
  await page.evaluate(() => {
    const s = window.testScene
    s.cameraPosition.angle = 1024
    s.cameraBearing = Math.PI
  })
  const restored = [await step(0)]
  for (let i = 5; i < wait.length; i++) restored.push(await step(1))
  writeFileSync(out + '/wait.json', JSON.stringify({ wait, restored, errors }))
  assert.equal(waitInput.cooldown, 10)
  assert.equal(wait[0].state, 'walk')
  const waiting = wait.slice(1, 11)
  assert.ok(
    waiting.every(
      r =>
        r.visible &&
        r.order === 28 &&
        r.target === 66 &&
        r.fight &&
        !r.volley &&
        !r.shots.length &&
        r.draw === 18
    )
  )
  assert.deepEqual(
    waiting.map(r => r.state),
    Array(10).fill('idle')
  )
  assert.deepEqual(
    waiting.map(r => r.art),
    [84, 1038, 1038, 1039, 1039, 1040, 1040, 1041, 1041, 1042]
  )
  assert.equal(wait[11].t, start.t + 26)
  assert.equal(wait[11].shots.length, 2)
  assert.deepEqual(
    wait.slice(11).map(r => r.art),
    [105, 105, 106, 107, 108]
  )
  const pose = r => [...projection(r), r.art, r.frame]
  assert.deepEqual(restored.map(pose), wait.slice(4).map(pose))
  console.log('PASS: ten waiting poses, paired launch and mid-wait checkpoint replay')
  assert.deepEqual(errors, [])
  await page.context().close()
}

const b = await chromium.launch()
try {
  await run(b, false)
  await run(b, true)
} finally {
  await b.close()
}
