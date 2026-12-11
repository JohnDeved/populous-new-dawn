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
    const s = testScene,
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
      active = { ...sample(), serial: s.soundSerial, cue, gain: args[0], starts: [] }
      trace.requests.push(active)
      try {
        return Reflect.apply(onSound, this, [cue, ...args])
      } finally {
        active = undefined
      }
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = Reflect.apply(start, this, args)
      if (active)
        active.starts.push({
          sampleRate: this.buffer?.sampleRate,
          length: this.buffer?.length,
          state: this.context.state,
          contextTime: this.context.currentTime,
        })
      return result
    }
    function frame() {
      if (stopped) return
      if (u.harvest && trace.rendered.at(-1)?.turn !== w.turn) trace.rendered.push(sample())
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
      id => m10Trace.rendered.some(row => row.order === id && row.remaining <= 3),
      orders[1].id,
      { timeout: 85000 }
    )
  } finally {
    t = await page.evaluate(() => window.finishCue())
    writeFileSync(join(output, 'timing.json'), JSON.stringify({ ...t, before, orders }, null, 2))
  }
  const second = orders[1].id,
    rows = t.rendered.filter(row => row.order === second)
  const events = t.events.filter(
    row => row.order === second && row.tree === 109 && row.cargo === 100
  )
  assert.equal(events.length, 1)
  const [event] = events
  const requests = t.requests.filter(row => row.serial === event.event.serial)
  assert.equal(requests.length, 1)
  const [request] = requests
  assert.equal(request.order, second)
  assert.equal(request.starts.length, 1)
  assert.ok(request.gain > 0 && request.starts[0].length > 0)
  assert.equal(request.starts[0].state, 'running')
  assert.equal(t.workSource, 88)
  assert.equal(t.frameGate, 1)
  const first = rows.find(row => row.state === 'work' && row.workIndex >= 0)
  const match = rows.find(row => row.state === 'work' && row.workIndex === t.frameGate)
  assert.ok(first && match)
  return {
    before,
    orders,
    gate: t.frameGate,
    event,
    request,
    first,
    match,
    submissionRelativeToFirstObservedGate: request.turn - match.turn,
  }
}
