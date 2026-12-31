// The other half of stars.py: plays the star map picture by picture, and shows its memory
import { readFileSync, writeSync } from 'node:fs'
import { memoryOf } from './memory.ts'
import { createInterface } from 'node:readline'
import { underStarMap } from '../../app/interface/star-map/star-map.ts'
import { screenOf } from '../../app/screen.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game, type Pointed } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import { RUNS } from '../../bridge/situation.ts'
import { readGameFile } from '../files.ts'
import { compare, type Drawn } from './lists.ts'

interface Tick {
  milliseconds: number
  pointer: { x: number; y: number }
  keys: [code: number, down: number][]
  draws: Drawn[]
}
type Message =
  | { parts: { address: number; file: string }[] }
  | { at: number; size: number }
  | { call: [name: string, ...given: number[]] }
  | { set: [address: number, value: number] }
  | Tick

const SCREEN = screenOf({ width: 640, height: 480, ratio: 1 })

const game = new Game(readProgram(), {
  readFile: readGameFile,
  complain: error => {
    throw error
  },
})

function answer(content: Uint8Array) {
  for (const part of [new Uint8Array(new Uint32Array([content.length]).buffer), content])
    for (let done = 0; done < part.length;) done += writeSync(1, part, done)
}

/** The original looks for the row under the pointer while it draws, so a click goes by the last picture. */
let pointed: Partial<Pointed> = {}

/** Returns what our lists have in another way than the original. */
function play({ milliseconds, pointer, keys, draws }: Tick): string[] {
  // A tick begins with its length
  game.milliseconds = milliseconds - game.tickLength
  game.point({ ...pointed, screen: pointer })
  game.tick({
    controls() {
      for (const [code, down] of keys)
        if (code >= MOUSE.left) game.mouse(code, down > 0)
        else game.key(code, down > 0)
    },
  })
  if (game.globals.interface_state_3 !== RUNS) return []
  pointed = underStarMap(game, SCREEN, pointer.x, pointer.y)
  game.point({ ...pointed, screen: pointer })
  return [...compare(game, draws, pointer)]
    .filter(({ name }) => name.startsWith('starMap'))
    .flatMap(({ name, found }) => found.map(line => `${name} ${line}`))
}

for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line) as Message
  let found: string[] = []
  if ('at' in message) {
    answer(memoryOf(game).subarray(message.at, message.at + message.size))
    continue
  }
  if ('parts' in message)
    game.restore(
      message.parts.map(({ address, file }) => ({ address, content: readFileSync(file) }))
    )
  else if ('call' in message) game.engine.call(...message.call)
  else if ('set' in message) game.engine.data.setUint32(message.set[0], message.set[1], true)
  else found = play(message)
  answer(Buffer.from(JSON.stringify(found)))
}
