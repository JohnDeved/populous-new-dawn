import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { evaluatePage } from './support/follower-nearby-page.mjs'
import { BUILDINGS } from '../app/world-rules.ts'
import { buildingControlEnabled, isBuildingControl } from '../app/building-focus.ts'
import { buildingModel } from '../app/building-shapes.ts'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const metadata = JSON.parse(read('app/original-building-icons.json'))
const native = JSON.parse(read('tests/fixtures/native-building-hud-layout.json'))
const ids = ['hut', 'tower', 'camp', 'temple', 'spyHut', 'firewarriorHut', 'boatHouse', 'balloonHut']
const expected = [1028, 1029, 1030, 1032, 1033, 1031, 1034, 1035]

test('eight normal icons match independent native descriptor bytes, not placeholder art', () => {
  assert.equal(native.executableSha256, '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f')
  assert.equal(native.descriptorTable, '005cc458')
  assert.deepEqual(native.records.map(record => Buffer.from(record.raw, 'hex').readUInt32LE(37)), expected)
  const keys = native.records.map(record => Buffer.from(record.raw, 'hex').readUInt32LE(55))
  assert.deepEqual(keys, [1, 4, 7, 5, 6, 8, 13, 15])
  assert.deepEqual(BUILDINGS.map(building => building.id), ids)
  assert.deepEqual(BUILDINGS.map(building => buildingModel({ kind: building.id, level: 1 })), keys)
  assert.deepEqual(Object.keys(metadata.icons), ids)
  assert.deepEqual(ids.map(id => metadata.icons[id].id), expected)
  assert.equal(metadata.width, 300)
  assert.equal(metadata.height, 47)
  let x = 0
  for (const id of ids) {
    const icon = metadata.icons[id]
    assert.equal(icon.x, x)
    assert.equal(icon.y, 0)
    assert.ok(icon.w > 0 && icon.h > 0 && icon.h <= metadata.height)
    x += icon.w + 1
  }
  assert.equal(x - 1, metadata.width)
})

