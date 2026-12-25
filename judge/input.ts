// The other half of input.py: does what the player does, tick by tick, and writes the memory after each
import { readFileSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import type { Pointed } from '../game/input.ts'
import { Listener } from './sound.ts'

interface Start {
  parts: { address: number; file: string }[]
  data: [number, number]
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
  /** For sound.py: the original draws its land in this tick. */
  look?: boolean
}

const game = new Game(readProgram(), {
  complain: error => {
    throw error
  },
})

function answer(content: Uint8Array) {
  for (const part of [new Uint8Array(new Uint32Array([content.length]).buffer), content])
    for (let done = 0; done < part.length;) done += writeSync(1, part, done)
}

let start: Start | undefined
let now = 0
let listener: Listener | undefined
for await (const line of createInterface({ input: process.stdin })) {
  try {
    if (!start) {
      start = JSON.parse(line) as Start
      game.restore(
        start.parts.map(({ address, file }) => ({ address, content: readFileSync(file) }))
      )
      game.answers.lay_out_message_box = () => {}
      game.answers.timeGetTime = () => now
      if (start.sound) listener = new Listener(game, start.sound)
    } else {
      const { milliseconds, set, calls, point, keys, turn, look } = JSON.parse(line) as Tick
      now = milliseconds
      if (listener) listener.now = now
      for (const [address, hex] of set) game.rules.bytes.set(Buffer.from(hex, 'hex'), address)
      for (const [name, ...given] of calls) game.rules.call(name, ...given)
      listener?.step(milliseconds, look)
      game.point(point)
      game.tick({
        turn,
        controls() {
          for (const [code, down] of keys)
            if (code >= 0xf0) game.mouse(code, down > 0)
            else game.key(code, down > 0)
        },
      })
      listener?.desk.tick()
    }
    answer(listener ? Buffer.from(listener.answer()) : game.rules.bytes.subarray(...start.data))
  } catch (error) {
    answer(Buffer.from(String((error as Error).stack)))
  }
}
