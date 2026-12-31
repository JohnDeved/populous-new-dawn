/**
 * Reports of players: the game that runs, as a recording, with a picture, a save and what the player
 * says about it, in one zip file. The menu over a game and the settings open the window for it, and an
 * error that stops the game does. app/docs/platform.md says how it goes on from there.
 */
import { Copy } from '../../bridge/copy.ts'
import { showsDemo } from '../../bridge/demo.ts'
import type { Game } from '../../bridge/game.ts'
import type { Match } from '../../bridge/match.ts'
import { fileOf } from '../../bridge/match-file.ts'
import { type SavedMods, writeImage } from '../../bridge/image.ts'
import { canSave, saveApart } from '../../bridge/save.ts'
import { inMission, isMenuOpen, NETWORK } from '../../bridge/situation.ts'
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
  ['match', 'Multiplayer'],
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
const ASKS = 'What is wrong, and what did you do before?'
/** The orders say what has happened, but not which moment he means. */
const ASKS_WHEN = 'What is wrong, and about when?'
/**
 * In bytes: the whole file, because Discord takes 10 MB; room for report.json; and what a picture needs at
 * least, or an earlier recording stays out.
 */
const [MOST, WORDS, PICTURE] = [9_500_000, 300_000, 2_000_000]
/** A picture with fewer pixels in a row shows nothing. */
const NARROW = 100
/** The most of what a player types. */
const LETTERS = 20_000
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
  /** What the engine writes as saves. */
  files: Map<string, Uint8Array>
  /** Our row in the menu over a game. */
  row: OwnRow
  /** Draws what is seen once more. The canvas, unless there is no picture. */
  draw(): HTMLCanvasElement | undefined
  /** Only asked for a report, because it takes a moment. */
  machine(): Machine
  /** `save` is what a saved game has of them. */
  mods: Pick<Mods, 'all' | 'on'> & { save(): SavedMods | undefined }
  /** The match that runs. */
  match?(): Match | undefined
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
   * memory of the engine.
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
  /** The last match, until a mission begins. */
  let match: Match | undefined
  const usual = () => (match ? 'match' : KINDS[0][0])
  let complaint: Complaint = { kind: usual(), visible: false, words: '' }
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
    // Which mods it needs. What they keep for themselves can be anything
    const own = Object.entries(mods.save() ?? {}).map(
      ([id, { name, version }]) => [id, { name, version }] as const
    )
    return writeImage({
      ...saveApart(game, files),
      ...(own.length && { mods: Object.fromEntries(own) }),
    })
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
    const engine = changed.filter(one => one.engine).map(({ name }) => name)
    // Of the same moment as the save
    const recordings = recorder?.whole(engine, [...ran]).catch(() => [])
    await add('save.gz', () => {
      const saved = stopped ? kept : save()
      return saved && gzip(saved)
    })
    await add(
      'match.json.gz',
      () => match && gzip(JSON.stringify(fileOf(match, import.meta.env.VITE_MATCH ?? 'unknown')))
    )
    const [recording, earlier] = (await recordings) ?? []
    await add(IN_REPORT, () => recording && pack(recording))
    const left = () =>
      [...parts.values()].reduce((room, content) => room - (content?.length ?? 0), MOST - WORDS)
    // It may be missing: the report is worth sending without it
    const before = earlier && (await pack(earlier).catch(() => undefined))
    if (before && before.length < left() - PICTURE) parts.set(`earlier-${IN_REPORT}`, before)
    await add('picture.png', async () => seen && picture(await seen, left()))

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

  /** All that is in the file. */
  function contentOf(beside: boolean): string {
    const which = beside ? 'this game' : 'the last game'
    return [
      'In the file:',
      recorder?.result && `${which} as a recording,`,
      match &&
        'all orders of the match with the names of its players, how your line was, what jumped on your screen, your last clicks and keys but not the chat,',
      (stopped ? kept : canSave(game)) && 'a save,',
      seen && 'a picture,',
      'your settings, what your computer is, and the last lines of the console.',
    ]
      .filter(Boolean)
      .join(' ')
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
        asks: match ? ASKS_WHEN : ASKS,
        get complaint() {
          return complaint
        },
        ...(stopped && { stopped }),
        ...(ran.size && { mods: aboutMods([...ran], Boolean(stopped)) }),
        content: contentOf(beside),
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
    // Esc must not cost the recording. The buttons are the ways on
    if (stopped) return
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
      const words = wordsOf(String(error))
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
      complaint = { ...complaint, kind: usual() }
      shut()
      forget()
    },
    mission() {
      if (!recorder || showsDemo(game)) return
      const isMatch = (game.globals.session_flags & NETWORK) !== 0
      match = isMatch ? needs.match?.() : undefined
      // What he has typed already is about the game before
      if (!complaint.words) complaint = { ...complaint, kind: usual() }
      if (isMatch) {
        good = undefined
        return recorder.rest()
      }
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
  const error = wordsOf(String(given))
  showPlain({
    kinds: KINDS,
    asks: ASKS,
    complaint,
    stopped: { error, ways: [['Load the page again', () => location.reload()]] },
    content: 'In the file: the error, what your browser is, and the last lines of the console.',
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
  words: words.slice(0, LETTERS),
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

/** As large as the screen, unless it has more bytes than `most`. */
async function picture(bitmap: ImageBitmap, most: number): Promise<Content | undefined> {
  for (let part = 1; bitmap.width * part > NARROW; part /= 2) {
    const canvas = new OffscreenCanvas(bitmap.width * part, bitmap.height * part)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const file = await canvas.convertToBlob({ type: 'image/png' })
    if (file.size < most) return new Uint8Array(await file.arrayBuffer())
  }
  return undefined
}

/** The browser saves it. */
export function give(name: string, content: Blob): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(content)
  link.download = name
  link.click()
  // Some browsers read it later
  setTimeout(() => URL.revokeObjectURL(link.href), KEPT)
}
