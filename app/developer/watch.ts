import { TURN } from '../../bridge/clock.ts'
import type { Game, Image } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import { WON } from '../../bridge/situation.ts'
import type { Controls, Interface, Moment, Picture, Screen } from '../parts.ts'
import { PANEL, WIDTH } from '../screen.ts'
import { addButton, addText, createBox } from './box.ts'
import { Playback, type Recording, setUp, type Step } from './recording.ts'

/**
 * Recorded games, by the name in the address: `?watch=speedrun-1`. A file of this host works too, also the
 * report of a player: `?watch=/work/stonehead-report-...zip`. For a match see replay.ts.
 */
const GAMES: Record<string, URL> = {
  'speedrun-1': new URL('../../tests/player/recordings/speedrun-1.gz', import.meta.url),
  'speedrun-2': new URL('../../tests/player/recordings/speedrun-2.gz', import.meta.url),
  'speedrun-3': new URL('../../tests/player/recordings/speedrun-3.gz', import.meta.url),
  'speedrun-4': new URL('../../tests/player/recordings/speedrun-4.gz', import.meta.url),
  'speedrun-5': new URL('../../tests/player/recordings/speedrun-5.gz', import.meta.url),
  'speedrun-6': new URL('../../tests/player/recordings/speedrun-6.gz', import.meta.url),
  'speedrun-7': new URL('../../tests/player/recordings/speedrun-7.gz', import.meta.url),
  'speedrun-8': new URL('../../tests/player/recordings/speedrun-8.gz', import.meta.url),
  'speedrun-9': new URL('../../tests/player/recordings/speedrun-9.gz', import.meta.url),
  'speedrun-10': new URL('../../tests/player/recordings/speedrun-10.gz', import.meta.url),
  'speedrun-11': new URL('../../tests/player/recordings/speedrun-11.gz', import.meta.url),
  'speedrun-12': new URL('../../tests/player/recordings/speedrun-12.gz', import.meta.url),
  'speedrun-13': new URL('../../tests/player/recordings/speedrun-13.gz', import.meta.url),
  'speedrun-14': new URL('../../tests/player/recordings/speedrun-14.gz', import.meta.url),
  'speedrun-15': new URL('../../tests/player/recordings/speedrun-15.gz', import.meta.url),
  'speedrun-16': new URL('../../tests/player/recordings/speedrun-16.gz', import.meta.url),
  'speedrun-17': new URL('../../tests/player/recordings/speedrun-17.gz', import.meta.url),
  'speedrun-18': new URL('../../tests/player/recordings/speedrun-18.gz', import.meta.url),
  'speedrun-19': new URL('../../tests/player/recordings/speedrun-19.gz', import.meta.url),
  'speedrun-20': new URL('../../tests/player/recordings/speedrun-20.gz', import.meta.url),
  'speedrun-21': new URL('../../tests/player/recordings/speedrun-21.gz', import.meta.url),
  'speedrun-22': new URL('../../tests/player/recordings/speedrun-22.gz', import.meta.url),
  'speedrun-23': new URL('../../tests/player/recordings/speedrun-23.gz', import.meta.url),
  'speedrun-24': new URL('../../tests/player/recordings/speedrun-24.gz', import.meta.url),
  'speedrun-25': new URL('../../tests/player/recordings/speedrun-25.gz', import.meta.url),
}
/** The name of what is in the address itself, after the #. */
export const IN_ADDRESS = 'match'
/** So many ticks before a click the shown pointer is on its way there. */
const AHEAD = 10

export async function loadWatched(name: string): Promise<Uint8Array<ArrayBuffer>> {
  if (name === IN_ADDRESS)
    return Uint8Array.from(atob(location.hash.slice(1)), letter => letter.charCodeAt(0))
  const file = Object.hasOwn(GAMES, name)
    ? GAMES[name]
    : /^\/[^/\\].*\.(gz|zip)$/.test(name)
      ? new URL(name, location.origin)
      : undefined
  if (!file) throw new Error(`No recorded game has the name ${name}: ${Object.keys(GAMES)}`)
  const answer = await fetch(file)
  if (!answer.ok) throw new Error(`${name} could not be loaded: ${answer.status}`)
  return new Uint8Array(await answer.arrayBuffer())
}

type Pointer = Extract<Step, ['point', unknown]>[1]

/** The camera, as far as the hands tell it something. */
interface Moves {
  mission(): void
  turn(): void
}

/**
 * A recorded game in place of the player's hands. It counts ticks and not time, so it is the same
 * game on every machine. After its end the world goes on by itself.
 */
