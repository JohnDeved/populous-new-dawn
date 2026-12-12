import { openCampaignFromMainMenu, waitForStartupMenu } from './browser-new-game.mjs'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import {
  bindGame,
  collapseCampaignMessages,
  openGame,
  showAllMissions,
  showSelectorControls,
} from './browser-game.mjs'
import { waitForCheckpointReadback } from './checkpoint-readback.mjs'

const missionTwoMessage =
  'Now we must face the Matak Tribe. I sense many Warriors ready to stand against us. In my vision we are aided by magic from a Stone Head. There must be a way to reach it...'
const tornadoGuidance =
  'Shaman, this Stone Head will aid you faster if you command two of your Followers to worship there.'
const tornadoInstruction =
  'Use the Tornado Spell to destroy the Enemy and their buildings before they have a chance to react.'

// Opens message 641 from the strip when it is closed (#1046: it may have been closed
// as a modal box during live play), checks it, and closes the box again.
async function assertMissionTwoMessage(page) {
  const details = page.locator('.campaign-messages details').filter({ hasText: missionTwoMessage })
  if (!(await details.evaluate(node => node.open))) await details.locator('summary').click()
  await details.getByText(missionTwoMessage, { exact: true }).waitFor()
  const icon = details.locator('summary img')
  assert.equal(await icon.getAttribute('src'), '/original/message-type1.png')
  // Type 1 uses HFX 171 at its original size, independent of HUD scaling.
  assert.deepEqual(
    await icon.evaluate(async node => {
      await node.decode()
      const { width, height } = node.getBoundingClientRect()
      return { width, height, naturalWidth: node.naturalWidth, naturalHeight: node.naturalHeight }
    }),
    { width: 25, height: 18, naturalWidth: 25, naturalHeight: 18 }
  )
  const popup = await details.locator('div').evaluate(node => {
    const { top, bottom, height } = node.getBoundingClientRect()
    return { top, bottom, height, viewport: innerHeight }
  })
  assert.ok(popup.height > 40 && popup.top >= 0 && popup.bottom <= popup.viewport, popup)
  await collapseCampaignMessages(page)
}

// #1046: an auto-opened campaign message box pauses the game like the original.
// While waiting on live play, close each box through its summary as a player would.
async function waitClosingBoxes(page, predicate) {
  for (const deadline = Date.now() + 90_000; ; ) {
    if (await page.evaluate(predicate)) return
    if (await page.evaluate(() => !!globalThis.testScene?.messageModal)) await collapseCampaignMessages(page)
    if (Date.now() > deadline) throw new Error('Timed out waiting on live play')
    await page.waitForTimeout(100)
  }
}

// Let every pending message auto-open and close it: an open box pauses the world,
// paused worlds refuse scripted player commands, and the box refuses HUD presses.
async function settleMessageBoxes(page) {
  await waitClosingBoxes(page, () =>
    !globalThis.testScene.messageModal &&
    globalThis.testStore.getWorld().messages.slots.every(message => !message || !(message.flags & 0x20002)))
}

async function assertMatakSwarm(page) {
  const swarm = await page.evaluate(async () => {
    const world = globalThis.testStore.getWorld(),
      { command, setSelection, tick } = await import('/app/model.ts'),
      enemyTeam = world.units.find(
        unit => unit.kind === 'shaman' && unit.team !== 'blue' && unit.team !== 'wild'
      )?.team,
      warriors = world.units
        .filter(unit => unit.team === 'blue' && unit.kind === 'warrior' && unit.hp > 0)
        .slice(0, 6),
      inactive = { mana: world.manaTribes[1].mana, available: world.manaTribes[1].available },
      matakMana = world.manaTribes[3].mana
    globalThis.missionTwoBeforeSwarm = structuredClone(world)
    setSelection(world, warriors.map(unit => unit.id))
    if (!command(world, { x: 83, z: 127 })) throw new Error('Matak approach command failed')
    for (
      let i = 0;
      i < 5000 &&
      !world.projectiles.some(
        projectile => projectile.team === enemyTeam && projectile.spell === 'swarm'
      );
      i++
    )
      tick(world, 1 / 12)
    const projectile = world.projectiles.find(
      projectile => projectile.team === enemyTeam && projectile.spell === 'swarm'
    )
    if (!projectile) throw new Error(`Mission 2 Matak Swarm timed out at turn ${world.turn}`)
    for (let i = 0; i < 100 && !world.effects.some(effect => effect.swarm); i++) tick(world, 1 / 12)
    world.speed = 0
    globalThis.testStore.update()
    const effect = world.effects.find(effect => effect.swarm)
    return {
      effectId: effect?.id,
      effectTribe: effect?.swarm.tribe,
      tribe1: { mana: world.manaTribes[1].mana, available: world.manaTribes[1].available },
      inactive,
      tribe3Mana: world.manaTribes[3].mana,
      matakMana,
      tribe1Casts: world.spellCasts[1][5],
      tribe3Casts: world.spellCasts[3][5],
    }
  })
  assert.ok(swarm.effectId)
  assert.equal(swarm.effectTribe, 3)
  assert.deepEqual(swarm.tribe1, swarm.inactive)
  assert.ok(swarm.tribe3Mana < swarm.matakMana)
  assert.equal(swarm.tribe1Casts, 0)
  assert.equal(swarm.tribe3Casts, 1)
  await page.waitForFunction(effectId => globalThis.testScene.fxMeshes.has(effectId), swarm.effectId)
  await page.evaluate(() => {
    Object.assign(globalThis.testStore.getWorld(), globalThis.missionTwoBeforeSwarm)
    delete globalThis.missionTwoBeforeSwarm
    globalThis.testStore.update()
  })
}

