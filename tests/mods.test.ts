// Mods: their order, their packages, and that nothing of one stays behind. The page itself is tried by
// mods.ts. Needs `python engine/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { OwnActions } from '../app/controls/actions.ts'
import { Keys } from '../app/controls/keys.ts'
import { createOwnKeys } from '../app/controls/own-keys.ts'
import * as items from '../app/interface/items.ts'
import { allLayouts } from '../app/interface/layouts.ts'
import { forgetOldFiles, pictureOf, readPicturesFrom } from '../app/interface/pictures.ts'
import { createApi, type Needs } from '../app/mods/api.ts'
import { withPictures } from '../app/mods/bank.ts'
import { createMods } from '../app/mods/mods.ts'
import { compare, order, readInfo } from '../app/mods/order.ts'
import { readFiles } from '../app/mods/source.ts'
import { unzip } from '../app/zip.ts'
import type { Drawn, ModInfo } from '../app/parts.ts'
import { createSaves, Folder } from '../app/saves/saves.ts'
import { createSettings } from '../app/settings.ts'
import { allCues } from '../app/sound/cues.ts'
import { decode, describe, encode } from '../app/sound/samples.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { readSave } from '../bridge/save.ts'
import { PLAYING } from '../bridge/situation.ts'
import { packedFiles } from './packs.ts'
import { Storage } from './storage.ts'
import { zip } from './zip.ts'

const skip = !isBuilt() || !isPacked()
const mod = (id: string, more: Partial<ModInfo> = {}): ModInfo => ({
  id,
  name: id.toUpperCase(),
  version: '1.0',
  game: 1,
  ...more,
})

/** Which start, one after the other, and why others do not. */
const ids = (...all: ModInfo[]) => {
  const { sorted, problems } = order(all)
  return [sorted.map(({ id }) => id).join(' '), Object.fromEntries(problems)]
}

test('mods start by name, but behind those that they need', () => {
  assert.deepEqual(ids(mod('c'), mod('a', { needs: { c: '1.0' } }), mod('b')), ['c a b', {}])
  assert.deepEqual(ids(mod('a', { after: ['b', 'gone'] }), mod('b', { after: ['a'] })), ['b a', {}])
  assert.deepEqual(ids(mod('a', { needs: { b: '1.2' } }), mod('b')), [
    'b',
    { a: 'It needs B 1.2, and this is 1.0' },
  ])
  const [none, circle] = ids(mod('a', { needs: { b: '1' } }), mod('b', { needs: { a: '1' } }))
  assert.equal(none, '')
  assert.deepEqual(Object.keys(circle as object).toSorted(), ['a', 'b'])
  assert.equal(ids(mod('a', { game: 2 }))[0], '')
  assert.deepEqual(
    ['1.10 1.9', '1 1.0', '1.0.1 1.1'].map(both =>
      compare(...(both.split(' ') as [string, string]))
    ),
    [1, 0, -1]
  )
})

test('mod.json is checked before anything uses it', () => {
  const given = mod('a', { needs: { b: '1.2' }, after: [], missions: { 200: 'Ring' } })
  assert.equal(readInfo(given), given)
  for (const [name, value] of Object.entries({
    needs: { b: 1.2 },
    after: null,
    main: 5,
    missions: ['Ring'],
    files: 'main.js',
  }))
    assert.throws(() => readInfo({ ...given, [name]: value }), new RegExp(`\`${name}\``))
})

test('a zip file gives the files of the folder with mod.json', async () => {
  const info = JSON.stringify(mod('boats'))
  const files = {
    'boats/': '',
    'boats/mod.json': info,
    'boats/files/data/x.dat': 'x'.repeat(500),
    'other.txt': 'no',
    '__MACOSX/mod.json': 'no',
  }
  for (const packs of [true, false]) {
    assert.equal((await unzip(zip(files, packs))).size, 4)
    const found = await readFiles([new File([zip(files, packs)], 'boats.zip')])
    assert.equal(found.info.name, 'BOATS')
    assert.deepEqual([...found.files.keys()], ['mod.json', 'files/data/x.dat'])
    assert.equal(found.files.get('files/data/x.dat')!.length, 500)
  }
  await assert.rejects(readFiles([new File([zip({ 'a.txt': '' })], 'a.zip')]), /no mod.json/)
  const wrong = new File([zip({ 'mod.json': '{"id":"A b","name":"x","version":"1"}' })], 'a.zip')
  await assert.rejects(readFiles([wrong]), /small letters/)
  await assert.rejects(unzip(new Uint8Array(40)), /damaged/)
})

type All = Parameters<typeof createMods>[0]

