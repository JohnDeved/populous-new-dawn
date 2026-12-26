/**
 * What the player has chosen on the pages of the options. The rules hold it where the original
 * does, the browser keeps it between two visits, as the original's file CONFIG00 did.
 *
 * Rows of the original that ask Windows are answered here, and the page Direct3D Options shows
 * what we add: keys, full screen and smooth edges.
 */
import type { Game } from '../game/game.ts'
import type { EventName } from '../game/events.ts'
import type { Globals, Records } from '../game/names.ts'
import type { Controls, Part, Picture } from './parts.ts'
import { HEIGHT, WIDTH } from './screen.ts'

/** Where the browser keeps them. */
const PLACE = 'options'

/** Bits of `level_flags_2`: sky, no footsteps, fine land. */
const [SKY, NO_FOOTSTEPS, FINE_LAND] = [0x8000, 0x10000, 0x80000000]
/** Bit of `level_flags`: the good quality of the sound. */
const GOOD_SOUND = 0x4000000
/** Bits of `level_flags`: autocast, tooltips that scroll, flipped rotation, no staying selected, rotation. */
const OF_THE_GAME = 0x20000 | 0x40000 | 0x80000 | 0x100000 | 0x200000
/** What of a global is kept: these bits, or all of it. */
const KEPT = {
  level_flags: OF_THE_GAME | GOOD_SOUND,
  level_flags_2: (SKY | NO_FOOTSTEPS | FINE_LAND) >>> 0,
  sound_on: -1,
  music_mode: -1,
  sound_volume: -1,
  music_volume: -1,
} satisfies Partial<Record<keyof Globals, number>>
type Kept = keyof typeof KEPT
const names = Object.keys(KEPT) as Kept[]

/** Rows of the options, menu 13. */
const OPTIONS = 13
const [SOUND_QUALITY, RESOLUTION, SKY_ROW, FOOTSTEPS, LAND_DETAIL] = [11, 12, 13, 14, 16]
const QUICK_DEFAULTS = 19
/** The original never shows these, and its page Direct3D Options has the row for the device. */
const [REDUCED_SCREEN, DEVICE, SKY_DETAIL, SMOOTH_EDGES, FILTERING] = [15, 20, 22, 24, 23]
/** Our page in the order of its rows. */
const OUR_ROWS = [REDUCED_SCREEN, DEVICE, SKY_DETAIL, SMOOTH_EDGES]
/** The first item of the menu keeps the page. */
const DIRECT3D = 3
/** Place of the first row and way to the next one, in pixels of 480. */
const [TOP, STEP] = [140, 30]
/** `menu_item.flags`: not there, and not to be chosen. */
const HIDDEN = 3
/** `menu_row.kind`: a click does something. */
const BUTTON = 5
/** `menu_key_pressed`: a step back in a list of values. */
const PREVIOUS = 3
/** Numbers of texts: one of the original's that no row uses, and two whose rows get our words. */
const [DEFINE_KEYS, REDUCE_SCREEN, SKY_DETAIL_TEXT] = [418, 396, 411]
/** Values of the row Quick Defaults. */
const [LOW, HIGH] = [0, 2]
/** Longest text for a resolution, in bytes. */
const ROOM = 32

/** The original's resolutions with a screen of 4 to 3. */
const SIZES = [
  [WIDTH, HEIGHT],
  [800, 600],
  [1024, 768],
  [1280, 960],
] as const

type Item = Records['menu_item']
type RowEvent = Extract<EventName, `show_${string}_row` | `take_${string}_row`>
type Saved = Partial<Record<Kept | 'size' | 'sharp' | 'quality', number>>

export interface Options extends Part {
  /** So large the original's screen is that fits into the window. Larger ones show all things smaller. */
  screen(window: { width: number; height: number; ratio: number }): readonly [number, number]
}

function read(): Saved {
  try {
    return JSON.parse(localStorage.getItem(PLACE) ?? '{}') as Saved
  } catch {
    return {}
  }
}

const here = () => ({ width: innerWidth, height: innerHeight, ratio: devicePixelRatio })

const isFull = () => document.fullscreenElement !== null
async function setFull(wanted: boolean) {
  if (!wanted) return document.exitFullscreen()
  await document.documentElement.requestFullscreen()
  // Else Esc leaves it and never opens the menu. Only Chromium can
  const { keyboard } = navigator as { keyboard?: { lock?(keys: string[]): Promise<void> } }
  await keyboard?.lock?.(['Escape'])
}

