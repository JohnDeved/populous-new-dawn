/**
 * A loaded game must go on exactly like the one that was saved. For each mission, from the list of
 * single missions and from the star map: a random player (player.ts) plays, the game is saved, he
 * plays on; then another copy of the program loads the save, and he plays the same again.
 *
 *     node tests/saves.ts [mission ...] [--turns 300] [--more 200] [--seed 1] [--open menu|book]
 *                         [--page]
 *
 * After loading and at the end the whole memory is compared, not only the state. `NOT_KEPT` lists
 * what a save leaves out. Every second copy has played another mission before, and has the menu or
 * the encyclopaedia open. --open saves while one of them is open. --page does all of this in
 * Chromium, where the page is loaded again in between: the automatic save must have the last turn
 * then. PAGE is the address of a running page; without it this starts its own.
 */
import { parseArgs } from 'node:util'
import type { Page } from 'playwright-core'
import { createServer } from 'vite'
import type { Saves } from '../app/parts.ts'
import { AUTOMATIC, createSaves, Folder } from '../app/saves/saves.ts'
import type { Content } from '../app/saves/store.ts'
import { readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { MISSIONS } from '../bridge/situation.ts'
import { openBrowser } from '../tools/browser.ts'
import { packedFiles } from './packs.ts'
import { createPlayer } from './original/player.ts'
import { Storage } from './storage.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    turns: { type: 'string', default: '300' },
    more: { type: 'string', default: '200' },
    seed: { type: 'string', default: '1' },
    open: { type: 'string' },
    page: { type: 'boolean', default: false },
  },
})

const NOT_KEPT = {
  // The player's hands are not where they were
  hands: `keys_down keys_up keys_held hud_button_under_pointer pointer_x pointer_y`,
  // These go on as they are, like the options
  menus: `menu direct_draw_global_1 star_map_flags plsnoise_mem menu_idle_since`,
  encyclopaedia: 'help_history help_text_shown help_page_changed help_contents_changed help_scroll',
  // Loading chooses the body of the mission
  starMap: 'star_map_body star_map_next star_map_look',
  // The note "Quick Load: OK" stays
  note: 'status_line status_text_time',
  // Counted anew for every picture
  picture: `sprite_reference_scale sprite_enlargement scaling_correction
    minimap_interpolation_adj_1 minimap_interpolation_adj_2 minimap_ref_1 minimap_ref_2
    screen_width_2 screen_height_2 screen_width_2_half screen_height_2_half current_frame_buffer
    temp_pnts_related_array object_cache_start frames_last_second`,
  // Every second moving stone makes a sound. The original does not save this number either
  sound: 'moved_stone_count',
  // Loading sets it, and nobody reads it
  picked: 'game_was_picked',
  scratch: 'global_string_buffer error_str',
}
const notKept = new Set(Object.values(NOT_KEPT).join(' ').split(/\s+/))
/** All data of the original, the state among it. */
const [DATA, DATA_END] = [0x580000, 0xd0d000]
/** This bit of it says that there is the note. */
const NOTE = { name: 'status_flags', bit: 1 }
/** What opens over a game. */
const OPENS: Record<string, string> = { menu: 'open_pause_menu', book: 'toggle_encyclopaedia' }
/** Every how many ticks there is a turn. */
const TURN = 3
/** Places for saving, and how long a mission runs before another game is loaded. */
const [PLACE, BEFORE] = [1, 60]

const program = readProgram()
const files = packedFiles()
const globals = Object.entries(program.description.globals)
  .map(([name, [at]]) => ({ name, at }))
  .toSorted((a, b) => a.at - b.at)

/** The program, with the browser's storage in a map. */
async function run(kept: Map<number, Content>) {
  const folder = new Folder()
  const game = new Game(program, {
    readFile: path => folder.files.get(path) ?? files.read(path),
    writeFile: folder.write,
  })
  // As app/sound does
  game.events.on('turn_sound_on', () => void (game.globals.sound_on = 1))
  await files.load('core')
  game.boot()
  let changed = Promise.resolve()
  const saves = createSaves({
    game,
    files,
    folder,
    store: Promise.resolve(new Storage(kept).open()),
    change: setUp => (changed = changed.then(setUp)),
    ready: () => true,
    tell: console.error,
  })
  await saves.opened
  return {
    game,
    saves,
    async start(mission: number, how: How) {
      await files.load(`mission ${mission}`)
      if (how === 'campaign') game.engine.call('start_campaign')
      game.start(mission, how)
    },
    /** The pause of the encyclopaedia comes with the second turn. */
    open(what: string) {
      game.engine.call(OPENS[what]!)
      for (let i = 0; i < 2 * TURN; i++) game.tick({ turn: i % TURN === 0 })
    },
    async load(slot: number) {
      if (!saves.load(slot)) throw new Error('There is no such save')
      await changed
    },
    play(turns: number, seed: number) {
      const controls = createPlayer(game, seed)
      const last = game.state.turn + turns
      // Boxes and menus let the game wait
      for (let tick = 0; game.state.turn < last && tick < 60 * turns && !game.left; tick++)
        game.tick({ turn: tick % TURN === 0, controls })
    },
    memory: () => game.engine.bytes.slice(DATA, DATA_END),
  }
}

/** Globals with different bytes. */
function difference(a: Uint8Array, b: Uint8Array): string[] {
  const found = new Map<string, number>()
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue
    const { name } = globals.findLast(({ at }) => at <= DATA + i)!
    if (name === NOTE.name && (a[i]! ^ b[i]!) === NOTE.bit) continue
    if (!notKept.has(name)) found.set(name, (found.get(name) ?? 0) + 1)
  }
  return [...found].map(([name, bytes]) => `${name} ${bytes}`)
}

