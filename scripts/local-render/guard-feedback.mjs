import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkIgnoredGuardKeys } from '../tutorial-browser/m2-pointer-f8.mjs'

export default async function guardFeedback({ page, openMission, output }) {
  const button = name => page.getByRole('button', { name, exact: true })
  const report = { ignored: {} }
  const save = () => writeFileSync(join(output, 'guard.json'), JSON.stringify(report, null, 2))
  const pause = async () => {
    await button('Pause game').click()
    await page.waitForFunction(() => globalThis.testScene.world.paused)
  }
  const status = page.locator('[data-order-announcement] span')
  const banner = page.locator('.world-message')
  const read = () =>
    page.evaluate(() => {
      const w = globalThis.testScene.world
      return {
        turn: w.turn,
        time: w.time,
        selected: [...w.selected],
        shaman: w.units.find(u => u.team === 'blue' && u.kind === 'shaman').id,
        message: w.message,
        serial: w.orderAnnouncementSerial,
        until: w.messageUntil,
        people: w.units
          .filter(u => u.team === 'blue' && u.kind === 'brave')
          .map(u => {
            const p = u.native
            const slot = p?.immediateCommand || p?.commands[p.commandCursor]
            const order = w.buildingOrders.records[slot]
            return {
              id: u.id,
              slot,
              state: p?.state,
              status: p?.commandStatus,
              model: order?.model,
              target: order?.a,
              refs: order?.references,
            }
          }),
      }
    })
  const confirmation = async (label, text) => {
    await page.waitForFunction(
      message => document.querySelector('[data-order-announcement] span')?.textContent === message,
      text
    )
    assert.equal(await status.textContent(), text)
    assert.equal(await banner.count(), 0)
    const result = await read()
    assert.equal(result.message, text)
    assert.ok(result.serial > 0)
    assert.equal(result.until, result.time + 9)
    report[label] = result
    save()
    await page.screenshot({ path: join(output, `${label}.png`) })
    return result
  }

  await openMission(1, { settleMessages: true })
  await button('followers').click()
  if (await button('Resume game').isVisible()) await button('Resume game').click()
  await page.waitForFunction(
    () =>
      Number(
        document
          .querySelector('[aria-label="Housed Braves"] .follower-number')
          ?.getAttribute('aria-label')
      ) >= 2
  )
  await pause()
  report.opening = await read()
  assert.ok(report.opening.selected.every(id => id === report.opening.shaman))
  await page.keyboard.press('g')
  assert.deepEqual(await read(), report.opening)
  assert.equal(await banner.count(), 0)
  assert.equal(await status.count(), 0)
  await page.screenshot({ path: join(output, 'empty.png') })

  if (report.opening.selected.length) await page.keyboard.press('Escape')
  assert.deepEqual((await read()).selected, [])
  await button('Idle Braves').click({ modifiers: ['Shift'] })
  const selected = await read()
  assert.equal(selected.selected.length, 6)
  await checkIgnoredGuardKeys(page, report.ignored, 1)
  assert.deepEqual(await read(), selected)
  await page.keyboard.press('g')
  const queued = await confirmation('queued', 'Selected followers will guard your shaman.')
  const guards = sample => sample.people.filter(p => selected.selected.includes(p.id))
  assert.equal(guards(queued).length, 6)
  const shared = guards(queued)[0].slot
  assert.ok(shared > 0)
  for (const p of guards(queued)) {
    assert.equal(p.model, 30)
    assert.equal(p.target, queued.shaman)
    assert.equal(p.slot, shared)
    assert.equal(p.refs, 6)
    assert.equal(p.state, 19)
    assert.equal(p.status, 0)
  }
  await page.keyboard.press('Escape')
  const pending = await read()
  assert.deepEqual(pending.selected, [])
  await page.keyboard.press('g')
  assert.deepEqual(await read(), pending)
  assert.equal(await status.textContent(), queued.message)
  assert.equal(await banner.count(), 0)

  await button('Resume game').click()
  await page.waitForFunction(ids => {
    const w = globalThis.testScene.world
    return ids.every(id => {
      const p = w.units.find(u => u.id === id).native
      return p.state === 10 && p.commandStatus === 30
    })
  }, selected.selected)
  await pause()
  report.adopted = await read()
  save()
  assert.ok(report.adopted.turn > queued.turn)
  assert.deepEqual(report.adopted.selected, [])
  assert.ok(
    guards(report.adopted).every(p => p.slot === shared && p.state === 10 && p.status === 30)
  )
  await page.keyboard.press('g')
  const released = await confirmation('released', 'Your followers stop guarding your shaman.')
  assert.equal(released.serial, queued.serial + 1)
  assert.ok(guards(released).every(p => !p.slot && p.status === 0))
  await page.keyboard.press('g')
  assert.deepEqual(await read(), released)
  assert.equal(await banner.count(), 0)
  assert.equal(await status.textContent(), released.message)
  return report
}
