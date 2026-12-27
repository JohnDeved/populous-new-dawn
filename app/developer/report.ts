/**
 * Reports of players: the game that runs, as a recording, with a picture, a save and what the player
 * says about it, in one zip file. The menu over a game and the settings open the window for it, and an
 * error that stops the game does. app/docs/platform.md says how it goes on from there.
 */
import { Copy } from '../../game/copy.ts'
import { showsDemo } from '../../game/demo.ts'
import type { Game } from '../../game/game.ts'
import { type SavedMods, writeImage } from '../../game/image.ts'
import { canSave, saveApart } from '../../game/save.ts'
import { inMission, isMenuOpen } from '../../game/situation.ts'
import type { Complaint, Mods, OwnRow, Part, Report, Settings } from '../parts.ts'
import { zip } from '../zip.ts'
import { wordsOf } from './console.ts'
import type { Machine } from './machine.ts'
import { showPlain } from './plain.ts'
import { Recorder } from './record.ts'
import { gzip, IN_REPORT, pack } from './recording.ts'

/** Number of the one in Discord who gets the reports. */
const DISCORD = '124948849893703680'
const KINDS = [
  ['picture', 'The picture'],
  ['sound', 'Sound or music'],
  ['controls', 'The controls'],
  ['people', 'Wrong behaviour'],
  ['mission', 'It cannot be won'],
  ['speed', 'It is slow'],
  ['texts', 'Menus or texts'],
  ['saves', 'Saved games'],
  ['stopped', 'It has stopped'],
  ['else', 'Something else'],
] as const
/** Of the picture, in bytes. Discord takes 10 MB, and the rest is small. */
const MOST = 7_000_000
/** Milliseconds: how long the window may take to come, and how long the browser may need the file. */
const [LATE, KEPT] = [5000, 60_000]

const RECEIVER = {
  address: `https://discord.com/users/${DISCORD}`,
  copyId: () => navigator.clipboard.writeText(DISCORD),
}

type Content = Uint8Array<ArrayBuffer>
type Stopped = NonNullable<Report['stopped']>

interface Needs {
  game: Game
  settings: Settings
  /** The game is one that a player plays, so it is recorded. */
  isGame: boolean
  /** What the rules write as saves. */
  files: Map<string, Uint8Array>
  /** Our row in the menu over a game. */
  row: OwnRow
  /** Draws what is seen once more. The canvas, unless there is no picture. */
  draw(): HTMLCanvasElement | undefined
  /** Only asked for a report, because it takes a moment. */
  machine(): Machine
  /** `save` is what a saved game has of them. */
  mods: Pick<Mods, 'all' | 'on'> & { save(): SavedMods | undefined }
  /** The last lines of the console. */
  lines: readonly string[]
  /**
   * Shows a report in a window of the page. Over when it is seen. `lost`: an error has taken it away.
   */
  show(report: Report, beside: boolean, lost: () => void): Promise<() => void>
}

export interface Reports extends Part {
  /** Opens the window. */
  open(): void
  /**
   * The game does not go on: the same window, with ways to go on. `whole`: nothing is wrong with the
   * memory of the rules.
   */
  stop(error: unknown, ways: Stopped['ways'], whole?: boolean): void
  /** Takes that window away, because the game goes on. */
  goOn(): void
  readonly stopped: boolean
}

