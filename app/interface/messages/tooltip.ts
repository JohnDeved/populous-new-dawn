/** The tooltip: what is under the pointer, or for a while a note at a place of the map. */
import type { Game } from '../../../game/game.ts'
import type { Layout } from '../../parts.ts'
import { WIDTH } from '../../screen.ts'
import { lineHeight, SMALL, widthOf, wrap } from '../fonts.ts'
import { above, area, type Box, frame, type Item, type Spot, text } from '../items.ts'
import { kept } from '../kept.ts'
import { colour, frameRow, TOOLTIP } from '../looks.ts'
import { wordsAt } from './words.ts'

/** Bit of `level_flags`: the option of one line that runs through. */
const ONE_LINE = 0x40000
/** Bit of `level_flags_1` */
const STATISTICS_OPEN = 0x20
/** Window of the encyclopaedia. */
const ENCYCLOPAEDIA = 2
const BACKGROUND = 0x98
/** Letters that the original's buffer holds for a line. */
const ROOM = 128
/** The frame lies around the text, with one unit less at the right and the bottom. */
const EDGE = 4

const cut = Math.trunc

/** The text in the game, if the tooltip shows now. */
function shownText(game: Game): string {
  const { globals, rules } = game
  if (!globals.tooltip_shown || !globals.tooltips_on) return ''
  if (globals.level_flags_1 & STATISTICS_OPEN) return ''
  if (rules.call('window_is_open', ENCYCLOPAEDIA)) return ''
  return wordsAt(game, globals.tooltip_text)
}

export const tooltip: Layout = game => {
  const words = shownText(game)
  const place = words && placeOf(game)
  if (!place) return []
  const { globals } = game
  const oneLine = Boolean(globals.level_flags & ONE_LINE)
  const { width, lines } = oneLine ? running(game, words) : wrapped(words)
  const high = lineHeight(SMALL)
  const height = lines.length * high
  const { at, below } = place
  const x = at === 'pointer' ? 8 - cut(width / 2) : 0
  const look = { at, keep: { x, y: below, width, height } }
  const around: Box = {
    x: x - EDGE,
    y: below - EDGE,
    width: width + 2 * EDGE - 1,
    height: height + 2 * EDGE - 1,
  }
  return [
    area(colour(game, globals.tooltip_warns ? 'red' : BACKGROUND), around, look),
    frame(frameRow(game, TOOLTIP), around, look),
    ...lines.map((line, i): Item => text(SMALL, line.words, x + line.x, below + i * high, look)),
  ]
}

interface Lines {
  width: number
  lines: { words: string; x: number }[]
}

/** Of 13 widths the one that leaves the least space at the ends of the lines. */
const wrapped = kept((words: string): Lines => {
  const all = widthOf(SMALL, words)
  const least = WIDTH >> 3
  const first = Math.max(Math.min(all >> 1, cut((2 * WIDTH) / 5) - 10) - 60, least)
  let best = { width: 0, rest: Infinity }
  for (let width = first; width <= first + 120; width += 10) {
    let rest = 0
    for (const line of wrap(SMALL, words, width, ROOM)) {
      const free = width - widthOf(SMALL, line)
      rest += free < 0 ? 100 : free
    }
    if (rest < best.rest) best = { width, rest }
  }
  const { width } = best
  const lines = wrap(SMALL, words, width, ROOM)
  return {
    width,
    lines: lines.map(line => ({ words: line, x: (width - widthOf(SMALL, line)) >> 1 })),
  }
})

// One line that runs --------------------------------------------------------------------------

/** What stands before the colon counts, the rest runs through. Short titles get spaces around. */
function titled(words: string): { words: string; title: string } {
  const end = words.indexOf(':')
  const title = end < 0 ? words : words.slice(0, end)
  const missing = Math.max(0, 7 - title.length)
  const wide = ' '.repeat(missing >> 1) + title + ' '.repeat(missing - (missing >> 1))
  return { words: wide + words.slice(title.length), title: wide }
}

function running(game: Game, original: string): Lines {
  const { words, title } = titled(original)
  const width = widthOf(SMALL, title)
  let { x } = nextStep(game, words, width)
  // The original leaves out letters outside. One that begins inside is whole
  let shown = ''
  for (let right = x, i = 0; i < words.length && right < width; i++) {
    right += widthOf(SMALL, words[i]!)
    if (right < 0) x = right
    else shown += words[i]!
  }
  return { width, lines: [{ words: shown, x }] }
}

/** `frame_counter` of the last step, not named in names.json. */
const LAST_STEP = 0x684200
/** Way of a step, 12 times in a second. */
const [STEP, STEPS_PER_SECOND] = [5, 12]

/** Where the line is in this picture, how long it still waits, and when it made its last step. */
function nextStep(game: Game, words: string, width: number) {
  const { globals, rules } = game
  const { frame_counter: now, frames_last_second: rate, tooltip_scroll: x } = globals
  const same = { x, wait: globals.tooltip_scroll_wait, last: rules.data.getInt32(LAST_STEP, true) }
  const all = widthOf(SMALL, words)
  if (all <= width) return same
  if (same.wait > 0)
    return same.wait === 1 ? { x: 0, wait: 0, last: now } : { ...same, wait: same.wait - 1 }
  // Gone at the left, it comes in again at the right
  if (x <= -all) return { ...same, x: width }
  const due = cut((rate * 256) / STEPS_PER_SECOND) < (now - same.last) * 256
  return due ? { ...same, x: x - STEP, last: now } : same
}

/** Once per tick, after the tooltip has been laid out. */
export function runTooltip(game: Game): void {
  const { globals, rules } = game
  const original = shownText(game)
  if (!original) return
  if (!(globals.level_flags & ONE_LINE)) {
    globals.tooltip_scroll = 0
    return
  }
  const { words, title } = titled(original)
  const { x, wait, last } = nextStep(game, words, widthOf(SMALL, title))
  globals.tooltip_scroll = x
  globals.tooltip_scroll_wait = wait
  rules.data.setInt32(LAST_STEP, last, true)
}

// Place ---------------------------------------------------------------------------------------

/** `fixed_tooltip_flags`: at an object, or on the ground of a cell. */
const [AT_OBJECT, AT_CELL] = [4, 8]
const PERSON = 1
/** So far above the ground under a person, or another object. */
const [ABOVE_PERSON, ABOVE_THING] = [0x80, 0x200]
/** So far from the object towards the camera. */
const CLOSER = 0x80

/** At the pointer, or at a point of the map. Nothing if the object is gone. */
function placeOf(game: Game): { at: 'pointer' | Spot; below: number } | undefined {
  const { fixed_tooltip_flags: flags, fixed_tooltip_place: place } = game.globals
  if (!(flags & (AT_OBJECT | AT_CELL))) return { at: 'pointer', below: 20 }
  const object = flags & AT_OBJECT ? game.object(place) : undefined
  if (flags & AT_OBJECT && (!object?.class || object.flags2 & 1)) return undefined
  const spot = object
    ? above(object)
    : { name: 'cell', x: ((place & 0xfe) + 1) << 8, y: ((place >> 8) | 1) << 8, height: 0 }
  const angle = ((game.player.camera_angle + 0x200) * Math.PI) / 1024
  const x = (spot.x + Math.round(CLOSER * Math.sin(angle))) & 0xffff
  const y = (spot.y + Math.round(CLOSER * Math.cos(angle))) & 0xffff
  const ground = game.rules.call('calc_point_height', x, y)
  const height = ground + (!object ? 0 : object.class === PERSON ? ABOVE_PERSON : ABOVE_THING)
  return { at: { ...spot, x, y, height }, below: 0 }
}
