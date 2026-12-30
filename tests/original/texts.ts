// The other half of texts.py: lays out the same texts and compares with what the original drew
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { type Item, originOf } from '../../app/interface/items.ts'
import { messageBox } from '../../app/interface/messages/box.ts'
import { tooltip } from '../../app/interface/messages/tooltip.ts'
import { readPicturesFrom } from '../../app/interface/pictures.ts'
import { HEIGHT, screenOf } from '../../app/screen.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'
import { readGameFile } from '../files.ts'

interface Case {
  text: number
  /** Buttons of the message box, or none for the tooltip. */
  mode: number | null
  draws: Item[]
}

const folder = process.argv[2]!
const game = new Game(readProgram())
readPicturesFrom(readGameFile)
game.restore(readImage(gunzipSync(readFileSync(`${folder}/memory`))).image)
const screen = screenOf({ width: 640, height: 480, ratio: 1 })
const { engine, globals } = game
const pointer = {
  x: engine.data.getInt32(globals.mouse_pointer, true),
  y: engine.data.getInt32(globals.mouse_pointer + 4, true),
}

const describe = (item: Item) => {
  if (item.kind === 'triangles' || item.kind === 'model') return item.kind
  const from = item.at ? originOf(item, pointer, screen)! : { x: 0, y: 0 }
  const [x, y] = [item.x + from.x, item.y + from.y]
  const place = `${item.kind} at ${x}, ${y}`
  if (item.kind === 'text') return `${place}: ${item.text}`
  const { width, height } = item
  const look = item.kind === 'sprite' ? item.picture : 'pictures' in item ? item.pictures[0] : ''
  return `${place}, ${width} x ${height} ${look}`
}

function show({ text, mode }: Case): Item[] {
  if (mode !== null) {
    engine.call('show_message_box', mode, text)
    return messageBox(game, screen)
  }
  const words = game.text(text)
  for (let i = 0; i <= words.length; i++)
    engine.data.setUint16(globals.tooltip_text + 2 * i, words.charCodeAt(i) || 0, true)
  globals.tooltip_shown = 1
  return tooltip(game, screen)
}

let [good, bad] = [0, 0]
for (const one of JSON.parse(readFileSync(`${folder}/cases.json`, 'utf8')) as Case[]) {
  // Some pages of the encyclopaedia do not fit. The original leaves out glass and text below
  const ours = show(one)
    .filter(item => item.kind === 'window' || !('y' in item) || item.y < HEIGHT)
    .map(describe)
  const theirs = one.draws.map(describe)
  const at = theirs.findIndex((line, i) => line !== ours[i])
  if (at < 0 && theirs.length === ours.length) good++
  else {
    bad++
    const name = `text ${one.text}, ${one.mode === null ? 'tooltip' : `box ${one.mode}`}`
    console.log(`${name}\n  - ${theirs.at(at)}\n  + ${ours.at(at)}`)
  }
}
console.log(`${good} texts agree, ${bad} differ`)
process.exitCode = bad ? 1 : 0
