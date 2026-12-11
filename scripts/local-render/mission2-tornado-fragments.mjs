import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import rules from '../../app/original-rules.json' with { type: 'json' }
import { bindGame, effectPixels, showAllMissions, settleOpeningMessages } from '../browser-game.mjs'

async function earnAndApproach() {
  const { select, command, tick, spellTargetError } = await import('/app/model.ts')
  const w = window.testStore.getWorld()
  const bridge = w.shrines.find(head => head.kind === 'bridgeEffect')
  const head = w.shrines.find(head => head.kind === 'tornado')
  const target = w.buildings.find(
    b =>
      b.team === 'green' &&
      b.kind === 'hut' &&
      Math.hypot(b.x - 103.1171875, b.z - 117.0703125) < 0.1
  )
  if (head.id !== 56 || !target || w.shots.tornado !== 0)
    throw Error('Unexpected Mission 2 opening')
  const until = (ready, budget, label) => {
    for (let i = 0; i < budget && !ready(); i++) tick(w, 1 / 12)
    if (!ready()) throw Error(label + ' failed at turn ' + w.turn)
  }
  const order = (kind, point) => {
    select(w, kind)
    if (!command(w, point)) throw Error('Failed ' + kind + ' order at ' + w.turn)
  }
  until(() => w.turn >= 122, 200, 'Opening')
  order('shaman', bridge)
  until(() => bridge.uses === 1, 3000, 'Bridge worship')
  until(() => !w.effects.some(fx => fx.kind === 'bridge'), 1000, 'Bridge completion')
  order('shaman', head)
  until(() => w.messages.slots.some(m => m?.stringId === 644), 3000, 'Tornado guidance')
  order('brave', head)
  until(() => w.shots.tornado > 0, 3000, 'Earned Tornado')
  const earned = { turn: w.turn, stock: w.shots.tornado, uses: head.uses, head: head.id }
  if (!earned.uses) throw Error('Tornado stock preceded worship')
  order('shaman', { x: target.x, z: target.z + 8 })
  until(() => !spellTargetError(w, 'tornado', target), 3000, 'Shaman enters casting range')
  for (let i = 0; i < 8; i++) tick(w, 1 / 12)
  window.testStore.update()
  return {
    earned,
    building: { id: target.id, x: target.x, z: target.z, hp: target.hp },
    turn: w.turn,
  }
}

