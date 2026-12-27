// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { isBuilt, isPacked } from '../game/built.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { Recorder } from '../app/developer/record.ts'
import { checksum, pack, Playback, type Recording } from '../app/developer/recording.ts'

/** An action of the original: remember the place of the camera. */
const KEEP_PLACE = 0x20

/** Bit of `level_flags`: people do not stay selected after an order. */
const LETS_GO = 0x100000

/** `message_box_state` of an open box. */
const BOX_OPEN = 2

const skip = !isBuilt() || !isPacked()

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
  const [CHARGES, NO_HINTS] = [0x800000, 8]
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
