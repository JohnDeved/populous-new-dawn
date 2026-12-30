/** The part of the control panel that is always there. */
import type { Game } from '../../../bridge/game.ts'
import type { Records } from '../../../bridge/names.ts'
import { LAND_SHAPING, TUTORIAL } from '../../../bridge/situation.ts'
import { area, type Box, frame, GLASS, HFX, inset, type Item, outline, sprite } from '../items.ts'
import { kept } from '../kept.ts'
import { line, onCircle } from '../lines.ts'
import {
  colour,
  cream,
  framePictures,
  frameRow,
  LIGHT,
  LOWER_PANEL,
  MAP,
  METER,
  NEARBY_BUTTON,
  PORTRAIT,
  SMALL_BUTTON,
  TAB,
  TRIBE_ICONS,
  tribeColour,
} from '../looks.ts'
import { pictureOf } from '../pictures.ts'
import { type Button, boxOf } from './buttons.ts'
import {
  buttonFrame,
  type ButtonLayout,
  counter,
  countsNearby,
  FOLLOWERS,
  followers,
  iconOf,
  isHeld,
  meter,
  number,
  type Part,
  rowOf,
  windowOf,
} from './parts.ts'

/** Frame of a button that stays pressed, such as a tab. */
function switchFrame(game: Game, button: Button, row: number, enabled = button.enabled): Item {
  const lit = isHeld(button) || button.pointer_over
  const pictures = frameRow(game, row + (button.toggled ? 1 : lit ? 2 : 0))
  return windowOf(boxOf(game, button), pictures, Boolean(enabled))
}

/** The last circle around the camera on the map. It hardly ever changes. */
let circle = { x: 0, y: 0, radius: 0, colour: '', lines: [] as Item[] }

/**
 * Circle, arrow and frame over the round map. The arrow shows from where the camera looks. The
 * map itself is part of the world's picture.
 */
const map: ButtonLayout = (button, game) => {
  const box = boxOf(game, button)
  const [x, y] = [box.x + (box.width >> 1), box.y + (box.height >> 1)]
  const radius = (box.width >> 4) + 2
  const point = (away: number, angle: number): [number, number] => {
    const [right, down] = onCircle(game, away, angle)
    return [x + right, y + down]
  }
  const blue = tribeColour(game, game.globals.player_tribe, LIGHT)
  if (circle.x !== x || circle.y !== y || circle.radius !== radius || circle.colour !== blue) {
    circle = { x, y, radius, colour: blue, lines: [] }
    for (let angle = 0; angle < 2048; angle += 64)
      circle.lines.push(line(game, point(radius, angle), point(radius, angle + 64), blue))
  }
  const items = [...circle.lines]
  const behind = (turn: number) => 2047 - ((game.player.camera_angle + turn) & 2047)
  const points = [
    point(radius + 4, behind(0x200)),
    point(radius, behind(0x250)),
    point(radius, behind(0x1b0)),
  ]
  items.push({ kind: 'triangles', points, colour: colour(game, 'white') })
  items.push(frame(frameRow(game, MAP), box))
  return items
}

/** A picture repeated over the whole place. */
const repeated: ButtonLayout = (button, game) => [tiles(button.key, boxOf(game, button))]

function tiles(picture: number, box: Box): Item {
  const { width, height } = pictureOf(HFX, picture)
  const repeat: [number, number] = [box.width / width, box.height / height]
  return sprite(picture, box.x, box.y, { ...box, repeat })
}

/** The table keeps the frame of a section where other buttons have a number of a text. */
const section: ButtonLayout = (button, game) => [
  frame(framePictures(game, button.tooltip_when_enabled), boxOf(game, button)),
]

const help: ButtonLayout = (button, game) => [
  buttonFrame(game, button, SMALL_BUTTON),
  iconOf(boxOf(game, button), button.picture),
]

const tab: ButtonLayout = (button, game) => {
  // Only there tabs can be locked
  const enabled = game.globals.load_level_flags & TUTORIAL ? button.enabled : 1
  const picture = button.picture + Number(isHeld(button))
  return [switchFrame(game, button, TAB, enabled), iconOf(boxOf(game, button), picture)]
}