export default async function missionTwoTornadoFragments({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 2', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(
    () => window.testScene.world.flyby.flags & 1 || !window.testScene.world.inputMask
  )
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  const route = await page.evaluate(earnAndApproach)
  // Complete any authored cinematic through its normal interaction before the cast.
  const skip = page.locator('.skip-introduction')
  if (await skip.isVisible()) await skip.click()
  await page.waitForFunction(() => !window.testStore.getWorld().inputMask)
  await settleOpeningMessages(page)
  if (await resume.isVisible()) await resume.click()

  const target = await page.evaluate(async building => {
    const s = window.testScene,
      w = s.world
    const { tick, spellTargetError } = await import('/app/model.ts')
    // Hold the frame clock and explicitly render samples so short-lived fragments are observable.
    cancelAnimationFrame(s.frame)
    if (w.turn > 1800) throw Error('Mission opening passed the comparison turn: ' + w.turn)
    while (w.turn < 1800) tick(w, 1 / 12)
    s.focus(building)
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    const p = s.screen(building),
      box = s.renderer.domElement.getBoundingClientRect()
    const centerX = Math.round(box.left + ((p.x + 1) * box.width) / 2)
    const centerY = Math.round(box.top + ((1 - p.y) * box.height) / 2)
    const candidates = []
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const x = centerX + dx,
          y = centerY + dy,
          point = s.pick({ clientX: x, clientY: y })
        if (
          !point ||
          document.elementFromPoint(x, y) !== s.renderer.domElement ||
          spellTargetError(w, 'tornado', point)
        )
          continue
        candidates.push({
          x,
          y,
          point,
          offset: Math.hypot(point.x - building.x, point.z - building.z),
        })
      }
    const pointer = candidates.sort((a, b) => a.offset - b.offset)[0]
    if (!pointer || pointer.offset > 1) throw Error('Hut center has no castable canvas point')
    return pointer
  }, route.building)
  const spells = page.getByRole('button', { name: 'spells', exact: true })
  if ((await spells.getAttribute('aria-pressed')) !== 'true') await spells.click()
  await page.getByRole('button', { name: /^Tornado, / }).click()
  const before = await page.evaluate(() => {
    const w = window.testStore.getWorld()
    if (w.mode !== 'tornado' || w.paused || w.inputMask)
      throw Error('HUD failed to arm the earned spell')
    window.tornadoNoCast = structuredClone(w)
    const s = window.testScene,
      gl = s.renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      turn: w.turn,
      shots: w.shots.tornado,
      casts: w.stats.cast,
      size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    }
  })
  await page.mouse.click(target.x, target.y)
  const cast = await page.evaluate(() => {
    const w = window.testStore.getWorld()
    return {
      turn: w.turn,
      shots: w.shots.tornado,
      casts: w.stats.cast,
      projectiles: w.projectiles.filter(p => p.spell === 'tornado').map(p => p.id),
    }
  })
  assert.equal(cast.casts, before.casts + 1)
  assert.equal(cast.turn, before.turn)
  assert.equal(cast.shots, before.shots - 1)
  assert.equal(cast.projectiles.length, 1)
  const advance = (phase, prior) =>
    page.evaluate(
      async ({ phase, prior, building }) => {
        const s = window.testScene,
          w = s.world,
          control = window.tornadoNoCast
        const { tick } = await import('/app/model.ts')
        const { ensureBuildingDamage } = await import('/app/building-damage.ts')
        const newLogIds = (world, first) => world.trees
          .filter(t => t.id >= first && t.model === 11 && t.sceneryBirth === 'loose-log' && t.logs === 1)
          .map(t => t.id)
        for (let i = 0; i < 350; i++) {
          const firstId = w.nextId, controlFirst = control.nextId
          const targetBefore = w.buildings.find(b => b.id === building.id)
          const workBefore = phase === 'impact' && targetBefore
            ? (targetBefore.damageState ?? ensureBuildingDamage({ ...targetBefore })).plan.remaining
            : null
          const source = prior?.owner && w.effects.find(f => f.id === prior.owner)?.tornado
          const center = source ? [source.x, source.y, source.h] : null
          tick(w, 1 / 12)
          tick(control, 1 / 12)
          if (control.turn !== w.turn) throw Error('No-cast control turn mismatch')
          const unhit = control.buildings.find(b => b.id === building.id)
          if (
            unhit?.hp !== building.hp ||
            control.effects.some(f => f.tornado || f.debris?.tornadoId != null)
          )
            throw Error('Continuing no-cast control diverged at ' + control.turn)
          const hut = w.buildings.find(b => b.id === building.id)
          const fragments = w.effects.filter(f => f.debris?.visible)
          const linked = fragments.filter(
            f =>
              f.debris.flags2 & 0x4000 &&
              w.effects.some(owner => owner.tornado && owner.id === f.debris.tornadoId)
          )
          let match
          if (phase === 'impact' && hut?.hp < building.hp)
            match = linked[0] ?? fragments.find(f => f.id >= firstId)
          if (phase === 'carried') match = linked.find(f => f.id === prior.id)
          if (phase === 'released')
            match = fragments.find(
              f =>
                f.id === prior.id &&
                f.debris.tornadoId === undefined &&
                !(f.debris.flags2 & 0x4000) &&
                (f.debris.flags2 & 0x82000) === 0x82000
            )
          if (phase === 'flight')
            match = fragments.find(
              f =>
                f.id === prior.id &&
                !(f.debris.flags2 & 0x4000) &&
                [f.debris.x, f.debris.y, f.debris.h].some((v, j) => v !== prior.position[j])
            )
          if (!match) continue
          const d = match.debris
          s.animate(s.previous)
          cancelAnimationFrame(s.frame)
          const group = s.fxMeshes.get(match.id)
          if (!group?.visible) throw Error('Fragment has no visible scene group: ' + match.id)
          return {
            turn: w.turn,
            phase,
            id: match.id,
            ids: linked.map(f => f.id),
            owner: d.tornadoId ?? null,
            phaseValue: d.tornadoPhase ?? null,
            flags2: d.flags2,
            position: [d.x, d.y, d.h],
            centerBeforeTurn: center,
            velocity: d.velocity,
            wood: newLogIds(w, firstId),
            controlWood: newLogIds(control, controlFirst),
            firstFace: w.effects.filter(f => f.id >= firstId && f.debris)
              .reduce((first, f) => Math.min(first, f.id), Infinity),
            workBefore,
            workAfter: hut?.damageState?.plan.remaining,
            hp: hut?.hp ?? 0,
            controlHp: unhit.hp,
            controlTurn: control.turn,
            rendered: group.visible,
          }
        }
        throw Error('No observed ' + phase + ' fragment by turn ' + w.turn)
      },
      { phase, prior, building: route.building }
    )
  async function capture(sample, name) {
    sample.pixels = await effectPixels(page, [sample.id])
    await page.evaluate(() => {
      const s = window.testScene
      s.renderer.render(s.scene, s.camera)
    })
    await page.screenshot({ path: resolve(output, name + '.png') })
  }
  const impact = await advance('impact', null)
  await capture(impact, 'impact')
  writeFileSync(
    resolve(output, 'impact.json'),
    JSON.stringify({ route, target, before, cast, impact }, null, 2)
  )
  assert.ok(impact.owner, 'The first lost Hut face must link to the casting Tornado')
  assert.equal(impact.wood.length, 1)
  assert.deepEqual(impact.controlWood, [])
  assert.equal(impact.firstFace, impact.wood[0] + 1)
  assert.ok(impact.id >= impact.firstFace)
  assert.equal(impact.workBefore - impact.workAfter, 100)
  assert.ok(impact.hp < impact.controlHp)
  assert.equal(impact.phaseValue, (impact.id & 7) + 1)
  const carried = await advance('carried', impact)
  assert.equal(carried.owner, impact.owner)
  assert.equal(carried.phaseValue, impact.phaseValue + 1)
  const angle = (323 * impact.phaseValue) & 2047
  const radius = Math.trunc((((19402 * impact.phaseValue) >> 8) * 255) / 1440)
  assert.deepEqual(carried.position.slice(0, 2), [
    (carried.centerBeforeTurn[0] + (Math.imul(rules.sine[(angle + 512) & 2047], radius) >> 16)) &
      65535,
    (carried.centerBeforeTurn[1] + (Math.imul(rules.sine[angle], radius) >> 16)) & 65535,
  ])
  await capture(carried, 'carried')
  const released = await advance('released', carried)
  assert.equal(released.phaseValue, 20)
  assert.equal(released.velocity.y, 230)
  await capture(released, 'released')
  const flight = await advance('flight', released)
  assert.equal(flight.turn, released.turn + 1)
  await capture(flight, 'independent-flight')
  assert.ok(
    carried.pixels + released.pixels + flight.pixels > 0,
    'Tracked face never contributed a rendered pixel'
  )
  return { route, target, before, cast, impact, carried, released, flight }
}
