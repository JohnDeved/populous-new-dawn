import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'

export default async function mission10QueuedTimber({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 10', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => !testScene.world.paused && !testScene.world.inputMask)
  await page.evaluate(async () => {
    const s = testScene,
      w = s.world
    const { unitRenderAnimationSource } = await import('/app/unit-animation-source.ts')
    const { spriteDirection } = await import('/app/projection.ts')
    const { followerNativeDirections } = await import('/app/follower-appearance.ts')
    const { default: rules } = await import('/app/original-rules.json')
    const workObject = rules.personAnimationObjects[6 * 9 + 2],
      workSource = rules.animationObjects[workObject][0]
    const workDirections = followerNativeDirections(workSource)
    const u = w.units.find(u => u.id === 120)
    if (u?.team !== 'blue' || u.kind !== 'brave' || u.cargo)
      throw Error('Missing authored Brave 120')
    const original = new Set(w.trees.map(t => t.id)),
      trees = [108, 109].map(id => w.trees.find(t => t.id === id))
    const trace = (window.m10Trace = {
      inputs: [],
      turns: [],
      frames: [],
      cues: [],
      orderIds: [],
      workObject,
      workSource,
      started: w.turn,
    })
    const read = () => ({
      turn: w.turn,
      cursor: u.native.commandCursor,
      current: u.native.commands[u.native.commandCursor],
      refs: trace.orderIds.map(i => w.buildingOrders.records[i].references),
      tree: u.tree,
      motion: u.native.motionGroup,
      remaining: u.harvest?.remaining ?? null,
      cargo: u.native.cargo,
      stock: trees.map(t => t.logs),
      newLogs: w.trees.filter(t => t.model === 11 && !original.has(t.id)).length,
      x: u.x,
      z: u.z,
    })
    const after = s.gameClock.afterTurn
    let serial = w.soundSerial
    s.gameClock.afterTurn = () => {
      after()
      trace.turns.push(read())
      for (const e of w.sounds)
        if (e.serial > serial && e.cue === 1 && Math.hypot(u.x - e.x, u.z - e.z) < 0.02)
          trace.cues.push({ ...e })
      serial = w.soundSerial
    }
    let stopped = false
    function countWorkerPixels(group) {
      const gl = s.renderer.getContext(),
        width = gl.drawingBufferWidth,
        height = gl.drawingBufferHeight
      function pixels() {
        s.renderer.render(s.scene, s.camera)
        const result = new Uint8Array(width * height * 4)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, result)
        return result
      }
      const shown = pixels(),
        layers = group.userData.layers.filter(layer => layer.visible)
      let count = 0
      try {
        for (const layer of layers) layer.visible = false
        const hidden = pixels()
        for (let i = 0; i < shown.length; i += 4)
          if (
            shown[i] !== hidden[i] ||
            shown[i + 1] !== hidden[i + 1] ||
            shown[i + 2] !== hidden[i + 2]
          )
            count++
      } finally {
        for (const layer of layers) layer.visible = true
        s.renderer.render(s.scene, s.camera)
      }
      return count
    }
    const frame = () => {
      const g = s.unitMeshes.get(u.id)
      if (stopped) return
      if (g?.visible && trace.frames.at(-1)?.turn !== w.turn) {
        const direction = spriteDirection(
          Math.round((s.cameraBearing * 1024) / Math.PI),
          Math.round(((Math.PI - u.heading) * 1024) / Math.PI)
        )
        const row = {
          ...read(),
          state: g.userData.state,
          source: unitRenderAnimationSource(u)?.object ?? null,
          frame: g.userData.frame,
          matchesOriginalWork: workDirections[direction].frames.includes(g.userData.frame),
        }
        trace.frames.push(row)
        if (!trace.mask && row.current === trace.orderIds[1] && row.remaining > 0) {
          const changed = countWorkerPixels(g)
          if (changed) {
            trace.mask = { turn: row.turn, frame: row.frame, changed }
            window.m10WorkImage = s.renderer.domElement.toDataURL('image/png')
          }
        }
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    const input = e =>
      trace.inputs.push({
        turn: w.turn,
        trusted: e.isTrusted,
        button: e.button,
        tag: e.target.tagName,
        ctrl: e.ctrlKey,
      })
    document.addEventListener('pointerup', input, true)
    window.finishTimberObservation = () => {
      stopped = true
      s.gameClock.afterTurn = after
      document.removeEventListener('pointerup', input, true)
      return trace
    }
  })
  async function pick(id, isUnit) {
    const hit = await page.evaluate(
      async ({ id, isUnit }) => {
        const s = testScene,
          w = s.world,
          obj = (isUnit ? w.units : w.trees).find(o => o.id === id)
        s.focus(obj)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const rect = s.renderer.domElement.getBoundingClientRect(),
          screen = s.screen(obj)
        const good = (x, y) => {
          const e = { clientX: x, clientY: y }
          return (
            document.elementFromPoint(x, y) === s.renderer.domElement &&
            (isUnit
              ? s.pickUnit(e)?.id === id || s.picking.pickPerson(e) === id
              : !s.pickUnit(e) && s.picking.pick(e) === id)
          )
        }
        if (!isUnit) {
          const mesh = s.decorations.children.find(g => g.userData.point === obj)?.children[0]
          if (mesh)
            for (const face of s.picking
              .model(mesh, 'm10-prequeued-' + w.turn)
              .filter(f => f.kind === 'model')) {
              const x = rect.left + Math.trunc(face.points.reduce((n, p) => n + p.x, 0) / 3),
                y = rect.top + Math.trunc(face.points.reduce((n, p) => n + p.y, 0) / 3)
              if (good(x, y)) return { x, y, id, turn: w.turn }
            }
        }
        const cx = rect.left + ((screen.x + 1) * rect.width) / 2,
          cy = rect.top + ((1 - screen.y) * rect.height) / 2
        for (let radius = 0; radius < 85; radius += 2)
          for (let k = 0; k < 32; k++) {
            const x = Math.round(cx + radius * Math.cos((k * Math.PI) / 16)),
              y = Math.round(cy + radius * Math.sin((k * Math.PI) / 16))
            if (good(x, y)) return { x, y, id, turn: w.turn }
          }
        throw Error('Cannot pick ' + id + ' turn ' + w.turn)
      },
      { id, isUnit }
    )
    if (!isUnit) await page.keyboard.down('Control')
    try {
      await page.mouse.click(hit.x, hit.y)
    } finally {
      if (!isUnit) await page.keyboard.up('Control')
    }
    return hit
  }
  const picked = []
  for (const id of [108, 109]) {
    if (!(await page.evaluate(() => testScene.world.selected.includes(120))))
      picked.push(await pick(120, true))
    assert.deepEqual(await page.evaluate(() => testScene.world.selected), [120])
    picked.push(await pick(id, false))
    const orders = await page.evaluate(() => {
      const u = testScene.world.units.find(u => u.id === 120)
      return u.native.commands.filter(Boolean)
    })
    assert.equal(orders.length, id === 108 ? 1 : 2)
  }
  const orders = await page.evaluate(() => {
    const w = testScene.world,
      u = w.units.find(u => u.id === 120)
    m10Trace.orderIds = u.native.commands.filter(Boolean)
    return m10Trace.orderIds.map(id => ({ id, model: w.buildingOrders.records[id].model }))
  })
  assert.deepEqual(
    orders.map(o => o.model),
    [7, 7]
  )
  await page.keyboard.press('Escape')
  const second = orders[1].id
  await page.waitForFunction(
    id => m10Trace.frames.some(v => v.current === id && v.motion && v.cargo === 100),
    second,
    { timeout: 65000 }
  )
  await page.screenshot({ path: join(output, 'routing.png') })
  await page.waitForFunction(() => !!window.m10WorkImage, null, { timeout: 30000 })
  const image = await page.evaluate(() => window.m10WorkImage)
  writeFileSync(join(output, 'work.png'), Buffer.from(image.split(',')[1], 'base64'))
  await page.waitForFunction(
    () =>
      m10Trace.turns.some(
        v => v.refs.length === 2 && v.refs[0] === 0 && v.refs[1] === 0 && v.cargo === 100
      ),
    null,
    { timeout: 30000 }
  )
  const trace = await page.evaluate(() => window.finishTimberObservation())
  writeFileSync(join(output, 'timber.json'), JSON.stringify({ picked, orders, trace }))
  const stage = trace.turns.filter(v => v.current === second),
    frames = trace.frames.filter(v => v.current === second && v.remaining > 0)
  const first = stage.find(v => v.motion && v.tree === 109),
    work = stage.find(v => v.remaining > 0),
    release = trace.turns.find(v => v.turn > work?.turn && v.refs.length === 2 && !v.refs[1])
  assert.ok(first && work && release && first.turn < work.turn && work.turn < release.turn)
  assert.ok(stage.every(v => v.cargo === 100 && v.stock[1] === 4 && v.newLogs === 0))
  assert.ok(frames.length >= 2)
  assert.ok(trace.frames.filter(v => v.current === second && v.motion).length >= 2)
  assert.ok(trace.mask?.changed > 0, 'Expected visible second-harvest pixels')
  assert.deepEqual([trace.workObject, trace.workSource], [27, 88])
  assert.ok(
    frames.every(f => f.state === 'work' && f.matchesOriginalWork),
    'Expected original work source during the second harvest'
  )
  assert.ok(new Set(frames.map(f => f.frame)).size >= 2, 'Expected a moving work animation')
  assert.ok(trace.cues.some(e => e.cue === 1 && e.turn === work.turn))
  assert.ok(trace.inputs.every(e => e.trusted))
  assert.equal(trace.inputs.filter(e => e.tag === 'CANVAS' && e.ctrl && e.trusted).length, 2)
  return {
    picked,
    orders,
    first,
    work,
    release,
    mask: trace.mask,
    workObject: trace.workObject,
    workSource: trace.workSource,
    cues: trace.cues,
    workFrames: frames.map(f => ({
      turn: f.turn,
      remaining: f.remaining,
      state: f.state,
      source: f.source,
      frame: f.frame,
      matchesOriginalWork: f.matchesOriginalWork,
    })),
    routeRenderFrames: trace.frames.filter(v => v.current === second && v.motion).length,
  }
}