/** Count everybody, or only people near the camera. */
const nearby: ButtonLayout = (button, game) => {
  const picture = button.picture + (button.toggled ? 2 : 0) + Number(isHeld(button))
  return [switchFrame(game, button, NEARBY_BUTTON), iconOf(boxOf(game, button), picture)]
}

const MANA_BLINK = 1
/** `hover_blink` and its neighbours turn on and off, each number of turns has its own. */
const EVERY_SIX_TURNS = 4
/** Bytes from the colours left of the mark to those right of it, in `mana_bar_colours`. */
const RIGHT_OF_MARK = 6
/** The mark: so much of what is needed, in 1/256. */
const ENOUGH = 200

/** What came in lately, against what the spells need. */
const mana: ButtonLayout = (button, game) => {
  const { globals, player, engine } = game
  const box = boxOf(game, button)
  const inside = inset(box, 2)
  const pictures = frameRow(game, METER)
  const dark = colour(game, 'dark')
  if (game.state.game_flags & LAND_SHAPING) return manaBar(box, pictures, dark)

  const need = player.mana_rate_estimated
  const full = need > 0 ? need + ((need * ENOUGH) >> 8) : 256
  const have = need > 0 ? Math.min(player.mana_rate_previous, full) : 256
  const end = inside.x + Math.trunc((inside.width * have) / full)
  const enough = inside.x + ((inside.width * ENOUGH) >> 8)
  const wasted = globals.session_flags_2 & MANA_BLINK
  const blink = wasted && !engine.bytes[engine.address('hover_blink') + EVERY_SIX_TURNS]
  const ink = (colours: number, filled: number) =>
    colour(game, blink ? 'red' : engine.bytes[colours + filled]!)
  const near = engine.address('mana_bar_colours')
  const far = near + RIGHT_OF_MARK
  return manaBar(
    box,
    pictures,
    dark,
    enough,
    end,
    ink(near, 0),
    ink(near, 1),
    ink(far, 0),
    ink(far, 1)
  )
}

/** A line in every second column, up to `end` in another colour, and beyond `enough` as well. */
const manaBar = kept(
  (
    box: Box,
    pictures: number[],
    dark: string,
    enough: number = 0,
    end: number = 0,
    ...inks: [string, string, string, string] | []
  ): Item[] => {
    const inside = inset(box, 2)
    const items = [frame(pictures, box), area(dark, inside)]
    if (!inks.length) return items
    for (let x = inside.x; x < inside.x + inside.width; x += 2) {
      const { y, height } = inside
      const ink = inks[2 * Number(x >= enough) + Number(x < end)]!
      items.push(area(ink, { x, y, width: 1, height: height + 1 }))
    }
    return items
  }
)

/** Everybody, and the bar of people against room. */
const everybody: ButtonLayout = (button, game) => {
  const { player } = game
  const box = boxOf(game, button)
  const table = countsNearby(game) ? player.people_near_camera_by_model : player.people_by_model
  const count = FOLLOWERS.reduce((sum, model) => sum + counter(game, table, model), 0)
  const bar = { x: box.x + 4, y: box.y + 4, width: box.width - 8, height: box.height - 14 }
  const inside = inset(bar, 2)
  const items = [
    buttonFrame(game, button, SMALL_BUTTON),
    number(box, count, countsNearby(game)),
    meter(game, bar),
  ]
  const [room, used] = [roomFor(game), peopleIn(game)]
  if (used >= room) {
    const green = (game.globals.frame_counter & 0x124) === 0x124
    return [...items, area(colour(game, green ? 'green' : 'red'), inside)]
  }
  const height = Math.max(1, Math.trunc((inside.height * used) / room))
  const filled = { ...inside, y: inside.y + inside.height - height, height }
  return [...items, area(colour(game, 'white'), inside), area(colour(game, 'green'), filled)]
}

/** Followers a tribe can have at most. */
const MOST_PEOPLE = 200
const HUTS = [1, 2, 3]

