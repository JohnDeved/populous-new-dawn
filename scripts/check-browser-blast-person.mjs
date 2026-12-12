// #74. Stock Mission 22 with a controlled camera and simulation clock.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { bindGame, openGame, settleOpeningMessages } from './browser-game.mjs'

const output = process.argv[2]
assert.ok(output, 'Supply an output directory for the trace and screenshots')
mkdirSync(output, { recursive: true })
const button = (page, name) => page.getByRole('button', { name, exact: true })
const blast = page => page.getByRole('button', { name: /^Blast, [1-9] shots/ })

async function approach(page) {
  await settleOpeningMessages(page)
  const resume = button(page, 'Resume game')
  if (await resume.isVisible()) await resume.click()
  await page.evaluate(() => {
    const s = window.testScene
    cancelAnimationFrame(s.frame)
    s.world.speed = 0
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
  })
  await button(page, 'Select shaman').click()
  await blast(page).click({ button: 'right', modifiers: ['Control'] })
  // Pick exposed terrain for approach only, before arming Blast.
  for (const target of [
    { x: 0, z: -45 },
    { x: 20, z: -45 },
    { x: 27, z: -33 },
  ]) {
    const click = await page.evaluate(point => {
      const s = window.testScene
      s.focus(point)
      for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
      s.onChange()
      s.renderer.render(s.scene, s.camera)
      const p = s.screen(point),
        r = s.container.getBoundingClientRect()
      for (let radius = 0; radius <= 12; radius += 2)
        for (let step = 0; step < 16; step++) {
          const x = r.left + ((p.x + 1) * r.width) / 2 + radius * Math.cos((step * Math.PI) / 8),
            y = r.top + ((1 - p.y) * r.height) / 2 + radius * Math.sin((step * Math.PI) / 8)
          const e = { clientX: x, clientY: y },
            picked = s.pick(e)
          if (
            picked &&
            document.elementFromPoint(x, y) === s.renderer.domElement &&
            !s.pickUnit(e) &&
            !s.pickWorldObject(e) &&
            Math.hypot(picked.x - point.x, picked.z - point.z) < 2
          )
            return { x, y, picked }
        }
      throw Error('Missing exposed shore waypoint')
    }, target)
    await page.mouse.click(click.x, click.y)
    await page.evaluate(async ({ x, z }) => {
      const w = window.testScene.world,
        { tick } = await import('/app/model.ts'),
        shaman = w.units.find(u => u.kind === 'shaman' && u.team === 'blue')
      for (let i = 0; i < 1000 && shaman.hp > 0; i++) {
        if (Math.hypot(shaman.x - x, shaman.z - z) < 2) return
        tick(w, 1 / 12)
      }
      throw Error('Shaman did not reach ' + JSON.stringify({ x, z }))
    }, click.picked)
  }
}

// Observe the winners consumed by the real handlers. Never pre-query a pixel.
function observe() {
  const s = window.testScene,
    p = s.picking,
    old = p.pickPerson,
    desc = Object.getOwnPropertyDescriptor(p, 'pickPerson')
  const events = [],
    types = ['pointermove', 'pointerdown', 'pointerup']
  const position = e => ({
    x: e.clientX,
    y: e.clientY,
    render: s.renderer.info.render.frame,
    turn: s.world.turn,
  })
  const log = e =>
    events.push({
      ...position(e),
      event: e.type,
      button: e.button,
      canvas: e.target === s.renderer.domElement,
      trusted: e.isTrusted,
      modified: e.shiftKey || e.ctrlKey || e.metaKey || e.altKey,
    })
  for (const type of types) window.addEventListener(type, log, true)
  p.pickPerson = function (e, ...args) {
    const winner = old.call(this, e, ...args)
    events.push({ ...position(e), call: e.type ?? 'query', winner, mode: s.world.mode })
    return winner
  }
  window.readBlast = () => {
    s.animate(s.previous + 42)
    cancelAnimationFrame(s.frame)
    return {
      events,
      hover: s.hoveredObject,
      mode: s.world.mode,
      ack: s.pointerAck.target,
      stock: s.world.shots.blast,
      visible: getComputedStyle(s.pointerOutline).display !== 'none',
      lines: s.pointerPath.getAttribute('d')?.match(/M/g)?.length,
      frame: s.gameClock.animationFrame,
      render: s.renderer.info.render.frame,
      pointer: s.pointer,
    }
  }
  window.finishBlast = () => {
    for (const type of types) window.removeEventListener(type, log, true)
    if (desc) Object.defineProperty(p, 'pickPerson', desc)
    else delete p.pickPerson
    delete window.readBlast
    delete window.finishBlast
    return p.pickPerson === old
  }
}

