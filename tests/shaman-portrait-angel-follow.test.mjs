import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { nearestCameraAngel } from '../app/angel-camera.ts'
import { interruptFlyby } from '../app/flyby.ts'
import { syncLivePersonCells } from '../app/live-people.ts'
import {
  browserPosition,
  command,
  createWorld,
  hudPeople,
  isShaman,
  nativePosition,
  selectFollowers,
  setSelection,
  tick,
} from '../app/model.ts'
import { worshipPositions } from '../app/worship.ts'

// Execute the production scene callbacks without constructing a WebGL scene.
function sceneCallback(file, name, bindings) {
  const source = ts.createSourceFile(
    file,
    readFileSync(new URL('../app/' + file, import.meta.url), 'utf8'),
    ts.ScriptTarget.Latest,
    true
  )
  const declaration = source.statements.find(
    node => ts.isFunctionDeclaration(node) && node.name?.text === name
  )
  assert.ok(declaration, name)
  const { outputText } = ts.transpileModule(declaration.getText(source), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  return Function(...Object.keys(bindings), outputText.replace(/^export /, '') + '\nreturn ' + name)(
    ...Object.values(bindings)
  )
}

const chooseFollowers = sceneCallback('scene-input-runtime.ts', 'chooseFollowers', {
  hudPeople,
  isShaman,
  selectFollowers,
})
const skipIntroduction = sceneCallback('scene-camera-runtime.ts', 'skipIntroduction', {
  interruptFlyby,
})
const startAngelTracking = sceneCallback('scene-camera-runtime.ts', 'startAngelTracking', {
  nearestCameraAngel,
})
const plain = { shiftKey: false, ctrlKey: false }

function setup({ armed = true, alreadySelected = false } = {}) {
  const world = createWorld(5),
    shaman = world.units.find(unit => unit.team === 'blue' && unit.kind === 'shaman'),
    head = world.shrines.find(shrine => shrine.kind === 'angel'),
    scene = {
      world,
      cameraPosition: { ...nativePosition(world, shaman), angle: 123 },
      cameraMotion: { active: 0 },
      flybyCamera: { x: 0, y: 0, angle: 0, zoom: 0 },
      trackedAngelId: null,
      onChange() {},
    }
  for (let i = 0; i < 60 && !(world.flyby.flags & 1); i++) tick(world, 1 / 12)
  assert.equal(world.inputMask, 64)
  assert.ok(world.flyby.warmup > 0)
  skipIntroduction(scene)
  assert.equal(world.inputMask, 0)
  assert.equal(world.flyby.flags & 1, 0)

  // Match local Mission 5 test admission: stage the existing Shaman at an
  // authored slot, issue worship normally, and let the linked reward spawn.
  assert.deepEqual([shaman.id, head.id, head.model], [111, 95, 157])
  const slot = worshipPositions({
    ...nativePosition(world, head),
    angle: Math.round((head.angle * 1024) / Math.PI) & 2047,
  })[0]
  Object.assign(shaman, browserPosition(slot))
  syncLivePersonCells(world)
  setSelection(world, [shaman.id])
  assert.equal(command(world, head), true)
  for (let i = 0; i < 120 && !world.effects.some(effect => effect.angel); i++) tick(world, 1 / 12)
  const angel = world.effects.find(effect => effect.angel)
  assert.ok(angel)
  assert.deepEqual([angel.team, angel.x, angel.z, head.uses, head.active], ['blue', -51, 15, 1, false])
  assert.equal(world.inputMask, 0)
  setSelection(world, alreadySelected ? [shaman.id] : [])
  if (armed) startAngelTracking(scene)
  assert.equal(scene.trackedAngelId, armed ? angel.id : null)
  return { scene, world, shaman, angel }
}

for (const alreadySelected of [false, true]) {
  test('ordinary Shaman portrait selection stops Angel tracking (already selected: ' + alreadySelected + ')', () => {
    const { scene, world, shaman } = setup({ alreadySelected }),
      position = { ...scene.cameraPosition },
      motion = { ...scene.cameraMotion }
    chooseFollowers(scene, 7, plain)
    assert.deepEqual(world.selected, [shaman.id])
    assert.equal(scene.trackedAngelId, null)
    assert.deepEqual(scene.cameraPosition, position)
    assert.deepEqual(scene.cameraMotion, motion)
  })
}

test('clear tracking stays clear; non-Shaman, blocked, and Shift clicks do not cancel Angel tracking', () => {
  const clear = setup({ armed: false })
  chooseFollowers(clear.scene, 7, plain)
  assert.deepEqual(clear.world.selected, [clear.shaman.id])
  assert.equal(clear.scene.trackedAngelId, null)

  const active = setup()
  const other = hudPeople(active.world).find(person => person.model !== 7 && !(person.flags4 & 0x880))
  assert.ok(other)
  chooseFollowers(active.scene, other.model, plain)
  assert.ok(active.world.selected.length)
  assert.equal(active.scene.trackedAngelId, active.angel.id)
  active.scene.overviewStage = 'enter'
  chooseFollowers(active.scene, 7, plain)
  assert.ok(!active.world.selected.includes(active.shaman.id))
  assert.equal(active.scene.trackedAngelId, active.angel.id)
  active.scene.overviewStage = null
  chooseFollowers(active.scene, 7, { ...plain, shiftKey: true })
  assert.ok(active.world.selected.includes(active.shaman.id))
  assert.equal(active.scene.trackedAngelId, active.angel.id)
})
