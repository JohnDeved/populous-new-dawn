/** The menus before a game, painted in 256 colours: see "8. Menus before the game" in interface.md. */
import type { Game } from '../../../game/game.ts'
import type { Pointed } from '../../../game/input.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { letter } from '../fonts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { area, type Item, sprite, text, TILE } from '../items.ts'
import { pictureOf } from '../pictures.ts'
import { type FontOf, type Part, partsOf, type State, under } from './rows.ts'

/** Menu 20: the page with the companies has its own set of pictures. */
const STARTUP = 20
/** `menu_flags`: the pointer counts, not the cursor keys. */
const MOUSE_MODE = 0x20
const SIZES = ['20we', '33we']
const FONTS: Record<State, string> = { plain: 'feft', lit: 'fehi', heading: 'felo', off: 'feti' }
const SHADOWS = 'fesd'
/** Places of the title and of its shadow. */
const [TITLE, TITLE_SHADOW] = [
  { x: 181, y: 10 },
  { x: 173, y: 5 },
]

export const frontFont: FontOf = (size, state) => FONTS[state] + SIZES[size - 1]

/** Distance of a shadow from what casts it: it leans away from the light by 1/32 of the way there. */
const lean = (at: number, size: number, light: number) => at - ((light - (size >> 1) - at) >> 5)

/** The original's screen stands in the middle of ours. */
const corner = ({ width, height }: Screen) => ({
  left: Math.floor((width - WIDTH) / 2),
  top: Math.floor((height - HEIGHT) / 2),
})

interface Light {
  x: number
  y: number
}

/** The pointer, or what the keys have chosen. */
function lightOf({ globals }: Game, parts: readonly Part[]): Light {
  const light = { x: globals.menu_pointer_x, y: globals.menu_pointer_y }
  if (globals.menu_flags & MOUSE_MODE) return light
  for (const part of parts) {
    // The original takes every slider for chosen
    if (
      part.kind === 'text' ? part.state !== 'lit' || part.entry !== undefined : part.kind === 'box'
    )
      continue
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
    const place = [lean(x, width, light.x), lean(words.y, height, light.y)] as const
    if (width) yield sprite(words.text.charCodeAt(i) - 32, ...place, { file: font, blend: 'shade' })
    x += width
  }
}

const wallOf = ({ globals }: Game) => `febackg${globals.menu === STARTUP ? 1 : 0}`

const menu: Layout = (game, screen) => {
  const { globals } = game
  const parts = [...partsOf(game, globals.menu, frontFont)]
  const light = lightOf(game, parts)
  const mouse = globals.menu_flags & MOUSE_MODE
  const items: Item[] = [sprite(0, 0, 0, { file: wallOf(game) })]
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
  const at = [
    lean(TITLE_SHADOW.x, cast.width, light.x),
    lean(TITLE_SHADOW.y, cast.height, light.y),
  ] as const
  items.push(sprite(0, ...at, { file: 'felgsden', blend: 'shade' }))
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
  const { left, top } = corner(screen)
  for (const item of items) {
    if (!('x' in item)) continue
    item.x += left
    item.y += top
  }
  return items
}

/** Units of a step of the shade beside the wall, and how dark it gets at the edge of the screen. */
const [STEP, DARKEST] = [8, 0.4]

/** On a wide screen the wall goes on at both sides, on a high one above and below. */
const beside =
  (side: 'left' | 'right' | 'top' | 'bottom'): Layout =>
  (game, screen) => {
    const { left, top } = corner(screen)
    const upright = side === 'left' || side === 'right'
    const room = upright ? left : top
    /** Something of this length that begins so far from the wall. */
    const place = (way: number, length: number) => {
      if (side === 'left') return { x: left - way - length, y: top }
      if (side === 'right') return { x: left + WIDTH + way, y: top }
      return { x: left, y: side === 'top' ? top - way - length : top + HEIGHT + way }
    }
    const items: Item[] = []
    if (room < 1) return items
    const file = `${wallOf(game)} ${side}`
    const strip = pictureOf(file, 0)
    const long = upright ? strip.width : strip.height
    for (let way = 0; way <= room; way += long) {
      const { x, y } = place(way, long)
      items.push(sprite(0, x, y, { file }))
    }
    for (let way = 0; way <= room; way += STEP) {
      const step = { width: strip.width, height: strip.height, ...place(way, STEP) }
      step[upright ? 'width' : 'height'] = STEP
      items.push(area('#000000', step, { opacity: (DARKEST * way) / room }))
    }
    return items
  }

/** What the pointer is on, for the rules. */
export function menuUnder(game: Game, screen: Screen, x: number, y: number): Partial<Pointed> {
  if (game.globals.slider_held) return {}
  const { left, top } = corner(screen)
  const parts = partsOf(game, game.globals.menu, frontFont)
  return under(parts, Math.floor(x) - left, Math.floor(y) - top)
}

export function menus(layouts: Places<Layout>): void {
  for (const side of ['left', 'right', 'top', 'bottom'] as const)
    layouts.add(`menu.${side}`, beside(side))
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
