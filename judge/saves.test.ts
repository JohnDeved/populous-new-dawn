// Needs `python original/build.py wasm` and the packs. saves.ts plays all missions.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game, MENUS, PLAYING, STAR_MAP } from '../game/game.ts'
import { createFiles } from '../app/files/files.ts'
import { AUTOMATIC, createSaves, Folder, QUICK } from '../app/saves/saves.ts'
import type { Saves } from '../app/parts.ts'
import type { Store } from '../app/saves/store.ts'

/** Actions of F9, F8 and of the answer. */
const [QUICK_SAVE, QUICK_LOAD, YES] = [0x42, 0x40, 0x9c]
/** Bits of `session_flags`. */
const [PAUSED, QUESTION, WON] = [2, 0x80000000, 0x2000000]
/** Number of the menu with the saved games. */
const LOAD_MENU = 3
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
/** Win a mission of the campaign, as far as its record goes. */
const win = ({ rules }: Game, mission: number) =>
  void (rules.bytes[rules.address('campaign_record') + 0x60 + (mission - 1) * 0xa4]! |= 1)
const slots = (saves: Saves) => saves.list().map(({ slot }) => slot)
const next = ({ rules }: Game) => rules.data.getUint32(NEXT_BODY, true)

const keepIn = (kept: Map<number, Uint8Array>): Store => ({
  all: async () => new Map(kept),
  put: async (slot, content) => void kept.set(slot, content),
  remove: async slot => void kept.delete(slot),
})

async function begin(
  kept = new Map<number, Uint8Array>(),
  { store = Promise.resolve(keepIn(kept)), load = files.load, wait = true } = {}
) {
  const folder = new Folder()
  const game = new Game(program, {
    readFile: path => folder.files.get(path) ?? files.read(path),
    writeFile: folder.write,
  })
  await files.load('core', 'mission 1')
  game.boot()
  let changed = Promise.resolve()
  const told: string[] = []
  const saves = createSaves({
    game,
    files: { load },
    folder,
    store,
    change: setUp => (changed = changed.then(setUp)),
    ready: () => true,
    tell: error => void told.push(String(error)),
  })
  const settled = async () => {
    await saves.opened
    for (const { slot } of saves.list()) await saves.file(slot)
    await changed
    await new Promise(setImmediate)
  }
  if (wait) await saves.opened
  const start = () => {
    game.rules.call('start_campaign')
    game.start(1, 'campaign')
  }
  return { game, saves, kept, folder, start, settled, told }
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
  assert.equal(automatic!.slot, AUTOMATIC[0])
  await settled()

  const later = await begin(kept)
  assert.equal(later.saves.list().length, 2)
  assert(later.saves.load(3))
  await later.settled()
  assert.equal(later.game.state.turn, 20)
  assert.equal(later.game.state.random, game.state.random)
})

test('damaged and old saves are refused', { skip }, async t => {
  const { game, saves, kept, start, settled } = await begin()
  start()
  for (const slot of [1, 2, 3, 4]) saves.save(slot, 'Good')
  await settled()
  const good = kept.get(1)!
  kept.set(2, good.slice(0, good.length / 2))
  kept.get(3)![good.length >> 1]! ^= 1
  const text = gunzipSync(good).toString('latin1').replace('"version":1', '"version":0')
  kept.set(4, Buffer.from(text, 'latin1'))

  t.mock.method(console, 'error', () => {})
  const later = await begin(kept)
  assert.deepEqual(slots(later.saves), [1])
  assert.equal(await later.saves.add(new Blob([kept.get(3) as BlobPart])), undefined)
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
  await settled()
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
  assert(later.saves.load(AUTOMATIC[0]))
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
  assert.equal(saves.newest()?.slot, AUTOMATIC[0])
})

test('automatic saves do not cost a campaign that has come further', { skip }, async () => {
  const { game, saves, start, settled } = await begin()
  start()
  saves.auto()
  win(game, 1)
  saves.auto()
  assert.deepEqual(slots(saves), [10], 'the same campaign goes on')

  start()
  saves.auto()
  assert.deepEqual(slots(saves), [10, 11], 'a new campaign')
  game.start(1, 'single')
  game.turn()
  saves.auto()
  saves.load(10)
  await settled()
  assert(won(game)[0])
})

test('a new campaign and a single mission keep their automatic saves apart', { skip }, async () => {
  const { game, saves, start } = await begin()
  start()
  saves.auto()
  game.start(1, 'single')
  game.turn()
  saves.auto()
  saves.auto()
  assert.deepEqual(slots(saves), [10, 11])
})

