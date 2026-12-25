import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearSelectionWithEscape } from '../browser-game.mjs'

const sail = (turn, spacing, departure, boat, crew) => [
  ...crew.map((id, i) => [turn + spacing * i, [id], { boat }]),
  [departure, [crew[0]], [-125, -27]],
]

// A fixed-turn player route. These IDs are the result of training, conversion
// and boat production on this route. Never substitute, create or revive an actor.
export function rescueOrders(attack) {
  const preachers = [1154, 1155, 1156, 1157, 1158]
  const first = [1167, 1168, 1169, 1170, 1171]
  const last = [1251, 1252, 1253, 1254, 1255]
  const orders = [
    [116, [61, 62, 63, 64, 65, 66, 67, 68, 69, 70], 115],
    [128, [71, 72, 73, 74], 120],
    [140, [76, 77, 78, 79, 80], 116],
    [784, [72], [-59, -23]],
    [846, preachers, [-57, -25]],
    [906, [72], [-57, -25]],
    ...sail(1058, 15, 1170, 1098, preachers),
    [1250, first, [-57, -25]],
    [1382, [73], [-59, -23]],
    [1508, [73], [-57, -25]],
    ...sail(1550, 10, 1630, 1183, first),
    [1650, last, [-57, -25]],
    // Yellow Preacher 4 preaches where they land, on its marker (#1059).
    [1780, preachers, [125, -27]],
    [1982, [74], [-59, -23]],
    [2108, [74], [-57, -25]],
    ...sail(2150, 10, 2220, 1272, last),
    [2370, first, [125, -27]],
    [2400, first, 121],
    [2510, [1530], 158],
    [2510, first, 159],
    [2510, [1154], [115, -27]],
    [2790, first, 160],
    [2800, last, [125, -27]],
    [2834, last, 160],
  ]
  return attack ? orders : orders.filter(([, , target]) => target !== 160)
}

// Also passed directly to page.evaluate. Keep this function self-contained
// so the portable test and the browser exercise the same command sequence.
export async function playOrders({ orders, end }, game) {
  const scene = game ?? globalThis.testSceneRef.current
  const w = scene.world
  const model = game?.model ?? (await import('/app/model.ts'))
  const advanceGame = game?.advanceGame ?? (await import('/app/game-clock.ts')).advanceGame
  const unit = id => w.units.find(o => o.id === id)
  const advance = turn => {
    if (w.turn > turn) throw new Error(`Missed order at ${turn}`)
    while (w.turn < turn) {
      const t = w.turn
      advanceGame(w, scene.gameClock, 1 / 12)
      if (
        w.turn !== t + 1 ||
        w.status !== 'playing' ||
        w.inputMask ||
        w.paused ||
        scene.messageModal
      )
        throw new Error(`Unexpected game interruption at ${t}`)
    }
  }
  const accepted = []
  const { speed } = w
  w.speed = 1
  try {
    for (const [turn, ids, dest] of orders) {
      advance(turn)
      if (!ids.every(id => id !== 161 && unit(id)?.hp > 0 && unit(id).team === 'blue'))
        throw new Error(`Missing follower at ${turn}`)
      let point
      if (Array.isArray(dest)) point = { x: dest[0], z: dest[1] }
      else if (typeof dest === 'number') point = w.buildings.find(o => o.id === dest) ?? unit(dest)
      else {
        const boat = w.vehicles.find(v => v.id === dest.boat)
        if (boat) point = { ...model.browserPosition(boat), id: boat.id }
      }
      if (!point) throw new Error(`Missing target at ${turn}`)
      const { x, z, id } = point
      const target = id === undefined ? { x, z } : { x, z, id }
      model.cancelInteraction(w)
      ids.forEach((v, i) => model.selectUnit(w, v, i !== 0))
      if (w.selected.length !== ids.length || !ids.every(v => w.selected.includes(v)))
        throw new Error(`Failed to select ${ids} at ${turn}`)
      const boats = w.vehicles
        .filter(v => v.passengers.some(i => ids.includes(i)))
        .map(v => [v.id, v.passengers.filter(Boolean)])
      if (!model.command(w, target)) throw new Error(`Order rejected at ${turn}`)
      accepted.push({ turn, ids, target, boats })
    }
    advance(end)
  } finally {
    w.speed = speed
  }
  if (!game) globalThis.testStore.update()
  return accepted
}