test('a mod that is only starting does not get into a match', async () => {
  const kept = {
    getItem: (name: string) => (name === 'mods' ? '{"slow":true}' : null),
    setItem() {},
    removeItem() {},
  }
  Object.defineProperty(globalThis, 'localStorage', { value: kept, configurable: true })
  globalThis.addEventListener ??= () => {}
  // The list of the mods does not come
  const needs = { fetched: () => new Promise(() => {}) } as Partial<All> as All
  const mods = createMods({ ...needs, rests: true })
  assert.ok(mods.rest(true))
  assert.ok(mods.rest(false))
  assert.ok(!mods.rest(true), 'the page has to be loaded again')
  const fresh = createMods({ ...needs, rests: false })
  assert.ok(fresh.rest(true), 'nothing has begun yet')
})

test('a sound of numbers is a file as the original has them', () => {
  const file = encode([Float32Array.of(0, 0.5, -1, 2)], 22050)
  assert.deepEqual(describe(file), {
    rate: 22050,
    channels: 1,
    length: 4,
    loopStart: 0,
    loopEnd: 4,
  })
  const [, half, low, high] = decode(file, 0)
  assert.ok(Math.abs(half! - 0.5) < 1e-4 && low! < -0.999 && high! > 0.999)
})

const files = packedFiles()
const program = skip ? undefined! : readProgram()

/** A picture in one colour with a hole at its left top. */
const drawn = (width: number, height: number, colour: number[]): Drawn => {
  const pixels = new Uint8ClampedArray(4 * width * height)
  for (let i = 1; i < width * height; i++) pixels.set([...colour, 255], 4 * i)
  return { width, height, pixels }
}

test('other pictures in a file, and more of them', { skip }, async () => {
  await files.load('core')
  readPicturesFrom(files.read)
  const palette = files.read('data/pal0-c.dat')!
  const [before, after] = [pictureOf('hfx0-0', 60), pictureOf('hfx0-0', 2000)]
  const count = Buffer.from(files.read('data/hfx0-0.dat')!).readUInt32LE(4)
  const undo = files.set('data/hfx0-0.dat', file =>
    withPictures(
      file,
      { 59: drawn(60, 3, [250, 5, 250]), [count + 1]: drawn(2, 2, [0, 0, 0]) },
      palette
    )
  )
  assert.ok(forgetOldFiles())
  const mine = pictureOf('hfx0-0', 59)
  assert.deepEqual([mine.width, mine.height, mine.pixels[0], mine.pixels[179]], [60, 3, -1, 255])
  assert.deepEqual(pictureOf('hfx0-0', 60), before)
  assert.deepEqual(pictureOf('hfx0-0', 2000), after)
  assert.equal(pictureOf('hfx0-0', count).width, 0)
  assert.equal(pictureOf('hfx0-0', count + 1).width, 2)
  undo()
  assert.ok(forgetOldFiles())
  assert.notEqual(pictureOf('hfx0-0', 59).width, 60)
})

/** All that a mod can reach, without a page. */
async function begin() {
  await files.load('core', 'mission 1')
  const errors: string[] = []
  const folder = new Folder()
  const game = new Game(program, {
    readFile: path => folder.files.get(path) ?? files.read(path),
    writeFile: folder.write,
    complain: (error, name) => errors.push(`${name}: ${(error as Error).message}`),
  })
  game.boot()
  const windows = new Set<string>()
  const pictures = new Set<string>()
  const adds = (what: string) => () => (pictures.add(what), () => void pictures.delete(what))
  const needs = {
    game,
    files,
    picture: { own: { tile: adds('tile'), layer: adds('layer'), shade: adds('shade') } },
    interfaces: { layouts: allLayouts(), items },
    controls: { actions: new OwnActions() },
    sound: { cues: allCues(game, () => 0), sample: async () => new Uint8Array(40) },
    windows: { add: (name: string) => (windows.add(name), () => void windows.delete(name)) },
    settings: createSettings(),
  } as unknown as Needs
  const missions: Record<number, string> = {}
  function start(id = 'test') {
    let failed: unknown
    const own = game.mod(id.toUpperCase(), error => (failed = error))
    const saved: Record<string, unknown> = {}
    const api = createApi(needs, {
      info: mod(id),
      mod: own,
      files: new Map([['a.txt', new Uint8Array(1)]]),
      saved: { get: name => saved[name], set: (name, value) => (saved[name] = value) },
      mission: (number, name) => ((missions[number] = name), () => delete missions[number]),
    })
    return { api, own, failed: () => failed }
  }
  return { game, errors, folder, needs, start, windows, pictures, missions }
}

