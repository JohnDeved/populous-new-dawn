import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages } from './browser-game.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const runs = []
try {
  for (const label of ['clock', 'flag', 'ordinary']) {
    const { page, errors } = await openGame(browser, 1)
    await settleOpeningMessages(page)
    const resume = page.getByRole('button', { name: 'Resume game', exact: true })
    if (await resume.isVisible()) await resume.click()
    const rows = await page.evaluate(label => {
      const s = window.testScene,
        w = s.world
      cancelAnimationFrame(s.frame)
      function advance(turn) {
        for (let i = 0; w.turn < turn && i < 400; i++) {
          s.animate(s.previous + 1000 / 24)
          cancelAnimationFrame(s.frame)
        }
        if (w.turn !== turn) throw Error('Expected ' + turn + ' at ' + w.turn)
      }
      advance(143)
      const huts = w.buildings
        .filter(b => b.kind === 'hut' && b.team === 'blue')
        .sort((a, b) => a.id - b.id)
      const people = w.units
        .filter(u => u.kind === 'brave' && u.team === 'blue' && u.idleTurns === 19)
        .sort((a, b) => a.id - b.id)
      const read = () => ({
        turn: w.turn,
        flags: w.manaWorld.gameFlags,
        huts: huts.map(b => [b.id, b.counter]),
        people: people.map(u => [u.id, u.work, u.inside, u.path.length]),
      })
      const states = [read()]
      if (label === 'clock') huts[0].counter--
      if (label === 'flag') w.manaWorld.gameFlags |= 8
      for (const turn of [144, 145, 167]) {
        advance(turn)
        states.push(read())
      }
      // Frame the two Huts after measuring. Do not advance the simulation.
      s.focus({ x: -6, z: 37 })
      s.startGroundView(3, Math.PI / 4)
      for (let i = 0; i < 18; i++) s.updateCameraMotion(1 / 24)
      s.onChange()
      s.animate(s.previous)
      cancelAnimationFrame(s.frame)
      if (w.turn !== 167) throw Error('Camera advanced simulation')
      return states
    }, label)
    await page.screenshot({ path: out + '/' + label + '.png' })
    runs.push({ label, rows, errors })
    console.log(label, JSON.stringify(rows))
    writeFileSync(out + '/runs.json', JSON.stringify(runs))
    await page.context().close()
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}

for (const { label, rows } of runs) {
  const [before, first, second, arrival] = rows
  assert.deepEqual(before.huts, [
    [36, 143],
    [37, 143],
  ])
  assert.equal(before.flags, 64)
  assert.equal(before.people.length, 2)
  const targets = row => row.people.map(([, work, inside]) => [work, inside])
  const idle = [
    [null, null],
    [null, null],
  ]
  assert.deepEqual(targets(before), idle)
  assert.deepEqual(
    targets(first),
    label === 'flag'
      ? idle
      : [
          [label === 'clock' ? null : 36, null],
          [37, null],
        ],
    label
  )
  assert.deepEqual(
    targets(second),
    label === 'flag'
      ? idle
      : [
          [36, null],
          [37, null],
        ],
    label
  )
  assert.deepEqual(
    targets(arrival),
    label === 'flag'
      ? idle
      : [
          [36, 36],
          [37, 37],
        ],
    label
  )
}
console.log('PASS: Mission 1 ordinary arrivals, isolated Hut clock and recruitment veto')
