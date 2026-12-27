// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { isBuilt, isPacked } from '../game/built.ts'
import { BOX_OPEN, GAME_OPTIONS, LETS_GO, NO_HINTS } from '../game/situation.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { Recorder } from '../app/developer/record.ts'
import {
  checksum,
  pack,
  Playback,
  type Recording,
  TOLD,
  TOLD_BITS,
} from '../app/developer/recording.ts'
import { loadRecording } from '../app/developer/watch.ts'

/** An action of the original: remember the place of the camera. */
const KEEP_PLACE = 0x20

const skip = !isBuilt() || !isPacked()
const SPEEDRUNS = [1, 2, 3, 4]

test('Watch opens the speedruns with only keys, clicks and recorded settings', async t => {
  const local = t.mock.method(globalThis, 'fetch', async (file: URL) => {
    assert.equal(file.protocol, 'file:')
    return new Response(readFileSync(file))
  })
  for (const mission of SPEEDRUNS) {
    const name = `speedrun-${mission}`
    const recording = await loadRecording(name)
    assert.equal(recording.mission, mission)
    assert.equal(recording.start, 'single')
    assert.equal(recording.campaign, undefined)
    for (const { before = [], during = [] } of recording.moments) {
      for (const step of [...before, ...during]) {
        if (step[0] === 'set')
          assert.ok(TOLD.some(([key, count]) => key === step[1] && count === step.length - 2))
        else if (step[0] === 'bits') {
          assert.ok(TOLD_BITS.some(([key, mask]) => key === step[1] && mask === step[2]))
          assert.equal(step[3] & ~step[2], 0)
        } else assert.ok(['point', 'key', 'mouse'].includes(step[0]), `${name} uses ${step[0]}`)
      }
    }
  }
  for (const name of ['win-2', 'constructor'])
    await assert.rejects(loadRecording(name), /No recorded game/)
  assert.equal(local.mock.callCount(), SPEEDRUNS.length)
})

test('each speedrun wins from the usual start on the page clock', { skip }, async () => {
  const { begin, readRecording, replay } = await import('./replay.ts')
  for (const mission of SPEEDRUNS) {
    const file = readRecording(new URL(`recordings/speedrun-${mission}.gz`, import.meta.url))
    const start = await begin({ mission, start: 'single', land: false })
    assert.equal(file.random, start.state.random)
    assert.equal(file.milliseconds, start.milliseconds)
    assert.equal(file.frames, start.globals.frame_counter)
    assert.equal(file.options, start.globals.level_flags & GAME_OPTIONS)
    const { game, difference, won } = await replay(file, true)
    assert.equal(difference, undefined)
    assert.ok(won && won < game.state.turn, 'the celebration does not count')
  }
})

test('the speedrun check rejects a missed win, wrong timing or a gap', { skip }, async () => {
  const { readRecording, replay } = await import('./replay.ts')
  const file = readRecording(new URL('recordings/speedrun-1.gz', import.meta.url))
  const start = { ...file, ticks: 0, turns: [], moments: [], sums: file.sums.slice(0, 1) }
  assert.equal((await replay(start, true)).difference, 'no victory')
  const rejects = async (change: Partial<Recording>, reason: RegExp) => {
    const result = await replay({ ...file, ...change }, true)
    assert.match(result.difference ?? '', reason)
  }
  const { sums, moments } = file
  await rejects({ turns: [] }, /timing/)
  const partial = { sums: sums.slice(0, -1) }
  assert.equal((await replay({ ...file, ...partial })).difference, undefined)
  await rejects(partial, /last/)
  await rejects({ sums: sums.slice(1) }, /first/)
  await rejects({ sums: [sums[0]!, ...sums] }, /bad checksum tick/)
  await rejects({ sums: [sums[0]!, ...sums.slice(2)] }, /missing checksum/)
  await rejects({ moments: [...moments, { tick: file.ticks }] }, /bad input tick/)
  await rejects({ moments: [moments[0]!, ...moments] }, /bad input tick/)
})

