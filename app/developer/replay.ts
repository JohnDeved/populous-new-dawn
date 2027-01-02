/**
 * A match that was played, on the page. `node server/matches.ts watch` opens it with the match in the address,
 * `?watch=match#...`: what comes after the # goes to no server. On the page of this computer a file works too,
 * `?watch=/work/match-....json.gz`, also the report of a player about a match. app/match/replay.ts plays it, and here is its file and the box with its time.
 */
import type { MatchFile } from '../../bridge/match-file.ts'
import { IN_ADDRESS } from './watch.ts'
import { addButton, addText, createBox } from './box.ts'
import { gunzip, readReport } from './recording.ts'

const SPEEDS = [1, 2, 4, 8]
/** Ten seconds. */
const STEP = 120

const isList = (one: unknown): boolean => Array.isArray(one)

/** The match in a file, if there is one. */
export async function readMatch(
  name: string,
  content: Uint8Array<ArrayBuffer>
): Promise<MatchFile | undefined> {
  const packed =
    name === IN_ADDRESS || name.endsWith('.json.gz')
      ? content
      : (await readReport(content)).get('match.json.gz')
  if (!packed) return undefined
  // Vite says of a .json.gz that it is packed JSON, and then the browser has unpacked it already
  const isPacked = packed[0] === 0x1f && packed[1] === 0x8b
  const text = new TextDecoder().decode(isPacked ? await gunzip(packed as BlobPart) : packed)
  const file = JSON.parse(text) as MatchFile | undefined
  if (!file?.plan || !Number.isInteger(file.turns) || !Array.isArray(file.orders))
    throw new Error('This is no match')
  const hasTracks =
    isList(file.came) &&
    file.came!.every(isList) &&
    isList(file.tracks) &&
    file.tracks!.every(
      one =>
        [0, 1, 2, 3].includes(one?.seat) &&
        isList(one.parts) &&
        one.parts.every(part => typeof part === 'string')
    )
  if (!hasTracks) delete file.tracks
  return file
}

/** What plays it. */
interface Plays {
  readonly file: MatchFile
  /** The turn that it is at. */
  readonly closed: number
  readonly isPaused: boolean
  /** Or goes on. */
  pause(): void
  run(speed: number): void
  /** `slides`: the hand is still moving, so only what takes no time. */
  go(turn: number, slides?: boolean): void
  words(turn?: number): string
}

/** `see`: also shows people where the player in this seat saw them, or nobody's. False: it cannot. */
export function showReplay(replay: Plays, see: (seat?: number) => boolean): void {
  const box = createBox()
  const pause = addButton(box, 'Pause', () => replay.pause())
  for (const speed of SPEEDS) addButton(box, `${speed}x`, () => replay.run(speed))
  for (const [name, turns] of [
    ['-10 s', -STEP],
    ['+10 s', STEP],
  ] as const)
    addButton(box, name, () => replay.go(Math.max(replay.closed + turns, 0)))
  const way = document.createElement('input')
  Object.assign(way, { type: 'range', max: String(replay.file.turns), value: '0' })
  way.style.cssText = 'pointer-events: auto; width: 100%'
  let holds = false
  way.addEventListener('input', () => {
    holds = true
    replay.go(Number(way.value), true)
  })
  way.addEventListener('change', () => {
    holds = false
    way.blur()
    replay.go(Number(way.value))
  })
  box.append(way)
  const { tracks = [], plan } = replay.file
  let seen: number | undefined
  const nameOf = (seat: number) => plan.names?.[seat] ?? `player ${seat + 1}`
  const eyes = tracks.map(({ seat }) => {
    const button = addButton(box, `Lag of ${nameOf(seat)}`, () => {
      seen = seen === seat ? undefined : seat
      if (!see(seen)) seen = undefined
      for (const [i, one] of eyes.entries())
        one.style.outline = tracks[i]!.seat === seen ? '2px solid #ff40f0' : ''
    })
    return button
  })
  const text = addText(box)
  document.body.append(box)
  setInterval(() => {
    if (!holds) way.value = String(replay.closed)
    pause.textContent = replay.isPaused ? 'Go on' : 'Pause'
    const time = replay.words(holds ? Number(way.value) : undefined)
    const whose = seen === undefined ? '' : `\nPink: where ${nameOf(seen)} saw them`
    const words = time + whose
    if (text.textContent !== words) text.textContent = words
  }, 200)
}
