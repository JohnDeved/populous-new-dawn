/**
 * Compares what our interface shows with what the original drew, in the same memory.
 *
 *     node judge/lists.ts                 all scenes in .tools/reference
 *     node judge/lists.ts box 'panel*'    these scenes
 *     node judge/lists.ts box --all       also the scenes and elements that agree
 *
 * judge/picture.py makes the scenes: `--all .tools/reference`. An element names the functions
 * of the original it stands for (app/interface/layouts.ts). Everything they drew must be in
 * our list and nothing else. The order counts only where two things of one element overlap.
 */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Box, Item } from '../app/interface/items.ts'
import { allLayouts } from '../app/interface/layouts.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { screenOf } from '../app/screen.ts'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { readGameFile } from './files.ts'
import { scenesIn } from './scenes.ts'

export type Drawn = Item & { by: string; layer?: string; texture?: string }
export type Pointer = { x: number; y: number } | null

/** REFERENCE names another folder with scenes. */
const FOLDER = process.env.REFERENCE ?? '.tools/reference'
/** Only one of the two lists has these. They follow from the rest or say how, not what. */
const NOTES = new Set(['by', 'layer', 'count', 'box', 'texture', 'glide', 'at'])
/** What the original's list leaves out. */
const USUAL: Record<string, unknown> = { colour: '#ffffff', opacity: 1, turn: 0, glow: '#000000' }
/** Places of triangles have fractions. Half of an 1/16 pixel is no difference. */
const CLOSE = 1 / 32
/** Models have places in 1/256. So none of them lies in the middle, to be rounded either way. */
const ASIDE = 1 / 512

const program = readProgram()
readPicturesFrom(readGameFile)
const layouts = allLayouts((error, name) => console.error(name, error))

const describe = (item: object) => {
  const kept = Object.entries(item)
    .filter(([key, value]) => !NOTES.has(key) && value !== undefined && value !== USUAL[key])
    .filter(([key, value]) => !(key === 'blend' && value === 'on'))
    .map(([key, value]) => [key, key === 'opacity' ? Math.round(value * 255) : value])
    // Not the places on a texture
    .map(([key, value]) => [
      key,
      key === 'points' ? value.map((at: number[]) => at.slice(0, 2)) : value,
    ])
  if ('kind' in item && item.kind === 'text') {
    // Size of a text follows from its letters
    return JSON.stringify(kept.filter(([key]) => key !== 'width' && key !== 'height').toSorted())
  }
  return JSON.stringify(kept.toSorted(), (_, value) =>
    typeof value === 'number' ? Math.round((value + ASIDE) / CLOSE) * CLOSE : value
  )
}
const SCREEN = { x: 0, y: 0, width: 640, height: 480 }
/** What lies outside of the screen, bars of no length, and the same solid thing painted twice, cannot be seen. */
const visible = (item: Item, i: number, all: Item[]) => {
  // The original copies the wall behind the menus without a drawing function
  if (item.kind === 'sprite' && item.file.startsWith('febackg')) return false
  if (i && !('opacity' in item) && describe(item) === describe(all[i - 1]!)) return false
  if (typeof item.at !== 'object' && !overlap(item, SCREEN)) return false
  if (item.kind !== 'triangles') return item.kind === 'text' || item.width * item.height !== 0
  return !item.points || new Set(item.points.map(([x]) => x)).size > 1
}
/** What hangs at the pointer, counted from the corner of the screen like the original's. */
const fromCorner = (item: Item, pointer: { x: number; y: number } | null) =>
  item.at === 'pointer' && pointer && 'x' in item
    ? { ...item, x: item.x + pointer.x, y: item.y + pointer.y }
    : item
const place = (item: Item | Box) =>
  'x' in item ? [item.x, item.y, item.width, item.height] : undefined
const overlap = (a: Item, b: Item | Box) => {
  const [one, two] = [place(a), place(b)]
  if (!one || !two) return true
  const apart = (i: 0 | 1) => one[i]! + one[i + 2]! <= two[i]! || two[i]! + two[i + 2]! <= one[i]!
  return !apart(0) && !apart(1)
}

/** Lines that say what is wrong, none if the lists agree. */
function differences(theirs: Drawn[], ours: Item[]): string[] {
  const found: string[] = []
  const left = ours.map((item, i) => ({ item, i, text: describe(item) }))
  const matched: { item: Item; i: number }[] = []
  for (const item of theirs) {
    const text = describe(item)
    const at = left.findIndex(other => other.text === text)
    if (at < 0) found.push(`- ${text}  (${item.by})`)
    else matched.push(left.splice(at, 1)[0]!)
  }
  found.push(...left.map(({ text }) => `+ ${text}`))
  for (let i = 1; i < matched.length; i++) {
    for (let j = 0; j < i; j++) {
      const [a, b] = [matched[j]!, matched[i]!]
      if (a.i > b.i && overlap(a.item, b.item)) {
        found.push(`order: ${describe(b.item)} belongs over ${describe(a.item)}`)
      }
    }
  }
  return found
}

/** By address, so a scene stays good when a function gets another name. */
const { functions, others } = program.description
const addressOf = (name: string) =>
  functions[name]?.address ?? others[name] ?? (Number(`0x${name}`) || name)
const elements = new Map([...layouts.stands].map(([by, name]) => [addressOf(by), name]))
const elementOf = ({ by }: Drawn) => elements.get(addressOf(by))

/** Compares every element. `theirs` is all that the original drew. */
export function* compare(game: Game, all: Drawn[], pointer: Pointer) {
  const theirs = all.filter(({ layer }) => layer !== 'world').filter(visible)
  const screen = screenOf({ width: 640, height: 480, ratio: 1 })
  for (const name of layouts.names()) {
    const wanted = theirs.filter(item => elementOf(item) === name)
    const ours = layouts.get(name)!(game, screen).map(item => fromCorner(item, pointer))
    const found = differences(wanted, ours.filter(visible))
    yield { name, count: wanted.length, found }
  }
}

function main() {
  const named = process.argv.slice(2).filter(name => !name.startsWith('--'))
  const showAll = process.argv.includes('--all')
  let [good, bad] = [0, 0]
  const seen = new Set<string>()
  for (const scene of scenesIn(FOLDER, '.memory', named)) {
    const list = JSON.parse(readFileSync(`${FOLDER}/${scene}.json`, 'utf8')) as {
      size: [number, number]
      pointer: Pointer
      draws: Drawn[]
    }
    for (const item of list.draws) if (item.layer !== 'world' && !elementOf(item)) seen.add(item.by)
    if (list.size[0] !== 640) continue // The original lays larger screens out differently, we do not
    const game = new Game(program)
    game.restore(readImage(gunzipSync(readFileSync(`${FOLDER}/${scene}.memory`))).image)
    // The original moves these while it draws them, so after the memory was written
    if (game.globals.interface_state === IN_MISSION) game.rules.call('step_reward_flights', 0)
    for (const { name, count, found } of compare(game, list.draws, list.pointer)) {
      if (found.length) bad++
      else if (count) good++
      if (found.length)
        console.log(`${scene}: ${name} differs\n  ${found.slice(0, 12).join('\n  ')}`)
      else if (showAll && count) console.log(`${scene}: ${name}, ${count} items agree`)
    }
  }
  console.log(`${good} elements agree, ${bad} differ`)
  if (seen.size) console.log(`Nobody draws yet: ${[...seen].toSorted().join(' ')}`)
  process.exitCode = bad ? 1 : 0
}
/** `interface_state` */
const IN_MISSION = 2

if (import.meta.main) main()