test('a game goes on after it was saved over the encyclopaedia', { skip }, async () => {
  const { game, saves, settled, start } = await begin()
  start()
  const isOpen = () => game.rules.call('window_is_open', 2) !== 0
  const isPaused = () => (game.globals.session_flags & PAUSED) !== 0
  const seen = () => [isOpen(), isPaused(), game.globals.pointer_tool, game.globals.help_topic]
  const toggle = () => {
    game.rules.call('toggle_encyclopaedia', 0)
    // An order for a pause takes two turns
    for (let i = 0; i < 2; i++) game.tick({ turn: true })
  }
  for (let i = 0; i < 5; i++) game.tick({ turn: true })
  const closed = seen()
  saves.save(1)
  toggle()
  const open = seen()
  saves.save(2)
  saves.load(1)
  await settled()
  assert.deepEqual(seen(), closed)
  saves.load(2)
  await settled()
  assert.deepEqual(seen(), open)
  toggle()
  assert.deepEqual(seen(), closed)
})

test('a browser that keeps nothing says so', { skip }, async t => {
  t.mock.method(console, 'error', () => {})
  const { game, saves, start, settled } = await begin(undefined, {
    store: Promise.reject(new Error('No')),
  })
  start()
  assert(saves.save(QUICK))
  await settled()
  assert.equal(line(game), 'Quick Save: Failed')
  assert.deepEqual(slots(saves), [QUICK], 'it is there until the page closes')
})

test('a save from before the storage was open is kept', { skip }, async () => {
  const kept = new Map<number, Uint8Array>()
  const first = await begin(kept)
  first.start()
  first.saves.save(QUICK)
  await first.settled()

  const { promise, resolve } = Promise.withResolvers<Store>()
  const { game, saves, start, settled } = await begin(kept, { store: promise, wait: false })
  start()
  for (let i = 0; i < 7; i++) game.turn()
  saves.save(QUICK)
  saves.auto()
  resolve(keepIn(kept))
  await settled()
  assert.deepEqual([...kept.keys()], [QUICK])
  const later = await begin(kept)
  later.saves.load(QUICK)
  await later.settled()
  assert.equal(later.game.state.turn, 7)
})

test('the game goes on if the files of a save do not come', { skip }, async t => {
  t.mock.method(console, 'error', () => {})
  const { game, saves, start, settled, told } = await begin(undefined, {
    load: () => Promise.reject(new Error('No network')),
  })
  start()
  saves.save(QUICK)
  for (let i = 0; i < 5; i++) game.turn()
  const { turn } = game.state
  game.action(QUICK_LOAD)
  game.action(YES)
  await settled()
  assert.equal(line(game), 'Quick Load: Failed')
  const { interface_state, interface_state_3 } = game.globals
  assert.deepEqual([interface_state, interface_state_3, game.state.turn], [2, 3, turn])
  assert.deepEqual(told, [])

  // The menus have no line for it
  game.rules.call('set_interface_state', MENUS, MENUS, 3, 0)
  assert.equal(game.rules.call('load_game', QUICK), 1)
  game.rules.call('set_interface_state_2_3', PLAYING)
  await settled()
  assert.deepEqual([game.globals.interface_state, game.globals.interface_state_3], [MENUS, 3])
  assert.deepEqual(told, ['Error: No network'])
})

test('the list to load shows automatic saves without scrolling', { skip }, async () => {
  const { game, saves, start, settled } = await begin()
  const { rules } = game
  const at = (address: number) => rules.data.getUint32(address, true)
  const list = at(at(rules.address('menus') + LOAD_MENU * game.sizeOf('menu') + 8) + 12)
  const [COUNT, ENTRIES, CHOSEN, FIRST, ENTRY, SLOT] = [0x1c, 0x20, 0x24, 0x3c, 0x214, 0x20c]
  const rows = () => {
    rules.call('list_games_to_load', list)
    return Array.from({ length: at(list + COUNT) }, (_, i) => {
      const entry = at(list + ENTRIES) + i * ENTRY
      const name = Buffer.from(rules.bytes.subarray(entry, entry + SLOT)).toString('utf16le')
      return `${at(entry + SLOT)} ${name.split('\0')[0]}`
    })
  }
  start()
  assert.equal(rows().length, QUICK, 'all places, as in the original')
  saves.auto()
  assert.deepEqual(rows(), ['10 Auto Quick Save 1'])
  saves.save(3, 'Mine')
  saves.save(QUICK)
  assert.deepEqual(rows(), ['3 Mine', '9 Quicksave', '10 Auto Quick Save 1'])

  rules.data.setUint32(list + CHOSEN, 2, true)
  rules.call('delete_picked_game')
  assert.deepEqual([slots(saves), rows().length, at(list + CHOSEN)], [[3, QUICK], QUICK, 2])

  for (let slot = 1; slot <= QUICK; slot++) saves.save(slot, 'Mine')
  saves.auto()
  assert.equal(rows().length, 10)
  rules.data.setUint32(list + FIRST, 1, true)
  saves.remove(1)
  await settled()
  assert.deepEqual([rows().length, at(list + FIRST)], [QUICK, 0])
})
