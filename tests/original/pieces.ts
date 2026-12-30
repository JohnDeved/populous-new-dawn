/**
 * Cuts a long recorded game into pieces, so that several cores can play it at once (tests/original/replay.ts).
 *
 * A piece begins from the memory that the game had there when it was last played in one go. Each piece has
 * to reach all sums of the original on its way, and at its end exactly the memory from which the next one
 * begins. If one does not, nothing is said yet: the caller plays the game in one go, and that counts.
 *
 * This is for quick answers. Only the memory of the engine is carried over and compared, but not what bridge/
 * keeps in JavaScript, because each piece begins with a new `Game`. So tests/original/all.py plays all in one go.
 *
 * The pieces lie in work/cuts/ and can be deleted at any time. They stay good when the engine is built
 * anew, because only the memory at the ends decides.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { deserialize, serialize } from 'node:v8'
import { gunzipSync, gzipSync } from 'node:zlib'
import {
  isPoint,
  type Moment,
  type Playback,
  type Recording,
} from '../../app/developer/recording.ts'
import type { Game } from '../../bridge/game.ts'

const FOLDER = new URL('../../work/cuts/', import.meta.url)
/** About a third of a second. */
const TICKS = 12_000
/** Count up when the files change their form. */
const FORM = 1
/** Below it lies the stack of our own code. No call is open between two ticks, so nothing there counts. */
const [FIRST, BLOCK] = [0x100000, 1024]

/** What has changed in the memory since the mission began, in whole blocks. */
interface Cut {
  milliseconds: number
  size: number
  places: number[]
  content: Uint8Array
}
interface Piece {
  /** With the moments, turns and sums of this piece only. Ticks count from the start of the game. */
  recording: Recording
  from: number
  /** The first piece has none. */
  cut?: Cut | undefined
}

/** The memory of a mission that has just begun, to say later what has changed. */
export class Start {
  private readonly game: Game
  private readonly bytes: Uint8Array
  constructor(game: Game) {
    this.game = game
    this.bytes = game.engine.bytes.slice()
  }

  cut(): Cut {
    const { milliseconds, engine } = this.game
    const [before, now] = [this.bytes, engine.bytes].map(one =>
      Buffer.from(one.buffer, one.byteOffset, one.length)
    ) as [Buffer, Buffer]
    const places: number[] = []
    for (let at = FIRST; at < now.length; at += BLOCK)
      if (now.compare(before, at, at + BLOCK, at, at + BLOCK)) places.push(at)
    const content = Buffer.concat(places.map(at => now.subarray(at, at + BLOCK)))
    return { milliseconds, size: now.length, places, content }
  }
}

const same = (a: Cut, b: Cut) =>
  a.milliseconds === b.milliseconds &&
  a.size === b.size &&
  a.places.join() === b.places.join() &&
  Buffer.compare(a.content, b.content) === 0

/** Lets the game go on from the beginning of a piece. */
export function goOn(game: Game, playback: Playback, { cut, from }: Piece): void {
  if (!cut) return
  if (cut.size !== game.engine.bytes.length) throw new Error('The memory has another size')
  cut.places.forEach((at, i) =>
    game.engine.bytes.set(cut.content.subarray(i * BLOCK, (i + 1) * BLOCK), at)
  )
  game.milliseconds = cut.milliseconds
  playback.ticks = from
}

/** Whether the game stands where the next piece begins. */
export const meets = (start: Start, next: Piece) =>
  next.cut !== undefined && same(start.cut(), next.cut)

/** The part of a recording between two of its sums. */
function part(recording: Recording, from: number, to: number): Recording {
  const { moments, sums, turns } = recording
  const inside = moments.filter(({ tick }) => tick >= from && tick < to)
  if (from) {
    // What the interface has set holds on, and the pointer rests
    const earlier = moments.filter(({ tick }) => tick < from)
    const told = new Map(
      earlier.flatMap(({ before = [] }) =>
        before.filter(([kind]) => kind === 'set').map(step => [step[1], step] as const)
      )
    )
    const { before = [], during = [] } = earlier.at(-1) ?? {}
    const first: Moment =
      inside[0]?.tick === from
        ? inside.shift()!
        : { tick: from, before: before.filter(isPoint), during: during.filter(isPoint) }
    inside.unshift({ ...first, before: [...told.values(), ...(first.before ?? [])] })
  }
  let [last, before] = [-1, -1]
  const inPart: number[] = []
  for (const ticks of turns) {
    last += ticks
    if (last < from || last >= to) continue
    inPart.push(last - before)
    before = last
  }
  return {
    ...recording,
    ticks: to,
    moments: inside,
    turns: inPart,
    sums: sums.filter(([ticks]) => ticks >= from && ticks <= to),
  }
}

/** Collects the cuts while a game is played in one go. */
export class Cutter {
  private readonly recording: Recording
  private readonly cuts: [ticks: number, cut?: Cut][] = [[0]]
  private readonly start: Start
  constructor(game: Game, recording: Recording) {
    this.recording = recording
    this.start = new Start(game)
  }

  /** The game has come to one of its sums. */
  at(ticks: number): void {
    const [last] = this.cuts.at(-1)!
    if (ticks - last >= TICKS && this.recording.ticks - ticks >= TICKS / 2)
      this.cuts.push([ticks, this.start.cut()])
  }

  /** The game was right: keep them. */
  write(name: string): void {
    const { cuts, recording } = this
    mkdirSync(FOLDER, { recursive: true })
    cuts.forEach(([from, cut], i) => {
      const to = cuts[i + 1]?.[0] ?? recording.ticks
      const piece: Piece = { recording: part(recording, from, to), from, cut }
      const file = new URL(`${name}-${i}-${cuts.length}`, FOLDER)
      writeFileSync(file, gzipSync(serialize(piece), { level: 1 }))
    })
  }
}

/** Demos play files of the game, and a game that ends with an error has no last sum. */
export const canCut = ({ demo, error, ticks }: Recording) => !demo && !error && ticks >= 1.5 * TICKS

export const nameOf = (content: Uint8Array) =>
  createHash('sha256').update(`${FORM} ${TICKS} `).update(content).digest('hex').slice(0, 20)

/** How many pieces there are of each game, by its name. */
export function countPieces(): Map<string, number> {
  const found = new Map<string, number>()
  try {
    for (const file of readdirSync(FOLDER)) {
      const [name, , count] = file.split('-')
      found.set(name!, Number(count))
    }
  } catch {
    // Nothing was cut yet
  }
  return found
}

export const readPiece = (name: string, number: number, count: number) =>
  deserialize(gunzipSync(readFileSync(new URL(`${name}-${number}-${count}`, FOLDER)))) as Piece
