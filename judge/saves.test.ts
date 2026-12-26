// Needs `python original/build.py wasm` and the packs. saves.ts plays all missions.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { STAR_MAP } from '../game/save.ts'
import { createFiles } from '../app/files/files.ts'
import { AUTOMATIC, createSaves, Folder, QUICK } from '../app/saves/saves.ts'
import type { Store } from '../app/saves/store.ts'

/** Actions of F9, F8 and of the answer. */
const [QUICK_SAVE, QUICK_LOAD, YES] = [0x42, 0x40, 0x9c]
/** Bits of `session_flags`. */
const [QUESTION, WON] = [0x80000000, 0x2000000]
/** Address of the body that the star map proposes. */
const NEXT_BODY = 0x5f13ac
/** With this level the original goes to the star map. */
const STAR_MAP_LEVEL = 54
/** The note at the edge of the screen. */
const line = ({ globals, rules, view }: Game) => {
  const { text } = view('status_line', globals.status_line)
  return Buffer.from(rules.bytes.subarray(text, text + 160))
    .toString('utf16le')
    .split('\0')[0]
}

const skip = !isBuilt() || !isPacked()
const files = createFiles(async name => new Response(readPack(name)))
const program = skip ? undefined! : readProgram()

const won = ({ rules }: Game) => [1, 2].map(mission => rules.call('is_level_won', mission))
const next = ({ rules }: Game) => rules.data.getUint32(NEXT_BODY, true)

async function begin(kept = new Map<number, Uint8Array>()) {
  const folder = new Folder()
  const game = new Game(program, {
    readFile: path => folder.files.get(path) ?? files.read(path),
    writeFile: folder.write,
  })
  await files.load('core', 'mission 1')
  game.boot()
  const store: Store = {
    all: async () => new Map(kept),
    put: async (slot, content) => void kept.set(slot, content),
    remove: async slot => void kept.delete(slot),
  }
  let changed = Promise.resolve()
  const saves = createSaves({
    game,
    files,
    folder,
    store: Promise.resolve(store),
    change: setUp => (changed = changed.then(setUp)),
    ready: () => true,
  })
  await saves.opened
  const settled = async () => {
    for (const { slot } of saves.list()) await saves.file(slot)
    await changed
  }
  const start = () => {
    game.rules.call('start_campaign')
    game.start(1, 'campaign')
  }
  return { game, saves, kept, folder, start, settled }
}

test('a save is there again after a reload, and goes on in the same turn', { skip }, async () => {
  const { game, saves, kept, start, settled } = await begin()
  assert.equal(saves.save(1), false, 'there is nothing to save yet')
  start()
  for (let i = 0; i < 20; i++) game.turn()
  assert(saves.save(3, 'My game'))
  saves.auto()
  const [mine, automatic] = saves.list()
  assert.deepEqual([mine!.slot, mine!.name, mine!.mission], [3, 'My game', 1])
  assert.equal(automatic!.slot, AUTOMATIC)
  await settled()

  const later = await begin(kept)
  assert.equal(later.saves.list().length, 2)
  assert(later.saves.load(3))
  await later.settled()
  assert.equal(later.game.state.turn, 20)
  assert.equal(later.game.state.random, game.state.random)
})

test('damaged and old saves are refused', { skip }, async () => {
  const { game, saves, kept, start, settled } = await begin()
  start()
  for (const slot of [1, 2, 3, 4]) saves.save(slot, 'Good')
  await settled()
  const good = kept.get(1)!
  kept.set(2, good.slice(0, good.length / 2))
  kept.get(3)![good.length >> 1]! ^= 1
  const text = gunzipSync(good).toString('latin1').replace('"version":1', '"version":0')
  kept.set(4, Buffer.from(text, 'latin1'))

  const { error } = console
  console.error = () => {}
  const later = await begin(kept)
  assert.deepEqual(
    later.saves.list().map(save => save.slot),
    [1]
  )
  assert.equal(await later.saves.add(new Blob([kept.get(3) as BlobPart])), undefined)
  console.error = error
  assert.equal(later.saves.load(2), false)
  assert.equal(await later.saves.add(new Blob([good as BlobPart])), 2)
  assert.equal(game.rules.call('load_game', 7), 0, 'an empty place')
})

test('the rules save, load and delete, and a new campaign forgets the last', { skip }, async () => {
  const { game, saves, kept, folder, start, settled } = await begin()
  start()
  const { turn } = game.state
  const answer = (question: number) => {
    game.action(question)
    assert.notEqual(game.globals.session_flags & QUESTION, 0)
    game.action(YES)
  }
  answer(QUICK_SAVE)
  for (let i = 0; i < 5; i++) game.turn()
  answer(QUICK_LOAD)
  await settled()
  assert.equal(game.state.turn, turn)
  assert.equal(game.globals.session_flags & QUESTION, 0)
  assert.equal(line(game), 'Quick Load: OK')
  assert.equal(kept.size, 1)

  folder.write('save/savgam00.l07', new Uint8Array(1))
  game.rules.call('create_campaign_record', 0)
  assert.deepEqual([...folder.files.keys()].toSorted(), ['save/savgam00.hdr', 'save/savgam09.hdr'])
  folder.write('save/savgam09.hdr', undefined)
  game.rules.call('delete_save_levels', QUICK)
  assert.deepEqual([saves.list(), kept.size], [[], 0])
})

test('a won mission stays won on the star map', { skip }, async () => {
  const { game, saves, kept, start, settled } = await begin()
  start()
  game.turn()
  game.globals.session_flags |= WON
  game.state.level_result |= 1
  game.rules.call('store_level_in_campaign', 0)
  // The way from the star map, and back from a result
  game.rules.call('choose_star_map_level', 1)
  game.rules.call('start_campaign_level', STAR_MAP_LEVEL)
  game.rules.call('set_interface_state_3_1')
  assert.equal(game.globals.interface_state, STAR_MAP)
  assert(won(game)[0])
  saves.auto()
  await settled()

  const later = await begin(kept)
  assert.equal(later.saves.newest()?.mission, 0)
  assert(later.saves.load(AUTOMATIC))
  await later.settled()
  const { globals } = later.game
  assert.deepEqual([globals.interface_state, globals.interface_state_3], [STAR_MAP, 1])
  assert.deepEqual(won(later.game), won(game))
  assert.equal(next(later.game), next(game))
})

test('the automatic save leaves no trace', { skip }, async () => {
  const { game, saves, start } = await begin()
  start()
  for (let i = 0; i < 5; i++) game.turn()
  const heard: string[] = []
  game.events.on('stop_all_sounds', () => heard.push('stop_all_sounds'))
  const all = () => game.rules.bytes.slice(0x89a000, 0x970000)
  const before = all()
  saves.auto(true)
  assert.deepEqual(all(), before)
  assert.deepEqual(heard, [])
  assert.equal(saves.newest()?.slot, AUTOMATIC)
})
