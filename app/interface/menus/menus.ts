/** The menus before a game, painted in 256 colours: see "8. Menus before the game" in interface.md. */
import type { Game } from '../../../game/game.ts'
import type { Pointed } from '../../../game/input.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { letter } from '../fonts.ts'
import { cornerOf, HEIGHT, screenOf, WIDTH } from '../../screen.ts'
import { type Item, sprite, text, TILE } from '../items.ts'
import { beside, pictureOf } from '../pictures.ts'
import { STRIP } from '../wall.ts'
import { type FontOf, MOUSE_MODE, type Part, partsOf, type State, under } from './rows.ts'

/** Menu 20: the page with the companies has its own set of pictures. */
const STARTUP = 20
const SIZES = ['20we', '33we']
const FONTS: Record<State, string> = { plain: 'feft', lit: 'fehi', heading: 'felo', off: 'feti' }
const SHADOWS = 'fesd'
/** Places of the title and of its shadow. */
const [TITLE, TITLE_SHADOW] = [
  { x: 181, y: 10 },
  { x: 173, y: 5 },
]

export const frontFont: FontOf = (size, state) => FONTS[state] + SIZES[size - 1]

/**
 * Place of a shadow: it leans away from the light by 1/32 of the way there, in each direction. On the
 * original's screen that is never more than `most`. Further away it would come off what casts it.
 */
const lean = (at: number, size: number, light: number, most: number) =>
  at - Math.max(-most, Math.min((light - (size >> 1) - at) >> 5, most))
const [MOST_ACROSS, MOST_DOWN] = [WIDTH >> 5, HEIGHT >> 5]

interface Light {
  x: number
  y: number
}

/** Our controls keep the pointer of the rules on their screen, a pixel from its ends. There it can be further out. */
const further = (at: number, size: number, real: number) =>
  at <= 1 ? Math.min(real, at) : at >= size - 2 ? Math.max(real, at) : at

/** The pointer, or what the keys have chosen: a row, or the whole box of a list. */
function lightOf(game: Game, parts: readonly Part[], pointer: Light | undefined): Light {
  const { globals, rules } = game
  const light = { x: globals.menu_pointer_x, y: globals.menu_pointer_y }
  if (globals.menu_flags & MOUSE_MODE) {
    if (pointer) {
      light.x = further(light.x, WIDTH, pointer.x)
      light.y = further(light.y, HEIGHT, pointer.y)
    }
    return light
  }
  const { list, lists } = game.list('menus', 'menu')[globals.menu]!
  const listed = list === -1 ? undefined : rules.data.getInt32(lists + 4 * list, true)
  for (const part of parts) {
    // The original takes every slider for chosen
    if (part.kind === 'text' && (part.state !== 'lit' || part.entry !== undefined)) continue
    if (part.kind === 'box' && part.row !== listed) continue
    const { x, y, width, height } = part.kind === 'slider' ? part.handle : part
    light.x = (2 * x + width) >> 1
    light.y = (2 * y + height) >> 1
  }
  return light
}

/** The carved box of a list. */
function* box(x: number, y: number, columns: number, rows: number): Generator<Item> {
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const side = column === 0 ? 0 : column === columns - 1 ? 2 : 1
      const [top, bottom] = [row === 0, row === rows - 1]
      const picture = top
        ? [1, 3 - (column & 1), 4][side]!
        : bottom
          ? [6, 8 - (column & 1), 9][side]!
          : [10, 0, 5][side]!
      const place = [x + column * TILE, y + row * TILE] as const
      yield sprite(picture, ...place, { file: 'feboxes', blend: 'mix' })
    }
}

function* shadow(words: Part & { kind: 'text' }, light: Light): Generator<Item> {
  const font = SHADOWS + words.font.slice(FONTS.plain.length)
  let { x } = words
  for (let i = 0; i < words.text.length; i++) {
    const { width, height } = letter(font, words.text, i)
    const place = [
      lean(x, width, light.x, MOST_ACROSS),
      lean(words.y, height, light.y, MOST_DOWN),
    ] as const
    if (width) yield sprite(words.text.charCodeAt(i) - 32, ...place, { file: font, blend: 'shade' })
    x += width
  }
}

/** The wall of the menus, and that of the title page. */
const WALLS = ['febackg0', 'febackg1'] as const