export function createReports(needs: Needs): Reports {
  const { game, settings, isGame, files, row, lines, mods } = needs
  /** After all others that hook the camera. */
  const recorder = isGame ? new Recorder(game, undefined, { always: true }) : undefined
  /** The mission after its last whole turn. */
  let good: Copy | undefined
  let complaint: Complaint = { kind: KINDS[0][0], visible: false, words: '' }
  /** What the player saw before the menu, or the window, or an error. */
  let seen: Promise<ImageBitmap> | undefined
  let close: (() => void) | undefined
  let stopped: Stopped | undefined
  /** The game as it was after an error, before anything else has touched it. */
  let kept: Content | undefined
  /** Names and versions of the mods that have run since the mission began. */
  const ran = new Set<string>()

  function addMods() {
    for (const { info, runs } of mods.all) if (runs) ran.add(`${info.name} ${info.version}`)
  }
  mods.on(addMods)

  function look() {
    forget()
    try {
      const canvas = needs.draw()
      // At once: later the browser has another picture there, or none
      if (canvas) seen = createImageBitmap(canvas)
      seen?.catch(() => {})
    } catch (error) {
      game.complain(error, 'report')
    }
  }
  function forget() {
    seen?.then(
      bitmap => bitmap.close(),
      () => {}
    )
    seen = undefined
  }

  /** The game that runs, as a save. */
  function save(): Content | undefined {
    if (!canSave(game)) return undefined
    const own = mods.save()
    return writeImage({ ...saveApart(game, files), ...(own && { mods: own }) })
  }

  async function make(): Promise<[name: string, content: Blob]> {
    const now = new Date()
    const { globals, state } = game
    const mission = inMission(game) ? globals.level_number : undefined
    const changed = settings.all.filter(({ name, standard }) => settings.get(name) !== standard)
    const parts = new Map<string, Content | undefined>()
    const add = async (
      name: string,
      get: () => Promise<Content | undefined> | Content | undefined
    ) => {
      try {
        parts.set(name, await get())
      } catch (error) {
        // The others may still help
        game.complain(error, `report ${name}`)
      }
    }
    await add('picture.png', async () => seen && picture(await seen))
    await add('save.gz', async () => {
      const saved = stopped ? kept : save()
      return saved && gzip(saved)
    })
    const rules = changed.filter(one => one.rules).map(({ name }) => name)
    const [recording, earlier] = (await recorder?.whole(rules, [...ran]).catch(() => [])) ?? []
    await add(IN_REPORT, () => recording && pack(recording))
    if (earlier) await add(`earlier-${IN_REPORT}`, () => pack(earlier))

    let machine: string[] = []
    try {
      const all = needs.machine()
      all.count()
      machine = [all.about(), all.drawn()].join('\n').split('\n')
    } catch (error) {
      machine = [wordsOf(error)]
    }
    const report = {
      ...describe(complaint, now),
      picture: !parts.get('picture.png')
        ? 'There is no picture'
        : complaint.visible
          ? 'It can be seen in picture.png'
          : 'picture.png may not show it',
      ...(stopped && { error: stopped.error }),
      mods: ran.size ? [...ran] : undefined,
      mission,
      start: recording?.start,
      turn: state.turn,
      tick: recording?.ticks,
      settings: Object.fromEntries(
        changed.map(({ name }) => [name, settings.get(name) as unknown])
      ),
      machine,
      console: lines,
    }
    const all = new Map<string, Content>([['report.json', textOf(report)]])
    for (const [name, content] of parts) if (content) all.set(name, content)
    return [nameOf(now, mission ? `mission-${mission}` : 'menu'), zip(all, now)]
  }

  function open() {
    if (close) return
    const beside = inMission(game)
    if (!seen) look()
    row.covered = true
    recorder?.mark()
    show(
      {
        kinds: KINDS,
        get complaint() {
          return complaint
        },
        ...(stopped && { stopped }),
        ...(ran.size && { mods: aboutMods([...ran], Boolean(stopped)) }),
        content: `The file has ${
          !recorder?.result
            ? ''
            : beside
              ? 'this game as a recording, a save, '
              : 'the last game as a recording, '
        }a picture, your settings, and what your computer is.`,
        async save() {
          const [name, content] = await make()
          give(name, content)
          complaint = { ...complaint, words: '' }
          return name
        },
        ...RECEIVER,
        close: shut,
      },
      beside
    )
  }
  function show(report: Report, beside: boolean) {
    let gone = false
    let hide: (() => void) | undefined
    close = () => {
      gone = true
      hide?.()
    }
    const plain = (error: unknown) => {
      if (gone) return
      game.complain(error, 'report')
      hide = showPlain(report)
    }
    const late = new Promise<never>((_, failed) =>
      setTimeout(() => failed(new Error('The window does not come')), LATE)
    )
    let lost = false
    const shown = needs.show(report, beside, () => {
      lost = true
      plain(new Error('The window has gone'))
    })
    Promise.race([shown, late]).then(
      done => {
        if (gone) done()
        else if (!lost) hide = done
      },
      (error: unknown) => {
        // It may still come
        shown.then(
          done => done(),
          () => {}
        )
        if (!lost) plain(error)
      }
    )
  }
  function shut() {
    if (stopped) return stopped.ways[0]![1]()
    close?.()
    close = undefined
    row.covered = false
  }

  if (isGame) {
    row.act = open
    // The picture still has what the player saw. The menu hides the control panel
    game.events.on('tick', turn => void (turn && inMission(game) && good?.take()))
    game.hooks.add('open_pause_menu', { before: () => void (isMenuOpen(game) || look()) })
  }

  return {
    get stopped() {
      return stopped !== undefined
    },
    open,
    stop(error, ways, whole = false) {
      game.complain(error, 'page')
      const words = String(error)
      const played = !whole && recorder?.fail(words)
      if (played) good?.put()
      kept = undefined
      try {
        if (played || whole) kept = save()
      } catch (failed) {
        game.complain(failed, 'report save.gz')
      }
      if (close) {
        close()
        close = undefined
      }
      stopped = { error: words, ways }
      complaint = { ...complaint, kind: 'stopped' }
      look()
      open()
    },
    goOn() {
      if (!stopped) return
      stopped = kept = undefined
      complaint = { ...complaint, kind: KINDS[0][0] }
      shut()
      forget()
    },
    mission() {
      if (!recorder || showsDemo(game)) return
      recorder.start()
      ran.clear()
      addMods()
      good ??= new Copy(game)
      good.take()
    },
    // While the window is open, how much there is to draw. The menu stands in a mission that does not move
    draw({ screen }) {
      if (close && !stopped) needs.machine().look(screen)
    },
    tick() {
      if (seen && !close && !isMenuOpen(game)) forget()
    },
  }
}

