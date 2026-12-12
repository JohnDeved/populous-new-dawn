import { bindGame, settleOpeningMessages, showAllMissions } from './browser-game.mjs'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: !process.argv.includes('--headed') })
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } }),
    page = await context.newPage(),
    errors = []
  page.on('pageerror', error => errors.push(error.stack ?? error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(process.env.POPULOUS_URL ?? 'http://localhost:3000', { waitUntil: 'networkidle' })
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 17', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(() => !globalThis.testScene.world.inputMask)
  await page.getByText(/great struggle ahead/).waitFor()
  await settleOpeningMessages(page)
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const press = name => menu.getByRole('button', { name, exact: true }).click()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await press('Options')
  await press('Browser compatibility and help')
  await menu
    .getByText('Claim Armageddon and survive the final arena battle against every tribe.', {
      exact: true,
    })
    .waitFor()
  await press('Back to Options')
  await press('Back')
  await press('Continue Game')

  // Supply worshippers and accelerate the final prayer. This exercises the
  // reward and arena controller without requiring an unassisted campaign win.
  const acquisition = await page.evaluate(async () => {
    const scene = globalThis.testScene,
      world = scene.world,
      { addUnit, browserPosition, command, tick } = await import('/app/model.ts'),
      { syncLivePersonCells } = await import('/app/live-people.ts'),
      { worshipHeadPose } = await import('/app/live-worship.ts'),
      { worshipPositions } = await import('/app/worship.ts'),
      head = world.shrines.find(shrine => shrine.reward === 'armageddon'),
      slots = worshipPositions(worshipHeadPose(world, head)),
      followers = Array.from({ length: head.required }, (_, index) =>
        addUnit(world, 'blue', 'brave', browserPosition(slots[index]))
      )
    world.selected = followers.map(unit => unit.id)
    syncLivePersonCells(world)
    if (!command(world, head)) throw new Error('Armageddon worship order was rejected')
    for (let turn = 0; turn < 8; turn++) tick(world, 1 / 12)
    head.work = head.target * head.required ** 2 - 1
    for (let turn = 0; turn < 8 && !head.uses; turn++) tick(world, 1 / 12)
    for (let turn = 0; turn < 82 && world.gifts.length; turn++) tick(world, 1 / 12)
    world.speed = 0
    scene.onChange()
    return { uses: head.uses, shots: world.shots.armageddon, gifts: world.giftCounts.armageddon }
  })
  assert.deepEqual(acquisition, { uses: 1, shots: 1, gifts: 1 })

  const castPoint = await page.evaluate(async () => {
    const scene = globalThis.testScene,
      world = scene.world,
      { addUnit, spellTargetError } = await import('/app/model.ts'),
      shaman = world.units.find(unit => unit.team === 'blue' && unit.kind === 'shaman'),
      target = { x: shaman.x + 1, z: shaman.z }
    for (let index = 0; index < 90; index++)
      addUnit(world, 'blue', index & 1 ? 'warrior' : 'firewarrior', shaman)
    scene.focus(shaman)
    scene.onChange()
    scene.animate(scene.previous)
    cancelAnimationFrame(scene.frame)
    const point = scene.screen(target, Math.max(0, scene.y(target))),
      rect = scene.container.getBoundingClientRect(),
      center = {
        x: rect.left + ((point.x + 1) * rect.width) / 2,
        y: rect.top + ((1 - point.y) * rect.height) / 2,
      }
    for (let radius = 0; radius <= 40; radius += 2)
      for (let step = 0; step < 16; step++) {
        const event = {
            clientX: center.x + Math.cos((step * Math.PI) / 8) * radius,
            clientY: center.y + Math.sin((step * Math.PI) / 8) * radius,
          },
          picked = scene.pick(event)
        if (picked && !spellTargetError(world, 'armageddon', picked)) return event
      }
    throw new Error('No exposed Armageddon cast target')
  })
  const button = page.getByRole('button', { name: 'Armageddon, 1 shots', exact: true })
  await page.getByRole('button', { name: 'spells', exact: true }).click()
  await button.click()
  await page.mouse.click(castPoint.clientX, castPoint.clientY)

  const cast = await page.evaluate(async () => {
    const scene = globalThis.testScene,
      world = scene.world,
      { tick } = await import('/app/model.ts')
    for (let turn = 0; turn < 180 && !world.effects.some(effect => effect.armageddon); turn++)
      tick(world, 1 / 12)
    const effect = world.effects.find(item => item.armageddon)
    if (!effect) throw new Error('HUD cast did not start Armageddon')
    return {
      id: effect.id,
      remaining: effect.armageddon.terrainRemaining,
      stock: world.shots.armageddon,
      input: world.inputMask,
      special: world.manaWorld.gameFlags & 2,
      phase: effect.armageddon.phase,
    }
  })
  assert.equal(cast.stock, 0)
  assert.equal(cast.input & 32, 32)
  assert.equal(cast.special, 2)
  assert.equal(cast.phase, 0)

  // Armageddon locks ordinary HUD orders. The settings button stays available.
  const settings = page.getByRole('button', { name: 'Game settings', exact: true })
  async function saveArena() {
    await settings.click()
    await press('Save Game')
    await press('Save checkpoint')
    await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
    await page.waitForFunction(() => globalThis.testStore.hasCheckpoint())
    await press('Back')
    await press('Continue Game')
  }
  async function loadArena() {
    await settings.click()
    await press('Load Game')
    await press('Load checkpoint')
    await menu.waitFor({ state: 'hidden' })
    await bindGame(page)
    return page.evaluate(effectId => {
      const scene = globalThis.testScene
      cancelAnimationFrame(scene.frame)
      return scene.world.effects.find(effect => effect.id === effectId).armageddon.terrainRemaining
    }, cast.id)
  }
  await saveArena()
  const advanced = await page.evaluate(async effectId => {
    const world = globalThis.testScene.world,
      { tick } = await import('/app/model.ts')
    tick(world, 1 / 12)
    return world.effects.find(effect => effect.id === effectId).armageddon.terrainRemaining
  }, cast.id)
  assert.equal(advanced, cast.remaining - 1)
  const restored = await loadArena()
  assert.ok(restored > 1)
  assert.equal(restored, cast.remaining)

  async function stones(turns) {
    return page.evaluate(async turns => {
      const scene = globalThis.testScene,
        world = scene.world,
        { tick, nativePosition } = await import('/app/model.ts'),
        { campaignPosition } = await import('/app/campaign-runtime.ts'),
        { terrainPointHeight } = await import('/app/native-terrain.ts')
      for (let t = 0; t < turns; t++) tick(world, 1 / 12)
      scene.focus(campaignPosition(world, 'blue'))
      scene.onChange()
      scene.animate(scene.previous)
      cancelAnimationFrame(scene.frame)
      const visible = scene.decorations.children.filter(
        g => g.name === 'reincarnation-stone' && g.visible
      )
      return {
        turn: world.turn,
        stones: visible.map(g => [
          g.userData.startTribe,
          g.userData.startStone,
          128 * g.position.y -
            terrainPointHeight(world.land, nativePosition(world, g.userData.groundPoint)),
        ]),
        sounds: world.sounds.filter(s => s.cue === 197).map(s => [s.turn, s.x, s.z]),
        dust: world.effects
          .filter(f => f.sprite?.sequence === 'startStoneDust')
          .map(f => [f.x, f.z, f.turnsRemaining]),
      }
    }, turns)
  }
  const initial = await stones(0)
  assert.equal(initial.stones.length, 32)
  assert.ok(initial.stones.every(([, , height]) => height === 0))
  const falling = await stones(18)
  assert.equal(falling.stones.length, 32)
  assert.ok(falling.stones.some(([, index, height]) => index === 7 && height < 0))
  assert.ok(falling.stones.every(([, index, height]) => index >= 5 || height === 0))
  assert.equal(falling.sounds.length, falling.dust.length)
  assert.ok(falling.sounds.length >= 8)
  await saveArena()
  const later = await stones(21)
  assert.ok(later.stones.length < 32)
  assert.equal(await loadArena(), cast.remaining - 18)
  assert.deepEqual(await stones(0), falling)
  assert.deepEqual(await stones(21), later)
  const cleared = await stones(58)
  assert.deepEqual(cleared.stones, [])
  assert.equal(cleared.sounds.length, 32)

  const arena = await page.evaluate(async effectId => {
    const scene = globalThis.testScene,
      world = scene.world,
      { nativePosition, tick } = await import('/app/model.ts'),
      { specialBattlePosition } = await import('/app/special-battle.ts'),
      effect = world.effects.find(item => item.id === effectId)
    for (let turn = 0; turn < 128 && effect.armageddon.phase === 0; turn++) tick(world, 1 / 12)
    scene.onChange()
    scene.animate(scene.previous)
    cancelAnimationFrame(scene.frame)
    const center = nativePosition(world, effect),
      index = ((center.y & 65535) >>> 9) * 128 + ((center.x & 65535) >>> 9)
    return {
      phase: effect.armageddon.phase,
      shamans: world.units.filter(unit => unit.native?.state === 39).length,
      centerHeight: world.land.heights[index],
      meshes: world.units.filter(unit => scene.unitMeshes.has(unit.id)).length,
      units: world.units.length,
      shamansAtRanks: effect.armageddon.participants.every((ids, tribe) => {
        const actual = nativePosition(
            world,
            world.units.find(unit => unit.id === ids[0])
          ),
          expected = specialBattlePosition(
            {
              randomState: world.randomState,
              center,
              directions: effect.armageddon.directions,
              populations: effect.armageddon.populations,
            },
            0,
            tribe
          )
        return (actual.x & 65535) === expected.x && (actual.y & 65535) === expected.y
      }),
    }
  }, cast.id)
  assert.equal(arena.phase, 1)
  assert.equal(arena.shamans, 4)
  assert.equal(arena.centerHeight, 50)
  assert.equal(arena.shamansAtRanks, true)
  assert.equal(arena.meshes, arena.units)
  assert.ok(arena.meshes > 4)

  const result = await page.evaluate(async effectId => {
    const scene = globalThis.testScene,
      world = scene.world,
      { tick } = await import('/app/model.ts'),
      effect = world.effects.find(item => item.id === effectId)
    for (let turn = 0; turn < 1000 && effect.armageddon.phase < 2; turn++) tick(world, 1 / 12)
    for (let turn = 0; turn < 38 && effect.armageddon.commandDelay; turn++) tick(world, 1 / 12)
    // Observe automatic targets before forcing victory. The arena locks player
    // orders, so direct Firewarrior admission must not extend these shots.
    const outside = world.units.filter(unit => {
      if (unit.team !== 'blue' || unit.kind !== 'firewarrior' || unit.target === null) return false
      const target = world.units.find(enemy => enemy.id === unit.target)
      return target && Math.hypot(unit.x - target.x, unit.z - target.z) >= 11
    })
    const earlyShots = outside.filter(unit => unit.fighting || unit.directFire).length
    const engaged = world.units.filter(unit => unit.target !== null || unit.fight).length
    for (const unit of world.units) if (unit.team !== 'blue') unit.hp = 0
    for (let turn = 0; turn < 32 && world.status === 'playing'; turn++) tick(world, 1 / 12)
    scene.onChange()
    return {
      outside: outside.length,
      earlyShots,
      engaged,
      status: world.status,
      input: world.inputMask,
      special: world.manaWorld.gameFlags & 2,
      controller: world.effects.some(item => item.armageddon),
    }
  }, cast.id)
  assert.ok(result.outside > 0, 'expected an automatic Firewarrior target outside radius 11')
  assert.ok(result.engaged > 0)
  assert.deepEqual(result, {
    outside: result.outside,
    earlyShots: 0,
    engaged: result.engaged,
    status: 'won',
    input: 0,
    special: 0,
    controller: false,
  })
  await page.evaluate(() => {
    const scene = globalThis.testScene
    scene.world.speed = 1
    scene.animate(performance.now())
  })
  const stats = page.getByRole('region', { name: 'Level statistics' })
  await stats.getByRole('img', { name: 'Level Status: Completed', exact: true }).waitFor()
  await stats.getByRole('heading', { name: 'Level Won', exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    `PASS: Mission 17 reward, HUD cast, checkpoint ${restored}, ${arena.meshes} staged meshes, ${result.outside} out-of-range automatic targets without shots, and victory teardown`
  )
} finally {
  await browser.close()
}
