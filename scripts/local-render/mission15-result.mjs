import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

export default async function captiveTimeout({ page, openMission, output }) {
  page.setDefaultTimeout(110000)
  const report = { samples: [] },
    save = () => writeFileSync(join(output, 'timeout.json'), JSON.stringify(report, null, 2))
  await openMission(15, { settleMessages: true })
  const read = async () => {
    const r = await page.evaluate(() => {
      const s = globalThis.testScene,
        w = s.world,
        prison = w.buildings.find(b => b.kind === 'prison'),
        player = w.units.find(u => u.kind === 'shaman' && u.team === 'blue' && !u.ghost)
      return {
        turn: w.turn,
        timer: w.campaignTimer,
        blue: w.castingTribes[0].flags,
        queued: w.campaignAIs.filter(Boolean).flatMap(a => a.pendingCommands.map(c => c.opcode)),
        clock: document.querySelector('[data-campaign-countdown]')?.textContent,
        actor: player?.id,
        captive: !!prison && prison.id === player?.inside,
        prison: prison?.hp,
        mask: w.inputMask,
        paused: w.paused,
        speed: w.speed,
        flyby: w.flyby.flags,
        status: w.status,
        history: w.messages.tutorialHistory ?? 0,
        next: w.messages.nextSerial,
        slots: w.messages.slots.filter(Boolean).map(m => [m.stringId, m.serial, m.flags]),
        sounds: w.sounds.filter(x => x.turn >= 5400).map(e => [e.turn, e.cue, e.owner]),
        maskModal: s.messageModal,
        announcement: document.querySelector('.world-message')?.textContent,
        visible: document.querySelector('details[open] [data-native-campaign-panel]')?.textContent,
        credits: w.killCredits[2][0],
      }
    })
    report.samples.push(r)
    save()
    assert.equal(r.blue & 0x10000, 0x10000)
    assert.equal(r.queued.includes(1193), false)
    assert.equal(r.history & 0x1000, 0)
    assert.equal(
      r.slots.some(([id]) => id === 593),
      false
    )
    assert.notEqual(r.announcement, '✧Your shaman will reincarnate.')
    return r
  }
  let r = await read()
  assert.ok(r.captive && r.timer > 0 && r.speed === 1)
  await page.screenshot({ path: join(output, 'before.png') })
  const { actor } = r
  let reached = false
  for (let i = 0; i < 130; i++) {
    if (r.status !== 'playing') break
    if (r.maskModal) {
      await page.keyboard.press('Enter')
      r = await read()
      continue
    }
    let step = 24
    if (r.turn < 5300) step = 90
    else if (r.turn < 5400) step = 10
    else if (r.turn < 5450) step = 1
    await page.waitForFunction(t => {
      const s = globalThis.testScene
      return s.world.turn >= t || s.world.status !== 'playing' || s.messageModal
    }, r.turn + step)
    r = await read()
    if (!reached && r.turn > 5380) {
      reached = true
      await page.screenshot({ path: join(output, 'last-seconds.png') })
    }
  }
  const screen = page.locator('[data-original-result][data-font-ready=true]')
  await screen.waitFor()
  await screen.getByRole('img', { name: 'Press Space Bar', exact: true }).waitFor()
  assert.equal(await page.locator('.skip-introduction').count(), 0)
  assert.equal(await page.locator('[data-campaign-countdown]').count(), 0)
  await page.screenshot({ path: join(output, 'outcome.png') })
  assert.ok(reached)
  assert.equal(r.status, 'lost')
  assert.equal(r.credits, 1)
  assert.equal(r.actor, undefined)
  assert.ok(report.samples.some(s => s.actor === actor && s.captive && s.timer === 0))
  assert.ok(report.samples.every(s => !s.sounds.some(e => e[1] === 227)))
  assert.deepEqual(
    r.sounds.filter(e => e[0] === 5422).map(e => e[1]),
    [162, 15]
  )
  assert.ok(
    report.samples.some(
      s => s.timer === 0 && s.clock === '00:00' && s.status === 'playing' && s.captive
    )
  )
  await screen.locator('section').click({ position: { x: 12, y: 12 } })
  const before = await read()
  assert.equal(before.mask & 192, 192)
  await page.keyboard.press('Space')
  const selector = page.getByRole('dialog', { name: 'Start game', exact: true })
  await selector.waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  await selector.waitFor({ state: 'hidden' })
  await screen.waitFor()
  const after = await read()
  assert.equal(after.status, 'lost')
  assert.equal(after.mask, before.mask)
  assert.equal(after.flyby, before.flyby)
  return { actor, samples: report.samples.length, end: r, before, after }
}
