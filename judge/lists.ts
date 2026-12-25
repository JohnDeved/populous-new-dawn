/**
 * Compares what our interface shows with what the original drew, in the same memory.
 *
 *     node judge/lists.ts                 all scenes in .tools/reference
 *     node judge/lists.ts box panel       scenes whose name starts so
 *     node judge/lists.ts box --all       also the scenes and elements that agree
 *
 * judge/picture.py makes the scenes: `--all .tools/reference`. An element names the functions
 * of the original it stands for (app/interface/layouts.ts). Everything they drew must be in
 * our list and nothing else. The order counts only where two things of one element overlap.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Item } from '../app/interface/items.ts'
import { allLayouts } from '../app/interface/layouts.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { screenOf } from '../app/screen.ts'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { readGameFile } from './files.ts'

type Drawn = Item & { by: string; layer?: string }

/** REFERENCE names another folder with scenes. */
const FOLDER = process.env.REFERENCE ?? '.tools/reference'
/** Only one of the two lists has these. They follow from the rest or say how, not what. */
const NOTES = new Set(['by', 'layer', 'count', 'box', 'texture', 'glide', 'at'])
/** What the original's list leaves out. */
const USUAL: Record<string, unknown> = { colour: '#ffffff', opacity: 1 }
/** Places of triangles have fractions. Half of an 1/16 pixel is no difference. */
const CLOSE = 1 / 32

const named = process.argv.slice(2).filter(name => !name.startsWith('--'))
const showAll = process.argv.includes('--all')
const program = readProgram()
readPicturesFrom(readGameFile)
const layouts = allLayouts((error, name) => console.error(name, error))

const describe = (item: object) => {
  const kept = Object.entries(item)
    .filter(([key, value]) => !NOTES.has(key) && value !== undefined && value !== USUAL[key])
    .filter(([key, value]) => !(key === 'blend' && value === 'on'))
    .map(([key, value]) => [key, key === 'opacity' ? Math.round(value * 255) : value])
    // The places on a texture that is not there
    .map(([key, value]) => [
      key,
      key === 'points' ? value.map((at: number[]) => at.slice(0, 2)) : value,
    ])
  if ('kind' in item && item.kind === 'text') {
    // Size of a text follows from its letters
    return JSON.stringify(kept.filter(([key]) => key !== 'width' && key !== 'height').toSorted())
  }
  return JSON.stringify(kept.toSorted(), (_, value) =>
    typeof value === 'number' ? Math.round(value / CLOSE) * CLOSE : value
  )
}
/** Bars of no length, and the same solid thing painted twice, cannot be seen. */
const visible = (item: Item, i: number, all: Item[]) => {
  // The original copies the wall behind the menus without a drawing function
  if (item.kind === 'sprite' && item.file.startsWith('febackg')) return false
  if (i && !('opacity' in item) && describe(item) === describe(all[i - 1]!)) return false
  if (item.kind !== 'triangles') return item.kind === 'text' || item.width * item.height !== 0
  return !item.points || new Set(item.points.map(([x]) => x)).size > 1
}
/** What hangs at the pointer, counted from the corner of the screen like the original's. */
const fromCorner = (item: Item, pointer: { x: number; y: number } | null) =>
  item.at === 'pointer' && pointer && 'x' in item
    ? { ...item, x: item.x + pointer.x, y: item.y + pointer.y }
    : item
const place = (item: Item) => ('x' in item ? [item.x, item.y, item.width, item.height] : undefined)
const overlap = (a: Item, b: Item) => {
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

let [good, bad] = [0, 0]
const covered = new Set<string>()
const seen = new Set<string>()
for (const file of readdirSync(FOLDER).toSorted()) {
  const scene = file.slice(0, -'.memory'.length)
  if (!file.endsWith('.memory')) continue
  if (named.length && !named.some(name => scene.startsWith(name))) continue
  const list = JSON.parse(readFileSync(`${FOLDER}/${scene}.json`, 'utf8')) as {
    size: [number, number]
    pointer: { x: number; y: number } | null
    draws: Drawn[]
  }
  const theirs = list.draws.filter(({ layer }) => layer !== 'world').filter(visible)
  for (const { by } of theirs) (layouts.stands.has(by) ? covered : seen).add(by)
  const game = new Game(program)
  game.restore(readImage(gunzipSync(readFileSync(`${FOLDER}/${file}`))).image)
  const screen = { ...screenOf({ width: 640, height: 480, ratio: 1 }) }
  if (list.size[0] !== 640) continue // The original lays larger screens out differently, we do not
  for (const name of layouts.names()) {
    const wanted = theirs.filter(({ by }) => layouts.stands.get(by) === name)
    const ours = layouts.get(name)!(game, screen).filter(visible)
    const found = differences(
      wanted,
      ours.map(item => fromCorner(item, list.pointer))
    )
    if (found.length) bad++
    else if (wanted.length) good++
    if (found.length) console.log(`${scene}: ${name} differs\n  ${found.slice(0, 12).join('\n  ')}`)
    else if (showAll && wanted.length)
      console.log(`${scene}: ${name}, ${wanted.length} items agree`)
  }
}
console.log(`${good} elements agree, ${bad} differ`)
if (seen.size) console.log(`Nobody draws yet: ${[...seen].toSorted().join(' ')}`)
process.exitCode = bad ? 1 : 0