export function createOptions(game: Game, picture: Picture, controls: Controls): Options {
  const { globals, rules, events } = game
  const saved = read()
  picture.smooth = !saved.sharp

  /** The program has started here. A scene of the original keeps its own options. */
  let started = false
  let changed = false
  function note(name: keyof Saved, value: number) {
    changed ||= value !== saved[name]
    saved[name] = value
  }
  function keep() {
    if (!started) return
    for (const name of names) note(name, (globals[name] & KEPT[name]) >>> 0)
    if (!changed) return
    changed = false
    try {
      localStorage.setItem(PLACE, JSON.stringify(saved))
    } catch {
      // The browser refuses: they last until the page closes
    }
  }

  // The original reads its file here. It chooses fine land and good sound itself on a fast computer
  game.hooks.add('apply_default_options', {
    after() {
      started = true
      globals.level_flags_2 |= FINE_LAND
      globals.level_flags |= GOOD_SOUND
      for (const name of names) {
        const value = saved[name]
        if (value !== undefined) globals[name] = (globals[name] & ~KEPT[name]) | value
      }
    },
  })

  const itemOf = (row: number): Item => {
    const { rows } = game.list('menus', 'menu')[OPTIONS]!
    return game.view('menu_item', rowOf(rows, row).item)
  }
  const rowOf = (rows: number, row: number) =>
    game.view('menu_row', rows + row * game.sizeOf('menu_row'))

  function write(at: number, words: string) {
    for (let i = 0; i <= words.length; i++)
      rules.data.setUint16(at + 2 * i, words.charCodeAt(i) || 0, true)
  }

  // Screen Resolution
  /** Sizes at which a pixel of the original is still a pixel of the display. */
  const fitting = ({ width, height, ratio }: Parameters<Options['screen']>[0]) => {
    const most = SIZES.filter(([w, h]) => w <= width * ratio && h <= height * ratio)
    return Math.max(most.length, 1)
  }
  const shown = (window = here()) => Math.min(saved.size ?? 0, fitting(window) - 1)
  let words = 0
  function showSize(item: Item) {
    // The original also asks for the memory when the row is shown for the first time
    words ||= rules.allocate(ROOM)
    write(words, SIZES[shown()]!.join(' x '))
    item.value = words
  }
  const onRow = (name: RowEvent, act: (item: Item) => void) =>
    events.on(name, address => act(game.view('menu_item', address)))
  onRow('show_resolution_row', showSize)
  onRow('take_resolution_row', item => {
    const count = fitting(here())
    note('size', (shown() + (globals.menu_key_pressed === PREVIOUS ? count - 1 : 1)) % count)
    showSize(item)
  })

  // Quick Defaults (004c54e0)
  onRow('take_quick_defaults_row', ({ choice }) => {
    note('quality', choice)
    note('size', choice === HIGH ? 1 : 0)
    globals.level_flags_2 &= ~(SKY | NO_FOOTSTEPS | FINE_LAND)
    globals.level_flags_2 |= choice === LOW ? NO_FOOTSTEPS : SKY | FINE_LAND
    if (choice === LOW) globals.level_flags &= ~GOOD_SOUND
    else globals.level_flags |= GOOD_SOUND
    showSize(itemOf(RESOLUTION))
    for (const [row, show] of [
      [SKY_ROW, 'show_sky_row'],
      [FOOTSTEPS, 'show_footsteps_row'],
      [LAND_DETAIL, 'show_land_detail_row'],
      [SOUND_QUALITY, 'show_sound_quality_row'],
    ] as const)
      rules.call(show, itemOf(row).address)
  })

  // Direct3D Options
  onRow('show_smooth_edges_row', item => (item.value = Number(picture.smooth)))
  onRow('take_smooth_edges_row', item => {
    picture.smooth = item.value !== 0
    note('sharp', Number(!item.value))
  })
  onRow('show_reduced_screen_row', item => (item.value = Number(!controls.originalKeys)))
  onRow('take_reduced_screen_row', item => (controls.originalKeys = item.value === 0))
  onRow('show_sky_detail_row', item => (item.value = Number(isFull())))
  onRow('take_sky_detail_row', item => {
    // Where a page may not have the full screen the row goes back
    setFull(item.value !== 0).catch(() => {})
  })

  game.hooks.add('set_up_menus', {
    before() {
      const { rows } = game.list('menus', 'menu')[OPTIONS]!
      const texts = rules.address('texts')
      for (const [row, number, name] of [
        [REDUCED_SCREEN, REDUCE_SCREEN, 'W A S D Keys'],
        [SKY_DETAIL, SKY_DETAIL_TEXT, 'Full Screen'],
      ] as const) {
        const at = rules.allocate(2 * name.length + 2)
        write(at, name)
        rules.data.setUint32(texts + 4 * number, at, true)
        itemOf(row).texts = itemOf(SMOOTH_EDGES).texts
      }
      // The original measures the processor, and calls a fast one high
      itemOf(QUICK_DEFAULTS).choice = saved.quality ?? HIGH
      rowOf(rows, DEVICE).kind = BUTTON
      const device = itemOf(DEVICE)
      device.value = device.choice
      device.text = DEFINE_KEYS
    },
  })
  game.hooks.add('layout_options_menu', {
    after() {
      if (itemOf(0).pointed !== DIRECT3D) return
      itemOf(FILTERING).flags |= HIDDEN
      for (const [place, row] of OUR_ROWS.entries()) {
        const item = itemOf(row)
        item.flags &= ~HIDDEN
        item.y = ((TOP + STEP * place) * 0x10000) / HEIGHT
      }
      // The browser can leave it at any time
      itemOf(SKY_DETAIL).value = Number(isFull())
    },
  })

  return {
    screen: window => SIZES[shown(window)]!,
    tick: keep,
  }
}
