/**
 * Reports of players, all the way: plays in the page, opens the window as a player does, takes the file
 * that the browser saves, and plays the recording in it again. The same after loading a save, after an
 * error of the engine, and when the window itself does not come.
 *
 *     node tests/page/report.ts [played | loaded | watch | broken | mods | slow | plain | title ...]      without words: all of it
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Files and pictures go to work/report/.
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import type { Page } from 'playwright-core'
import type { CameraMan } from '../../app/controls/camera.ts'
import type { Reports } from '../../app/developer/report.ts'
import { unpackMemory } from '../../app/developer/recording.ts'
import { unzip } from '../../app/zip.ts'
import type { Flow } from '../../app/flow.ts'
import type { Interface, Saves, Settings, Windows } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { describe, filesOf as savedFiles, readSave } from '../../bridge/save.ts'
import { MAIN_MENU, MENU_OPEN, MENUS, OPTIONS } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { gunzipSync } from 'node:zlib'
import { shows } from './screens.ts'
import { begin, readRecording, replay } from '../original/replay.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: Flow
declare const saves: Saves
declare const camera: CameraMan
declare const reports: Reports
declare const settings: Settings
declare const interfaces: Interface
declare const windows: Windows

const PAGE = process.env.PAGE ?? 'http://localhost:5173/'
const FOLDER = 'work/report'
const wanted = process.argv.slice(2)
const runs = (name: string) => !wanted.length || wanted.includes(name)
/** Letters of which several are keys of the game: Esc is not among them. */
const WORDS = 'Is wood 1 far? äß Ж'
/** The button of our row, on the original's screen: below Quit Game. */
const ROW = { x: 320, y: 350 }

