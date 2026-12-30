// The other half of book.py: lays out the same pages and compares with what the original drew
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { pointedInBook, stepBook } from '../../app/interface/encyclopaedia/encyclopaedia.ts'
import { readPicturesFrom } from '../../app/interface/pictures.ts'
import { PANEL, screenOf } from '../../app/screen.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'
import { readGameFile } from '../files.ts'
import { compare, type Drawn } from './lists.ts'

interface Case {
  /** Numbers by their address, before the original drew. */
  memory: Record<string, number>
  draws: Drawn[]
  /** `help_scroll_end` after it, and the links it found: in the contents and in the page. */
  end: number
  links: [number, number]
}

const folder = process.argv[2]!
const game = new Game(readProgram())
readPicturesFrom(readGameFile)
game.restore(readImage(gunzipSync(readFileSync(`${folder}/memory`))).image)
const screen = screenOf({ width: 640, height: 480, ratio: 1 })
const { engine, globals } = game
/** Drawn on the pane of the subject by functions that others also use. */
const SUBJECT = new Set(['draw_spell_button', 'draw_person_layers_class'])
const NO_LINK = 0xffffffff

let [good, bad, items] = [0, 0, 0]
const topics = new Set<number>()
for (const { memory, draws, end, links } of JSON.parse(
  readFileSync(`${folder}/cases.json`, 'utf8')
) as Case[]) {
  for (const [at, value] of Object.entries(memory)) engine.data.setUint32(Number(at), value, true)
  stepBook(game, PANEL)
  const pointer = {
    x: engine.data.getInt32(globals.mouse_pointer, true),
    y: engine.data.getInt32(globals.mouse_pointer + 4, true),
  }
  const found: string[] = []
  const { link } = pointedInBook(game, screen, pointer.x, pointer.y)
  const ours = [
    link?.contents ? link.topic : NO_LINK,
    link?.contents === false ? link.topic : NO_LINK,
  ]
  if (`${ours}` !== `${links}`) found.push(`links ${ours}, not ${links}`)
  if (globals.help_scroll_end !== end)
    found.push(`scrolls to ${globals.help_scroll_end}, not ${end}`)
  for (const one of draws) if (SUBJECT.has(one.by)) one.by = 'd3d_exec_create'
  for (const { name, count, found: wrong } of compare(game, draws, pointer)) {
    if (!name.startsWith('encyclopaedia.')) continue
    items += count
    found.push(...wrong.map(line => `${name} ${line}`))
  }
  topics.add(globals.help_topic)
  if (found.length) bad++
  else good++
  if (found.length)
    console.log(
      `topic ${globals.help_topic}, scroll ${globals.help_scroll}\n  ${found.slice(0, 6).join('\n  ')}`
    )
}
console.log(`${topics.size} topics, ${good} views agree in ${items} items, ${bad} differ`)
process.exitCode = bad ? 1 : 0
