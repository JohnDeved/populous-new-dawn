// Needs `python engine/build.py wasm` and the packs. saves.ts plays all missions.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { gunzipSync } from 'node:zlib'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { startCampaign } from '../bridge/campaign.ts'
import { Game } from '../bridge/game.ts'
import {
  isBookOpen,
  LOAD_MENU,
  MENUS,
  PAUSED,
  PLAYING,
  QUESTION,
  SAVE_MENU,
  STAR_MAP,
  WON,
} from '../bridge/situation.ts'
import { AUTOMATIC, createSaves, Folder, QUICK } from '../app/saves/saves.ts'
import type { Saves } from '../app/parts.ts'
import type { Content } from '../app/saves/store.ts'
import { packedFiles } from './packs.ts'
import { Storage } from './storage.ts'

/** Actions of F9, F8 and of the answer. */
const [QUICK_SAVE, QUICK_LOAD, YES] = [0x42, 0x40, 0x9c]
/** Address of the body that the star map proposes. */
const NEXT_BODY = 0x5f13ac
/** With this level the original goes to the star map. */
const STAR_MAP_LEVEL = 54
/** The note at the edge of the screen. */
const line = ({ globals, engine, view }: Game) => {
  const { text } = view('status_line', globals.status_line)
  return Buffer.from(engine.bytes.subarray(text, text + 160))
    .toString('utf16le')
    .split('\0')[0]
}

const skip = !isBuilt() || !isPacked()
const files = packedFiles()
const program = skip ? undefined! : readProgram()

const won = ({ engine }: Game) => [1, 2].map(mission => engine.call('is_level_won', mission))
/** Win a mission of the campaign, as far as its record goes. */
const win = ({ engine }: Game, mission: number) =>
  void (engine.bytes[engine.address('campaign_record') + 0x60 + (mission - 1) * 0xa4]! |= 1)
const slots = (saves: Saves) => saves.list().map(({ slot }) => slot)
const next = ({ engine }: Game) => engine.data.getUint32(NEXT_BODY, true)

/** Until all tabs know what is kept, and nothing changes any more. */
async function quiet({ kept }: Storage, tabs: Awaited<ReturnType<typeof begin>>[]) {
  let before = ''
  for (let [same, round] = [0, 0]; same < 4 && round < 200; round++) {
    await setTimeout(40)
    for (const { settled } of tabs) await settled()
    const known = [...kept.keys()].toSorted((a, b) => a - b).join()
    const now = JSON.stringify(tabs.map(({ saves }) => saves.list()))
    // A busy machine needs a while to unpack what another tab has saved
    const dates = tabs.map(({ saves }) => saves.list().map(({ slot, date }) => `${slot} ${date}`))
    const agree = tabs.every(
      ({ saves }, i) => slots(saves).join() === known && dates[i]!.join() === dates[0]!.join()
    )
    same = agree && now === before ? same + 1 : 0
    before = now
  }
}