// Run via scripts/local-render/harness.mjs. PND_RESCUE=withhold omits
// just the two Prison attacks. The card and terrain use real pointer events.
export default async function followerRescue({ page, openMission, output, receipt }) {
  const arm = process.env.PND_RESCUE ?? 'attack'
  assert.ok(['attack', 'withhold'].includes(arm))
  const attack = arm === 'attack'
  const orders = rescueOrders(attack)
  const report = { arm, commands: [], samples: [] }
  const save = () => writeFileSync(join(output, 'rescue.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  const frames = () =>
    page.evaluate(
      () =>
        new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))
    )
  await page.setViewportSize({ width: 1024, height: 768 })
  await openMission(15, { settleMessages: true })
  if (await button('Resume game').isVisible()) await button('Resume game').click()
  const start = await page.evaluate(() => {
    const scene = globalThis.testSceneRef.current,
      w = scene.world
    w.speed = 0
    const player = w.units.find(u => u.id === 161),
      prison = w.buildings.find(b => b.id === 160)
    const canvas = scene.renderer.domElement
    globalThis.rescue = { w, player, prison }
    document.addEventListener(
      'pointerup',
      e => {
        if (document.elementFromPoint(e.clientX, e.clientY) !== canvas) return
        const p = scene.pick(e)
        globalThis.rescue.release = {
          turn: w.turn,
          mode: w.mode,
          trusted: e.isTrusted,
          button: e.button,
          modified: e.ctrlKey || e.altKey || e.shiftKey || e.metaKey,
          x: e.clientX,
          y: e.clientY,
          position: p,
          person: scene.picking.pickPerson(e) ?? null,
          cell: p && { x: Math.floor(p.x / 2) * 2 + 1, z: -Math.floor(-p.z / 2) * 2 - 1 },
        }
      },
      { capture: true, passive: true }
    )
    return [w.outcome.level, w.capacityPolicy.mode, w.inputMask, w.paused, w.turn]
  })
  assert.deepEqual(start.slice(0, 4), [15, 'scalable', 0, false])
  assert.ok(start[4] <= 116)
  report.start = start
  const advance = async (end, pending = []) => {
    const accepted = await page.evaluate(playOrders, { orders: pending, end })
    report.commands.push(...accepted)
    save()
    await frames()
  }
  const focus = async () => {
    await page.evaluate(() => globalThis.testSceneRef.current.focus({ x: 109, z: -27 }))
    await frames()
  }
  const capture = async (label, turn, free = false, spent = false) => {
    await frames()
    const r = await page.evaluate(async () => {
      const s = globalThis.testSceneRef.current,
        w = s.world,
        { player, prison } = globalThis.rescue
      const { nativePosition } = await import('/app/world-terrain-runtime.ts')
      const { selectionBuilding } = await import('/app/selection-runtime.ts')
      const pos = nativePosition(w, player),
        cell = ((pos.x >> 9) & 127) + 128 * ((pos.y >> 9) & 127)
      const card = document.querySelector('.spell-card[aria-label^="Blast, "]')
      return {
        turn: w.turn,
        timer: w.campaignTimer,
        clock: [w.speed, w.inputMask, w.paused, s.messageModal ?? false, w.status],
        identity:
          w === globalThis.rescue.w &&
          w === globalThis.testStore.getWorld() &&
          player === w.units.find(u => u.id === 161),
        shaman: [
          player.id,
          player.hp,
          player.inside,
          player.native?.state ?? null,
          player.x,
          player.z,
        ],
        prison: [
          w.buildings.includes(prison),
          prison.id,
          prison.hp,
          prison.damageState?.damage ?? 0,
        ],
        cell: [
          cell,
          w.land.flags[cell] & 512,
          w.land.buildingIds[cell] & 1023,
          selectionBuilding(w, pos)?.model ?? 0,
        ],
        visible: [
          s.buildingMeshes.get(160)?.visible ?? false,
          s.unitMeshes.get(161)?.visible ?? false,
        ],
        selected: [...w.selected],
        mode: w.mode,
        stock: [w.shots.blast, w.shots.volcano ?? 0, w.stats.cast],
        casting: player.casting ?? null,
        alternate: !!(w.manaWorld.gameFlags & 32),
        shots: w.projectiles
          .filter(p => p.caster === 161)
          .map(p => [p.spell, p.phase, p.target, p.blastTarget?.personId ?? null]),
        card: card && [
          card.getAttribute('aria-label'),
          card.getAttribute('aria-pressed'),
          card.getAttribute('aria-disabled'),
        ],
        release: globalThis.rescue.release,
      }
    })
    const png = await page.screenshot({ path: join(output, `${label}.png`) })
    report.samples.push({ label, ...r, sha256: createHash('sha256').update(png).digest('hex') })
    save()
    assert.equal(r.turn, turn)
    assert.equal(r.identity, true)
    assert.deepEqual(r.clock, [0, 0, false, false, 'playing'])
    assert.deepEqual(r.shaman.slice(0, 3), [161, 100, free ? null : 160])
    assert.deepEqual(r.prison.slice(0, 3), [!free, 160, free ? 0 : 260])
    assert.deepEqual(r.cell, free ? [1210, 0, 0, 0] : [1210, 512, 160, 19])
    assert.deepEqual(r.stock, spent ? [3, 0, 1] : [4, 0, 0])
    assert.equal(r.alternate, false)
    if (!spent) {
      assert.equal(r.casting, null)
      assert.deepEqual(r.shots, [])
    }
    return r
  }
  const attempt = async (label, turn, free) => {
    await clearSelectionWithEscape(page)
    const spells = page.locator('.dock-tabs button[aria-label="spells"]')
    if ((await spells.getAttribute('aria-pressed')) !== 'true') await spells.click()
    await button('Blast, 4 shots').waitFor()
    await focus()
    const before = await capture(`${label}-before`, turn, free)
    assert.deepEqual(before.selected, [])
    assert.equal(before.mode, null)
    assert.deepEqual(before.visible, [!free, free])
    assert.deepEqual(before.card, ['Blast, 4 shots', 'false', 'false'])
    await button('Blast, 4 shots').click()
    const armed = await capture(`${label}-card`, turn, free)
    assert.equal(armed.mode, free ? 'blast' : null)
    assert.equal(armed.card[1], String(free))
    const point = await page.evaluate(() => {
      const s = globalThis.testSceneRef.current,
        canvas = s.renderer.domElement,
        rect = canvas.getBoundingClientRect()
      const screen = s.screen({ x: 105, z: -31 })
      const x = Math.round(rect.left + (rect.width * (1 + screen.x)) / 2)
      const y = Math.round(rect.top + (rect.height * (1 - screen.y)) / 2)
      const e = { clientX: x, clientY: y }
      if (
        document.elementFromPoint(x, y) !== canvas ||
        s.picking.pickPerson(e) ||
        s.pickUnit(e) ||
        s.picking.pick(e)
      )
        throw new Error('Expected unoccupied ground')
      return { x, y }
    })
    if (!report.point) report.point = point
    assert.deepEqual(point, report.point)
    await page.mouse.click(point.x, point.y)
    const after = await capture(`${label}-field`, turn, free, free)
    const { position, cell, ...release } = after.release
    assert.ok(position)
    assert.deepEqual(release, {
      ...point,
      turn,
      mode: free ? 'blast' : null,
      trusted: true,
      modified: false,
      button: 0,
      person: null,
    })
    assert.deepEqual(cell, { x: 105, z: -31 })
    assert.equal(after.mode, null)
    assert.equal(after.card[1], 'false')
    if (free) {
      assert.equal(after.card[0], 'Blast, 3 shots')
      assert.equal(after.casting.spell, 'blast')
      assert.deepEqual(after.casting.point, cell)
      assert.deepEqual(after.shots, [['blast', 'windup', cell, null]])
    } else {
      assert.deepEqual(after.shaman, before.shaman)
      assert.deepEqual(after.prison, before.prison)
    }
  }
  await advance(116)
  await attempt('captive', 116, false)
  for (const end of [1170, 1630, 2220, 2834, 4399]) {
    const pending = orders.slice(report.commands.length).filter(([turn]) => turn <= end)
    await advance(end, pending)
  }
  assert.equal(report.commands.length, attack ? 39 : 37)
  await focus()
  const last = await capture('final-captive-turn', 4399)
  assert.equal(last.prison[3], attack ? 21964 : 1723)
  await advance(4400)
  await attempt(attack ? 'rescued' : 'withheld', 4400, attack)
  await advance(4415)
  const end = await capture('countdown', 4415, attack, attack)
  assert.equal(end.timer, attack ? null : 985)
  if (!attack) {
    await advance(5400)
    assert.equal((await capture('deadline', 5400)).timer, 0)
  }
  assert.deepEqual(receipt.errors, [])
  return report
}
