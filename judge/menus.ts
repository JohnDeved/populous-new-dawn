// The other half of menus.py: our menus from the start of the program, tick by tick. After each
// tick it writes the memory from the first global on
import { writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { menuUnder } from '../app/interface/menus/menus.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { screenOf } from '../app/screen.ts'
import { readPack, readProgram } from '../game/built.ts'
import { createFiles } from '../app/files/files.ts'
import type { EventName } from '../game/events.ts'
import { Game } from '../game/game.ts'
import { MENUS } from '../game/situation.ts'
import { readGameFile } from './files.ts'

interface Tick {
  milliseconds: number
  pointer: [x: number, y: number]
  keys: [code: number, down: number, typed: string][]
  /** Before the tick. `stay`: the program does not end. */
  calls: [name: string, ...given: number[]][]
}

const FIRST = 0x580000
/** Bits of `level_flags` and `level_flags_2`. */
const [GOOD_SOUND, FINE_LAND] = [0x4000000, 0x80000000]

const files = createFiles(async name => new Response(readPack(name)))
await files.load('core')
const readFile = (path: string) => files.read(path) ?? readGameFile(path)
readPicturesFrom(readFile)
const game = new Game(readProgram(), {
  readFile,
  complain: error => {
    throw error
  },
})
game.boot()
game.rules.call('set_interface_state', MENUS, MENUS, 1, 0)
// What the page adds, see app/flow.ts and app/sound/sound.ts
game.globals.level_flags |= GOOD_SOUND
game.globals.level_flags_2 |= FINE_LAND
// There are no saved games, so there is nothing to load. While the rules do not see to it themselves
const { rows } = game.list('menus', 'menu')[3]!
const load = game.view('menu_item', game.view('menu_row', rows + 2 * game.sizeOf('menu_row')).item)
const opens: string = 'list_games_to_load'
game.events.on(opens as EventName, () => void (load.flags |= 3))
const screen = screenOf({ width: 640, height: 480, ratio: 1 }, { panel: 0 })

let begun = false
let now = 0
/** The original looks what the pointer is on while it draws, so a click counts there in the next tick. */
let under: ReturnType<typeof menuUnder> = {}
game.answers.timeGetTime = () => now

function answer(content: Uint8Array) {
  for (const part of [new Uint8Array(new Uint32Array([content.length]).buffer), content])
    for (let done = 0; done < part.length;) done += writeSync(1, part, done)
}

for await (const line of createInterface({ input: process.stdin })) {
  const { milliseconds, pointer, keys, calls } = JSON.parse(line) as Tick
  now = milliseconds
  try {
    for (const [name, ...given] of calls)
      if (name === 'stay') game.globals.exit_requested = 0
      else game.rules.call(name, ...given)
    const [x, y] = pointer
    // For the original it has not moved yet
    if (!begun) [game.globals.menu_pointer_x, game.globals.menu_pointer_y] = pointer
    begun = true
    game.point({ screen: { x, y }, ...under })
    game.tick({
      controls() {
        for (const [code, down, typed] of keys)
          if (code >= 0xf0) game.mouse(code, down > 0)
          else game.key(code, down > 0, typed)
      },
    })
    under = menuUnder(game, screen, x, y)
    answer(game.rules.bytes.subarray(FIRST))
  } catch (error) {
    answer(Buffer.from(String((error as Error).stack)))
  }
}