async function assertMatakRaid(page) {
  const raid = await page.evaluate(async () => {
    const world = globalThis.testStore.getWorld(),
      { command, setSelection, tick } = await import('/app/model.ts'),
      { currentPersonOrder } = await import('/app/person-orders.ts'),
      enemyTeam = world.units.find(
        unit => unit.kind === 'shaman' && unit.team !== 'blue' && unit.team !== 'wild'
      )?.team,
      warriors = () =>
        world.units.filter(
          unit => unit.team === 'blue' && unit.kind === 'warrior' && unit.hp > 0
        ),
      tribe1Kills = world.killCredits[0][1]
    globalThis.missionTwoBeforeRaid = structuredClone(world)
    for (let attempts = 0; world.killCredits[0][3] <= 3 && attempts < 8; attempts++) {
      const target = world.units
        .filter(unit => unit.team === enemyTeam && unit.kind !== 'shaman' && unit.hp > 0)
        .sort(
          (a, b) =>
            Math.hypot(a.x + 99, a.z + 105) - Math.hypot(b.x + 99, b.z + 105)
        )[0]
      if (!target) throw new Error('Mission 2 ran out of natural Matak raid prerequisites')
      setSelection(world, warriors().map(unit => unit.id))
      if (!command(world, target)) throw new Error('Mission 2 Matak attack command failed')
      for (let i = 0; i < 10000 && target.hp > 0; i++) tick(world, 1 / 12)
      if (target.hp > 0) throw new Error(`Mission 2 Matak kill timed out at turn ${world.turn}`)
    }
    // Return the trained group to guard the camp so the raiders can regroup
    // without first meeting the surviving Warriors on the outbound march.
    setSelection(world, warriors().map(unit => unit.id))
    if (!command(world, { x: -96, z: -102 })) throw new Error('Warrior recall failed')
    const task = () => world.ai.tasks.find(candidate => candidate.flags & 1 && candidate.type === 20)
    for (let i = 0; i < 5000 && !task(); i++) tick(world, 1 / 12)
    const active = task()
    if (!active) throw new Error(`Mission 2 Matak raid timed out at turn ${world.turn}`)
    const dispatched = () =>
      active.members.length === 2 &&
      active.members.every(id => {
        const unit = world.units.find(candidate => candidate.id === id)
        return unit?.native && currentPersonOrder(world.buildingOrders, unit.native)?.model === 19
      })
    for (let i = 0; i < 2000 && !dispatched(); i++) tick(world, 1 / 12)
    if (!dispatched()) throw new Error(`Matak raid did not dispatch both members by ${world.turn}`)
    const blueHp = world.units
      .filter(unit => unit.team === 'blue' && unit.hp > 0)
      .reduce((sum, unit) => sum + unit.hp, 0)
    for (
      let i = 0;
      i < 5000 &&
      world.units
        .filter(unit => unit.team === 'blue' && unit.hp > 0)
        .reduce((sum, unit) => sum + unit.hp, 0) >= blueHp;
      i++
    )
      tick(world, 1 / 12)
    world.speed = 0
    globalThis.testStore.update()
    return {
      tribe1Kills,
      tribe1KillsAfter: world.killCredits[0][1],
      tribe3Kills: world.killCredits[0][3],
      requested: active.requested,
      mode: active.mode,
      entity: active.entity,
      camp: world.buildings.find(
        building => building.team === 'blue' && building.kind === 'camp'
      )?.id,
      phase: active.phase,
      fallback: active.fallback,
      members: [...active.members],
      active: active.flags & 1,
      damaged:
        world.units
          .filter(unit => unit.team === 'blue' && unit.hp > 0)
          .reduce((sum, unit) => sum + unit.hp, 0) < blueHp,
    }
  })
  assert.equal(raid.tribe1KillsAfter, raid.tribe1Kills)
  assert.ok(raid.tribe3Kills > 3)
  assert.deepEqual(
    {
      requested: raid.requested,
      mode: raid.mode,
      entity: raid.entity,
      phase: raid.phase,
      fallback: raid.fallback,
      active: raid.active,
      damaged: raid.damaged,
    },
    {
      requested: 2,
      mode: 7,
      entity: raid.camp,
      phase: 16,
      fallback: 14,
      active: 1,
      damaged: true,
    }
  )
  await page.waitForFunction(
    ids => ids.every(id => globalThis.testScene.unitMeshes.has(id)),
    raid.members
  )
  await page.evaluate(() => {
    Object.assign(globalThis.testStore.getWorld(), globalThis.missionTwoBeforeRaid)
    delete globalThis.missionTwoBeforeRaid
    globalThis.testStore.update()
  })
}

