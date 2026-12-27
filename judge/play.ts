// The other half of browser.py: plays turns as told on stdin, and writes the state after each.
import { readFileSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createFiles } from '../app/files/files.ts'
import type { EventName } from '../game/events.ts'
import { Game } from '../game/game.ts'
import { readPack, readProgram } from '../game/built.ts'

const program = readProgram()
const files = createFiles(async name => new Response(readPack(name)))
/** Saved games: what the rules write. */
const saved = new Map<string, Uint8Array>()
const game = new Game(program, {
  readFile: path => saved.get(path) ?? files.read(path),
  writeFile: (path, content) =>
    void (content ? saved.set(path, content.slice()) : saved.delete(path)),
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

/** Where the state is, and a copy of the original's memory. Without one the game starts itself. */
interface Setup {
  state: number
  size: number
  parts?: { address: number; file: string }[]
  milliseconds?: number
}
interface Start {
  mission: number
  how: 'single' | 'campaign' | 'again'
}
interface Read {
  at: number
  size: number
}
interface Write {
  at: number
  content: number[]
}
/** A function of the rules, with the packs that it needs. */
interface Call {
  call: string
  given: number[]
  packs: string[]
}
interface File {
  file: string
}
type Order = [command: number, first: number, second: number]

async function setUp({ parts, milliseconds = 0 }: Setup) {
  if (parts) {
    game.restore(parts.map(({ address, file }) => ({ address, content: readFileSync(file) })))
  } else {
    await files.load('core')
    game.boot()
  }
  game.milliseconds = milliseconds
}

let campaign = false
async function start({ mission, how }: Start) {
  if (how === 'again') {
    game.rules.call('open_pause_menu')
    return game.restart()
  }
  await files.load(`mission ${mission}`)
  if (how === 'campaign' && !campaign) game.rules.call('start_campaign')
  campaign = how === 'campaign'
  game.start(mission, how)
}

let turns = 0
let busy = 0
function play(order: Order | null) {
  if (order) {
    // Like the judge does it in the original: straight into the player's slot
    const { data } = game.rules
    const slot = game.rules.address('temp_tribe_command_buffer')
    const [command, first, second] = order
    data.setUint32(slot + 4, first, true)
    data.setUint32(slot + 8, second, true)
    data.setUint8(slot + 12, command)
  }
  const before = performance.now()
  game.turn()
  busy += performance.now() - before
  turns++
}

let setup: Setup | undefined
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line) as
    | Setup
    | Start
    | Read
    | Write
    | Call
    | File
    | Order
    | 'stop'
    | null
  if (message === 'stop') {
    answer(Buffer.from(JSON.stringify({ milliseconds: busy / Math.max(turns, 1), calls })))
    break
  }
  try {
    if (message && 'content' in message) {
      game.rules.bytes.set(message.content, message.at)
      answer(new Uint8Array())
      continue
    }
    if (message && 'at' in message && !Array.isArray(message)) {
      answer(new Uint8Array(game.rules.bytes.buffer, message.at, message.size))
      continue
    }
    if (message && 'file' in message) {
      answer(saved.get(message.file) ?? new Uint8Array())
      continue
    }
    if (message && 'call' in message) {
      await files.load(...message.packs)
      const result = game.rules.guarded(() => game.rules.call(message.call, ...message.given))
      answer(new Uint8Array(new Int32Array([result ?? 0]).buffer))
      continue
    }
    if (!setup) await setUp((setup = message as Setup))
    else if (message && 'mission' in message) await start(message)
    else play(message as Order | null)
    answer(game.rules.bytes.subarray(setup.state, setup.state + setup.size))
  } catch (error) {
    answer(Buffer.from(String((error as Error).stack)))
  }
}
