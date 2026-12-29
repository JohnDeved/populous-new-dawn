// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { isBuilt, isPacked } from '../game/built.ts'
import type { Pointed } from '../game/game.ts'
import { MOUSE } from '../game/input.ts'
import { IMPROVED, BOX_OPEN, GAME_OPTIONS, LETS_GO, NO_HINTS } from '../game/situation.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { Keys } from '../app/controls/keys.ts'
import { Recorder } from '../app/developer/record.ts'
import {
  checksum,
  pack,
  Playback,
  type Recording,
  TOLD,
  TOLD_BITS,
  unpack,
  unpackMemory,
} from '../app/developer/recording.ts'
import { loadRecording } from '../app/developer/watch.ts'
import { Activity } from './activity.ts'

/** An action of the original: remember the place of the camera. */
const KEEP_PLACE = 0x20

const skip = !isBuilt() || !isPacked()
/** First win turns with the terrain effects of the page. */
const WITH_LAND = new Map([
  [8, 1968],
  [9, 2304],
  [10, 1776],
  [11, 3600],
  [12, 9648],
  [13, 3312],
  [14, 9264],
  [15, 2896],
  [16, 4480],
  [17, 4480],
  [18, 9616],
  [19, 5184],
  [20, 24080],
  [21, 6640],
  [22, 1984],
  [23, 3360],
  [24, 39840],
  [25, 6496],
])
const SPEEDRUNS = [1, 2, 3, 4, 5, 6, 7, ...WITH_LAND.keys()]

/** Only steps that a player can make: the pointer, keys, buttons of the mouse, and settings. */
function isPlayed({ moments }: Recording, name: string) {
  for (const { before = [], during = [] } of moments) {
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

test('the campaign in one go has only keys, clicks and recorded settings', async () => {
  for (const mission of SPEEDRUNS) {
    const name = `campaign-${mission}`
    const file = readFileSync(new URL(`recordings/${name}.gz`, import.meta.url))
    const recording = await unpack(new Uint8Array(file))
    assert.equal(recording.mission, mission)
    assert.equal(recording.start, 'campaign')
    isPlayed(recording, name)
  }
})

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
    assert.equal(recording.land, WITH_LAND.has(mission))
    assert.equal(recording.campaign, undefined)
    assert.equal(recording.land, WITH_LAND.has(mission))
    isPlayed(recording, name)
  }
  for (const name of ['constructor', ...SPEEDRUNS.map(mission => `win-${mission}`)])
    await assert.rejects(loadRecording(name), /No recorded game/)
  assert.equal(local.mock.callCount(), SPEEDRUNS.length)
})

test('each speedrun wins from the usual start on the page clock', { skip }, async () => {
  const { begin, readRecording, replay } = await import('./replay.ts')
  for (const mission of SPEEDRUNS) {
    const file = await readRecording(new URL(`recordings/speedrun-${mission}.gz`, import.meta.url))
    const start = await begin({ mission, start: 'single', land: file.land })
    assert.equal(file.random, start.state.random)
    assert.equal(file.milliseconds, start.milliseconds)
    assert.equal(file.frames, start.globals.frame_counter)
    assert.equal(file.options, start.globals.level_flags & GAME_OPTIONS)
    const { game, difference, won, blastFull } = await replay(file, true)
    assert.equal(difference, undefined)
    assert.ok(won && won < game.state.turn, 'the celebration does not count')
    if (WITH_LAND.has(mission)) assert.equal(won, WITH_LAND.get(mission))
    if (mission >= 8 && mission <= 10) assert.equal(blastFull, 0)
  }
})

