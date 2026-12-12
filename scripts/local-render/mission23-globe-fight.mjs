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
  const save = () => writeFileSync(join(output, 'fight.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  await showAllMissions(page)
  await button('Mission 23').click()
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

  const sample = async label => {
    const state = await page.evaluate(() => {
      const w = window.testScene.world,
        u = w.units.find(u => u.id === 216)
      return {
        turn: w.turn,
        selected: w.selected,
        person: u && [u.kind, u.hp, u.x, u.z, u.inside],
        groups: w.fights.map(b => [b.id, b.members, b.x, b.z, b.encounter, b.markerCounter]),
      }
    })
    report.actions.push({ label, state })
    save()
    return state
  }
  await sample('start')
  await input.view({ x: 53, z: -67 })
  await page.keyboard.press('Escape')
  const pick = (report.pick = await input.entityPoint('units', 216, null))
  save()
  assert.equal(pick.rejection, null)
  assert.equal(pick.id, 216)
  await page.mouse.click(pick.x, pick.y)
  assert.deepEqual((await sample('selected')).selected, [216])
  const destination = { x: 69, z: -9 }
  await input.view(destination)
  const hit = (report.hit = await input.fixedGround(destination, null, true))
  save()
  assert.equal(hit.rejection, null)
  await page.mouse.click(hit.x, hit.y)
  await sample('ordered')
  await page.evaluate(() => {
    const s = window.testScene,
      clock = s.gameClock,
      orig = clock.afterTurn
    window.fightStart = {}
    window.endFightObservation = () => {
      clock.afterTurn = orig
      delete window.endFightObservation
      delete window.fightStart
    }
    clock.afterTurn = function (...args) {
      const result = orig.apply(this, args)
      for (const b of s.world.fights)
        if (!b.encounter)
          window.fightStart[b.id] ??= { turn: s.world.turn, counter: b.markerCounter ?? 0 }
      return result
    }
  })
  for (let i = 0; i < 20; i++) {
    const st = await sample('route')
    if (st.groups.some(b => !b[4] && b[1].includes(216))) break
    await page.waitForFunction(
      t => {
        const w = window.testScene.world
        return w.turn >= t || w.fights.some(b => !b.encounter && b.members.includes(216))
      },
      st.turn + 90,
      { timeout: 40000 }
    )
  }
  const fight = (await sample('fight')).groups.find(b => !b[4] && b[1].includes(216))
  assert.ok(fight)
  await page.keyboard.press('Enter')
  await page.waitForFunction(
    () => window.testScene.overviewActive && !window.testScene.overviewStage,
    null,
    { timeout: 40000 }
  )
  const { frames, images } = await page.evaluate(async id => {
    const s = window.testScene,
      g = s.globe,
      ctx = g.canvas.getContext('2d')
    const { globePoint } = await import('/app/globe.ts')
    const { nativePosition } = await import('/app/model.ts')
    return new Promise(resolve => {
      const orig = g.drawMarkers,
        frames = [],
        images = {}
      g.drawMarkers = function (view, ...args) {
        const draw = ctx.drawImage,
          icons = []
        ctx.drawImage = function (img, ...a) {
          if (img === g.icons && a[0] === 93 && a[1] === 375) icons.push(a)
          return draw.call(this, img, ...a)
        }
        try {
          orig.call(this, view, ...args)
        } finally {
          delete ctx.drawImage
        }
        const b = s.world.fights.find(b => b.id === id)
        const p = b && nativePosition(s.world, b)
        const start = window.fightStart[id]
        frames.push({
          turn: s.world.turn,
          start,
          id,
          counter: b?.markerCounter,
          point: p && globePoint(view, p.x, p.y),
          icons,
        })
        const phase = icons.length ? 'on' : 'off'
        if (b && !images[phase]) images[phase] = g.canvas.toDataURL()
        if (frames.length >= 70 || s.world.turn - frames[0].turn >= 32) {
          delete g.drawMarkers
          window.endFightObservation()
          resolve({ frames, images })
        }
      }
    })
  }, fight[0])
  report.frames = frames
  for (const [phase, data] of Object.entries(images))
    writeFileSync(join(output, phase + '.png'), Buffer.from(data.split(',')[1], 'base64'))
  save()
  await page.screenshot({ path: join(output, 'fight.png') })
  assert.deepEqual(receipt.errors, [])
  assert.ok(frames.some(f => f.icons.length > 0))
  assert.ok(frames.some(f => f.point && !f.icons.length))
  const phases = new Set()
  for (const frame of frames) {
    if (!frame.point) {
      assert.deepEqual(frame.icons, [])
      continue
    }
    const { point, start, turn, counter, icons } = frame
    assert.ok(start.counter === 0 || start.counter === 1)
    assert.equal(counter, (turn - start.turn + start.counter) & 255)
    phases.add(counter & 7)
    assert.deepEqual(
      icons,
      counter & 4 ? [[93, 375, 19, 14, point.x - 9, point.y - 14, 19, 14]] : []
    )
  }
  assert.equal(phases.size, 8)
  return {
    fight,
    first: frames[0],
    last: frames.at(-1),
    frames: frames.length,
    draws: frames.filter(f => f.icons.length).length,
  }
}
