import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { GOOD_SOUND, PAUSED } from '../../bridge/situation.ts'
import { FLAG, type Output, type Voice, Voices } from './voices.ts'

const [NEAR, FAR, BURNS] = [0x10, 0x11, 0x51]
/** `object.class` of a person, and of something else. */
const [PERSON, OTHER] = [1, 7]

/** A world with a listener in the corner and objects east of him, 1000 units from one to the next. */
function world() {
  const game = new Game(readProgram())
  const { globals, engine } = game
  globals.sound_on = 1
  globals.sound_volume = 127
  for (const cue of game.list('sound_cues', 'sound_cue')) {
    Object.assign(cue, { sample: 1, count: 1, volume: 127, priority: 50, start_frame: -1 })
  }
  const objects = Array.from({ length: 20 }, (_, i) => {
    const object = game.view('object', engine.allocate(game.sizeOf('object')))
    Object.assign(object, { id: i, class: 1, x: 1000 * i })
    engine.data.setUint32(globals.object_by_id + 4 * i, object.address, true)
    return object
  })
  const told: string[] = []
  const note = (what: string) => (voice: Voice) => told.push(`${what} ${voice.cue}`)
  const output = {
    now: 0,
    ready: true,
    start: () => true,
    move() {},
    fade: note('fade'),
    stop: note('stop'),
    finish: note('finish'),
    pause() {},
    resume() {},
  } satisfies Output
  const voices = new Voices(
    game,
    output,
    () => 1,
    () => 0
  )
  return { game, objects, output, voices, told }
}

test(
  'a sound needs an object in range, and the same cue rests for a moment',
  { skip: !isBuilt() },
  () => {
    const { game, objects, output, voices } = world()
    assert.ok(voices.play(NEAR, objects[1]!.address))
    assert.equal(voices.play(NEAR, objects[2]!.address), undefined)
    output.now = 250
    assert.ok(voices.play(NEAR, objects[2]!.address))
    assert.equal(voices.play(FAR, objects[13]!.address), undefined)
    game.globals.session_flags = PAUSED
    assert.equal(voices.play(FAR, objects[1]!.address), undefined)
  }
)

test('the eleventh voice takes the place of the least important', { skip: !isBuilt() }, () => {
  const { objects, voices, told } = world()
  for (let i = 1; i <= 10; i++) voices.play(0x20 + i, objects[i]!.address)
  voices.update()
  // Farther away than all others
  assert.equal(voices.play(FAR, objects[12]!.address), undefined)
  assert.ok(voices.play(NEAR, objects[1]!.address))
  assert.deepEqual(told, ['stop 42'])
})

test('one lasting sound for each object, and it fades with it', { skip: !isBuilt() }, () => {
  const { game, objects, output, voices, told } = world()
  game.globals.level_flags = GOOD_SOUND
  const { address } = objects[1]!
  // The engine asks again in every turn
  for (let turn = 0; turn < 3; turn++, output.now += 83 * 4) voices.play(BURNS, address, FLAG.chain)
  assert.equal(voices.playing(BURNS), 1)
  voices.update()
  objects[1]!.class = 0
  voices.update()
  voices.update()
  assert.deepEqual(told, ['fade 81'])
})

test('what a match tells is heard, also when its object is gone', { skip: !isBuilt() }, () => {
  const begins = (flags: number, kind: number, after = 80) => {
    const { objects, output, voices } = world()
    const voice = voices.play(NEAR, objects[1]!.address, flags)!
    const { side, near } = voice
    objects[1]!.class = kind
    objects[1]!.x += 8000
    output.now += after
    voices.update()
    voices.update()
    assert.ok(!voices.all.length || kind === PERSON || (voice.side === side && voice.near === near))
    return voices.all.length === 1 && !voice.waiting
  }
  // As in the original
  assert.ok(begins(0, PERSON))
  assert.ok(!begins(0, 0))
  // At the place where it was, also if the number belongs to something else now
  assert.ok(begins(FLAG.outlives, 0))
  assert.ok(begins(FLAG.outlives, OTHER))
  // The page was hidden
  assert.ok(!begins(FLAG.outlives, 0, 2000))
  // Nothing would end it
  for (const bound of [FLAG.loop, FLAG.chain, FLAG.sprite])
    assert.ok(!begins(FLAG.outlives | bound, 0))
})
