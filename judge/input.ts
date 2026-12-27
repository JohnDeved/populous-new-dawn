// The other half of input.py: does what the player does, tick by tick, and writes the memory after each
import { readFileSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createFiles } from '../app/files/files.ts'
import { readPack, readProgram } from '../game/built.ts'
import { Game, MENUS, PLAYING } from '../game/game.ts'
import type { Pointed } from '../game/input.ts'
import { readGameFile } from './files.ts'
import { createHands } from './hands.ts'
import type { Drawn } from './lists.ts'
import type { Watch } from './sequence.ts'
import { Listener } from './sound.ts'

interface Start {
  /** Without them our program starts itself, from the game's files, and goes to the main menu. */
  parts?: { address: number; file: string }[]
  data: [number, number]
  page?: 'new' | 'original'
  /** The game's folder, for sound.py. */
  sound?: string
}
interface Tick {
  milliseconds: number
  /** Memory that both games get before the tick, such as the places of the buttons of a box. */
  set: [address: number, hex: string][]
  calls: [name: string, ...given: number[]][]
  point: Pointed
  keys: [code: number, down: number][]
  turn: boolean
  /** From sequence.py: what the original drew in this tick. Then a second answer says what we miss. */
  draws?: Drawn[]
  /** For sound.py: the original draws its land in this tick. */
  look?: boolean
}

/** Bits of `level_flags` and `level_flags_2`. */
const [GOOD_SOUND, FINE_LAND] = [0x4000000, 0x80000000]

/** For demo.py. The original draws these with the land, which it leaves out, or as a pointer of Windows. */
const ON_SCREEN = /^(?!pointer$|infoPanels|brackets)/

const files = createFiles(async name => new Response(readPack(name)))
const game = new Game(readProgram(), {
  readFile: path => files.read(path) ?? readGameFile(path),
  complain: error => {
    throw error
  },
})

function answer(content: Uint8Array) {
  for (const part of [new Uint8Array(new Uint32Array([content.length]).buffer), content])
    for (let done = 0; done < part.length;) done += writeSync(1, part, done)
}

function play(turn: boolean, point: Tick['point'], keys: Tick['keys']) {
  game.point(point)
  game.tick({
    turn,
    controls() {
      for (const [code, down] of keys)
        if (code >= 0xf0) game.mouse(code, down > 0)
        else game.key(code, down > 0)
    },
  })
}
// The original of this judge does not draw its land, so it makes no splashes
game.mod().hook('draw_land', { replace: () => 0 })

let start: Start | undefined
let hands: ReturnType<typeof createHands> | undefined
let now = 0
let watch: Watch | undefined
let listener: Listener | undefined
for await (const line of createInterface({ input: process.stdin })) {
  try {
    if (!start) {
      start = JSON.parse(line) as Start
      if (start.parts) {
        const image = start.parts.map(({ address, file }) => ({
          address,
          content: readFileSync(file),
        }))
        game.restore(image)
      } else {
        await files.load('core')
        game.boot()
        game.rules.call('set_interface_state', MENUS, MENUS, 1, 0)
        game.globals.startup_page_seen = 1
        // What the page adds, see app/sound/sound.ts and app/options.ts
        game.globals.level_flags |= GOOD_SOUND
        game.globals.level_flags_2 |= FINE_LAND
        game.tick()
      }
      game.answers.lay_out_message_box = () => {}
      game.answers.timeGetTime = () => now
      if (start.page) hands = createHands(game, start.page)
      if (start.sound) listener = new Listener(game, start.sound)
    } else {
      const { milliseconds, set, calls, point, keys, turn, draws, look } = JSON.parse(line) as Tick
      now = milliseconds
      if (listener) listener.now = now
      for (const [address, hex] of set) game.rules.bytes.set(Buffer.from(hex, 'hex'), address)
      for (const [name, ...given] of calls)
        if (name === 'write') game.rules.data.setUint16(given[0]!, given[1]!, true)
        else game.rules.call(name, ...given)
      if (draws) {
        watch ??= new (await import('./sequence.ts')).Watch(
          game,
          start.parts ? undefined : ON_SCREEN
        )
        watch.found = []
        watch.wanted = { draws, pointer: point.screen }
      }
      listener?.step(milliseconds, look)
      // As app/flow.ts does it. The original needs a picture of its own to leave
      const inMission = game.globals.interface_state === PLAYING
      if (inMission && game.begins) game.open()
      if (inMission && game.left) {
        game.leave()
        game.globals.frame_counter++
      } else if (hands) hands.tick(turn, point, keys)
      else play(turn, point, keys)
      listener?.tick()
    }
    answer(listener ? Buffer.from(listener.answer()) : game.rules.bytes.subarray(...start.data))
    if (watch) answer(Buffer.from(JSON.stringify(watch.found)))
  } catch (error) {
    answer(Buffer.from(String((error as Error).stack)))
  }
}