// The full Page/world-rules/CSS hashes were a one-time #838 patch audit.
// Later reviewed owners legitimately change those files. Exercise the current
// palette's identity, availability and mode callback instead of freezing them.
const descriptionId = `id={\`\${b.id}-hud-instructions\`}`
function assertPalette(page, available = buildingControlEnabled) {
  assert.equal(page.split("import { BuildingIcon, GuardPostIcon } from './building-icon'").length, 2)
  const start = page.indexOf('{BUILDINGS.map(b => (')
  const end = page.indexOf("{tab === 'followers'", start)
  assert.ok(start >= 0 && end > start)
  const card = page.slice(start, end)
  assert.equal(card.split('<BuildingIcon kind={b.id} />').length, 2)
  assert.doesNotMatch(card, /<HudSprite\b/)
  const state = page.match(/ {2}function buildingButtonState\([\s\S]*?\n {2}\}/)
  assert.equal(card.split('{...buildingButtonState(b.id)}').length, 2)
  const pressed = card.match(/aria-pressed=\{([^\n]+)\}/)
  const click = card.match(/onClick=\{event =>\s*store\.change\(w => \{([\s\S]*?)\}\)/)
  assert.ok(state && pressed && click, 'current palette owners are present')
  const world = {}
  const buildingFocusEvents = { onPointerDown() {} }
  const button = evaluatePage(state[0], { world, buildingFocusEvents, buildingControlEnabled: available, isBuildingControl })
  // Mission 22 explicitly withholds model 1. Missing knowledge remains distinct.
  world.unlockedHut = false
  const unavailable = button('hut')
  assert.equal(unavailable.disabled, true)
  assert.equal(unavailable['data-tooltip-hud'], undefined)
  assert.equal(unavailable['aria-describedby'], undefined)
  assert.equal(unavailable.onPointerDown, undefined)
  world.unlockedHut = true
  assert.equal(button('hut').disabled ?? false, false)
  assert.equal(button('hut').onPointerDown, buildingFocusEvents.onPointerDown)
  delete world.unlockedHut
  const isPressed = new Function('b', 'world', `return (${pressed[1]})`)
  // Every panel button also issues tribe command 0x7a (Guard Post chain reset)
  // unless Shift is held (0049d9b0).
  const select = new Function('b', 'w', 'event', 'resetGuardPostChain', click[1])
  const unlock = { tower: 'unlockedTower', camp: 'unlockedCamp', temple: 'unlockedTemple',
    spyHut: 'unlockedSpyHut', firewarriorHut: 'unlockedFirewarriorHut',
    boatHouse: 'unlockedBoatHouse', balloonHut: 'unlockedBalloonHut' }
  for (const building of BUILDINGS) {
    for (const key of Object.values(unlock)) world[key] = false
    const initial = button(building.id)
    assert.equal(initial.disabled ?? false, building.id !== 'hut')
    assert.equal(initial['aria-description'], undefined)
    if (unlock[building.id]) {
      assert.equal(initial['aria-describedby'], undefined)
      assert.equal(initial['data-tooltip-hud'], undefined)
      assert.equal(initial.onPointerDown, undefined)
      world[unlock[building.id]] = true
    }
    const enabled = button(building.id)
    assert.equal(enabled.disabled ?? false, false)
    assert.equal(enabled['aria-describedby'], `${building.id}-hud-instructions`)
    assert.equal(enabled['data-tooltip-hud'], building.id)
    assert.equal(enabled.onPointerDown, buildingFocusEvents.onPointerDown)
    assert.ok(card.includes(descriptionId))
    assert.match(card, /With battlefield focus, Space rotates the plan\./)
    for (const mode of [null, building.id, 'blast']) {
      assert.equal(isPressed(building, { mode }), mode === building.id)
      for (const shiftKey of [false, true]) {
        const current = { mode }, resets = []
        select(building, current, { shiftKey }, w => resets.push(w))
        assert.equal(current.mode, mode === building.id ? null : building.id)
        assert.deepEqual(resets, shiftKey ? [] : [current])
      }
    }
  }
}

test('current building palette retains native icon identity, availability and mode selection', () => {
  const page = read('app/page.tsx')
  assertPalette(page)
  for (const forced of ['hut', 'tower']) {
    assert.throws(() => assertPalette(page, (w, id) => id === forced || buildingControlEnabled(w, id)))
  }
  for (const [before, after] of [
    ['<BuildingIcon kind={b.id} />', '<BuildingIcon kind="hut" />'],
    ['aria-pressed={world.mode === b.id}', "aria-pressed={world.mode === 'hut'}"],
    ['w.mode = w.mode === b.id ? null : b.id', 'w.mode = null'],
    ['{...buildingButtonState(b.id)}', "{...buildingButtonState('hut')}"],
    ["'data-tooltip-hud': id,", "'data-tooltip-hud': 'hut',"],
    ['return { disabled: true, onContextMenu: buildingFocusEvents.onContextMenu }',
      "return { disabled: true, 'aria-description': 'locked' }"],
    [descriptionId, 'id="wrong"'],
  ]) {
    assert.equal(page.split(before).length, 2, 'negative control targets one current owner')
    assert.throws(() => assertPalette(page.replace(before, after)))
  }
})

test('unsupported prison has no fabricated icon or state fallback', () => {
  assert.equal(Object.hasOwn(metadata.icons, 'prison'), false)
  const component = read('app/building-icon.tsx')
  assert.match(component, /if \(!\(kind in original\.icons\)\) return null/)
  assert.match(component, /url\('\/original\/building-icons\.png'\)/)
  assert.doesNotMatch(component, /world\.mode|onMouse|onClick|\?\?|original\.icons\.(hut|camp|tower)/)
})