/** The checksum after the recorded game. */
async function play(recording: Recording): Promise<number> {
  const { begin } = await import('./replay.ts')
  const game = await begin(recording)
  const playback = new Playback(game, recording)
  while (playback.step());
  return checksum(game)
}

test('a recorded game plays again, and a missing key is noticed', { skip }, async () => {
  const { begin } = await import('./replay.ts')
  const { Person } = await import('./person.ts')
  const start = { mission: 9, start: 'campaign', land: false } as const
  const game = await begin(start)
  const person = new Person(game, new CameraMan(game))
  const recorder = new Recorder(game, false)
  game.globals.level_flags ^= LETS_GO
  recorder.start()
  person.begin()
  person.select(person.own(1).slice(0, 2))
  person.send({ x: game.player.camera_x + 3000, y: game.player.camera_y })
  person.wait(60)

  const file = await pack(recorder.result!)
  const recording = JSON.parse(gunzipSync(file).toString()) as Recording
  assert.ok(file.length < 5000)
  const [, sum] = recording.sums.at(-1)!
  assert.equal(await play(recording), sum)

  const clicks = recording.moments.findLast(({ during }) =>
    during?.some(([kind]) => kind === 'mouse')
  )
  clicks!.during = []
  assert.notEqual(await play(recording), sum)

  // What comes after the last tick is not in the file, so the sum at the end is not either
  const { ticks } = recording
  assert.equal(recorder.result!.sums.at(-1)![0], ticks)
  game.action(KEEP_PLACE)
  assert.ok(recorder.result!.sums.at(-1)![0] < ticks)
  person.wait(10)

  // Another start ends the recording and keeps it
  const before = await pack(recorder.result!)
  game.start(9, 'campaign')
  person.wait(10)
  assert.equal(recorder.result!.ticks, ticks + 10)
  assert.deepEqual(await pack(recorder.result!), before)
})

test('settings that change in a game are recorded, and nothing beside them', { skip }, async () => {
  const { begin } = await import('./replay.ts')
  const game = await begin({ mission: 9, start: 'campaign', land: false })
  const recorder = new Recorder(game, false)
  recorder.start()
  const { globals } = game
  const CHARGES = 0x800000
  game.tick()
  game.tick()
  globals.level_flags ^= LETS_GO | CHARGES
  globals.session_flags_2 |= NO_HINTS
  game.tick()
  game.tick()
  const recording = recorder.result!
  const bits = recording.moments
    .slice(1)
    .flatMap(({ tick, before = [] }) =>
      before.filter(([kind]) => kind === 'bits').map(([, name]) => [tick, name])
    )
  assert.deepEqual(bits, [
    [2, 'level_flags'],
    [2, 'session_flags_2'],
  ])
  const again = await begin(recording)
  const flags = again.globals.level_flags
  const playback = new Playback(again, recording)
  while (playback.step());
  assert.equal(again.globals.level_flags, flags ^ LETS_GO)
  assert.equal(again.globals.session_flags_2 & NO_HINTS, NO_HINTS)
})

test(
  'a button of the message box is pressed in the next tick, and recorded',
  { skip },
  async () => {
    const { begin } = await import('./replay.ts')
    const game = await begin({ mission: 9, start: 'campaign', land: false })
    const recorder = new Recorder(game, false)
    recorder.start()
    const { globals } = game
    for (let i = 0; i < 100 && globals.message_box_state !== BOX_OPEN; i++)
      game.tick({ turn: true })
    assert.equal(globals.message_box_state, BOX_OPEN)
    game.pressBoxButton(0)
    assert.equal(globals.message_box_state, BOX_OPEN)
    game.tick()
    assert.notEqual(globals.message_box_state, BOX_OPEN)
    const recording = recorder.result!
    assert.equal(await play(recording), recording.sums.at(-1)![1])
  }
)
