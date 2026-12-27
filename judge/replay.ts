/**
 * Plays recorded games with the rules in WebAssembly, and compares the state with what was recorded.
 *
 *     node judge/replay.ts [FILE ...]      without files: all of judge/recordings/
 *
 * The page writes such files with `?record` in its address, judge/games.ts makes some without a page.
 * The sums in a file say between which turns the state goes another way. judge/replay.py says what
 * differs then: it plays the same file in the original, and this one as its other half with --memory.
 */
import { readdirSync, readFileSync, writeSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { gunzipSync } from 'node:zlib'
import { Keys } from '../app/controls/keys.ts'
import { ownKeys } from '../app/controls/own-keys.ts'
import { checksum, leaveLandOut, Playback, type Recording } from '../app/developer/recording.ts'
import { createFiles } from '../app/files/files.ts'
import { createOptions } from '../app/options.ts'
import { readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { GAME_OPTIONS } from '../game/situation.ts'

const FOLDER = new URL('recordings/', import.meta.url)
const program = readProgram()
// The options ask for its size, and whether it fills the screen
const matchMedia = () => ({ matches: false })
Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 480,
  devicePixelRatio: 1,
  document: {},
  matchMedia,
})
const files = createFiles(async name => new Response(readPack(name)))

export const readRecording = (file: string | URL): Recording =>
  JSON.parse(gunzipSync(readFileSync(file)).toString()) as Recording

/** A game that has begun as the recording says. */
export async function begin(
  from: Pick<Recording, 'mission' | 'start' | 'land'> & Partial<Recording>
) {
  const { mission, start, campaign, milliseconds = 0, frames = 0, random, options, land } = from
  const { originalKeys = false } = from
  const game = new Game(program, {
    readFile: files.read,
    complain(error) {
      throw error
    },
  })
  // The page has rows and a menu of its own there
  const keys = new Keys(game)
  keys.originalKeys = originalKeys
  createOptions(game, { smooth: true }, keys)
  ownKeys(game, keys)
  await files.load('core', `mission ${mission}`)
  game.boot()
  game.milliseconds = milliseconds
  game.globals.frame_counter = frames
  if (start === 'campaign') {
    game.rules.call('start_campaign')
    const record = game.rules.address('campaign_record')
    if (campaign) game.rules.bytes.set(Buffer.from(campaign, 'hex'), record)
  }
  if (!land) leaveLandOut(game)
  game.start(mission, start)
  if (random !== undefined) game.state.random = random
  const { globals } = game
  if (options !== undefined) globals.level_flags = (globals.level_flags & ~GAME_OPTIONS) | options
  return game
}

/** Returns the turns between which the first difference came, or nothing. */
async function replay(recording: Recording) {
  const game = await begin(recording)
  const playback = new Playback(game, recording)
  let agreed = 0
  for (const [ticks, sum] of recording.sums) {
    while (playback.ticks < ticks) playback.step()
    const { turn } = game.state
    if (checksum(game) !== sum) return { game, difference: `turns ${agreed} to ${turn} differ` }
    agreed = turn
  }
  return { game }
}

const answer = (content: Uint8Array) => {
  for (const part of [new Uint8Array(new Uint32Array([content.length]).buffer), content])
    for (let done = 0; done < part.length;) done += writeSync(1, part, done)
}

/**
 * The original sends its memory at the start of the mission, and then asks for every tick. Without
 * its memory the mission is started here.
 */
async function besideTheOriginal(file: string) {
  let playback: Playback | undefined
  let game: Game
  for await (const line of createInterface({ input: process.stdin })) {
    try {
      const { parts, ranges } = JSON.parse(line) as {
        parts?: { address: number; file: string }[]
        ranges: [start: number, end: number][]
      }
      if (!playback) {
        const recording = readRecording(file)
        if (parts) {
          game = new Game(program)
          if (!recording.land) leaveLandOut(game)
          game.restore(
            parts.map(one => ({ address: one.address, content: readFileSync(one.file) }))
          )
          game.milliseconds = recording.milliseconds
        } else game = await begin(recording)
        playback = new Playback(game, recording)
      } else playback.step()
      const { bytes } = game!.rules
      answer(Buffer.concat(ranges.map(([start, end]) => bytes.subarray(start, end))))
    } catch (error) {
      answer(Buffer.from(String((error as Error).stack)))
    }
  }
}

async function main(names: string[]) {
  const wanted = names.length
    ? names
    : readdirSync(FOLDER)
        .filter(name => name.endsWith('.gz'))
        .toSorted()
        .map(name => new URL(name, FOLDER))
  for (const name of wanted) {
    const before = performance.now()
    const recording = readRecording(name)
    const { game, difference } = await replay(recording)
    if (difference) process.exitCode = 1
    const people = Array.from({ length: game.state.tribe_count }, (_, i) => game.tribe(i))
    console.log(
      `${difference ? 'BAD ' : '    '}${String(name).replace(/.*\//, '')}: mission ${recording.mission}, ` +
        `${recording.ticks} ticks, ${game.state.turn} turns, people ${people.map(tribe => tribe.people_count).join(' ')}, ` +
        `${((performance.now() - before) / 1000).toFixed(1)} s: ${difference ?? 'the same'}`
    )
  }
}

if (import.meta.main) {
  const [first, ...rest] = process.argv.slice(2)
  await (first === '--memory' ? besideTheOriginal(rest[0]!) : main(process.argv.slice(2)))
}