/** The page has not even begun, so there is only the error. */
export function reportStart(given: unknown, lines: readonly string[]): void {
  const complaint: Complaint = { kind: 'stopped', visible: true, words: '' }
  const error = String(given)
  showPlain({
    kinds: KINDS,
    complaint,
    stopped: { error, ways: [['Load the page again', () => location.reload()]] },
    content: 'The file has the error, and what your browser is.',
    async save() {
      const now = new Date()
      const report = {
        ...describe(complaint, now),
        error,
        machine: [navigator.userAgent],
        console: lines,
      }
      const name = nameOf(now, 'start')
      give(name, zip(new Map([['report.json', textOf(report)]]), now))
      return name
    },
    ...RECEIVER,
    close: () => {},
  })
}

/** Two things that the player should know. */
const aboutMods = (mods: readonly string[], isOver: boolean) =>
  `Mods are on, and the file names them: ${mods.join(', ')}.${isOver ? ' With ?mods=off in the address the game starts without them.' : ''}`

/** What each report has. */
const describe = ({ kind, visible, words }: Complaint, now: Date) => ({
  kind,
  'visible now': visible,
  words,
  time: now.toISOString(),
  version: import.meta.env.VITE_VERSION ?? 'unknown',
})
const textOf = (report: object): Content =>
  new TextEncoder().encode(JSON.stringify(report, undefined, 2))

const two = (number: number) => String(number).padStart(2, '0')
function nameOf(now: Date, where: string): string {
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-')
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join('')
  return `stonehead-report-${day}-${time}-${where}.zip`
}

/** As large as the screen, unless the file would be too large to be sent. */
async function picture(bitmap: ImageBitmap): Promise<Content> {
  for (let part = 1; ; part /= 2) {
    const canvas = new OffscreenCanvas(bitmap.width * part, bitmap.height * part)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const file = await canvas.convertToBlob({ type: 'image/png' })
    if (file.size < MOST) return new Uint8Array(await file.arrayBuffer())
  }
}

/** The browser saves it. */
function give(name: string, content: Blob): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(content)
  link.download = name
  link.click()
  // Some browsers read it later
  setTimeout(() => URL.revokeObjectURL(link.href), KEPT)
}
