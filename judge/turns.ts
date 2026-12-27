/**
 * How long a turn takes, and what the dearest turns do.
 *
 *     node judge/turns.ts [--mission 5,12] [--turns 600] [--seed 1,2] [--rounds 8] [--vehicles 0]
 *                         [--rules FOLDER ...] [--functions 12]
 *
 * It plays a mission with random orders several times from the same memory, so every round has the
 * same turns. Of each turn the shortest time counts: other programs can only make a turn longer.
 * Several folders with a rules.wasm and rules.json take turns in every round, so that all of them
 * have the same luck. The first is original/out/wasm/. Give a folder twice to see how far two
 * equal numbers lie apart. A difference in the state is reported too.
 *
 * With --functions it also lists the functions that take most time of their own, for all turns and
 * for the 1 % that are dearest, and the calls in the dearest turn. The compiler builds small
 * functions into others, so their time shows there. A line with few samples says little.
 *
 * The orders decide what a turn costs, so compare several missions, each with at least two seeds.
 * --vehicles adds boats and balloons, and a player who uses them.
 */
import { readFileSync } from 'node:fs'
import { Session } from 'node:inspector'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { createFiles } from '../app/files/files.ts'
import { readPack } from '../game/built.ts'
import { Game } from '../game/game.ts'
import type { FunctionName } from '../game/names.ts'
import { createPlayer, createVehicles } from './player.ts'

/** The original's globals and everything behind them. */
const DATA = 0x580000
/** So many samples a profile needs, if it takes no more rounds than this. */
const [SAMPLES, MOST_ROUNDS] = [1000, 40]
const BUILT = new URL('../original/out/wasm', import.meta.url).pathname

const { values } = parseArgs({
  options: {
    mission: { type: 'string', default: '5' },
    turns: { type: 'string', default: '600' },
    seed: { type: 'string', default: '1' },
    rounds: { type: 'string', default: '8' },
    vehicles: { type: 'string', default: '0' },
    rules: { type: 'string', multiple: true, default: [BUILT] },
    functions: { type: 'string', default: '0' },
  },
})
const [turns, rounds, vehicles, listed] = [
  values.turns,
  values.rounds,
  values.vehicles,
  values.functions,
].map(Number) as [number, number, number, number]

const files = createFiles(async name => new Response(readPack(name)))

/** A game that can be played again and again from its first turn. */
class Player {
  readonly folder: string
  private readonly seed: number
  readonly game: Game
  readonly times = new Float64Array(turns).fill(Infinity)
  played = 0
  private readonly start: Uint8Array

  constructor(folder: string, mission: number, seed: number) {
    this.folder = folder
    this.seed = seed
    const read = (name: string) => readFileSync(resolve(folder, name))
    const program = {
      module: new WebAssembly.Module(read('rules.wasm')),
      description: JSON.parse(read('rules.json').toString()),
    }
    this.game = new Game(program, { readFile: files.read })
    this.game.boot()
    this.game.start(mission, 'single')
    if (vehicles) createVehicles(this.game, vehicles, seed)
    this.start = this.game.rules.bytes.slice(DATA)
  }

  play(around: (turn: number, play: () => void) => void): void {
    const { game } = this
    game.rules.bytes.set(this.start, DATA)
    game.milliseconds = 0
    const controls = createPlayer(game, this.seed, vehicles > 0)
    for (this.played = 0; this.played < turns && !game.left; this.played++)
      around(this.played, () => game.tick({ turn: true, controls }))
  }

  time(): void {
    this.play((turn, play) => {
      const before = performance.now()
      play()
      this.times[turn] = Math.min(this.times[turn]!, performance.now() - before)
    })
  }

  /** Turns, the dearest first. */
  dearest(): number[] {
    const { times } = this
    return Array.from({ length: this.played }, (_, i) => i).toSorted(
      (a, b) => times[b]! - times[a]!
    )
  }

