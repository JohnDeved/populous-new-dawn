/** The buttons of the three tabs: spells, buildings and followers. */
import type { Game } from '../../../bridge/game.ts'
import { LAND_SHAPING } from '../../../bridge/situation.ts'
import { type Box, centred, GLASS, HFX, type Item, sprite } from '../items.ts'
import { keptFor } from '../kept.ts'
import { BUILDING_BUTTON, BUTTON, cream, frameRow, GIFT_BUTTON, SMALL_BUTTON } from '../looks.ts'
import { pictureOf } from '../pictures.ts'
import { type Button, boxOf, toX, toY } from './buttons.ts'
import { charge } from './charge.ts'
import {
  buttonFrame,
  type ButtonLayout,
  counter,
  countsNearby,
  FOLLOWERS,
  followers,
  iconOf,
  isHeld,
  type Look,
  meter,
  type Part,
  rowFor,
  rowOf,
  windowOf,
} from './parts.ts'

/** `button.state` */
const [SINGLE_USE, REWARD] = [3, 4]

// Spells -------------------------------------------------------------------------------------

const UNKNOWN_SPELL = 1056
/** Pictures of shots: a gift, an own one, and room for one. The next picture is for held buttons. */
const [GIFT, SHOT, ROOM, ROOM_HELD, ROOM_IN_GIFT] = [65, 54, 55, 68, 66]
/** First place and distance of the shots, for so many of them. */
const SHOTS = [
  [12, 0],
  [7, 10],
  [7, 5],
  [5, 5],
  [3, 5],
] as const

const spell: ButtonLayout = (button, game) => {
  if (!button.picture) return [buttonFrame(game, button, BUTTON)]
  const number = game.engine.call('spell_order', button.key)
  return drawSpell(game, button, number, boxOf(game, button))
}

/** Frame, shots, icon and charge. The encyclopaedia shows spells like this too. */
export function drawSpell(game: Game, button: Look, number: number, box: Box): Item[] {
  const { engine, state } = game
  const type = rowOf(game, game.globals.spell_table, 'spell_type', number)
  const profile = rowOf(game, state.profiles, 'tribe_profile', game.globals.player_tribe)
  const shaping = state.game_flags & LAND_SHAPING
  const known = profile.spells & (1 << number)
  // A few shots of a spell that the tribe does not know
  const gift = !shaping && !known && button.state !== REWARD && button.key !== 0
  const pictures = frameRow(game, rowFor(button, gift ? GIFT_BUTTON : BUTTON))
  const enabled = Boolean(button.enabled)
  if (button.state === REWARD)
    return [windowOf(box, pictures, enabled), centred(UNKNOWN_SPELL, box, { opacity: GLASS })]

  const held = isHeld(button)
  const stock = engine.bytes[profile.spell_stock + number]!
  const spent = Number(game.waitingCast === number && number !== 0)
  const [shots, gifts] = [Math.max(stock & 15, spent) - spent, Math.max(stock >> 4, spent) - spent]
  const most = shaping ? type.shaping_max_stock : type.max_stock
  const empty = gift ? ROOM_IN_GIFT + Number(held) : held ? ROOM_HELD : ROOM
  const waits = number !== 0 && !(profile.paused_spells & (1 << (number - 1)))
  const off = !button.enabled || (!held && !waits && !shots)
  const icon = off ? type.icon_inactive : held ? type.icon_pressed : type.icon
  const still = shotsAndIcon(
    box,
    windowOf(box, pictures, enabled),
    icon,
    empty,
    most,
    shots,
    shaping ? most : gifts
  )
  if (engine.call('spell_can_charge', number) & 0xff && known && waits && !shaping && !held) {
    const bar = chargeBox(box)
    const mana = engine.data.getInt32(game.player.spell_progress + 4 * number, true)
    const spark = (end: number) => (shots < most ? sparkle(game, bar, button.key, end) : [])
    return [...still, meter(game, bar), ...charge(game, bar, type.cost, mana, spark)]
  }
  return still
}

/** The frame of a spell, `most` places for shots, of which some hold gifts, and the icon. */
const shotsAndIcon = keptFor(
  (
    box: Box,
    window: Item,
    icon: number,
    empty: number,
    most: number,
    shots: number,
    gifts: number
  ): Item[] => {
    const items = [window]
    const top = box.y + (box.height >> 4)
    const [first, step] = SHOTS[most - 1] ?? [0, 0]
    for (let i = 0; i < most; i++) {
      const picture = i >= shots ? empty : i < gifts ? GIFT : SHOT
      items.push(sprite(picture, box.x + first + i * step, top))
    }
    // In the middle between shots and bar
    const under = top + pictureOf(HFX, ROOM).height
    items.push(centred(icon, { ...box, y: under, height: chargeBox(box).y - under }))
    return items
  }
)