export class Watch implements Controls {
  /** It goes on without a player. */
  readonly away = false
  readonly originalKeys = false
  edge = 'off' as const
  originalCamera = false
  dragSpeed = 1
  moveSpeed = 1
  turnSpeed = 1
  turnsFaster = false
  doubleClick = false
  wheelZooms = false
  wheelMoves = false
  readonly ownKeys = {
    list: () => [],
    change: () => false,
    press: () => undefined,
    letGo: () => undefined,
    forget() {},
    click: () => undefined,
    othersOn: () => [],
    whoHears: () => [],
    userOf: () => undefined,
    clear() {},
    reset() {},
  }
  readonly fingers = false
  private readonly game: Game
  private readonly camera: Moves
  private readonly recording: Recording
  private readonly memory: Image | undefined
  private playback: Playback | undefined
  private pointer: Pointer | undefined
  /** Ticks in which a button goes down, and where. */
  private readonly clicks: { tick: number; at: Pointer }[] = []
  private readonly shown = { x: WIDTH / 2, y: 0 }
  private readonly text: HTMLElement
  private won = 0

  /** `memory`: that of the recording, unpacked. */
  constructor(game: Game, camera: Moves, recording: Recording, memory?: Image) {
    this.game = game
    this.camera = camera
    this.recording = recording
    this.memory = memory
    let at: Pointer | undefined
    for (const { tick, before = [], during = [] } of recording.moments)
      for (const step of [...before, ...during]) {
        if (step[0] === 'point') at = step[1]
        else if (
          step[0] === 'mouse' &&
          (step[1] === MOUSE.left || step[1] === MOUSE.right) &&
          step[2] &&
          at
        )
          this.clicks.push({ tick, at })
      }
    const { point } = game
    game.point = pointed => point.call(game, (this.pointer = pointed))

    const box = createBox()
    box.classList.add('less')
    box.style.width = 'auto'
    addButton(box, 'Again', () => location.reload())
    addButton(box, 'Play yourself', () => (location.search = `?mission=${recording.mission}`))
    this.text = addText(box)
    document.body.append(box)
  }

  /** The mission has just been started: its random number and options are those of the recording. */
  begin(): void {
    setUp(this.game, this.recording, this.memory)
    this.playback = new Playback(this.game, this.recording)
  }

  mission(): void {
    this.camera.mission()
  }
  move(): void {}
  turn(): void {
    this.camera.turn()
  }

  aim(): boolean | void {
    const { playback, game } = this
    if (!this.won && game.globals.session_flags & WON) this.won = game.state.turn
    // The clock would come to the same, unless the recording has begun between two turns
    if (playback && !playback.over) return playback.before()
  }
  deliver(): void {
    const { playback, recording } = this
    if (!playback || playback.ticks > recording.ticks) return
    playback.during()
  }
  /** The pointer of the recorded player, and the time. */
  show(picture: Picture, interfaces: Interface, { screen }: Moment): void {
    const { game, playback, clicks, shown } = this
    const time = ((this.won || game.state.turn) * TURN) / 1000
    const words = `${this.won ? 'Won in' : 'Time'} ${time.toFixed(1)} seconds`
    if (this.text.textContent !== words) this.text.textContent = words
    if (!playback || playback.over || !this.pointer) return interfaces.guide(undefined)
    while (clicks.length && clicks[0]!.tick < playback.ticks - 1) clicks.shift()
    const [next] = clicks
    const left = next ? Math.max(next.tick - playback.ticks, 0) : Infinity
    const at = this.place(picture, left < AHEAD ? next!.at : this.pointer, screen)
    const part = left < AHEAD ? 1 / (left + 1) : 0.3
    shown.x += (at.x - shown.x) * part
    shown.y += (at.y - shown.y) * part
    interfaces.guide(shown)
  }

  /** The window can be wider than the recorded one: what counts is what lies under the pointer. */
  private place(
    picture: Picture,
    { screen, person, thing, ground }: Pointer,
    { width, seen, stretch }: Screen
  ) {
    const { game } = this
    const object = game.object(person ?? thing ?? 0)
    let found: { x: number; y: number } | undefined
    if (object) found = picture.project(object.x, object.y, object.height)
    else if (ground) {
      const { x, y } = ground
      found = picture.project(x, y, game.engine.call('calc_point_height', x & 0xffff, y & 0xffff))
    }
    if (found) return found
    // What lies over the world keeps its size when more of the world is seen
    const y = screen.y * seen
    if (screen.x < PANEL) return { x: screen.x * seen * stretch, y }
    return { x: screen.x * seen + (width - WIDTH * seen) / 2, y }
  }
}
