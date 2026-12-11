import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const instruction =
  'Use the Tornado Spell to destroy the Enemy and their buildings before they have a chance to react.'

// Browser-evaluated. The route issues public commands and advances ordinary simulation turns.
async function earnInstruction() {
  const world = window.testStore.getWorld(),
    { command, placeBuilding, select, setSelection, tick } = await import('/app/model.ts'),
    bridge = world.shrines.find(shrine => shrine.kind === 'bridgeEffect'),
    tornado = world.shrines.find(shrine => shrine.kind === 'tornado')
  const until = (ready, limit, label) => {
    for (let i = 0; i < limit && !ready(); i++) tick(world, 1 / 12)
    if (!ready()) throw new Error(`${label} timed out at turn ${world.turn}`)
  }
  until(() => world.turn >= 122, 200, 'Mission 2 opening state')
  select(world, 'brave')
  if (!placeBuilding(world, 'camp', { x: -99, z: -105 }))
    throw new Error('Mission 2 warrior camp placement failed')
  const camp = world.buildings.find(
    building => building.team === 'blue' && building.kind === 'camp'
  )
  until(() => camp.progress === 1, 3000, 'Mission 2 warrior camp construction')
  until(() => !world.units.some(unit => unit.builder), 1000, 'Mission 2 builders')
  setSelection(
    world,
    world.units
      .filter(unit => unit.team === 'blue' && unit.kind === 'brave' && unit.hp > 0)
      .slice(0, 8)
      .map(unit => unit.id)
  )
  if (!command(world, camp)) throw new Error('Mission 2 warrior training command failed')
  until(
    () =>
      world.units.filter(unit => unit.team === 'blue' && unit.kind === 'warrior' && unit.hp > 0)
        .length >= 8,
    10000,
    'Mission 2 warrior training'
  )
  select(world, 'shaman')
  if (!command(world, bridge)) throw new Error('Mission 2 Land Bridge worship command failed')
  until(() => bridge.uses === 1, 10000, 'Mission 2 Land Bridge worship')
  until(
    () => !world.effects.some(effect => effect.kind === 'bridge'),
    5000,
    'Mission 2 Land Bridge effect'
  )
  select(world, 'shaman')
  if (!command(world, tornado)) throw new Error('Mission 2 Tornado worship command failed')
  until(
    () => world.messages.slots.some(message => message?.stringId === 644),
    10000,
    'Mission 2 positioned message'
  )
  select(world, 'brave')
  if (!command(world, tornado)) throw new Error('Mission 2 follower Tornado worship command failed')
  until(
    () => world.messages.slots.some(message => message?.stringId === 642),
    10000,
    'Mission 2 Tornado instruction'
  )
  window.testStore.update()
}

// Browser-evaluated. Snapshot scalar fields so subsequent turns cannot mutate the observation.
function installObserver() {
  window.observeMissionTwoNotice = world => ({
    level: world.outcome.level,
    turn: world.turn,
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
  assert.equal(sample.latch, 1)
  assert.equal(sample.notices.length, 1)
  const [notice] = sample.notices
  assert.equal(notice.stringId, 642)
  assert.equal(notice.flags, 0x2d1)
  assert.equal(notice.lifetime, 0)
  return notice
}

export default async function missionTwoNotice({
  page,
  openMission,
  observeCheckpoint,
  root,
  output,
  receipt,
}) {
  assert.ok(receipt.profile, 'Use the same owned profile and port for both runs')
  const moduleAt = path => import(pathToFileURL(resolve(root, path)).href)
  const { bindGame, settleOpeningMessages } = await moduleAt('scripts/browser-game.mjs')
  const { waitForCheckpointReadback } = await moduleAt('scripts/checkpoint-readback.mjs')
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
    await openMission(2)
    await settleOpeningMessages(page)
    if (await button('Resume game').isVisible()) await button('Resume game').click()
    await page.evaluate(earnInstruction)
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
    return { phase: 'save', earned, saved }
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
  await page.evaluate(() => {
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
  const polls = await page.evaluate(async turn => {
    const world = window.testStore.getWorld(),
      { tick } = await import('/app/model.ts')
    const next = turn + ((49 - (turn % 64) + 64) % 64)
    if (world.turn > next || world.paused)
      throw Error('Missed first eligible post-load poll: ' + world.turn)
    const result = []
    for (const old of [next, next + 64]) {
      while (world.turn < old) tick(world, 1 / 12)
      tick(world, 1 / 12)
      result.push(window.observeMissionTwoNotice(world))
    }
    window.testStore.update()
    return result
  }, disk.turn)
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
