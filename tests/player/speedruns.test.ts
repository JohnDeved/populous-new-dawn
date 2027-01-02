// All recorded speedruns, on all cores. Needs `python engine/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../../bridge/built.ts'
import type { Pointed } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import { GAME_OPTIONS } from '../../bridge/situation.ts'
import { Keys } from '../../app/controls/keys.ts'
import { type Recording, TOLD, TOLD_BITS, unpack } from '../../app/developer/recording.ts'
import { loadWatched } from '../../app/developer/watch.ts'
import { createPool, serve } from '../pool.ts'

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

/** Every key and button can be pressed, and goes down before it comes up. */
function pressesKeys(keys: Keys, { moments }: Recording, mission: number) {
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
  for (const { before = [], during = [] } of moments) {
    for (const [kind] of before) assert.ok(kind === 'point' || kind === 'set' || kind === 'bits')
    for (const [kind, code, down] of during) {
      assert.ok(kind === 'mouse' || kind === 'key')
      if (kind === 'mouse') assert.ok(code === MOUSE.left || code === MOUSE.right)
      else assert.ok(Number.isInteger(code) && allowed.has(code), `key ${code}`)
      assert.equal(down, held.has(code) ? 0 : 1)
      if (down) held.add(code)
      else held.delete(code)
    }
  }
  assert.equal(held.size, 0)
}

/** Plays the speedrun of a mission once, and looks at all of it. */
async function check(mission: number): Promise<void> {
  const { begin, readRecording, replay } = await import('../original/replay.ts')
  const { Eye, openFiles, WORLD } = await import('./eye.ts')
  const file = await readRecording(new URL(`recordings/speedrun-${mission}.gz`, import.meta.url))
  const start = await begin({ mission, start: 'single', land: file.land })
  assert.equal(file.random, start.state.random)
  assert.equal(file.milliseconds, start.milliseconds)
  assert.equal(file.frames, start.globals.frame_counter)
  assert.equal(file.options, start.globals.level_flags & GAME_OPTIONS)
  if (file.land) pressesKeys(new Keys(start), file, mission)

  const files = await openFiles(mission)
  let eye: InstanceType<typeof Eye>
  let point: Pointed | undefined
  let next = 0
  /** The picture before this tick must show what the player has clicked in it. */
  const look = (tick: number) => {
    const moment = file.moments[next]
    if (moment?.tick !== tick) return
    next++
    for (const [kind, value] of [...(moment.before ?? []), ...(moment.during ?? [])]) {
      if (kind === 'point') point = value
      if (kind !== 'mouse') continue
      assert.ok(point)
      const { x, y } = point.screen
      assert.ok(x >= 0 && x < WORLD[2] && y >= 0 && y < WORLD[3])
      if (x < WORLD[0]) {
        assert.deepEqual(point, { screen: { x, y } })
        continue
      }
      eye.look()
      assert.deepEqual(eye.under(x, y), point, `mission ${mission} at tick ${tick}`)
    }
  }
  const { game, difference, won, blastFull } = await replay(file, true, undefined, {
    begun: begun => (eye = new Eye(begun, files)),
    tick: look,
  })
  assert.equal(difference, undefined)
  assert.equal(next, file.moments.length, 'every click was looked at')
  assert.ok(won && won < game.state.turn, 'the celebration does not count')
  if (WITH_LAND.has(mission)) assert.equal(won, WITH_LAND.get(mission))
  if (mission >= 8 && mission <= 10) assert.equal(blastFull, 0)
}

if (!serve(import.meta.url, check)) {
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
      const recording = await unpack(await loadWatched(name))
      assert.equal(recording.mission, mission)
      assert.equal(recording.start, 'single')
      assert.equal(recording.land, WITH_LAND.has(mission))
      assert.equal(recording.campaign, undefined)
      assert.equal(recording.land, WITH_LAND.has(mission))
      isPlayed(recording, name)
    }
    for (const name of ['constructor', ...SPEEDRUNS.map(mission => `win-${mission}`)])
      await assert.rejects(loadWatched(name), /No recorded game/)
    assert.equal(local.mock.callCount(), SPEEDRUNS.length)
  })

  const what = 'each speedrun wins on the page clock, and clicks what the picture shows'
  test(what, { skip, concurrency: true }, async t => {
    const size = Math.min(availableParallelism(), SPEEDRUNS.length)
    const pool = createPool<number, void>(import.meta.url, size, readProgram())
    // The last missions are the longest
    const all = SPEEDRUNS.toReversed().map(mission =>
      t.test(`mission ${mission}`, () => pool.ask(mission))
    )
    await Promise.all(all)
    await pool.end()
  })
}