/** Place of the bar at the bottom of a button. */
function chargeBox({ x, y, width, height }: Box): Box {
  const side = (width >> 4) + 1
  const high = Math.min(8, Math.max(4, height >> 3))
  return {
    x: x + side,
    y: y + height - (height >> 4) - 2 - high,
    width: width - 2 * side - 1,
    height: high,
  }
}

const FIRST_SPARKLE = 1300

/** Now and then a sparkle at the end of the bar while mana flows in. */
function sparkle(game: Game, bar: Box, key: number, end: number): Item[] {
  const { player, globals } = game
  // Any random number will do, but the same one until the next tick
  const random = Math.imul(globals.frame_counter * 32 + key, 0x9e3779b1) >>> 24
  if (!player.mana_pending || player.mana_release_delay || random & 7) return []
  const picture = sprite(FIRST_SPARKLE + (random >> 6), 0, 0)
  const lift = Math.trunc((picture.height * 176) / 256)
  return [
    {
      ...picture,
      x: end - (picture.width >> 1),
      y: bar.y + (bar.height >> 1) - lift,
      blend: 'table',
      colour: cream(game),
    },
  ]
}

// Buildings ----------------------------------------------------------------------------------

const UNKNOWN_BUILDING = 1055
const [DISABLED, PRESSED] = [9, 18]
/** Blinks on a building that can be built once. */
const ONCE = 350

const building: ButtonLayout = (button, game) => {
  const box = boxOf(game, button)
  const items = [buttonFrame(game, button, BUILDING_BUTTON)]
  if (button.tooltip_when_enabled && button.picture) {
    const change = !button.enabled ? DISABLED : isHeld(button) ? PRESSED : 0
    items.push(iconOf(box, button.picture + change))
  }
  if (button.state === REWARD) items.push(centred(UNKNOWN_BUILDING, box))
  if (button.state === SINGLE_USE && game.globals.frame_counter & 2) {
    // The original moves it by half its size, but in 1/65536 of the screen: at most one pixel
    const { width, height } = pictureOf(HFX, ONCE)
    const { data } = game.engine
    const x = toX(data.getInt32(button.draw_place, true) + (width >> 1))
    items.push(sprite(ONCE, x, toY(data.getInt32(button.draw_place + 4, true) + (height >> 1))))
  }
  return items
}

// Followers ----------------------------------------------------------------------------------

/** Pictures of one class, one for each task: selected, idle, housed, busy. */
const TASKS = 1083
/** Without a picture in the table: the people in boats and in balloons. */
const PASSENGERS = [655, 1088]
/** Counters of a class: one for each task, the first is not used. */
const COUNTERS = 6

const field = (game: Game, button: Button, picture: number, count: number) => [
  buttonFrame(game, button, SMALL_BUTTON),
  ...followers(boxOf(game, button), picture, count, countsNearby(game)),
]

const taskTable = (game: Game) =>
  countsNearby(game)
    ? game.player.near_camera_by_model_and_task
    : game.player.people_by_model_and_task

/** People of all classes with one task. */
const allClasses: ButtonLayout = (button, game) => {
  if (!button.enabled || !button.picture) return [buttonFrame(game, button, SMALL_BUTTON)]
  const task = button.key + 1
  const table = taskTable(game)
  const count = FOLLOWERS.reduce(
    (sum, model) => sum + counter(game, table, model * COUNTERS + task),
    0
  )
  return field(game, button, button.picture + Number(isHeld(button)), count)
}

/** People of one class with one task. The key of the button holds both. */
const oneTask: ButtonLayout = (button, game) => {
  const [model, task] = [Math.trunc(button.key / 5), (button.key % 5) + 1]
  return field(game, button, TASKS + task, counter(game, taskTable(game), model * COUNTERS + task))
}

/** Boats or balloons that carry one class. */
const passengers: ButtonLayout = (button, game) => {
  const { player } = game
  const near = countsNearby(game)
  const inBalloons = button.key >= 8
  const table = inBalloons
    ? near
      ? player.balloons_near_camera
      : player.balloons_by_passenger
    : near
      ? player.boats_near_camera
      : player.boats_by_passenger
  const picture = button.picture
    ? button.picture + Number(isHeld(button))
    : PASSENGERS[Number(inBalloons)]!
  return field(game, button, picture, counter(game, table, button.key & 7))
}

export const tabParts: Record<string, Part> = {
  'panel.spells': { draw_spell_button: spell },
  'panel.buildings': { draw_building_button: building },
  'panel.people': {
    draw_task_total_button: allClasses,
    draw_task_button: oneTask,
    draw_passenger_button: passengers,
  },
}