rmSync(FOLDER, { recursive: true, force: true })
mkdirSync(FOLDER, { recursive: true })
const browser = await openBrowser()
let bad = 0
/** The report that was made last. */
let last = ''
function check(good: boolean, what: string, more: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '    ' : 'BAD '}${what} ${more === '' ? '' : JSON.stringify(more)}`)
}

async function open(
  address: string,
  touch = false,
  [width, height] = [640, 480],
  prepare?: (page: Page) => Promise<unknown>
): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: width!, height: height! },
    acceptDownloads: true,
    hasTouch: touch,
    isMobile: touch,
  })
  const page = await context.newPage()
  page.on('pageerror', error => console.log(`     page: ${error.message}`))
  await prepare?.(page)
  await page.goto(PAGE + address)
  await page.waitForFunction(
    () => 'flow' in globalThis && flow.ready && 'drawn' in globalThis,
    undefined,
    {
      timeout: 60_000,
    }
  )
  return page
}

/** Many ticks at once, with the random player of player.ts. */
const play = (page: Page, ticks: number, seed: number) =>
  page.evaluate(
    async ([length, own]) => {
      const { createPlayer } = await import('/tests/original/player.ts' as string)
      const controls = createPlayer(game, own)
      for (let i = 0; i < length!; i++) {
        const turn = i % 3 === 0
        camera.before()
        // As the page does in every tick
        game.point({ screen: { x: 320, y: 240 } })
        game.tick({ turn, controls })
        camera.after()
        if (turn) camera.turn()
      }
      // He may have opened something
      game.engine.call('leave_pause_menu')
      return game.state.turn
    },
    [ticks, seed]
  )

const photo = (page: Page, name: string) => page.screenshot({ path: `${FOLDER}/${name}.png` })
const window = (page: Page) => page.waitForSelector('.pop-window h1', { timeout: 30_000 })
const press = (page: Page, words: string) => page.click(`button:text-is("${words}")`)

/** Fills the window in, takes the file and says what is in it. */
async function report(page: Page, name: string, kind: string) {
  const [saved] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    (async () => {
      await page.selectOption('select', kind)
      await page.click('textarea')
      await page.keyboard.type(WORDS)
      await photo(page, name)
      await press(page, 'Save the report')
    })(),
  ])
  const path = `${FOLDER}/${saved.suggestedFilename()}`
  await saved.saveAs(path)
  await page.waitForSelector('text=Please send this file on Discord')
  await photo(page, `${name}-sent`)
  const content = new Uint8Array(readFileSync(path))
  const { length } = content
  const files = await unzip(content)
  const told = JSON.parse(Buffer.from(files.get('report.json')!).toString())
  check(told.kind === kind && told.words === WORDS, `${name}: ${saved.suggestedFilename()}`, {
    bytes: length,
    files: Object.fromEntries([...files].map(([file, { length: size }]) => [file, size])),
  })
  const text = JSON.stringify(told)
  check(!text.includes('http') && !text.includes('localhost'), 'no address in it')
  last = path
  return { path, told, files }
}

/** The recording plays in Node as it did in the page, and the save has a turn of its end. */
async function again({ path, files, told }: Awaited<ReturnType<typeof report>>) {
  const recording = await readRecording(path)
  const { game: other, difference } = await replay(recording)
  const checked = recording.sums.at(-1)![0]
  check(!difference, `the same after ${recording.ticks} ticks, checked to tick ${checked}`, {
    ...(difference && { difference }),
    ...(recording.error && { stops: recording.error }),
  })
  const save = readSave(new Uint8Array(gunzipSync(files.get('save.gz')!)))
  const { state, record } = savedFiles(save)
  const turn = new DataView(state.buffer, state.byteOffset).getUint32(
    other.state.address === 0 ? 0 : turnPlace(other),
    true
  )
  check(!describe(record).name, 'the save has no name')
  check(turn === told.turn && turn <= other.state.turn, `the save is of turn ${turn}`, {
    replayed: other.state.turn,
  })
  return { recording, other, turn }
}
const turnPlace = ({ engine }: Game) =>
  engine.description.records.game_state!.fields.find(([, , name]) => name === 'turn')![0]

/** Esc first closes what else is open. */
async function openMenu(page: Page) {
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(1000)
    if (await page.evaluate(bit => (game.globals.level_flags_1 & bit) !== 0, MENU_OPEN)) return
  }
  await photo(page, 'no-menu')
  throw new Error('The menu does not open')
}
/** With the keys: Down until our row has them, then Enter. */
async function openByKeys(page: Page) {
  await openMenu(page)
  for (let i = 0; i < 20; i++) {
    const at = await page.evaluate(() => game.list('menus', 'menu')[16]!.chosen)
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(400)
    if (at !== 7) continue
    await photo(page, 'row')
    await page.keyboard.press('Enter')
    return
  }
}

if (runs('played')) {
  // A mission of a campaign that comes after another one: the recording has to bring all of that
  const page = await open('?mission=3')
  await play(page, 300, 3)
  await page.evaluate(async () => {
    settings.set('game speed', 2)
    // Without its film
    game.events.silent = true
    game.engine.call('start_campaign')
    game.events.silent = false
    await flow.play(5, 'campaign')
  })
  await page.waitForFunction(() => flow.ready)
  await play(page, 2000, 5)
  await page.keyboard.down('ArrowUp')
  for (let i = 0; i < 20; i++) await page.mouse.move(200 + 15 * i, 200 + 5 * i)
  await page.keyboard.up('ArrowUp')
  const before = await page.evaluate(() => game.state.turn)
  await openByKeys(page)
  await window(page)
  const made = await report(page, 'played', 'people')
  const { told } = made
  check(told.mission === 5 && told.start === 'campaign' && told.turn >= before, 'mission 5', {
    turn: told.turn,
    settings: told.settings,
    machine: told.machine,
  })
  const { recording } = await again(made)
  check(recording.changed?.join() === 'game speed', 'it names the changed setting')
  check(
    await page.evaluate(() => interfaces.ownRow.covered && flow.ready),
    'the menu is covered, and the page runs'
  )
  await press(page, 'Back')
  await page.waitForFunction(() => !document.querySelector('.pop-window'))
  await page.keyboard.press('Escape')
  await page.waitForFunction(bit => !(game.globals.level_flags_1 & bit), MENU_OPEN)
  const ticks = await page.evaluate(() => game.globals.frame_counter)
  await page.waitForFunction(from => game.globals.frame_counter > from + 10, ticks)
  check(await page.evaluate(() => !interfaces.ownRow.covered), 'the mission goes on')
  await page.context().close()
}

if (runs('loaded')) {
  const page = await open('?mission=2')
  await play(page, 900, 2)
  const turn = await page.evaluate(() => {
    saves.save(1, 'Secret name')
    return game.state.turn
  })
  await play(page, 200, 1)
  await page.evaluate(
    () =>
      new Promise<void>(done => {
        game.events.on('mission', done)
        saves.load(1)
      })
  )
  await page.waitForFunction(() => flow.ready)
  await play(page, 600, 4)
  // With the mouse
  await openMenu(page)
  await page.mouse.move(ROW.x, ROW.y)
  await page.waitForTimeout(300)
  await photo(page, 'pointed')
  await page.mouse.down()
  await page.mouse.up()
  await window(page)
  const made = await report(page, 'loaded', 'mission')
  const { recording } = await again(made)
  const inside = [gunzipSync(made.files.get('save.gz')!)]
  for (const { content } of await unpackMemory(recording.memory!)) inside.push(Buffer.from(content))
  const names = ['latin1', 'utf16le'].map(code => Buffer.from('Secret', code as BufferEncoding))
  check(
    !inside.some(part => names.some(one => part.includes(one))),
    'the name of the save is nowhere'
  )
  const { state } = await begin(recording)
  check(state.turn === turn, `it begins with the save, in turn ${turn}`)
  await page.context().close()
}

if (runs('watch') && last) {
  // The page plays it too, from the folder of the project
  const recording = await readRecording(last)
  const page = await open(`?watch=/${last}`, false, undefined, blank =>
    blank.addInitScript(sums => {
      let made: Game | undefined
      let checksum: ((game: Game) => number) | undefined
      const seen = { ticks: 0, checked: 0, wrong: 0 }
      void import('/app/developer/recording.ts' as string).then(all => ({ checksum } = all))
      Object.defineProperty(globalThis, 'seen', { value: seen })
      // Before the first tick
      Object.defineProperty(globalThis, 'game', {
        get: () => made,
        set(given: Game) {
          made = given
          const { tick } = given
          given.tick = (...all) => {
            tick.apply(given, all)
            const known = sums.find(([at]) => at === seen.ticks + 1)
            seen.ticks++
            if (!known || !checksum) return
            seen.checked++
            if (checksum(given) !== known[1]) seen.wrong++
          }
        },
      })
    }, recording.sums)
  )
  await page.waitForTimeout(25_000)
  const seen = await page.evaluate(() => Reflect.get(globalThis, 'seen') as Record<string, number>)
  check(seen.checked! > 0 && !seen.wrong, `the page plays ${last}`, seen)
  await photo(page, 'watched')
  await page.context().close()
}

/** An address behind the end of the memory: the engine stops when it uses it. */
const NOWHERE = 0xfffffff0
/** Something breaks in the middle of a turn, and more than the engine has looked at yet. */
const breakEngine = (page: Page) =>
  page.evaluate(nowhere => {
    const { address } = game.state
    const undo = game.hooks.add('main_loop_inner', {
      before() {
        undo()
        game.engine.bytes.fill(255, address + 0x1000, address + 0x9000)
        game.globals.objects_active = nowhere
      },
    })
  }, NOWHERE)
/** It is broken before, and the recording knows it: then it stops in the same tick everywhere. */
const breakStart = (page: Page) =>
  page.evaluate(nowhere => {
    game.globals.objects_active = nowhere
    void reports.mission!()
  }, NOWHERE)

if (runs('broken')) {
  const page = await open('?mission=5')
  await play(page, 600, 2)
  await page.evaluate(() => saves.auto())
  await play(page, 900, 3)
  const before = await page.evaluate(() => game.state.turn)
  await breakEngine(page)
  await window(page)
  // Esc must not cost the recording
  await page.keyboard.press('Escape')
  await page.click('textarea')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1000)
  check(
    await page.evaluate(() => reports.stopped && !document.activeElement!.matches('textarea')),
    'Esc leaves the field, and the window stays'
  )
  const made = await report(page, 'broken', 'stopped')
  check(Boolean(made.told.error), `the error is in it: ${made.told.error}`)
  const recording = await readRecording(made.path)
  check(Boolean(recording.error) && recording.ticks >= 1500, 'the last tick failed', {
    ticks: recording.ticks,
  })
  // Nothing is wrong with the engine here, so the same tick runs through
  const { difference } = await replay(recording)
  check(difference?.startsWith('it does not stop') === true, 'it plays to that tick', difference)
  const { state } = savedFiles(readSave(new Uint8Array(gunzipSync(made.files.get('save.gz')!))))
  const { game: other } = await replay({
    ...recording,
    moments: [],
    ticks: 0,
    sums: [recording.sums[0]!],
  })
  const turn = new DataView(state.buffer, state.byteOffset).getUint32(turnPlace(other), true)
  check(turn >= before, `the save is of the last good turn ${turn}`, { before })
  await press(page, 'Go on from the last save')
  await page.waitForFunction(() => flow.ready && !document.querySelector('.pop-window'))
  const back = await page.evaluate(() => [game.state.turn, reports.stopped] as const)
  check(back[0] < before && !back[1], `the game goes on from turn ${back[0]}`)
  await page.context().close()
}

if (runs('mods')) {
  const page = await open('?mission=5&mods=example')
  await play(page, 300, 2)
  await page.evaluate(() => reports.open())
  await window(page)
  const about = await page.textContent('.pop-window')
  check(Boolean(about?.includes('Feast Day 1.0')), 'the window names the mod')
  const made = await report(page, 'mods', 'people')
  const { mods } = await readRecording(made.path)
  check(String(mods) === 'Feast Day 1.0' && String(made.told.mods) === String(mods), 'the file too')
  await press(page, 'Back')
  await breakEngine(page)
  await window(page)
  const now = await page.textContent('.pop-window')
  check(Boolean(now?.includes('stopped') && now.includes('?mods=off')), 'so does a crash')
  await photo(page, 'mods-stopped')
  await page.context().close()
}

if (runs('slow')) {
  // The window takes a while, and nothing under it hears of the keys and clicks meanwhile
  const page = await open('?mission=5')
  await play(page, 300, 3)
  await page.evaluate(() => {
    const { add } = windows
    windows.add = (...given) => {
      setTimeout(() => add(...given), 3000)
      return () => {}
    }
  })
  await openMenu(page)
  await page.mouse.move(ROW.x, ROW.y)
  await page.waitForTimeout(300)
  await page.mouse.down()
  await page.mouse.up()
  await page.keyboard.press('Escape')
  await page.mouse.click(320, 169)
  await window(page)
  const { turn, isOpen } = await page.evaluate(bit => {
    return { turn: game.state.turn, isOpen: (game.globals.level_flags_1 & bit) !== 0 }
  }, MENU_OPEN)
  await page.waitForTimeout(1000)
  check(
    isOpen && (await page.evaluate(() => game.state.turn)) === turn,
    'the mission stands still until the window comes'
  )
  await page.context().close()
}

if (runs('plain')) {
  const page = await open('?mission=5')
  await play(page, 300, 2)
  // The window does not come
  await page.evaluate(() => void (windows.add = () => () => {}))
  await breakStart(page)
  await page.waitForSelector('text=The game has stopped', { timeout: 30_000 })
  await page.keyboard.press('Escape')
  const made = await report(page, 'plain', 'stopped')
  const { error } = await readRecording(made.path)
  check(Boolean(error) && made.files.has('save.gz'), 'all is in it', error)
  const { difference } = await replay(await readRecording(made.path))
  check(!difference, 'it stops in the same tick here', difference)
  await press(page, 'Menu')
  await page.waitForFunction(menus => flow.ready && game.globals.interface_state === menus, MENUS)
  check(true, 'the menu comes')
  await page.context().close()
}

if (runs('title')) {
  // From the settings, with fingers on a phone
  const page = await open('', true, [390, 844])
  await shows(page, MENUS)
  await page.keyboard.press('Enter')
  await shows(page, MENUS, MAIN_MENU)
  await page.evaluate(options => void game.engine.call('open_menu', options), OPTIONS)
  await page.waitForSelector('.pop-tabs')
  await page.tap('.pop-row button:text-is("Report a Bug")')
  await window(page)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(500)
  await photo(page, 'flat')
  await page.setViewportSize({ width: 390, height: 844 })
  await window(page)
  const { told, files } = await report(page, 'title', 'texts')
  check(told.mission === undefined && !files.has('save.gz'), 'without a mission')
  await page.click('.pop-over:last-child footer button')
  await page.waitForFunction(() => document.querySelectorAll('.pop-window').length === 1)
  check(await page.isVisible('.pop-tabs'), 'the settings are there again')
  await page.context().close()
}

await browser.close()
console.log(bad ? `BAD ${bad} times` : 'All is well')
process.exitCode = bad ? 1 : 0