/** Room for people (0041b330). */
function roomFor(game: Game): number {
  const { player, globals } = game
  const room = HUTS.reduce((sum, hut) => {
    const type = rowOf(game, globals.building_types, 'building_type', hut)
    return sum + counter(game, player.completed_buildings_by_model, hut) * type.population
  }, player.base_housing)
  return Math.min(MOST_PEOPLE, room)
}

/** Room that people take (0041b380). */
function peopleIn(game: Game): number {
  const { player, globals } = game
  return FOLLOWERS.reduce((sum, model) => {
    const type = rowOf(game, globals.person_types, 'person_type', model)
    return sum + counter(game, player.people_by_model, model) * type.population_value
  }, 1)
}

/** Followers of one class. */
const oneClass: ButtonLayout = (button, game) => {
  const { player } = game
  const items = [buttonFrame(game, button, SMALL_BUTTON)]
  if (!button.enabled || !button.picture) return items
  const table = countsNearby(game) ? player.people_near_camera_by_model : player.people_by_model
  const picture = button.picture + Number(isHeld(button))
  const count = counter(game, table, button.key)
  return [...items, ...followers(boxOf(game, button), picture, count, countsNearby(game))]
}

/** Bit of `load_level_flags`: the player may click tribes, to offer peace. */
const TRIBES_CLICKABLE = 0x10

/** One icon for each other tribe. It blinks when the tribe has lost people or is being defeated. */
const tribe: ButtonLayout = (button, game) => {
  const { frame_counter: time, load_level_flags, player_tribe } = game.globals
  const other = [0, 1, 2, 3].filter(one => one !== player_tribe)[button.key - 1]!
  if (game.engine.call('is_tribe_being_defeated', other) & 0xff && time & 2) return []
  const used = isHeld(button) || button.pointer_over
  const lit =
    (load_level_flags & TRIBES_CLICKABLE && used) || (game.tribe(other).loss_timer && time & 4)
  const row = TRIBE_ICONS + 3 * other + (lit ? 1 : 0)
  return [windowOf(boxOf(game, button), frameRow(game, row), true)]
}

/** The Shaman of the player, if there is one. */
const shamanOf = (game: Game) =>
  game.player.shaman ? game.view('person', game.player.shaman) : undefined

const health: ButtonLayout = (button, game) => {
  const box = boxOf(game, button)
  const inside = inset(box, 2)
  const items = [meter(game, box), area(colour(game, 'dark'), inside)]
  const { life = 0, max_life = 0 } = shamanOf(game) ?? {}
  if (!max_life) return items
  const height = Math.min(inside.height, Math.trunc((inside.height * life) / max_life))
  const filled = { ...inside, y: inside.y + inside.height - height, height }
  return [...items, area(colour(game, 'white'), filled)]
}

/** States of a person that fights. */
const FIGHTS = [25, 29]
/** So much of her life may be missing for the blinking. That is odd, but it is the original's. */
const NEARLY_HEALTHY = 225

/** Inside of the frame of the portrait. */
const fieldOf = ({ x, y, width, height }: Box): Box => ({
  x: x + 2,
  y: y + 2,
  width: width - 5,
  height: height - 5,
})

const portrait: ButtonLayout = (button, game) => {
  const box = boxOf(game, button)
  const field = fieldOf(box)
  // Held, the frame stays normal and the field turns white
  const row = PORTRAIT + (button.pointer_over && !isHeld(button) ? 2 : 0)
  const items: Item[] = [windowOf(box, frameRow(game, row), Boolean(button.enabled))]
  const shaman = button.enabled ? shamanOf(game) : undefined
  if (!shaman) return [...items, area(colour(game, 'dark'), field)]
  const blink =
    shaman.life >= shaman.max_life - NEARLY_HEALTHY &&
    FIGHTS.includes(shaman.state) &&
    game.globals.frame_counter & 4
  const back = isHeld(button) ? 'white' : blink ? 'darkRed' : 'dark'
  return [...items, area(colour(game, back), field)]
}

/**
 * The Shaman over it. Her hair and staff reach over the frame. She has a sheet of her own, so the
 * frame stands still on screens where a unit is no whole number of pixels.
 */