async function cast(page, direct) {
  const start = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world,
      u = w.units.find(u => u.id === 99),
      { spellTargetError } = await import('/app/live-command.ts')
    s.focus(u)
    for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    const b = s.picking.personBounds(u.id),
      r = s.renderer.domElement.getBoundingClientRect()
    return {
      turn: w.turn,
      id: u.id,
      kind: u.kind,
      team: u.team,
      flags: w.manaWorld.gameFlags,
      speed: u.native?.speed,
      hp: u.hp,
      x: u.x,
      z: u.z,
      rng: w.randomState,
      range: spellTargetError(w, 'blast', u),
      shots: w.shots.blast,
      screen: [r.left + b.x + b.width / 2, r.top + b.y + b.height / 2],
    }
  })
  assert.equal(start.flags & 32, 0)
  assert.equal(start.team, 'red')
  assert.equal(start.kind, 'warrior')
  assert.ok(start.speed > 0)
  assert.equal(start.range, null)
  await blast(page).click()
  const x = start.screen[0] + (direct ? 0 : 48),
    y = start.screen[1]
  const screenshot = stage =>
    page.screenshot({ path: join(output, (direct ? 'person-' : 'ground-') + stage + '.png') })
  await page.evaluate(observe)
  let hover, release
  try {
    await page.mouse.move(x, y)
    hover = await page.evaluate(() => window.readBlast())
    await screenshot('hover')
    await page.mouse.down()
    await page.mouse.up()
    release = await page.evaluate(() => {
      const state = window.readBlast()
      return state.frame % 2 ? window.readBlast() : state
    })
    await screenshot('release')
  } finally {
    assert.ok(await page.evaluate(() => window.finishBlast()))
  }
  const history = await page.evaluate(async () => {
    const w = window.testScene.world,
      { tick, nativePosition } = await import('/app/model.ts')
    const unit = w.units.find(u => u.id === 99),
      rows = []
    const shot = w.projectiles.find(p => p.team === 'blue' && p.spell === 'blast')
    if (!shot || shot.caster !== w.units.find(u => u.team === 'blue' && u.kind === 'shaman').id)
      throw Error('Missing Blue Shaman cast')
    for (let i = 0; i < 20; i++) {
      const p = w.projectiles.find(p => p.id === shot.id)
      rows.push(
        structuredClone({
          turn: w.turn,
          hp: unit.hp,
          enemy: nativePosition(w, unit),
          phase: p?.phase,
          cast: p?.blastTarget,
          pos: p?.position,
          dst: p?.destination,
          waves: w.effects.filter(e => e.wave).map(e => [e.wave.x, e.wave.y]),
        })
      )
      if (!p) break
      tick(w, 1 / 12)
    }
    return rows
  })
  return { start, x, y, hover, release, history }
}

