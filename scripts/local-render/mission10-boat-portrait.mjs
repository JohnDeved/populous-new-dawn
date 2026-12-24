import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bindGame, clearSelectionWithEscape } from '../browser-game.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import { mission10BoatPoint } from '../tutorial-browser/mission10-input.mjs'
import { createMission1VaultInput } from './mission1-vault-input.mjs'
import { checkpointObservation, readCommittedCheckpoint } from './checkpoint-observer.mjs'
import portrait from '../../tests/fixtures/hud-portrait.json' with { type: 'json' }

const party = [63, 111, 112, 113, 114]
const shore = { x: 27, z: -27 }
const sorted = ids => [...ids].sort((a, b) => a - b)

// All inputs use the live campaign, HUD and pause menu. Store replacement and
// sprite publication are observed independently of the checkpoint readback.
export default async function ({ page, openMission, output, signal, deadlineAt }) {
  const report = {
    actions: [],
    frames: {},
    method: 'Mission 10 via public controls, real time, no injected state',
  }
  const save = () =>
    writeFileSync(resolve(output, 'portrait.json'), JSON.stringify(report, null, 2))
  const input = createMission1VaultInput({
    page,
    signal,
    report,
    save,
    originalShamanId: 63,
    deadlineAt,
  })
  const button = name => page.getByRole('button', { name, exact: true })
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const choose = name => menu.getByRole('button', { name, exact: true }).click()
  const selectBoat = async () => {
    await input.pause()
    await clearSelectionWithEscape(page)
    await page.locator('.dock-tabs').getByRole('button', { name: 'followers', exact: true }).click()
    await button('Boats occupied by Warriors').click({ modifiers: ['Shift'] })
    await page.mouse.move(530, 380)
  }
  const portraitClip = { x: 0, y: 170, width: 200, height: 190 }
  const detail = key => page.screenshot({ path: resolve(output, key + '.png'), clip: portraitClip })
  const capture = async key => {
    await page.evaluate(
      () =>
        new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    )
    const sample = await page.evaluate(() => window.readBoatPortrait())
    report.frames[key] = sample
    save()
    await page.screenshot({ path: resolve(output, key + '.png') })
    await detail(key + '-detail')
    return sample
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  await openMission(10, { settleMessages: true })
  await page.evaluate(() => {
    // Copy the canvas and pose in one synchronous visit, before hashing.
    window.readBoatPortrait = async () => {
      const scene = window.testSceneRef.current,
        w = scene.world
      const u = w.units.find(u => u.id === 63)
      const boat = w.vehicles.find(v => v.id === 62),
        mesh = scene.unitMeshes.get(63)
      const context = scene.portrait.getContext('2d')
      const pixels = context.getImageData(0, 0, 100, 480).data
      const interior = context.getImageData(35, 116, 25, 30).data
      const sample = {
        turn: w.turn,
        modelFrame: scene.gameClock.modelFrame,
        camera: scene.cameraBearing,
        hp: u.hp,
        passengers: [...boat.passengers],
        selected: [...w.selected],
        visible: mesh?.visible,
        frame: mesh?.userData.frame,
        colors: new Set(new Uint32Array(interior.buffer)).size,
        pose: [u.native.object, u.native.angle, u.native.f2],
        riders: w.units.filter(p => p.native?.vehicle === 62).map(p => p.id),
      }
      const digest = await crypto.subtle.digest('SHA-256', pixels)
      return {
        ...sample,
        pixelsSha256: Array.from(new Uint8Array(digest), byte =>
          byte.toString(16).padStart(2, '0')
        ).join(''),
      }
    }
  })
  await input.view(shore)
  await clearSelectionWithEscape(page)
  await button('Select shaman').click()
  await button('Select warrior').click({ modifiers: ['Shift'] })
  assert.deepEqual(sorted(await page.evaluate(() => window.testStore.getWorld().selected)), party)
  await input.view(shore)
  const ground = await input.fixedGround(shore)
  assert.equal(ground.rejection, null)
  await page.mouse.click(ground.x, ground.y)
  await page.waitForFunction(
    ids =>
      ids.every(id => {
        const u = window.testStore.getWorld().units.find(u => u.id === id)
        return u?.hp > 0 && Math.hypot(u.x - 27, u.z + 27) < 4
      }),
    party,
    { timeout: 60000 }
  )
  const hit = await mission10BoatPoint(page, 62)
  await page.mouse.click(hit.x, hit.y)
  await page.waitForFunction(
    ids => {
      const w = window.testStore.getWorld(),
        boat = w.vehicles.find(v => v.id === 62)
      return ids.every(
        id => boat.passengers.includes(id) && w.units.find(u => u.id === id)?.native?.vehicle === 62
      )
    },
    party,
    { timeout: 60000 }
  )
  await selectBoat()
  const before = await capture('aboard-before')
  await button('Game settings').click()
  await choose('Save Game')
  await choose('Save checkpoint')
  let saved
  assert.ok(
    await waitForCheckpointReadback(async () => {
      saved = await readCommittedCheckpoint(page)
      return saved?.level === 10 && saved.turn === before.turn
    })
  )
  report.saved = saved
  save()
  await choose('Back')
  await choose('Continue Game')
  await clearSelectionWithEscape(page)
  await button('Game settings').click()
  await choose('Load Game')
  await page.evaluate(version => {
    const store = window.testStore,
      previous = store.getWorld(),
      previousScene = window.testSceneRef.current
    const unsubscribe = store.subscribe(() => {
      const world = store.getWorld()
      if (world === previous) return
      unsubscribe()
      window.boatLoad = { version, world: structuredClone(world) }
      const observe = () => {
        const s = window.testSceneRef.current
        // Mesh creation happens in the same synchronous render as HUD drawing.
        if (
          s !== previousScene &&
          s?.world === world &&
          s.unitMeshes.has(63) &&
          s.renderer.domElement.isConnected
        ) {
          window.firstBoatHud = window.readBoatPortrait()
          return
        }
        requestAnimationFrame(observe)
      }
      requestAnimationFrame(observe)
    })
  }, saved.version)
  await choose('Load checkpoint')
  await bindGame(page)
  const firstFrame = await page.waitForFunction(() => window.firstBoatHud)
  report.frames.first = await firstFrame.jsonValue()
  await firstFrame.dispose()
  const loaded = await page.evaluate(checkpointObservation, { observationName: 'boatLoad' })
  report.loaded = loaded
  save()
  assert.deepEqual(loaded, saved, 'the whole checkpoint must survive store replacement')
  // The idle cycle keeps moving on the Boat. Observe an exact fixture step
  // on a later live frame instead of assuming where a Pause click will land.
  for (const step of [0, 2]) {
    const pose = await page.waitForFunction(
      ({ turn, step }) => {
        const w = window.testStore.getWorld()
        if (w.turn > turn && w.units.find(u => u.id === 63).native.f2 === step)
          return window.readBoatPortrait()
      },
      { turn: saved.turn, step }
    )
    report.frames['idle' + step] = await pose.jsonValue()
    await pose.dispose()
    save()
  }
  for (let i = 1; i <= 5; i++) await detail('moving-' + i)
  await selectBoat()
  const after = await capture('aboard-after')
  await clearSelectionWithEscape(page)
  await input.resume()
  await input.view(shore)
  const target = await mission10BoatPoint(page, 62)
  await page.mouse.click(target.x, target.y, { button: 'right' })
  await button('Unload all passengers').click()
  await page.waitForFunction(
    ids => {
      const w = window.testStore.getWorld()
      return (
        !w.vehicles.find(v => v.id === 62).passengers.some(Boolean) &&
        ids.every(id => {
          const u = w.units.find(u => u.id === id)
          return (
            u?.hp > 0 &&
            u.native &&
            !u.native.vehicle &&
            !(u.native.flags2 & 0x80000) &&
            !(u.native.flags4 & 0x400)
          )
        })
      )
    },
    party,
    { timeout: 60000 }
  )
  await input.pause()
  const landed = await capture('landed')
  assert.equal((await readCommittedCheckpoint(page)).checkpointSha256, saved.checkpointSha256)
  // This stationary Boat supplies facing 1280 and camera 0. The independent
  // 00450e60 fixture includes its original, shadow-free idle frame in full.
  const references = portrait.cases.filter(
    c => c.signature === 'blue-shaman' && c.action === 'idle' && c.direction === 7
  )
  assert.deepEqual(
    references.map(p => p.step),
    [0, 4]
  )
  assert.equal(before.hp, 100)
  assert.deepEqual(sorted(before.passengers), party)
  const first = report.frames.first
  assert.equal(first.turn, saved.turn)
  assert.deepEqual(first.pose, before.pose)
  assert.equal(first.pixelsSha256, before.pixelsSha256, 'first rendered portrait after Load')
  const { idle0, idle2 } = report.frames
  assert.deepEqual(idle0.pose, [424, 1280, 0])
  assert.deepEqual(idle2.pose, [424, 1280, 2])
  assert.notEqual(idle0.pixelsSha256, idle2.pixelsSha256, 'the loaded portrait must keep animating')
  for (const sample of [before, first, idle0, idle2, after]) {
    assert.equal(sample.visible, false)
    assert.deepEqual(sample.passengers, before.passengers)
    assert.deepEqual(sorted(sample.riders), party)
    assert.equal(sample.hp, before.hp)
    assert.equal(sample.camera, 0)
    assert.deepEqual(sample.pose.slice(0, 2), [424, 1280])
    assert.ok(sample.colors > 1, 'empty portrait on turn ' + sample.turn)
    const reference = references.find(p => p.step === sample.pose[2])
    if (reference)
      assert.equal(
        sample.pixelsSha256,
        reference.pixelsSha256,
        'native endpoint on turn ' + sample.turn
      )
  }
  assert.deepEqual(sorted(before.selected), party)
  assert.deepEqual(sorted(after.selected), party)
  assert.ok(landed.visible && landed.hp > 0 && landed.colors > 1)
  assert.deepEqual(landed.riders, [])
  return { frames: report.frames, saved, loaded }
}
