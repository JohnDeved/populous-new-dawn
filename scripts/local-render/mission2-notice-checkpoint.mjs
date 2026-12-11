import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { bindGame, showAllMissions, settleOpeningMessages } from '../browser-game.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import { earnTornadoNotice } from '../mission2-tornado-route.mjs'

const instruction =
  'Use the Tornado Spell to destroy the Enemy and their buildings before they have a chance to react.'

// Browser-evaluated. Snapshot scalar fields so subsequent turns cannot mutate the observation.
function installObserver() {
  window.observeMissionTwoNotice = world => ({
    level: world.outcome.level,
    turn: world.turn,
    speed: world.speed,
    latch: world.ai.variables[11],
    notices: world.messages.slots
      .filter(message => message?.stringId === 642)
      .map(({ stringId, serial, lifetime, flags, age }) => ({
        stringId,
        serial,
        lifetime,
        flags,
        age,
      })),
  })
}

function assertInstruction(sample) {
  assert.equal(sample.level, 2)
  assert.equal(sample.speed, 1)
  assert.equal(sample.latch, 1)
  assert.equal(sample.notices.length, 1)
  const [notice] = sample.notices
  assert.equal(notice.stringId, 642)
  // Rendered presentation sets the two vertical-motion flags between simulation turns.
  assert.equal(notice.flags & ~0xc0000, 0x2d1)
  assert.equal(notice.lifetime, 0)
  return notice
}