test('what a mod has added goes away with it', { skip }, async () => {
  const { game, errors, needs, start, windows, pictures, missions } = await begin()
  const { interfaces, controls, sound, settings } = needs
  const spell = game.list('spell_table', 'spell_type')[2]!
  const table = files.read('data/skylens.dat')
  const read = () => [
    spell.cost,
    game.engine.call('birth_work_needed', 0, 1),
    files.read('data/skylens.dat') === table,
    files.read('levels/levl2210.dat')?.length,
    files.read('data/mine.dat')?.length,
    interfaces.layouts.names().length,
    interfaces.layouts.get('panel.spells') === undefined,
    controls.actions!.names().length,
    (controls.actions as OwnActions).keys().length,
    sound.cues.names().length,
    sound.cues.get('45')!(game, 0, 0),
    settings.all.length,
    Object.keys(missions).length,
    windows.size,
    pictures.size,
  ]
  const before = read()
  const { api, own } = start()
  let ticks = 0
  let done = false
  api.change(spell, { cost: 5 })
  api.hook('birth_work_needed', { after: call => (call.result = 7) })
  api.on('tick', () => ticks++)
  api.file('DATA/skylens.dat', file => file!.slice())
  api.pictures('mine', [drawn(3, 3, [0, 0, 0])])
  api.level({ number: 210, name: 'Mine', height: () => 100, objects: [] })
  api.layout.add('mine', () => [])
  api.layout.hook('panel.spells', { after() {} })
  api.action.add('mine', () => {})
  api.action.key('mine', {
    label: 'Mine',
    key: 'Shift+Ctrl+b',
  })
  api.cue.add('mine', () => 1)
  api.cue.hook('45', { after: call => (call.result = 1234) })
  api.settings.add({ name: 'mine', label: 'Mine', standard: true, set() {} })
  api.windows.add('mine', () => null)
  api.picture.tile(1, drawn(32, 32, [0, 0, 0]))
  api.picture.layer(() => ({}))
  api.picture.shade('land', colour => colour)
  api.done(() => (done = true))
  assert.ok((await api.sound(new Float32Array(1))) >= 1000)
  assert.equal(api.read('a.txt')!.length, 1)
  assert.equal(settings.get('test mine'), true)
  assert.equal(api.settings.get('mine'), true)
  const during = read()
  for (const [i, value] of before.entries())
    if (i !== 6) assert.notEqual(during[i], value, `place ${i}`)
  assert.deepEqual((controls.actions as OwnActions).keys(), [
    { action: 'mine', name: 'Mine', key: 'Ctrl+Shift+B', second: '' },
  ])
  game.start(1, 'single')
  game.tick()
  assert.equal(ticks, 1)

  own.remove()
  assert.deepEqual(read(), before)
  assert.ok(done)
  game.tick()
  assert.equal(ticks, 1)
  // Something that still runs, such as a timer
  api.layout.add('late', () => [])
  assert.deepEqual(read(), before)
  assert.deepEqual(errors, [])
  start('old').api.hook('gone' as 'step_person', {})
  assert.deepEqual(errors, ['OLD: gone: The engine has no gone'])
})

const broken = () => {
  throw new Error('broken')
}

test('a mod with three errors goes, and the game goes on', { skip }, async () => {
  const { game, errors, needs, start } = await begin()
  const { interfaces } = needs
  const { api, failed } = start('bad')
  const ours = interfaces.layouts.get('panel.mana') ?? broken
  api.hook('step_person', { after: broken })
  api.layout.add('panel.mana', broken)
  api.model(13, broken)
  game.start(1, 'single')
  assert.deepEqual(errors, ['BAD: load_model_bank_files: broken'])
  // The first error of a new element brings ours back
  const screen = { width: 640, height: 480, scale: 1, panel: 100, zoom: 1 } as never
  assert.deepEqual(interfaces.layouts.get('panel.mana')!(game, screen), [])
  assert.equal(interfaces.layouts.get('panel.mana'), ours === broken ? undefined : ours)
  game.turn()
  assert.deepEqual(errors.slice(1), ['BAD: panel.mana: broken', 'BAD: step_person: broken'])
  await undefined
  assert.equal((failed() as Error).message, 'broken')
  const { turn } = game.state
  for (let i = 0; i < 50; i++) game.turn()
  assert.equal(game.state.turn, turn + 50)
  assert.equal(errors.length, 3)
})

test('what a mod breaks without an error of its own is put down to it', { skip }, async () => {
  const { errors, needs, start } = await begin()
  const { layouts } = needs.interfaces
  const own = layouts.get('panel.mana')
  const { api } = start('bad')
  const wrong = new Error('no place')
  assert.equal(layouts.fail('panel.mana', wrong), false)
  api.layout.add('panel.mana', () => [null as never])
  api.layout.hook('panel.mana', { after() {} })
  api.layout.hook('panel.spells', { after() {} })
  assert.ok(layouts.fail('panel.mana', wrong) && layouts.fail('panel.spells', wrong))
  assert.deepEqual(errors, ['BAD: panel.mana: no place', 'BAD: panel.spells: no place'])
  assert.equal(layouts.fail('panel.spells', wrong), false)
  assert.equal(layouts.get('panel.mana') === undefined, own === undefined)
})