// Removing the opponents supplies the result but leaves their command
// references behind. Only save the fresh world built by Continue.
async function continueToMissionTwo(page) {
  await settleMessageBoxes(page)
  await page.evaluate(async () => {
    const world = globalThis.testStore.getWorld(),
      { tick } = await import('/app/model.ts')
    world.units = world.units.filter(unit => unit.team === 'blue')
    world.turn = 31
    tick(world, 1 / 12)
    globalThis.testStore.update()
  })
  assert.deepEqual(await page.evaluate(() => globalThis.testStore.getCompletedMissions()), [1])
  // A box that auto-opens around the win pauses the outcome presentation (#1046).
  await waitClosingBoxes(page, () =>
    [...document.querySelectorAll('button')].some(button => /Continue to Mission 2/.test(button.textContent)))
  await page.getByRole('button', { name: 'Continue to Mission 2', exact: false }).click()
  await page.waitForFunction(() => globalThis.testStore.getWorld().outcome.level === 2)
  await bindGame(page)
}

const browser = await chromium.launch({ headless: !process.argv.includes('--headed') })
try {
  const { page, errors } = await openGame(browser)
  assert.equal(await page.getByRole('dialog', { name: 'Start game' }).count(), 0)
  const missionOne = await page.evaluate(() => ({
    height: globalThis.testScene.world.land.heights[0],
    hp: globalThis.testScene.world.units[0].hp,
  }))
  await continueToMissionTwo(page)
  const original = await page.evaluate(() => ({
    level: globalThis.testScene.world.outcome.level,
    height: globalThis.testScene.world.land.heights[0],
    hp: globalThis.testScene.world.units[0].hp,
  }))
  assert.equal(original.level, 2)
  await page.locator('.loading-world').waitFor({ state: 'detached' })
  await page.keyboard.press('Escape')
  await waitClosingBoxes(page, () => {
    const world = globalThis.testStore.getWorld(),
      enemyTeam = world.units.find(
        unit => unit.kind === 'shaman' && unit.team !== 'blue' && unit.team !== 'wild'
      )?.team,
      tower = world.buildings.find(
        building => building.team === enemyTeam && building.kind === 'tower'
      ),
      patrols = world.units.filter(unit => {
        if (unit.team !== enemyTeam || !unit.native) return false
        const id = unit.native.immediateCommand || unit.native.commands[unit.native.commandCursor],
          order = id ? world.buildingOrders.records[id] : null
        return order?.model === 25
      }).length
    return (
      world.turn >= 122 &&
      !(world.inputMask & 128) &&
      world.ai.flags & 0x40000 &&
      tower &&
      world.units.some(unit => unit.inside === tower.id && unit.kind === 'warrior') &&
      patrols === 3 &&
      world.messages.slots[world.lastMessage]?.stringId === 641
    )
  })
  await waitClosingBoxes(page, () => !globalThis.testStore.getWorld().inputMask)
  await assertMissionTwoMessage(page)
  const guidance = await page.evaluate(async () => {
    const world = globalThis.testStore.getWorld(),
      { command, placeBuilding, select, setSelection, tick } = await import('/app/model.ts'),
      bridge = world.shrines.find(shrine => shrine.kind === 'bridgeEffect'),
      tornado = world.shrines.find(shrine => shrine.kind === 'tornado')
    const until = (ready, limit) => {
      for (let i = 0; i < limit && !ready(); i++) tick(world, 1 / 12)
      if (!ready()) throw new Error(`Mission 2 route timed out at turn ${world.turn}`)
    }
    // Start construction on a reproducible simulation turn after the live
    // opening. Frame timing must not choose the raid's initial conditions.
    if (world.turn > 400) throw new Error(`Missed Mission 2 setup at turn ${world.turn}`)
    until(() => world.turn === 400, 400)
    select(world, 'brave')
    if (!placeBuilding(world, 'camp', { x: -99, z: -105 }))
      throw new Error('Mission 2 warrior camp placement failed')
    const camp = world.buildings.find(
      building => building.team === 'blue' && building.kind === 'camp'
    )
    until(() => camp.progress === 1, 3000)
    until(() => !world.units.some(unit => unit.builder), 1000)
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
        world.units.filter(
          unit => unit.team === 'blue' && unit.kind === 'warrior' && unit.hp > 0
        ).length >= 8,
      10000
    )
    select(world, 'shaman')
    if (!command(world, bridge)) throw new Error('Land-raising worship command failed')
    until(() => bridge.uses === 1, 10000)
    until(() => !world.effects.some(effect => effect.kind === 'bridge'), 5000)
    select(world, 'shaman')
    if (!command(world, tornado)) throw new Error('Tornado worship command failed')
    until(() => world.messages.slots.some(message => message?.stringId === 644), 10000)
    select(world, 'brave')
    if (!command(world, tornado)) throw new Error('Follower Tornado worship command failed')
    until(() => world.messages.slots.some(message => message?.stringId === 642), 10000)
    world.speed = 0
    globalThis.testStore.update()
    const message = world.messages.slots.find(message => message?.stringId === 644),
      instruction = world.messages.slots.find(message => message?.stringId === 642)
    return { turn: world.turn, flags: message.flags, lifetime: message.lifetime, view: message.view, warriors: world.units.filter(unit => unit.team === 'blue' && unit.kind === 'warrior' && unit.hp > 0).length, tornado: { flags: instruction.flags, variables: world.ai.variables.slice(9, 12) } }
  })
  const { turn: guidanceTurn, ...guidanceState } = guidance
  assert.ok(guidanceTurn > 700)
  assert.deepEqual(guidanceState, {
    flags: 0x36f1,
    lifetime: 3000,
    view: { cell: 0x60cc, payload: 308 },
    warriors: 8,
    tornado: { flags: 0x2d1, variables: [0, 2, 1] },
  })
  const instruction = page.locator('.campaign-messages details').filter({ hasText: tornadoInstruction })
  await instruction.locator('summary').click()
  await instruction.getByText(tornadoInstruction, { exact: true }).waitFor()
  // #1046: an open box pauses the game (and the flyby) and refuses HUD presses.
  // Close it as a player would before waiting on the flyby or using the Menu.
  await collapseCampaignMessages(page)
  const positioned = page.locator('.campaign-messages details').filter({ hasText: tornadoGuidance })
  assert.equal(await positioned.locator('summary img').getAttribute('src'), '/original/message.png')
  await page.waitForFunction(() => !(globalThis.testScene.world.inputMask & 64))
  await positioned.locator('summary').click()
  await page.getByText(tornadoGuidance, { exact: true }).waitFor()
  assert.deepEqual(
    await page.evaluate(() => {
      const { target } = globalThis.testScene.cameraMotion
      return { x: target.x, y: target.y }
    }),
    { x: 0xcd00, y: 0x6100 }
  )
  await collapseCampaignMessages(page)
  await settleMessageBoxes(page)
  await assertMatakSwarm(page)
  await assertMatakRaid(page)
  const counterattack = await page.evaluate(async () => {
    const world = globalThis.testStore.getWorld(),
      { createLivePerson, syncLivePersonCells } = await import('/app/live-people.ts'),
      { currentPersonOrder } = await import('/app/person-orders.ts'),
      { addUnit, command, select, tick } = await import('/app/model.ts'),
      enemyTeam = world.units.find(
        unit => unit.kind === 'shaman' && unit.team !== 'blue' && unit.team !== 'wild'
      )?.team,
      tower = world.buildings.find(
        building => building.team === enemyTeam && building.kind === 'tower'
      ),
      defender = addUnit(world, enemyTeam, 'warrior', { x: tower.x + 2, z: tower.z })
    defender.native = createLivePerson(world, defender)
    defender.native.state = 17
    syncLivePersonCells(world)
    select(world, 'shaman')
    if (!command(world, tower)) throw new Error('Enemy-tower command failed')
    for (let i = 0; i < 360 && currentPersonOrder(world.buildingOrders, defender.native)?.model !== 19; i++) {
      defender.native.flags3 |= 0x800
      tick(world, 1 / 12)
    }
    defender.native.flags3 &= ~0x800
    const order = currentPersonOrder(world.buildingOrders, defender.native)
    globalThis.testStore.update()
    return { defenderId: defender.id, variables: world.ai.variables.slice(1, 3), model: order?.model, flags: order?.flags, a: order?.a, b: order?.b }
  })
  assert.deepEqual(counterattack, { defenderId: counterattack.defenderId, variables: [1, 1], model: 19, flags: 0x32, a: 0x7c7c, b: 0x0a0a })
  await page.evaluate(async () => {
    const scene = globalThis.testScene
    scene.world.speed = 0
    const { sound } = await import('/app/model.ts')
    sound(scene.world, 0x37, scene.world.units[0])
  })
  await settleMessageBoxes(page)
  await page.getByRole('button', { name: 'Game settings', exact: true }).click()
  const load = page.getByRole('button', { name: 'Load Game', exact: true })
  assert.equal(await load.isDisabled(), true)
  await page.evaluate(() => {
    const { world } = globalThis.testScene,
      [building] = world.buildings,
      [unit] = world.units
    world.turn += 10
    world.land.heights[0] = 17
    unit.hp = 23
    building.burn = { remaining: 127, soundPlaying: true }
  })
  await page.getByRole('button', { name: 'Save Game', exact: true }).click()
  await page.getByRole('button', { name: 'Save checkpoint', exact: true }).click()
  await page.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  assert.equal(await load.isEnabled(), true)
  const saved = await page.evaluate(() => ({
    level: globalThis.testScene.world.outcome.level,
    turn: globalThis.testScene.world.turn,
    height: globalThis.testScene.world.land.heights[0],
    hp: globalThis.testScene.world.units[0].hp,
  }))
  const committed = await waitForCheckpointReadback(
    () => page.evaluate(async () => {
      const database = await new Promise((resolve, reject) => {
        const request = indexedDB.open('populous-new-dawn', 1)
        request.addEventListener('success', () => resolve(request.result))
        request.addEventListener('error', () => reject(request.error))
      })
      try {
        const request = database.transaction('checkpoints').objectStore('checkpoints').get('latest')
        return await new Promise((resolve, reject) => {
          request.addEventListener('success', () => resolve(request.result?.version === 4))
          request.addEventListener('error', () => reject(request.error))
        })
      } finally {
        database.close()
      }
    }),
    { attempts: 300, pause: () => page.waitForTimeout(100) }
  )
  assert.equal(committed, true, 'Checkpoint must commit before reloading')
  await page.reload({ waitUntil: 'networkidle' })
  const startup = page.getByRole('dialog', { name: 'Main menu', exact: true })
  await waitForStartupMenu(page)
  const startupLoad = startup.getByRole('button', { name: 'Load Game', exact: true })
  assert.equal(await startupLoad.evaluate(button => button === document.activeElement), true)
  await openCampaignFromMainMenu(page)
  await page.getByRole('button', { name: 'Start Mission 2', exact: true }).waitFor()
  assert.match(
    await page.getByRole('button', { name: 'Panel Mission 1, completed', exact: true }).textContent(),
    /Completed, ready to replay/
  )
  assert.equal(await page.locator('.world-viewport canvas').count(), 0, 'no hidden fresh scene')
  const missionFour = page.getByRole('button', { name: 'Mission 4', exact: true })
  assert.equal(await page.getByRole('dialog', { name: 'Start game' }).evaluate(dialog => dialog.matches(':modal')), true)
  // The selector opens with its compatibility panel closed. Load Game is
  // available there, while startup focus belongs to the main menu's Load Game.
  const controls = page.getByRole('button', { name: 'Browser controls', exact: true })
  assert.equal(await controls.evaluate(button => button === document.activeElement), true)
  assert.equal(await controls.getAttribute('aria-expanded'), 'false')
  await showSelectorControls(page)
  assert.equal(await page.getByRole('button', { name: 'Load Game', exact: true }).isEnabled(), true)
  await showAllMissions(page)
  await missionFour.focus()
  assert.equal(await missionFour.evaluate(button => button === document.activeElement), true)
  await page.keyboard.press('Enter')
  await bindGame(page)
  await page.waitForFunction(() => globalThis.testScene.world.outcome.level === 4)

  await page.reload({ waitUntil: 'networkidle' })
  await waitForStartupMenu(page)
  await startupLoad.click()
  await bindGame(page)
  await page.waitForFunction(
    expected => {
      const world = globalThis.testScene.world
      return (
        world.turn === expected.turn &&
        world.outcome.level === expected.level &&
        world.land.heights[0] === expected.height &&
        world.units[0].hp === expected.hp
      )
    },
    saved
  )
  const restored = await page.evaluate(defenderId => {
    const world = globalThis.testScene.world,
      defender = world.units.find(unit => unit.id === defenderId),
      person = defender.native ?? defender.entry?.person ?? defender.builder?.person,
      orderId = person.immediateCommand || person.commands[person.commandCursor],
      order = world.buildingOrders.records[orderId]
    return {
      level: world.outcome.level,
      turn: world.turn,
      height: world.land.heights[0],
      hp: world.units[0].hp,
      paused: world.paused,
      soundSerial: world.soundSerial,
      soundCursor: globalThis.testScene.soundSerial,
      soundPlaying: world.buildings[0].burn.soundPlaying,
      guidance: world.messages.slots.find(message => message?.stringId === 644)?.view,
      counterattack: { variables: world.ai.variables.slice(1, 3), model: order.model, flags: order.flags, a: order.a, b: order.b },
    }
  }, counterattack.defenderId)
  assert.deepEqual(restored, {
    level: 2,
    turn: saved.turn,
    height: saved.height,
    hp: saved.hp,
    paused: false,
    soundSerial: restored.soundSerial,
    soundCursor: restored.soundSerial,
    soundPlaying: false,
    guidance: { cell: 0x60cc, payload: 308 },
    counterattack: { variables: [1, 1], model: 19, flags: 0x32, a: 0x7c7c, b: 0x0a0a },
  })
  assert.ok(restored.soundSerial)
  await assertMissionTwoMessage(page)

  await page.reload({ waitUntil: 'networkidle' })
  await openCampaignFromMainMenu(page)
  await page.getByRole('dialog', { name: 'Start game' }).waitFor()
  await page.getByRole('button', { name: 'Panel Mission 1, completed', exact: true }).click()
  await page.getByRole('button', { name: 'Replay Mission 1', exact: true }).click()
  await bindGame(page)
  const fresh = await page.evaluate(() => ({
    turn: globalThis.testScene.world.turn,
    height: globalThis.testScene.world.land.heights[0],
    hp: globalThis.testScene.world.units[0].hp,
  }))
  assert.notEqual(fresh.turn, saved.turn)
  assert.deepEqual({ height: fresh.height, hp: fresh.hp }, missionOne)
  assert.deepEqual(errors, [])

  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  await context.addInitScript(() => {
    Object.defineProperty(IDBFactory.prototype, 'open', {
      value: () => {
        throw new Error('Browser storage disabled for checkpoint check')
      },
    })
  })
  const blocked = await openGame({ newContext: () => context })
  await continueToMissionTwo(blocked.page)
  await blocked.page.locator('.loading-world').waitFor({ state: 'detached' })
  await blocked.page.keyboard.press('Escape')
  await waitClosingBoxes(blocked.page, () => !globalThis.testStore.getWorld().inputMask)
  await settleMessageBoxes(blocked.page)
  await blocked.page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await blocked.page.getByRole('button', { name: 'Save Game', exact: true }).click()
  await blocked.page.getByRole('button', { name: 'Save checkpoint', exact: true }).click()
  await blocked.page
    .getByRole('status')
    .filter({ hasText: 'saved for this session only' })
    .waitFor()
  assert.equal(await blocked.page.evaluate(() => globalThis.testStore.hasCheckpoint()), true)
  assert.deepEqual(blocked.errors, [])
  await context.close()
  console.log('PASS: startup persists campaign completion and restores Mission 2')
} finally {
  await browser.close()
}