  describe(): string {
    const order = this.dearest()
    const at = (share: number) =>
      this.times[order[Math.floor(order.length * (1 - share))]!]!.toFixed(3)
    const mean = order.reduce((sum, turn) => sum + this.times[turn]!, 0) / order.length
    const top = order.slice(0, 4).map(turn => `${this.times[turn]!.toFixed(2)} (${turn + 1})`)
    return `mean ${mean.toFixed(3)} ms, middle ${at(0.5)}, 99 % ${at(0.99)}, dearest ${top.join(', ')}`
  }
}

/** Share of the rules' time that each function takes itself, in some of the turns. */
function profile(player: Player, wanted: (turn: number) => boolean): string {
  const session = new Session()
  session.connect()
  const shares = new Map<string, number>()
  let taken = 0
  session.post('Profiler.enable')
  session.post('Profiler.setSamplingInterval', { interval: 50 })
  const measure = (turn: number, play: () => void) => {
    if (!wanted(turn)) return play()
    session.post('Profiler.start')
    play()
    session.post('Profiler.stop', (error, answer) => {
      if (error) throw error
      const { nodes, samples = [], timeDeltas = [] } = answer.profile
      const names = new Map(nodes.map(node => [node.id, node.callFrame]))
      samples.forEach((id, i) => {
        const { functionName, url } = names.get(id)!
        if (!url.startsWith('wasm')) return
        shares.set(functionName, (shares.get(functionName) ?? 0) + timeDeltas[i]!)
        taken++
      })
    })
  }
  const isEnough = () => taken >= SAMPLES
  for (let round = 0; round < MOST_ROUNDS && !isEnough(); round++) player.play(measure)
  session.disconnect()
  const all = [...shares.values()].reduce((a, b) => a + b, 0)
  const functions = [...shares]
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, listed)
    .map(([name, time]) => `${name} ${((100 * time) / all).toFixed(1)} %`)
  return `${functions.join(', ')} (${taken} samples)`
}

/** How often each function is called in one turn. */
function calls(player: Player, wanted: number): string {
  const { game } = player
  const counts = new Map<string, number>()
  player.play((turn, play) => {
    if (turn > wanted) return
    if (turn < wanted) return play()
    const hooks = Object.entries(game.rules.description.functions)
      .filter(([, one]) => !one.outside && !one.parameters.includes('...'))
      .map(([name]) =>
        game.hooks.add(name as FunctionName, {
          before: () => void counts.set(name, (counts.get(name) ?? 0) + 1),
        })
      )
    play()
    for (const remove of hooks) remove()
  })
  return [...counts]
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 2 * listed)
    .map(([name, count]) => `${name} ${count}`)
    .join(', ')
}

const numbers = (text: string) => text.split(',').map(Number)
for (const mission of numbers(values.mission)) {
  await files.load('core', `mission ${mission}`)
  for (const seed of numbers(values.seed)) compare(mission, seed)
}

function compare(mission: number, seed: number): void {
  const players = values.rules.map(folder => new Player(folder, mission, seed))
  for (let round = 0; round < rounds; round++) for (const player of players) player.time()
  const states = players.map(({ game }) => game.rules.bytes.slice(DATA))
  for (const [i, player] of players.entries()) {
    const same = Buffer.from(states[i]!).equals(states[0]!)
    console.log(`mission ${mission} seed ${seed}, ${player.played} turns, ${player.folder}`)
    console.log(`  ${player.describe()}${same ? '' : ', ANOTHER STATE AT THE END'}`)
    if (!listed) continue
    const order = player.dearest()
    const dear = new Set(order.slice(0, Math.ceil(order.length / 100)))
    console.log(`  time in all turns: ${profile(player, () => true)}`)
    console.log(`  in the dearest 1 %: ${profile(player, turn => dear.has(turn))}`)
    console.log(`  calls in turn ${order[0]! + 1}: ${calls(player, order[0]!)}`)
  }
}
