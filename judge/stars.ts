// The other half of stars.py: plays the star map picture by picture, and shows its memory
import { readFileSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import type { Pointed } from '../game/input.ts'
import { readGameFile } from './files.ts'
import { compare, type Drawn } from './lists.ts'

interface Tick {
  milliseconds: number
  point: Pointed
  keys: [code: number, down: number][]
  draws: Drawn[]
}
type Message =
  | { parts: { address: number; file: string }[] }
  | { at: number; size: number }
  | { call: [name: string, ...given: number[]] }
  | { set: [address: number, value: number] }
  | Tick

/** `interface_state_3` */
const RUNS = 3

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

/** Returns what our lists have in another way than the original. */
function play({ milliseconds, point, keys, draws }: Tick): string[] {
  // A tick begins with its length
  game.milliseconds = milliseconds - game.tickLength
  game.point(point)
  game.tick({
    controls() {
      for (const [code, down] of keys)
        if (code >= 0xf0) game.mouse(code, down > 0)
        else game.key(code, down > 0)
    },
  })
  if (game.globals.interface_state_3 !== RUNS) return []
  return [...compare(game, draws, point.screen)]
    .filter(({ name }) => name.startsWith('starMap'))
    .flatMap(({ name, found }) => found.map(line => `${name} ${line}`))
}

for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line) as Message
  let found: string[] = []
  if ('at' in message) {
    answer(game.rules.bytes.subarray(message.at, message.at + message.size))
    continue
  }
  if ('parts' in message)
    game.restore(
      message.parts.map(({ address, file }) => ({ address, content: readFileSync(file) }))
    )
  else if ('call' in message) game.rules.call(...message.call)
  else if ('set' in message) game.rules.data.setUint32(message.set[0], message.set[1], true)
  else found = play(message)
  answer(Buffer.from(JSON.stringify(found)))
}