test(
  'each speedrun clicks what the picture shows on both press and release',
  { skip },
  async () => {
    const { begin, readRecording } = await import('./replay.ts')
    const { Eye, openFiles, WORLD } = await import('./eye.ts')
    for (const mission of SPEEDRUNS) {
      const file = await readRecording(
        new URL(`recordings/speedrun-${mission}.gz`, import.meta.url)
      )
      const game = await begin(file)
      const eye = new Eye(game, await openFiles(mission))
      const playback = new Playback(game, file)
      const sums = new Map(file.sums)
      const reach = (tick: number) => {
        while (playback.ticks < tick) {
          assert.ok(playback.step())
          if (!file.land) continue
          const sum = sums.get(playback.ticks)
          if (sum !== undefined)
            assert.equal(checksum(game), sum, `mission ${mission} at tick ${playback.ticks}`)
        }
      }
      const keys = new Keys(game)
      const places = `Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Enter ControlLeft ShiftLeft
        Period Space Numpad0 Home ArrowUp ArrowDown PageDown Insert Delete`.split(/\s+/)
      // Queue patrol points with Alt + Ctrl and open the Followers panel with Page Up.
      if (mission === 12 || mission >= 16) places.push('AltLeft', 'PageUp')
      // Shift with one of these keeps a place of the camera, the key alone goes back there.
      if (mission === 23) places.push('KeyZ', 'KeyX', 'KeyC', 'KeyV')
      // Turn the camera to see behind a hill.
      if (mission === 12 || mission === 20 || mission === 25) places.push('ArrowRight')
      // Take the people nearby.
      if (mission === 20) places.push('KeyL')
      const allowed = new Set(places.map(place => keys.press(place, '')))
      const held = new Set<number>()
      let point: Pointed | undefined
      for (const { tick, before = [], during = [] } of file.moments) {
        if (file.land) {
          for (const [kind] of before)
            assert.ok(kind === 'point' || kind === 'set' || kind === 'bits')
          for (const [kind, code, down] of during) {
            assert.ok(kind === 'mouse' || kind === 'key')
            if (kind === 'mouse') assert.ok(code === MOUSE.left || code === MOUSE.right)
            else assert.ok(Number.isInteger(code) && allowed.has(code), `key ${code}`)
            assert.equal(down, held.has(code) ? 0 : 1)
            if (down) held.add(code)
            else held.delete(code)
          }
        }
        for (const [kind, value] of [...before, ...during]) {
          if (kind === 'point') point = value
          if (kind !== 'mouse') continue
          assert.ok(point)
          const { x, y } = point.screen
          assert.ok(x >= 0 && x < WORLD[2] && y >= 0 && y < WORLD[3])
          if (x < WORLD[0]) {
            assert.deepEqual(point, { screen: { x, y } })
            continue
          }
          reach(tick)
          eye.look()
          assert.deepEqual(eye.under(x, y), point, `mission ${mission} at tick ${tick}`)
        }
      }
      assert.equal(held.size, 0)
      if (file.land) reach(file.ticks)
    }
  }
)

test('the speedrun helper clicks the follower button for each model', { skip }, async () => {
  const { buttonAt } = await import('../app/interface/panel/buttons.ts')
  const { Quick } = await import('./quick.ts')
  const p = await Quick.start(1)
  assert.ok(p.until(() => p.free))
  for (const model of [2, 3, 4, 5, 6]) {
    p.kind(model)
    const point = p
      .recorder!.result!.moments.flatMap(m => m.before ?? [])
      .findLast(step => step[0] === 'point')
    assert.ok(point)
    const { x, y } = point[1].screen
    const button = buttonAt(p.game, x, y)
    assert.equal(button?.on_left, p.game.rules.address('click_follower_button'))
    assert.equal(button?.key, model)
  }
})

test('the speedrun helper can take idle Braves without emptying a hut', { skip }, async () => {
  const { Quick } = await import('./quick.ts')
  const p = await Quick.start(17)
  assert.ok(p.until(() => p.free && p.turn >= 200))
  p.bravesByTask('idle')
  const idle = p.selected()
  assert.equal(idle.length, 5)
  assert.ok(idle.every(t => t.model === 2 && t.state === 19))
  p.bravesByTask('housed')
  const housed = p.selected()
  assert.ok(housed.length > 0)
  assert.ok(housed.every(t => t.model === 2 && t.state === 21))
})

test('the speedrun report counts the cost of leaving Braves idle', { skip }, async () => {
  const { Quick } = await import('./quick.ts')
  const { replay } = await import('./replay.ts')
  const p = await Quick.start(17)
  assert.ok(p.until(() => p.free))
  assert.ok(p.until(() => p.turn === 200))
  const activity = new Activity()
  const { difference } = await replay(p.recorder!.result!, true, activity)
  assert.equal(difference, 'no victory')
  const braves = activity.rows[0]
  assert.ok(braves.idle > 0 && braves.idle <= braves.payouts)
  assert.equal(braves.missed, 11 * braves.idle)
  assert.equal(braves.byWindow.get(0), braves.idle)
  const wait = activity.longest
  assert.ok(wait && wait.payouts > 1 && wait.payouts <= braves.idle)
  assert.equal(wait.to - wait.from, 4 * (wait.payouts - 1))
  assert.ok(wait.to <= 200)
})

test('a speedrun can use mana while Blast is full', { skip }, async () => {
  const { Quick } = await import('./quick.ts')
  const { replay } = await import('./replay.ts')
  const [LIGHTNING, SWARM] = [3, 5]
  // Death From Above starts with four Blasts. Pause the two other spells in the second game.
  const opening = async (pause: boolean) => {
    const p = await Quick.start(5)
    assert.ok(p.until(() => p.free))
    if (pause) {
      assert.ok(p.charge(SWARM, false))
      assert.ok(p.charge(LIGHTNING, false))
    }
    assert.ok(p.until(() => p.turn === 100))
    const { game, difference, blastFull, unusedMana } = await replay(p.recorder!.result!, true)
    assert.equal(difference, 'no victory')
    assert.equal(blastFull, 100)
    return { unusedMana, charged: game.tribe(0).spell_progress_total }
  }
  const on = await opening(false)
  const off = await opening(true)
  assert.ok(on.unusedMana < off.unusedMana)
  assert.equal(on.charged - off.charged, off.unusedMana - on.unusedMana)
})