/** `store`: another tab has the same storage. */
async function begin(
  kept = new Map<number, Content>(),
  { store = Promise.resolve(new Storage(kept).open()), load = files.load, wait = true } = {}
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
    game.engine.call('start_campaign')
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
  await saves.auto()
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

/** Cells that wait for a change of the land: how many, and which are marked. */
const waiting = ({ engine, globals }: Game) => {
  const at = engine.address('is_cell_marked')
  const marked: number[] = []
  engine.bytes.subarray(at, at + 128 * 128).forEach((is, cell) => is && marked.push(cell))
  return { count: globals.marked_cell_count, marked }
}

test('changes of the land that wait go on after loading as before', { skip }, async () => {
  const { game, saves, kept, start, settled } = await begin()
  start()
  for (let i = 0; i < 5; i++) game.turn()
  // A place at the edge, so that some cells lie on the other side of the map
  game.engine.call('queue_terrain_update', 0x4000, 1, 1)
  const before = waiting(game)
  assert.deepEqual([before.count, before.marked.length], [9, 9])
  saves.save(1)
  await settled()

  const later = await begin(kept)
  // Marks of another game do not stay
  later.start()
  later.game.engine.call('queue_terrain_update', 0x2020, 2, 1)
  assert(later.saves.load(1))
  await later.settled()
  assert.deepEqual(waiting(later.game), before)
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
  assert.equal(await later.saves.add(new Blob([good])), 5, 'what cannot be read stays')
  assert.equal(game.engine.call('load_game', 7), 0, 'an empty place')
})

test(
  'the engine saves, loads and deletes, and a new campaign forgets the last',
  { skip },
  async () => {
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
    game.engine.call('create_campaign_record', 0)
    assert.deepEqual([...folder.files.keys()].toSorted(), [
      'save/savgam00.hdr',
      'save/savgam09.hdr',
    ])
    folder.write('save/savgam09.hdr', undefined)
    game.engine.call('delete_save_levels', QUICK)
    await settled()
    assert.deepEqual([saves.list(), kept.size], [[], 0])
  }
)

test('a won mission stays won on the star map', { skip }, async () => {
  const { game, saves, kept, start, settled } = await begin()
  start()
  game.turn()
  game.globals.session_flags |= WON
  game.state.level_result |= 1
  game.engine.call('store_level_in_campaign', 0)
  // The way from the star map, and back from a result
  game.engine.call('choose_star_map_level', 1)
  game.engine.call('start_campaign_level', STAR_MAP_LEVEL)
  game.engine.call('set_interface_state_3_1')
  assert.equal(game.globals.interface_state, STAR_MAP)
  assert(won(game)[0])
  await saves.auto()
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
  const all = () => game.engine.bytes.slice(0x89a000, 0x970000)
  const before = all()
  await saves.auto(true)
  assert.deepEqual(all(), before)
  assert.deepEqual(heard, [])
  assert.equal(saves.newest()?.slot, AUTOMATIC)
})

test('automatic saves do not cost a campaign that has come further', { skip }, async () => {
  const { game, saves, start, settled } = await begin()
  start()
  await saves.auto()
  win(game, 1)
  await saves.auto()
  assert.deepEqual(slots(saves), [10], 'the same campaign goes on')

  start()
  await saves.auto()
  assert.deepEqual(slots(saves), [10, 11], 'a new campaign')
  game.start(1, 'single')
  game.turn()
  await saves.auto()
  saves.load(10)
  await settled()
  assert(won(game)[0])
})

test('a new campaign and a single mission keep their automatic saves apart', { skip }, async () => {
  const { game, saves, start } = await begin()
  start()
  await saves.auto()
  game.start(1, 'single')
  game.turn()
  await saves.auto()
  await saves.auto()
  assert.deepEqual(slots(saves), [10, 11])
})

test('a game goes on after it was saved over the encyclopaedia', { skip }, async () => {
  const { game, saves, settled, start } = await begin()
  start()
  const isPaused = () => (game.globals.session_flags & PAUSED) !== 0
  const seen = () => [
    isBookOpen(game),
    isPaused(),
    game.globals.pointer_tool,
    game.globals.help_topic,
  ]
  const toggle = () => {
    game.engine.call('toggle_encyclopaedia', 0)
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

test('missions that only count as won do not cost a real campaign', { skip }, async () => {
  const { game, saves, start, settled, told } = await begin()
  start()
  win(game, 1)
  await saves.auto()
  await files.load('star map')
  // The page begins there again and again, and there are only 8 places
  for (let i = 0; i < 10; i++) {
    startCampaign(game, 20)
    await saves.auto()
  }
  start()
  await saves.auto()
  assert.equal(slots(saves).length, 8)
  assert.deepEqual(told, [], 'each one has found a place')
  saves.load(AUTOMATIC)
  await settled()
  assert.deepEqual(won(game).map(Boolean), [true, false])
})

test('a campaign that goes on in the middle is saved on the star map', { skip }, async () => {
  const { game, saves, settled } = await begin()
  await files.load('star map', 'levels')
  for (const mission of [1, 2, 12, 17, 25]) {
    startCampaign(game, mission)
    const proposed = next(game)
    assert(saves.save(1))
    assert.equal(saves.list()[0]!.mission, 0, 'the star map')
    startCampaign(game, mission === 1 ? 2 : 1)
    saves.load(1)
    await settled()
    assert.deepEqual([game.globals.interface_state, next(game)], [STAR_MAP, proposed])
  }
})

/** How many missions are won in each save that is kept. */
async function wins({ kept }: Storage) {
  const { game, saves, settled } = await begin(kept)
  const found: Record<number, number> = {}
  for (const { slot } of saves.list()) {
    saves.load(slot)
    await settled()
    found[slot] = [1, 2, 3, 4, 5].filter(n => game.engine.call('is_level_won', n)).length
  }
  return found
}

test('a campaign never takes the place of another one', { skip }, async () => {
  const storage = new Storage()
  const open = () => {
    const store = storage.open()
    const close = () => storage.close(store)
    return begin(undefined, { store: Promise.resolve(store) }).then(tab => ({ ...tab, close }))
  }
  const [one, two] = [await open(), await open()]
  for (const [tab, count] of [
    [one, 2],
    [two, 5],
  ] as const) {
    tab.start()
    for (let mission = 1; mission <= count; mission++) win(tab.game, mission)
    await tab.saves.auto()
    tab.saves.save(count, 'By hand')
  }
  await quiet(storage, [one, two])
  for (const { close } of [one, two]) close()

  // All that is won in the first one is won in the second one too
  const third = await open()
  third.saves.load(11)
  await third.settled()
  await third.saves.auto()
  await quiet(storage, [third])
  assert.deepEqual(await wins(storage), { 2: 2, 5: 5, 10: 2, 11: 5 })

  // A new one comes as far as that
  third.start()
  for (const mission of [1, 2, 3]) {
    await third.saves.auto()
    win(third.game, mission)
  }
  await third.saves.auto()
  await quiet(storage, [third])
  assert.deepEqual(await wins(storage), { 2: 2, 5: 5, 10: 2, 11: 5, 13: 3 })
  third.close()

  // An older save goes on, but another tab has come further in the same mission
  const last = await open()
  last.saves.load(5)
  await last.settled()
  await last.saves.auto()
  await last.saves.auto()
  await quiet(storage, [last])
  assert.deepEqual(await wins(storage), { 2: 2, 5: 5, 10: 2, 11: 5, 13: 3, 14: 5 })
})

test('two tabs do not cost each other anything', { skip }, async () => {
  const storage = new Storage()
  const open = () => begin(undefined, { store: Promise.resolve(storage.open()) })
  const [one, two] = [await open(), await open()]
  for (const { game, start, saves } of [one, two]) {
    start()
    game.turn()
    await saves.auto()
  }
  await quiet(storage, [one, two])
  assert.deepEqual(
    [slots(one.saves), slots(two.saves)],
    [
      [10, 11],
      [10, 11],
    ]
  )

  // The other tab goes on from the save of the first, which plays on too
  win(one.game, 1)
  await one.saves.auto()
  await quiet(storage, [one, two])
  two.saves.load(10)
  await quiet(storage, [one, two])
  for (const mission of [2, 3]) win(two.game, mission)
  for (let round = 0; round < 3; round++)
    for (const { saves } of [two, one]) await saves.auto(round === 1)
  await quiet(storage, [one, two])
  // The last game of the second tab stays too: it was another one
  assert.deepEqual(await wins(storage), { 10: 1, 11: 0, 13: 3 })

  // Each has its own quick save, and F8 brings that back
  for (let i = 0; i < 4; i++) one.game.turn()
  const turns = [one, two].map(({ game }) => game.state.turn)
  for (const { game } of [one, two]) {
    game.action(QUICK_SAVE)
    game.action(YES)
  }
  await quiet(storage, [one, two])
  for (const { game } of [one, two]) {
    for (let i = 0; i < 5; i++) game.turn()
    game.action(QUICK_LOAD)
    game.action(YES)
  }
  await quiet(storage, [one, two])
  assert.deepEqual(
    [one, two].map(({ game }) => game.state.turn),
    turns
  )
  assert.deepEqual(slots(one.saves), [9, 10, 11, 12, 13])
})

const names = ({ saves }: { saves: Saves }) =>
  saves.list().map(({ slot, name }) => `${slot} ${name}`)

test('a save by hand spares what another tab has put there', { skip }, async () => {
  const storage = new Storage()
  const open = () => begin(undefined, { store: Promise.resolve(storage.open()) })
  const [one, two] = [await open(), await open()]
  for (const { start } of [one, two]) start()
  const { game } = one
  // The first tab types a name for place 2 while the other one saves there
  game.engine.call('open_menu', SAVE_MENU)
  const row = game.list('menus', 'menu')[SAVE_MENU]!.rows + game.sizeOf('menu_row')
  const { item } = game.view('menu_row', row)
  const list = game.view('menu_list', item)
  game.engine.call('list_games_to_save', item)
  list.chosen = 1
  game.engine.call('pick_place_to_save', item)
  two.saves.save(2, 'Other')
  await quiet(storage, [one, two])
  game.engine.data.setUint16(list.entries + game.sizeOf('menu_entry'), 0x4d, true)
  game.engine.call('save_picked_game')
  await quiet(storage, [one, two])
  assert.deepEqual(
    [names(one), names(two)],
    [
      ['1 M', '2 Other'],
      ['1 M', '2 Other'],
    ]
  )

  // Both at the same moment
  one.saves.save(3, 'One')
  two.saves.save(3, 'Two')
  await quiet(storage, [one, two])
  assert.deepEqual(names(one), names(two))
  assert.deepEqual(names(one).length, 4)
  // Nobody deletes what has just come
  one.saves.remove(1)
  two.saves.save(1, 'New')
  await quiet(storage, [one, two])
  assert.ok(names(one).includes('1 New'), `${names(one)}`)
})

test('without locks the second tab takes other places', { skip }, async () => {
  const storage = new Storage()
  const open = () => begin(undefined, { store: Promise.resolve(storage.open(false)) })
  const [one, two] = [await open(), await open()]
  for (const { start } of [one, two]) start()
  for (let i = 0; i < 3; i++)
    for (const { saves } of [one, two]) {
      await saves.auto()
      await quiet(storage, [one, two])
    }
  assert.equal(new Set(slots(one.saves).filter(slot => slot >= AUTOMATIC)).size, 2)
})

test(
  'many campaigns all keep their automatic saves, and then the player hears of it',
  { skip },
  async () => {
    const { game, saves, start, settled, told } = await begin()
    for (let mission = 1; mission <= 9; mission++) {
      start()
      win(game, mission)
      await saves.auto()
      await settled()
    }
    assert.deepEqual(slots(saves), [10, 11, 13, 14, 16, 17, 19, 20])
    assert.equal(told.length, 1)
  }
)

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
  const kept = new Map<number, Content>()
  const first = await begin(kept)
  first.start()
  first.saves.save(QUICK)
  await first.settled()

  const { promise, resolve } = Promise.withResolvers<ReturnType<Storage['open']>>()
  const { game, saves, start, settled } = await begin(kept, { store: promise, wait: false })
  start()
  for (let i = 0; i < 7; i++) game.turn()
  saves.save(QUICK)
  await saves.auto()
  resolve(new Storage(kept).open())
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
  game.engine.call('set_interface_state', MENUS, MENUS, 3, 0)
  assert.equal(game.engine.call('load_game', QUICK), 1)
  game.engine.call('set_interface_state_2_3', PLAYING)
  await settled()
  assert.deepEqual([game.globals.interface_state, game.globals.interface_state_3], [MENUS, 3])
  assert.deepEqual(told, ['Error: No network'])
})

test('the list to load shows automatic saves without scrolling', { skip }, async () => {
  const { game, saves, start, settled } = await begin()
  const { engine } = game
  const at = (address: number) => engine.data.getUint32(address, true)
  const list = at(at(engine.address('menus') + LOAD_MENU * game.sizeOf('menu') + 8) + 12)
  const [COUNT, ENTRIES, CHOSEN, FIRST, ENTRY, SLOT] = [0x1c, 0x20, 0x24, 0x3c, 0x214, 0x20c]
  const rows = () => {
    engine.call('list_games_to_load', list)
    return Array.from({ length: at(list + COUNT) }, (_, i) => {
      const entry = at(list + ENTRIES) + i * ENTRY
      const name = Buffer.from(engine.bytes.subarray(entry, entry + SLOT)).toString('utf16le')
      return `${at(entry + SLOT)} ${name.split('\0')[0]}`.replace(/  \d\d:\d\d$/, ', its time')
    })
  }
  start()
  assert.equal(rows().length, QUICK, 'all places, as in the original')
  await saves.auto()
  assert.deepEqual(rows(), ['10 Auto Quick Save 1, its time'])
  saves.save(3, 'Mine')
  saves.save(QUICK)
  assert.deepEqual(rows(), ['3 Mine', '9 Quicksave', '10 Auto Quick Save 1, its time'])

  start()
  await saves.auto()
  assert.equal(rows()[3], '11 Auto Quick Save 1, its time')
  saves.remove(11)
  await settled()

  engine.data.setUint32(list + CHOSEN, 2, true)
  engine.call('delete_picked_game')
  assert.deepEqual([slots(saves), rows().length, at(list + CHOSEN)], [[3, QUICK], QUICK, 2])

  for (let slot = 1; slot <= QUICK; slot++) saves.save(slot, 'Mine')
  await saves.auto()
  assert.equal(rows().length, 10)
  engine.data.setUint32(list + FIRST, 1, true)
  saves.remove(1)
  await settled()
  assert.deepEqual([rows().length, at(list + FIRST)], [QUICK, 0])
})