type How = 'single' | 'campaign'
interface Result {
  turn: number
  end: number
  bytes: number
  wrong: [when: string, globals: string[]][]
}

const [turns, more, first] = [values.turns, values.more, values.seed].map(Number) as [
  number,
  number,
  number,
]

async function inNode(mission: number, how: How, seed: number): Promise<Result> {
  const kept = new Map<number, Content>()
  const one = await run(kept)
  await one.start(mission, how)
  one.play(turns, seed)
  const { turn } = one.game.state
  if (values.open) one.open(values.open)
  if (!one.saves.save(PLACE, 'Judge')) throw new Error('Saving does not work')
  const before = one.memory()
  await one.saves.auto()
  const traces = difference(before, one.memory())
  one.game.engine.call('leave_pause_menu')
  await one.saves.file(PLACE)
  await new Promise(setImmediate)

  const two = await run(kept)
  if (how === 'single') {
    await two.start((mission % MISSIONS) + 1, 'campaign')
    two.play(BEFORE, seed)
    two.open(mission % 2 ? 'menu' : 'book')
  }
  await two.load(PLACE)
  const loaded = difference(one.memory(), two.memory())
  for (const { play } of [one, two]) play(more, -seed)
  return {
    turn,
    end: one.game.state.turn,
    bytes: kept.get(PLACE)!.length,
    wrong: [
      ['the automatic save leaves traces', traces],
      ['after loading', loaded],
      ['later', difference(one.memory(), two.memory())],
    ],
  }
}

interface InPage {
  game: Game
  saves: Saves
  play(mission: number, how?: How): Promise<void>
}

/** Runs in the page: plays, and gives the memory. */
async function playThere(given: {
  length: number
  seed: number
  step: number
  from: number
  to: number
}) {
  const { length, seed, step, from, to } = given
  const { game } = globalThis as unknown as InPage
  const player = await import('/tests/original/player.ts' as string)
  const controls = player.createPlayer(game, seed)
  const last = game.state.turn + length
  for (let tick = 0; game.state.turn < last && tick < 60 * length && !game.left; tick++)
    game.tick({ turn: tick % step === 0, controls })
  const memory = game.engine.bytes.subarray(from, to)
  return (memory as unknown as { toBase64(): string }).toBase64()
}

async function inPage(page: Page, mission: number, how: How, seed: number): Promise<Result> {
  const play = async (length: number, own: number) =>
    Buffer.from(
      await page.evaluate(playThere, { length, seed: own, step: TURN, from: DATA, to: DATA_END }),
      'base64'
    )
  const open = async () => {
    await page.waitForFunction(() => 'saves' in globalThis, undefined, { polling: 50 })
    await page.evaluate(() => (globalThis as unknown as InPage).saves.opened)
  }
  const load = (slot: number) =>
    page.evaluate(async place => {
      const there = globalThis as unknown as InPage
      const loaded = new Promise<void>(done => there.game.events.on('mission', done))
      if (!there.saves.load(place)) throw new Error(`Place ${place} is empty`)
      await loaded
      return there.game.state.turn
    }, slot)
  await page.goto(`${root}?missions`)
  await open()
  await page.evaluate(
    async ([number, way]) => {
      const there = globalThis as unknown as InPage
      await there.play(1)
      if (way === 'campaign') there.game.engine.call('start_campaign')
      await there.play(number, way)
    },
    [mission, how] as const
  )
  await play(turns, seed)
  const [turn, bytes] = await page.evaluate(async place => {
    const { game, saves } = globalThis as unknown as InPage
    if (!saves.save(place, 'Judge')) throw new Error('Saving does not work')
    return [game.state.turn, (await saves.file(place))!.size] as const
  }, PLACE)
  const one = await play(more, -seed)
  const end = await page.evaluate(() => (globalThis as unknown as InPage).game.state.turn)
  await page.reload()
  await open()
  const automatic = await load(AUTOMATIC)
  await load(PLACE)
  const two = await play(more, -seed)
  return {
    turn,
    end,
    bytes,
    wrong: [
      ['automatic save', automatic === end ? [] : [`turn ${automatic} instead of ${end}`]],
      ['later', difference(one, two)],
    ],
  }
}

const server =
  values.page && !process.env.PAGE
    ? await (
        await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' })
      ).listen()
    : undefined
const root = process.env.PAGE ?? server?.resolvedUrls!.local[0]
const browser = values.page ? await openBrowser() : undefined
const page = await browser?.newPage({ viewport: { width: 640, height: 480 } })
page?.on('pageerror', error => console.log(`error: ${error.message}`))
// Nothing moves by itself
await page?.addInitScript(() => void (globalThis.requestAnimationFrame = () => 0))

let bad = 0
const missions = positionals.length
  ? positionals.map(Number)
  : Array.from({ length: MISSIONS }, (_, i) => i + 1)
for (const mission of missions) {
  // The worlds of the expansion and the missions of the demo are in no campaign
  for (const how of mission > MISSIONS
    ? (['single'] as const)
    : (['single', 'campaign'] as const)) {
    const seed = first * 1000 + mission
    const { turn, end, bytes, wrong } = await (page
      ? inPage(page, mission, how, seed)
      : inNode(mission, how, seed))
    const found = wrong.filter(([, list]) => list.length)
    if (found.length) bad++
    console.log(
      `${found.length ? 'BAD ' : '    '}mission ${mission} ${how}: saved in turn ${turn}, ` +
        `${(bytes / 1024).toFixed(0)} KB, the same to turn ${end}` +
        found.map(([when, list]) => `\n       ${when}: ${list.join(', ')}`).join('')
    )
  }
}
await browser?.close()
await server?.close()
console.log(bad ? `BAD ${bad} times` : 'All the same')
process.exitCode = bad ? 1 : 0