test('the speedrun check rejects a missed win, wrong timing or a gap', { skip }, async () => {
  const { readRecording, replay } = await import('./replay.ts')
  const file = await readRecording(new URL('recordings/speedrun-1.gz', import.meta.url))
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
  globals.session_flags_2 |= NO_HINTS | IMPROVED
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
    [2, 'session_flags_2'],
  ])
  const again = await begin(recording)
  const flags = again.globals.level_flags
  const playback = new Playback(again, recording)
  while (playback.step());
  assert.equal(again.globals.level_flags, flags ^ LETS_GO)
  assert.equal(again.globals.session_flags_2 & NO_HINTS, NO_HINTS)
  assert.equal(again.globals.session_flags_2 & IMPROVED, IMPROVED)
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

test(
  'the recorder of the page begins anywhere, and its last tick is the one that fails',
  { skip },
  async () => {
    const { begin, replay } = await import('./replay.ts')
    const { Person } = await import('./person.ts')
    const game = await begin({ mission: 3, start: 'single', land: true })
    const camera = new CameraMan(game)
    const person = new Person(game, camera)
    const recorder = new Recorder(game, true, { always: true })
    person.begin()
    person.select(person.own(1).slice(0, 3))
    // The page starts it with every mission and every save, whatever was before
    recorder.start()
    const { x, y } = person.own(1)[0]!
    // Enough for some that are packed on the way
    for (let i = 0; i < 900; i++) {
      person.aim({ x: x + 10 * i, y })
      person.wait()
      if (i % 100 === 0) person.send({ x: x + 3000, y: y + 3 * i })
    }
    recorder.mark()
    person.wait(60)
    const wanted = recorder.whole(['a mod'])
    const sum = checksum(game)
    // The game goes on meanwhile
    recorder.mark()
    person.wait(30)
    const [recording, more] = await wanted
    assert.equal(more, undefined)
    assert.deepEqual(recording!.changed, ['a mod'])
    assert.ok(recording!.moments.length > 400)
    assert.ok(recording!.sums.length > 1)
    assert.ok((await pack(recording!)).length < 150_000)
    const { difference, game: again } = await replay(recording!)
    assert.equal(difference, undefined)
    assert.equal(checksum(again), sum)

    const stop = game.hooks.add('main_loop_inner', {
      replace() {
        throw new Error('broken')
      },
    })
    assert.throws(() => person.wait(20), /broken/)
    recorder.fail('Error: broken')
    stop()
    const [failed] = await recorder.whole()
    assert.equal(failed!.error, 'Error: broken')
    // Without the error the last tick is played to its end
    assert.match((await replay(failed!)).difference ?? '', /does not stop/)
    assert.ok(failed!.ticks > recording!.ticks)
    assert.equal(recorder.result!.ticks, failed!.ticks)
    person.wait(5)
    assert.equal(recorder.result!.ticks, failed!.ticks)
  }
)

test('after many hours the last of them are there, in two recordings', { skip }, async () => {
  const { begin, replay } = await import('./replay.ts')
  const { Person } = await import('./person.ts')
  const game = await begin({ mission: 2, start: 'single', land: true })
  const person = new Person(game, new CameraMan(game))
  const recorder = new Recorder(game, true, { always: true, longest: 200 })
  recorder.start()
  person.begin()
  const { x, y } = person.own(1)[0]!
  // Keys are held when the next one begins
  for (let i = 0; i < 6; i++) person.go({ x: x + 12_000 * (i & 1), y })
  recorder.mark()
  person.wait(50)
  const all = await recorder.whole()
  assert.equal(all.length, 2)
  assert.ok(all[1]!.ticks >= 200)
  for (const recording of all) assert.equal((await replay(recording)).difference, undefined)
})

test('the name of a save is in no recording', { skip }, async () => {
  const { begin } = await import('./replay.ts')
  const game = await begin({ mission: 9, start: 'campaign', land: false })
  const name = Buffer.from('My secret')
  const at = game.rules.address('campaign_record') + 0x38
  game.rules.bytes.set(name, at)
  const plain = new Recorder(game, false)
  plain.start()
  assert.ok(!plain.result!.campaign!.includes(name.toString('hex')))
  const always = new Recorder(game, false, { always: true })
  always.start()
  const [recording] = await always.whole()
  for (const { content } of await unpackMemory(recording!.memory!))
    assert.equal(Buffer.from(content).indexOf(name), -1)
  // The game keeps it
  assert.deepEqual(Buffer.from(game.rules.bytes.slice(at, at + name.length)), name)
})