export const figure: ButtonLayout = (button, game) => {
  const shaman = button.enabled ? shamanOf(game) : undefined
  if (!shaman) return []
  const field = fieldOf(boxOf(game, button))
  const middle = Math.trunc((2 * field.x + field.width) / 2)
  return standing(game, shaman, middle, field.y + field.height - ((field.height * 22) >> 8))
}

/** Animations of the Shaman: eight directions for each tribe. */
const DIRECTIONS = 8
const MIRRORS = [undefined, 'x', 'y', 'b'] as const

/** The Shaman as she stands in the world now (00450e60), feet at x, y. Nothing cuts her off. */
function standing(
  game: Game,
  shaman: { angle: number; sprite: number; tribe: number; frame: number },
  x: number,
  y: number
): Item[] {
  const direction = ((game.player.camera_angle - shaman.angle - 0x380) & 0x700) >> 8
  const row = shaman.sprite + direction + shaman.tribe * DIRECTIONS
  const start = rowOf(game, game.globals.animation_directions, 'animation_direction', row)
  return layersOf(game, start, shaman.frame, x, y, inPortrait)
}

type Layer = Records['vele_struct']
/** The portrait leaves out one kind of layer. */
const inPortrait = ({ flags }: Layer) => Boolean(flags & 0x1f0) || ((flags >> 8) & 0xfe) !== 2

/** One picture of an animation: the layers that `shows` lets through. */
export function layersOf(
  game: Game,
  start: Records['animation_direction'],
  step: number,
  x: number,
  y: number,
  shows: (layer: Layer) => boolean
): Item[] {
  const { engine, globals } = game
  const row = engine.data.getUint16(start.frames + 2 * step, true)
  const items: Item[] = []
  let next = rowOf(game, globals.vfra_related_2, 'vfra_struct_2', row).first_element
  while (next) {
    const part = rowOf(game, globals.vele_0_mem, 'vele_struct', next)
    ;({ next } = part)
    if (!part.sprite || !shows(part)) continue
    const picture = part.sprite / 8
    const mirror = MIRRORS[(part.flags & 3) ^ (start.mirrored ? 1 : 0)]
    const left = start.mirrored ? -(part.x + pictureOf('hspr0-0', picture).width) : part.x
    const more = mirror ? { file: 'hspr0-0', mirror } : { file: 'hspr0-0' }
    items.push(sprite(picture, x + left, y + part.y, more))
  }
  return items
}

/** From back to front. */
export const fixedParts: Record<string, Part> = {
  'panel.map': { draw_minimap_button: map },
  'panel.strip': { draw_hfx_sprite_indexed: repeated },
  'panel.sections': { '4a1be0': section },
  'panel.mana': { draw_mana_meter: mana },
  'panel.help': { '49d1d0': help },
  'panel.classes': { draw_population_meter: everybody, follower_number: oneClass },
  'panel.tribes': { draw_tribe_icon: tribe },
  'panel.tabs': { '4a1a30': nearby, '4a18c0': tab },
  'panel.health': { draw_health_bar: health },
  'panel.portrait': { draw_portrait_button: portrait },
}

const BACKGROUND = 712
export const background = (box: Box): Item => tiles(BACKGROUND, box)

/** Background of the lower part, glass while it opens. */
export function lowerPanel(game: Game, box: Box, glass: boolean): Item[] {
  const items = [background(box), frame(frameRow(game, LOWER_PANEL), box)]
  return glass ? items.map(item => ({ ...item, opacity: GLASS })) : items
}

/** Scripts of the tutorial mark a button: four frames around it that grow and fade (00525bd0). */
export function mark(game: Game, box: Box): Item[] {
  const time = game.globals.frame_counter % 12
  const pulse = time < 6 ? time : 12 - time
  return [0, 1, 2, 3].flatMap(ring => {
    // The first ring lies on the right and bottom edge, not around them
    const { x, y, width, height } = inset(box, -ring)
    const around = { x: x - 1, y: y - 1, width: width + 1, height: height + 1 }
    const opacity = ((15 - pulse - 3 * ring) * 16) / 255
    return outline(cream(game), around, { opacity })
  })
}
