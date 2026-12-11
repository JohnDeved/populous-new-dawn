import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openMission10, queueMission10Trees } from './mission10-timber-input.mjs'
import { setSoundThroughOptions, observeOptionsAudio } from '../browser-options-audio.mjs'

// Measure enqueue, WebAudio submission and the rendered work cycle separately.
// The native probe supplies the incoming frame. This run never sets one.
export default async function audioTiming({ page, output }) {
  await openMission10(page)
  const before = await page.evaluate(observeOptionsAudio)
  if (!before.enabled) await setSoundThroughOptions(page, true)
  await page.waitForFunction(
    observeOptionsAudio,
    { enabled: true, paused: false, context: 'running' },
    { timeout: 30000 }
  )
  await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world,
      u = w.units.find(u => u.id === 120)
    const { default: audio } = await import('/app/original-sound.json')
    const { default: rules } = await import('/app/original-rules.json')
    const { followerNativeDirections } = await import('/app/follower-appearance.ts')
    const { spriteDirection } = await import('/app/projection.ts')
    const workObject = rules.personAnimationObjects[6 * 9 + 2],
      directions = followerNativeDirections(rules.animationObjects[workObject][0])
    const trace = (window.m10Trace = {
      orderIds: [],
      requests: [],
      visits: [],
      rendered: [],
      events: [],
      workObject,
      workSource: rules.animationObjects[workObject][0],
      frameGate: audio.cues[1].frameGate,
    })
    function sample() {
      const g = s.unitMeshes.get(u.id),
        p = u.native
      const dir = spriteDirection(
        Math.round((s.cameraBearing * 1024) / Math.PI),
        Math.round(((Math.PI - u.heading) * 1024) / Math.PI)
      )
      const frame = g?.userData.frame
      return {
        turn: w.turn,
        order: p.commands[p.commandCursor],
        tree: u.tree,
        remaining: u.harvest?.remaining,
        cargo: p.cargo,
        nativeObject: p.object,
        nativeF2: p.f2,
        frame,
        state: g?.userData.state,
        workIndex: directions[dir].frames.indexOf(frame),
      }
    }
    const after = s.gameClock.afterTurn,
      onSound = s.onSound,
      start = AudioBufferSourceNode.prototype.start
    let serial = w.soundSerial,
      active,
      stopped = false
    s.gameClock.afterTurn = () => {
      if (u.harvest || (u.native.commandStatus === 7 && u.native.cargo)) trace.visits.push(sample())
      after()
      for (const event of w.sounds)
        if (
          event.serial > serial &&
          event.cue === 1 &&
          Math.hypot(u.x - event.x, u.z - event.z) < 0.02
        )
          trace.events.push({ ...sample(), event: { ...event } })
      serial = w.soundSerial
    }
    s.onSound = function (cue, ...args) {
      if (cue !== 1 || !u.harvest) return Reflect.apply(onSound, this, [cue, ...args])
      const event = w.sounds.findLast(e => e.timberWorker === u.id)
      active = { ...sample(), serial: event?.serial, cue, gain: args[0], starts: [] }
      trace.requests.push(active)
      try {
        return Reflect.apply(onSound, this, [cue, ...args])
      } finally {
        active = undefined
      }
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = Reflect.apply(start, this, args)
      if (active) {
        const request = active
        this.addEventListener(
          'ended',
          () => {
            request.ended = w.turn
          },
          { once: true }
        )
        active.starts.push({
          sample: [...s.soundscape().buffers].find(([, b]) => b === this.buffer)?.[0],
          sampleRate: this.buffer?.sampleRate,
          length: this.buffer?.length,
          state: this.context.state,
          contextTime: this.context.currentTime,
        })
      }
      return result
    }
    function frame() {
      if (stopped) return
      if (u.harvest && trace.rendered.at(-1)?.turn !== w.turn) {
        const row = sample()
        trace.rendered.push(row)
        if (row.order === trace.orderIds[1] && row.workIndex >= 0) {
          const images = (window.workImages ??= [])
          if (images.length < 4 && images.at(-1)?.index !== row.workIndex)
            images.push({
              turn: row.turn,
              index: row.workIndex,
              png: s.renderer.domElement.toDataURL('image/png'),
            })
        }
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    window.finishCue = () => {
      stopped = true
      s.onSound = onSound
      s.gameClock.afterTurn = after
      AudioBufferSourceNode.prototype.start = start
      return trace
    }
  })
  let orders, t
  try {
    const queued = await queueMission10Trees(page)
    orders = queued.orders
    await page.waitForFunction(
      id => window.m10Trace.rendered.some(row => row.order === id && row.remaining <= 3),
      orders[1].id,
      { timeout: 85000 }
    )
  } finally {
    t = await page.evaluate(() => window.finishCue())
    writeFileSync(join(output, 'timing.json'), JSON.stringify({ ...t, before, orders }, null, 2))
  }
  const second = orders[1].id,
    rows = t.rendered.filter(row => row.order === second)
  const images = await page.evaluate(() => window.workImages ?? [])
  assert.equal(images.length, 4)
  for (const { turn, index, png } of images)
    writeFileSync(
      join(output, `work-${turn}-frame-${index}.png`),
      Buffer.from(png.split(',')[1], 'base64')
    )
  const events = t.events.filter(
    row => row.order === second && row.tree === 109 && row.cargo === 100
  )
  assert.equal(events.length, 1)
  const [event] = events
  const arrival = t.visits.find(row => row.turn === event.turn - 1)
  assert.equal(arrival.nativeObject, 72)
  assert.equal(event.nativeF2, (arrival.nativeF2 + 1) % 4)
  const requests = t.requests.filter(row => row.serial === event.event.serial)
  assert.equal(event.event.timberWorker, 120)
  assert.ok(requests.length >= 2, 'expected completion and another submission')
  const [request] = requests
  for (const play of requests) {
    assert.equal(play.order, second)
    assert.equal(play.nativeObject, t.workSource)
    assert.equal(play.nativeF2, t.frameGate)
    assert.equal(play.starts.length, 1)
    assert.ok(play.gain > 0 && play.starts[0].length > 0)
    assert.equal(play.starts[0].state, 'running')
    assert.match(play.starts[0].sample, /^sound-(1[6-9]|20)$/)
  }
  assert.equal(new Set(requests.map(r => r.turn)).size, requests.length)
  for (let i = 1; i < requests.length; i++) assert.ok(requests[i - 1].ended < requests[i].turn)
  assert.equal(request.turn - event.turn, (t.frameGate - event.nativeF2 + 4) % 4)
  assert.equal(t.workSource, 88)
  assert.equal(t.frameGate, 1)
  const first = rows.find(row => row.state === 'work' && row.workIndex >= 0)
  const match = rows.find(row => row.state === 'work' && row.workIndex === t.frameGate)
  assert.ok(first && match)
  for (const row of rows) {
    const visit = t.visits.find(v => v.turn === row.turn)
    assert.equal(visit.nativeObject, t.workSource)
    assert.equal(row.workIndex, visit.nativeF2)
  }
  assert.ok(
    requests.some(r => rows.some(row => row.turn === r.turn && row.workIndex === t.frameGate))
  )
  return {
    before,
    orders,
    gate: t.frameGate,
    arrival,
    event,
    request,
    submissions: requests.map(r => r.turn),
    first,
    match,
    submissionRelativeToFirstObservedGate: request.turn - match.turn,
  }
}