test('a key that the game uses is not given to a mod', { skip }, async () => {
  const { game } = await begin()
  const actions = new OwnActions()
  const keys = new Keys(game)
  createOwnKeys(game, keys, actions)
  game.engine.call('set_up_menus')
  // 7, T and F are only the first keys of Firestorm, of the way to the selected and of the full screen. These
  // are bound like those of a mod
  const free = 'J K O U T F F6 Ctrl+B Shift+B Ctrl+7 7'.split(' ')
  const used = 'B G Y Z Shift+Z F8 1 Shift+1 W Ctrl+A Escape ArrowUp Space'.split(' ')
  assert.deepEqual(
    [...free, ...used].filter(key => actions.isTaken(key)),
    used
  )
  actions.bind('mine', { label: 'Mine', key: 'B' })
  assert.equal(actions.keys()[0]!.key, '')
})

test('two mods cannot have the same key', () => {
  const kept: Record<string, string> = {}
  const localStorage = {
    getItem: (name: string) => kept[name] ?? null,
    setItem: (name: string, value: string) => void (kept[name] = value),
    removeItem: (name: string) => void delete kept[name],
  }
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true })
  const actions = new OwnActions()
  const keyOf = () => Object.fromEntries(actions.keys().map(({ action, key }) => [action, key]))
  const bind = (name: string) => actions.bind(name, { label: name, key: 'J' })
  const undo = [bind('one'), bind('two')]
  assert.deepEqual(keyOf(), { one: 'J', two: '' })
  actions.change('two', { code: 'KeyJ', key: 'j' } as KeyboardEvent)
  assert.deepEqual(keyOf(), { one: '', two: 'J' })
  undo.forEach(one => one())
  // The next visit
  bind('one')
  bind('two')
  assert.deepEqual(keyOf(), { one: '', two: 'J' })
  actions.reset()
  assert.deepEqual(keyOf(), { one: 'J', two: '' })
})

test('a mission of a mod plays, is saved and loaded', { skip }, async () => {
  const { game, folder, start } = await begin()
  const { api, own } = start()
  assert.equal(game.rules, game.engine, 'the old name still works')
  api.level({
    number: 200,
    name: 'Mine',
    tribes: 2,
    spells: [2],
    height: (x, y) => 400 - 10 * Math.hypot(x - 64, y - 64),
    objects: [
      { class: 1, model: 7, tribe: 0, x: 64, y: 64 },
      ...[60, 62, 66].map(x => ({ class: 1, model: 2, tribe: 0, x, y: 66 })),
      { class: 1, model: 2, tribe: 1, x: 50, y: 60 },
      { class: 5, model: 1, x: 70, y: 60 },
    ],
  })
  await files.load('mission 200')
  let changed = Promise.resolve()
  const keeps = { example: { name: 'Example', version: '1.0', saved: { born: 3 } } }
  let loaded: unknown
  const saves = createSaves({
    game,
    files,
    folder,
    store: Promise.resolve(new Storage().open()),
    change: setUp => (changed = changed.then(setUp)),
    ready: () => true,
    tell: error => assert.fail(String(error)),
    mods: { save: () => keeps, missing: () => undefined, load: given => (loaded = given) },
  })
  await saves.opened
  game.start(200, 'single')
  assert.equal(game.player.people_count, 4)
  for (let i = 0; i < 100; i++) game.turn()
  assert.equal(game.globals.interface_state, PLAYING)
  assert.equal(game.state.turn, 100)
  const memory = () => Buffer.from(game.engine.bytes.slice(0x89d178, 0x89d178 + 0xd1964))
  /** Where the original would put its record: far behind the campaign, among the cells. */
  const record = () => {
    const at = game.engine.address('campaign_record') + 200 * 0xa4
    return Buffer.from(game.engine.bytes.slice(at + 0x58, at + 0xfc))
  }
  const before = record()
  assert.ok(saves.save(1, 'Mine'))
  assert.ok(record().equals(before))
  const saved = memory()
  const file = await saves.file(1)
  const inside = readSave(gunzipSync(await file!.arrayBuffer()))
  assert.deepEqual(inside.mods, keeps)
  assert.ok(inside.campaign, 'and it knows its game')
  assert.equal(saves.list()[0]!.mission, 200)
  for (let i = 0; i < 50; i++) game.turn()
  const later = memory()
  assert.ok(saves.load(1))
  await changed
  assert.equal(game.state.turn, 100)
  assert.ok(memory().equals(saved))
  assert.deepEqual(loaded, keeps)
  for (let i = 0; i < 50; i++) game.turn()
  assert.ok(memory().equals(later), 'it goes on as it did')
  own.remove()
  await assert.rejects(files.load('mission 200'), /no pack mission 200/)
})