/** The wall goes on beside its picture. */
function* wall(file: string, screen: Screen): Generator<Item> {
  yield sprite(0, 0, 0, { file })
  const { left, top } = cornerOf(screen)
  for (let i = 0; i * STRIP < left; i++)
    yield sprite(i, -(i + 1) * STRIP, 0, { file: `${file} left` })
  for (let i = 0; i * STRIP < screen.width - WIDTH - left; i++)
    yield sprite(i, WIDTH + i * STRIP, 0, { file: `${file} right` })
  for (let i = 0; i * STRIP < top; i++)
    yield sprite(i, 0, -(i + 1) * STRIP, { file: `${file} top` })
  for (let i = 0; i * STRIP < screen.height - HEIGHT - top - screen.above; i++)
    yield sprite(i, 0, HEIGHT + i * STRIP, { file: `${file} bottom` })
}

/** Milliseconds after which the page gets its turn. */
const STEP = 10
const pause = () => new Promise(done => setTimeout(done))

/** Makes what goes on beside the walls, step by step: all at once would hold the page up. */
export async function prepareWalls(): Promise<void> {
  const screen = screenOf({ width: innerWidth, height: innerHeight, ratio: 1 })
  let since = 0
  beside()
  for (const file of WALLS) {
    // Each step asks how large the next strip is, and that makes it
    const strips = wall(file, screen)
    while (!strips.next().done) {
      if (performance.now() - since < STEP) continue
      await pause()
      since = performance.now()
    }
  }
}

const menu: Layout = (game, screen, pointer) => {
  const { globals } = game
  const parts = [...partsOf(game, globals.menu, frontFont)]
  const { left, top } = cornerOf(screen)
  const at = pointer && { x: Math.floor(pointer.x) - left, y: Math.floor(pointer.y) - top }
  const light = lightOf(game, parts, at)
  const mouse = globals.menu_flags & MOUSE_MODE
  const items: Item[] = [...wall(WALLS[globals.menu === STARTUP ? 1 : 0], screen)]
  for (const part of parts) {
    if (part.kind === 'box') items.push(...box(part.x, part.y, part.columns, part.rows))
    if (part.kind !== 'slider') continue
    const { x, y, handle, held, lit } = part
    items.push(sprite(0, x, y, { file: 'feslider', blend: 'mix' }))
    const pushed = Number(held)
    items.push(sprite(lit ? 2 : 1, handle.x + pushed, handle.y + pushed, { file: 'feslider' }))
  }
  // Letters of a list have no shadow
  for (const part of parts)
    if (part.kind === 'text' && part.entry === undefined) items.push(...shadow(part, light))
  const cast = pictureOf('felgsden', 0)
  const behind = [
    lean(TITLE_SHADOW.x, cast.width, light.x, MOST_ACROSS),
    lean(TITLE_SHADOW.y, cast.height, light.y, MOST_DOWN),
  ] as const
  items.push(sprite(0, ...behind, { file: 'felgsden', blend: 'shade' }))
  if (mouse) {
    const glow = pictureOf('fecursor', globals.fecursor_sprite_counter)
    const half = glow.width >> 1
    const place = [light.x - half, light.y - half] as const
    items.push(
      sprite(globals.fecursor_sprite_counter, ...place, { file: 'fecursor', blend: 'shade' })
    )
  }
  for (const part of parts)
    if (part.kind === 'text') items.push(text(part.font, part.text, part.x, part.y))
  const title = pictureOf('felgspen', 0)
  items.push(sprite(0, TITLE.x, TITLE.y, { file: 'felgspen' }))
  items.push(sprite(1, TITLE.x + title.width, TITLE.y, { file: 'felgspen' }))
  for (const item of items) {
    if (!('x' in item)) continue
    item.x += left
    item.y += top
  }
  return items
}

/** What the pointer is on, for the rules. */
export function menuUnder(game: Game, screen: Screen, x: number, y: number): Partial<Pointed> {
  const { slider_held, menu_flags } = game.globals
  // While the cursor keys choose, the original looks for nothing under the pointer
  if (slider_held || !(menu_flags & MOUSE_MODE)) return {}
  const { left, top } = cornerOf(screen)
  const parts = partsOf(game, game.globals.menu, frontFont)
  return under(parts, Math.floor(x) - left, Math.floor(y) - top)
}

export function menus(layouts: Places<Layout>): void {
  layouts.add('menu', menu, {
    instead: [
      'draw_main_menu',
      'draw_glyph_shadow',
      'draw_menu_text',
      'draw_feboxes_sprite_rects',
      'draw_fe_slider_sprite_rects',
    ],
  })
}