function verify({ start, x, y, hover, release, history }, direct) {
  const id = direct ? start.id : null
  assert.equal(hover.ack, 0)
  assert.equal(release.hover, id)
  assert.equal(hover.mode, 'blast')
  assert.equal(hover.stock, start.shots)
  assert.equal(hover.hover, id)
  assert.equal(hover.visible, direct)
  assert.equal(release.mode, null)
  assert.equal(release.stock, start.shots - 1)
  assert.equal(release.ack, id ?? 0)
  assert.equal(release.visible, direct)
  if (direct) {
    assert.deepEqual(hover.pointer, { x: start.x, z: start.z })
    assert.equal(hover.lines, 16)
    assert.equal(release.lines, 32)
  }
  const events = release.events
  assert.deepEqual(
    events.filter(e => e.event).map(e => e.event),
    ['pointermove', 'pointerdown', 'pointerup']
  )
  for (const e of events) {
    assert.equal(e.turn, start.turn)
    assert.equal(e.x, x)
    assert.equal(e.y, y)
    if (e.event)
      assert.ok(
        e.canvas && e.trusted && !e.modified && (e.event === 'pointermove' || e.button === 0)
      )
  }
  for (const [type, call] of [
    ['pointermove', 'query'],
    ['pointerup', 'pointerup'],
  ]) {
    const event = events.find(e => e.event === type)
    const pick = events.find(e => e.call === call)
    assert.equal(pick.render, event.render)
    assert.equal(pick.mode, 'blast')
    assert.equal(pick.winner, id)
    assert.ok(events.indexOf(pick) > events.indexOf(event))
  }
  assert.equal(events.find(e => e.event === 'pointerup').render, hover.render)
  assert.equal(events.filter(e => e.call === 'pointerup').length, 1)
  const initial = history[0],
    arrival = history.at(-2),
    impact = history.at(-1)
  assert.equal(initial.phase, 'windup')
  assert.ok(history.some(row => row.phase === 'flying'))
  assert.equal(arrival.phase, 'arrived')
  assert.equal(impact.phase, undefined)
  assert.deepEqual(arrival.pos, arrival.dst)
  const xy = p => [p.x, p.y]
  assert.notDeepEqual(xy(initial.enemy), xy(arrival.enemy))
  if (!direct) {
    const center = v => (Math.round(v * 256) & 0xfe00) + 256
    assert.deepEqual(xy(initial.dst), [center(hover.pointer.x + 8), center(-hover.pointer.z - 8)])
  }
  for (const [i, row] of history.slice(0, -1).entries()) {
    assert.deepEqual(row.waves, [])
    if (direct) {
      assert.equal(row.cast.personId, id)
      const enemy = history[Math.max(0, i - 1)].enemy
      assert.deepEqual(xy(row.cast.destination), xy(enemy))
      if (row.phase !== 'windup') {
        assert.equal(row.cast.shotPersonId, id)
        assert.deepEqual(xy(row.dst), xy(enemy))
      }
    } else {
      assert.equal(row.cast, undefined)
      assert.deepEqual(row.dst, initial.dst)
    }
  }
  if (direct) assert.notDeepEqual(xy(arrival.enemy), xy(arrival.pos))
  assert.deepEqual(impact.waves, [xy(direct ? arrival.enemy : initial.dst)])
}

const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 22)
  await approach(page)
  const menu = page.getByRole('dialog', { name: 'Game menu' })
  await button(page, 'Menu').click()
  await button(menu, 'Save Game').click()
  await button(menu, 'Save checkpoint').click()
  await page.waitForFunction(() => window.testStore.hasCheckpoint())
  await button(menu, 'Back').click()
  // Match presentation state as well as simulation state. Continuing after
  // Save can retain a different sprite extent than loading that same turn.
  const load = async () => {
    await button(menu, 'Load Game').click()
    await button(menu, 'Load checkpoint').click()
    await menu.waitFor({ state: 'hidden' })
    await bindGame(page)
    await page.evaluate(() => cancelAnimationFrame(window.testScene.frame))
  }
  await load()
  const person = await cast(page, true)
  await button(page, 'Menu').click()
  await load()
  const ground = await cast(page, false)
  writeFileSync(join(output, 'trace.json'), JSON.stringify({ person, ground, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(ground.start, person.start)
  assert.deepEqual(ground.history[0].pos, person.history[0].pos)
  assert.notDeepEqual(ground.history.at(-1).waves, person.history.at(-1).waves)
  verify(person, true)
  verify(ground, false)
  console.log('Mission 22', person.start, person.history.at(-1).waves, ground.history.at(-1).waves)
} finally {
  await browser.close()
}
