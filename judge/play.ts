// The other half of browser.py: plays turns as told on stdin, and writes the state after each.
import { readdirSync, readFileSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import type { EventName } from '../game/events.ts'
import { Game } from '../game/game.ts'
import { readProgram } from '../game/built.ts'

const program = readProgram()
const files = new Map<string, string>()
const game = new Game(program, {
  readFile(path) {
    const file = files.get(path)
    return file ? readFileSync(file) : undefined
  },
})
const calls: Record<string, number> = {}
for (const [name, { outside }] of Object.entries(program.description.functions)) {
  if (outside) game.events.on(name as EventName, () => (calls[name] = (calls[name] ?? 0) + 1))
}

function answer(content: Uint8Array) {
  const length = new Uint8Array(new Uint32Array([content.length]).buffer)
  for (const part of [length, content]) {
    for (let done = 0; done < part.length;) done += writeSync(1, part, done)
  }
}

let start: { state: number; size: number } | undefined
let turns = 0
let busy = 0
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line)
  if (message === 'stop') {
    const milliseconds = busy / Math.max(turns, 1)
    answer(Buffer.from(JSON.stringify({ milliseconds, calls })))
    break
  }
  try {
    if (!start) {
      start = message as { state: number; size: number }
      game.restore(
        message.parts.map(({ address, file }: { address: number; file: string }) => ({
          address,
          content: readFileSync(file),
        }))
      )
      game.milliseconds = message.milliseconds
      if (message.mission) {
        for (const entry of readdirSync(message.game, { recursive: true, encoding: 'utf8' })) {
          files.set(entry.toLowerCase(), `${message.game}/${entry}`)
        }
        game.load(message.mission)
      }
    } else {
      if (message) {
        // Like the judge does it in the original: straight into the player's slot
        const { data } = game.rules
        const slot = game.rules.address('temp_tribe_command_buffer')
        const [command, first, second] = message as [number, number, number]
        data.setUint32(slot + 4, first, true)
        data.setUint32(slot + 8, second, true)
        data.setUint8(slot + 12, command)
      }
      const before = performance.now()
      game.turn()
      busy += performance.now() - before
      turns++
    }
    answer(game.rules.bytes.subarray(start.state, start.state + start.size))
  } catch (error) {
    answer(Buffer.from(String((error as Error).stack)))
  }
}