export default async function missionTwoNotice({ page, observeCheckpoint, output, receipt }) {
  assert.ok(receipt.profile, 'Use the same owned profile and port for both runs')
  // Playwright evaluates the function in the page for both the live and stored World.
  await page.evaluate(installObserver)
  const live = () =>
    page.evaluate(() => window.observeMissionTwoNotice(window.testStore.getWorld()))
  const button = name => page.getByRole('button', { name, exact: true })
  const badge = serial =>
    page.locator('.campaign-messages details[data-message-serial="' + serial + '"]')
  async function closedBadge(serial, filename) {
    const details = badge(serial)
    assert.equal(await details.locator('p').textContent(), instruction)
    assert.equal(await details.evaluate(node => node.open), false)
    // Native details/summary role mapping varies by Chromium version.
    const control = details.locator('summary[aria-label="Read campaign message"]')
    await control.waitFor({ state: 'visible' })
    assert.equal(await control.locator('img').getAttribute('src'), '/original/message.png')
    await page.screenshot({ path: resolve(output, filename) })
  }
  if (receipt.profile.mode === 'created') {
    assert.equal(receipt.profile.checkpointAtStart, null)
    await showAllMissions(page)
    await button('Mission 2').click()
    await bindGame(page)
    await page.waitForFunction(
      () => window.testScene.world.flyby.flags & 1 || !window.testScene.world.inputMask
    )
    await settleOpeningMessages(page)
    if (await button('Resume game').isVisible()) await button('Resume game').click()
    const { earnedPoll, instruction: created } = await page.evaluate(earnTornadoNotice)
    assert.equal(created.flags, 0x2d1)
    const earned = await live(),
      notice = assertInstruction(earned)
    await closedBadge(notice.serial, 'earned-unread-642.png')
    await button('Game settings').click()
    const menu = page.locator('dialog[data-original-pause-menu]')
    await menu.getByRole('button', { name: 'Save Game', exact: true }).click()
    await menu.getByRole('button', { name: 'Save checkpoint', exact: true }).click()
    const saved = await live()
    assert.equal(saved.notices[0].serial, notice.serial)
    assert.ok(
      await waitForCheckpointReadback(async () => {
        const row = await observeCheckpoint('public Save Game')
        return row.checkpoint?.level === 2 && row.checkpoint.turn === saved.turn
      })
    )
    return { phase: 'save', earnedPoll, earned, saved }
  }
  assert.ok(receipt.profile.previousRun.cleanupVerified)
  const disk = await page.evaluate(async () => {
    const db = await new Promise((ok, fail) => {
      const req = indexedDB.open('populous-new-dawn')
      req.onsuccess = () => ok(req.result)
      req.onerror = () => fail(req.error)
    })
    try {
      const row = await new Promise((ok, fail) => {
        const tx = db.transaction('checkpoints', 'readonly')
        const req = tx.objectStore('checkpoints').get('latest')
        tx.oncomplete = () => ok(req.result)
        tx.onabort = () => fail(tx.error)
      })
      return window.observeMissionTwoNotice(row.world)
    } finally {
      db.close()
    }
  })
  const savedNotice = assertInstruction(disk)
  assert.equal(disk.turn, receipt.profile.checkpointAtStart.turn)
  await page.evaluate(async () => {
    const { GameScene } = await import('/app/scene.ts')
    // Hold the first real render while the closed badge is captured. Leave the saved World at 1x.
    const start = GameScene.prototype.start
    GameScene.prototype.start = function () {
      GameScene.prototype.start = start
      if (!start.call(this)) return false
      cancelAnimationFrame(this.frame)
      this.animate(performance.now())
      cancelAnimationFrame(this.frame)
      this.frame = 0
      return true
    }
    const main = document.querySelector('main')
    let fiber = main[Object.keys(main).find(key => key.startsWith('__reactFiber'))],
      store
    for (; fiber && !store; fiber = fiber.return)
      for (let hook = fiber.memoizedState; hook; hook = hook.next)
        if (hook.memoizedState?.subscribe && hook.memoizedState?.getWorld) {
          store = hook.memoizedState
          break
        }
    if (!store) throw Error('Game store unavailable before public Load')
    const before = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const after = store.getWorld()
      if (before === after) return
      window.missionTwoLoadBoundary = window.observeMissionTwoNotice(after)
      unsubscribe()
    })
  })
  await page
    .getByRole('dialog', { name: 'Main menu', exact: true })
    .getByRole('button', { name: 'Load Game', exact: true })
    .click()
  const boundary = await page.evaluate(() => window.missionTwoLoadBoundary)
  assert.deepEqual(boundary, disk)
  await bindGame(page)
  assert.equal((await live()).turn, disk.turn)
  await closedBadge(savedNotice.serial, 'first-resumed-unread-642.png')
  await page.evaluate(turn => {
    const scene = window.testScene,
      world = scene.world,
      clock = scene.gameClock,
      afterTurn = clock.afterTurn,
      first = turn + ((49 - (turn % 64) + 64) % 64) + 1
    window.missionTwoPolls = []
    clock.afterTurn = () => {
      afterTurn()
      if (world.turn === first || world.turn === first + 64) {
        window.missionTwoPolls.push(window.observeMissionTwoNotice(world))
        if (world.turn === first + 64) clock.afterTurn = afterTurn
      }
    }
    scene.previous = null
    scene.frame = requestAnimationFrame(scene.animate)
  }, disk.turn)
  await page.waitForFunction(() => window.missionTwoPolls.length === 2, null, { timeout: 60000 })
  const polls = await page.evaluate(() => window.missionTwoPolls)
  for (const sample of polls) {
    const notice = assertInstruction(sample)
    assert.equal(notice.serial, savedNotice.serial)
    assert.equal(notice.age, savedNotice.age + sample.turn - disk.turn)
    assert.equal(sample.turn % 64, 50)
  }
  await closedBadge(savedNotice.serial, 'reopened-unread-642.png')
  // Use keyboard activation on this badge; no pointer substitution if summaries overlap.
  await badge(savedNotice.serial).locator('summary').focus()
  await page.keyboard.press('Enter')
  await badge(savedNotice.serial)
    .getByText(instruction, { exact: true })
    .waitFor({ state: 'visible' })
  await page.screenshot({ path: resolve(output, 'manually-opened-642.png') })
  return { phase: 'fresh browser load', disk, boundary, polls }
}
