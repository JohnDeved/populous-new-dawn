/**
 * Our own settings for the game, the controls and the sound. The graphics have theirs in app/picture.
 *
 * Many belong to the original, which keeps them in its memory and in the file CONFIG00. So the memory
 * gets them when the program has started, and some also change there: by a key of the original, or
 * because the player leaves the full screen with a key of the browser. Then the setting follows.
 */
import type { Game } from '../bridge/game.ts'
import { showsDemo } from '../bridge/demo.ts'
import {
  AUTOCAST,
  FINE_LAND,
  FLIPPED,
  GOOD_SOUND,
  IMPROVED,
  inMission,
  LETS_GO,
  NETWORK,
  NO_FOOTSTEPS,
  NO_HINTS,
  ROTATES,
  SCROLLS,
  SKY,
} from '../bridge/situation.ts'
import { isWide } from './frame.ts'
import { isFull, setFull } from './full-screen.ts'
import type { Controls, Part, Setting, Settings, Sound } from './parts.ts'

/** What the original keeps of them. */
interface Memory {
  level_flags: number
  level_flags_2: number
  session_flags_2: number
  sound_on: number
  sound_volume: number
  music_mode: number
  music_volume: number
}
type Value = boolean | number

/** How the original holds a setting. */
interface Held {
  at: keyof Memory
  read(held: number): Value
  /** The new content of the memory. */
  write(held: number, value: Value): number
}

/** `off`: the bit means that it is off. */
const bit = (at: keyof Memory, mask: number, off = false): Held => ({
  at,
  read: held => ((held & mask) !== 0) !== off,
  write: (held, value) => (value === off ? held & ~mask : held | mask),
})
const number = (at: keyof Memory): Held => ({ at, read: held => held, write: (_, value) => +value })
const onOff = (at: keyof Memory): Held => ({ ...number(at), read: held => held !== 0 })

const LOUDEST = 127
const LOUDNESS = {
  range: {
    from: 0,
    to: LOUDEST,
    step: 1,
    show: (value: number) => `${Math.round((100 * value) / LOUDEST)} %`,
  },
}

/** The original's, by the names of our settings. */
const HELD = {
  improved: bit('session_flags_2', IMPROVED),
  'stay selected': bit('level_flags', LETS_GO, true),
  autocast: bit('level_flags', AUTOCAST),
  'scrolling tooltips': bit('level_flags', SCROLLS),
  hints: bit('session_flags_2', NO_HINTS, true),
  'rotation with ctrl': bit('level_flags', ROTATES),
  'flip rotation': bit('level_flags', FLIPPED),
  sky: bit('level_flags_2', SKY),
  footprints: bit('level_flags_2', NO_FOOTSTEPS, true),
  'sound on': onOff('sound_on'),
  'sound volume': number('sound_volume'),
  'music on': onOff('music_mode'),
  'music volume': number('music_volume'),
  'good sound': bit('level_flags', GOOD_SOUND),
  'tutorial seen': bit('level_flags', 0x400000),
}
type HeldName = keyof typeof HELD
const heldNames = Object.keys(HELD) as HeldName[]

/** `set` of those in HELD writes the memory. */
type Plain = Omit<Setting, 'set'> & { name: HeldName }
const FROM_ORIGINAL: Record<'game' | 'controls' | 'graphics' | 'sound', Plain[]> = {
  game: [
    {
      name: 'improved',
      page: 'Game',
      group: 'Rules',
      label: 'Gameplay',
      hint: 'Original has all bugs of 1998. Improved has bug fixes and gameplay system improvements.',
      choices: [
        [false, 'Original'],
        [true, 'Improved'],
      ],
      engine: true,
      standard: true,
    },
    {
      name: 'stay selected',
      page: 'Game',
      group: 'Followers',
      label: 'Stay selected',
      hint: 'They wait for the next order after each one.',
      engine: true,
      standard: true,
    },
    {
      name: 'autocast',
      page: 'Game',
      group: 'Followers',
      label: 'Autocast',
      hint: 'If a spell cannot reach, the Shaman walks there and casts it. Else she only walks.',
      engine: true,
      standard: true,
    },
    {
      name: 'hints',
      page: 'Game',
      group: 'Messages',
      label: 'Hints and alarms',
      hint: 'The tabs that explain something new, or tell of an attack.',
      engine: true,
      standard: true,
    },
    {
      name: 'scrolling tooltips',
      page: 'Game',
      group: 'Messages',
      label: 'Tooltips',
      choices: [
        [false, 'Whole'],
        [true, 'Scrolling'],
      ],
      standard: false,
    },
    // Nobody sees it. New Game asks for the tutorial until it was started once
    {
      name: 'tutorial seen',
      page: 'Game',
      label: '',
      standard: false,
      shown: () => false,
    },
  ],
  controls: [
    {
      name: 'rotation with ctrl',
      page: 'Controls',
      group: 'Camera',
      label: 'Turn with',
      choices: [
        [false, 'Arrows'],
        [true, 'Ctrl + arrows'],
      ],
      standard: false,
    },
    {
      name: 'flip rotation',
      page: 'Controls',
      group: 'Camera',
      label: 'Flip rotation',
      standard: false,
    },
  ],
  graphics: [
    { name: 'sky', page: 'Graphics', group: 'World', label: 'Sky', standard: true },
    {
      name: 'footprints',
      page: 'Graphics',
      group: 'World',
      label: 'Footprints',
      engine: true,
      standard: true,
    },
  ],
  sound: [
    { name: 'sound on', page: 'Sound', group: 'Sounds', label: 'Sounds', standard: true },
    {
      name: 'sound volume',
      page: 'Sound',
      group: 'Sounds',
      label: 'Volume',
      ...LOUDNESS,
      standard: LOUDEST,
    },
    {
      name: 'good sound',
      page: 'Sound',
      group: 'Sounds',
      label: 'Wind and waves',
      standard: true,
    },
    { name: 'music on', page: 'Sound', group: 'Music', label: 'Music', standard: true },
    {
      name: 'music volume',
      page: 'Sound',
      group: 'Music',
      label: 'Volume',
      ...LOUDNESS,
      standard: 55,
    },
  ],
}

/** Command of a tribe: so many turns more for each packet of orders. Its answer takes this many turns. */
const [CHANGE_SPEED, ANSWERS] = [0x15, 3]
const FASTEST = 5
/** In a match. */
const SAME_FOR_ALL = 'The same for all players in a match.'

/** So much of the speed of the original. */
const SPEED = {
  range: { from: 0.5, to: 3, step: 0.1, show: (value: number) => `${Math.round(100 * value)} %` },
  standard: 1,
}

/** Settings that others carry out. */
export interface Wishes {
  game: Game
  settings: Settings
  controls: Pick<
    Controls,
    | 'originalKeys'
    | 'originalCamera'
    | 'edge'
    | 'dragSpeed'
    | 'moveSpeed'
    | 'turnSpeed'
    | 'turnsFaster'
    | 'doubleClick'
    | 'wheelMoves'
    | 'wheelZooms'
  >
  sound: Pick<Sound, 'behind'>
  /** Of what fingers press, 1 for the usual size. */
  size(of: number): void
  /** 4:3 with black bars, or the whole window. */
  shape(old: boolean): void
  /** The control panel gets as much wider as the window is. */
  widen(on: boolean): void
  /** The performance display. */
  measure(on: boolean): void
  /**
   * The speed test and recorded games are the same for everybody. So the speed of the game stays, and
   * what changes the game.
   */
  steady?: boolean
}

export function addSettings(wishes: Wishes): Part {
  const { game, settings, controls, sound, size, shape, widen, measure, steady } = wishes
  const { globals, engine } = game
  /** The program has started here. A scene of the original keeps its own. */
  let started = false
  const read = (name: HeldName) => HELD[name].read(globals[HELD[name].at])
  const own = steady
    ? heldNames.filter(name => !['level_flags', 'session_flags_2'].includes(HELD[name].at))
    : heldNames
  const inMatch = () => (globals.session_flags & NETWORK) !== 0
  const missing = () => (inMatch() ? SAME_FOR_ALL : undefined)
  /** A match has switched it on for all, and gives it back at the end. */
  const rests = (name: HeldName) => name === 'improved' && inMatch()
  /** What the memory had in the last tick. */
  const last = new Map<HeldName, Value>()
  /** What the speed of the game shall be, until it is. */
  let speed: number | undefined
  /** Turns until our order must have come through. */
  let waits = 0

  function put(name: HeldName) {
    if (rests(name)) return
    const { at, write } = HELD[name]
    globals[at] = write(globals[at], settings.get(name))
    last.set(name, read(name))
  }
  const addAll = (list: Plain[]) => {
    for (const plain of list) {
      const { name } = plain
      settings.add({
        ...plain,
        ...(name === 'improved' && { missing }),
        set() {
          if (!started || read(name) === settings.get(name)) return
          put(name)
          if (name === 'sound on' && !globals.sound_on) engine.call('stop_sounds_at_once')
          if (name === 'music on')
            engine.call(globals.music_mode ? 'start_level_music' : 'stop_music')
        },
      })
    }
  }

  addAll(FROM_ORIGINAL.game)
  settings.add({
    name: 'game speed',
    page: 'Game',
    group: 'Time',
    label: 'Speed',
    hint: 'From the start of each mission. Shift with + and - only changes the one that runs.',
    range: { from: 1, to: FASTEST, step: 1, show: value => `${value} x` },
    engine: true,
    standard: 1,
    set: value => void (speed = value),
    missing,
  })

  settings.add({
    name: 'original camera',
    page: 'Controls',
    group: 'Camera',
    label: 'Camera',
    hint: 'Original has the fixed views of 1998 and of version 1.5, and never goes up and down with the land. The other looks always have it.',
    choices: [
      [false, 'Free'],
      [true, 'Original'],
    ],
    standard: false,
    set: value => void (controls.originalCamera = value),
    shown: value => value('2d-hd') !== 'off',
  })
  settings.add({
    name: 'original keys',
    page: 'Controls',
    group: 'Camera',
    label: 'Move with',
    hint: 'The arrows always move it, and below you can choose other keys. With the original keys S is for statistics and D scatters.',
    choices: [
      [false, 'W A S D'],
      [true, 'Original keys'],
    ],
    standard: false,
    set: value => void (controls.originalKeys = value),
  })
  addAll(FROM_ORIGINAL.controls)
  settings.add({
    name: 'edge scrolling',
    page: 'Controls',
    group: 'Camera',
    label: 'Edge scrolling',
    hint: 'The view moves while the pointer is at the edge.',
    choices: [
      ['on', 'Always'],
      ['full', 'Full screen'],
      ['off', 'Never'],
    ],
    standard: 'on',
    set: value => void (controls.edge = value),
  })
  settings.add({
    name: 'drag speed',
    page: 'Controls',
    group: 'Camera',
    label: 'Drag speed',
    hint: 'How far the view goes while you hold the mouse wheel down.',
    ...SPEED,
    set: value => void (controls.dragSpeed = value),
  })
  settings.add({
    name: 'move speed',
    page: 'Controls',
    group: 'Camera',
    label: 'Moving speed',
    hint: 'For the keys, and for the edge of the screen.',
    ...SPEED,
    set: value => void (controls.moveSpeed = value),
  })
  settings.add({
    name: 'turn speed',
    page: 'Controls',
    group: 'Camera',
    label: 'Turning speed',
    hint: 'For the keys.',
    ...SPEED,
    set: value => void (controls.turnSpeed = value),
  })
  settings.add({
    name: 'turn faster',
    page: 'Controls',
    group: 'Camera',
    label: 'Turn faster with Shift',
    standard: false,
    set: (value: boolean) => void (controls.turnsFaster = value),
  })
  settings.add({
    name: 'double click',
    page: 'Controls',
    group: 'Mouse',
    label: 'Double click',
    hint: 'On one of your people it selects all of his kind around him.',
    standard: true,
    set: (value: boolean) => void (controls.doubleClick = value),
  })
  settings.add({
    name: 'wheel zoom',
    page: 'Controls',
    group: 'Mouse',
    label: 'Zoom with the wheel',
    hint: 'In the original the wheel does nothing. Holding it down works all the same.',
    standard: true,
    set: (value: boolean) => void (controls.wheelZooms = value),
  })
  settings.add({
    name: 'wheel moves',
    page: 'Controls',
    group: 'Mouse',
    label: 'Hold the wheel to',
    hint: 'Move is as in the original: near the lower edge of the screen it turns the view.',
    choices: [
      [false, 'Turn'],
      [true, 'Move'],
    ],
    standard: false,
    set: value => void (controls.wheelMoves = value),
    // The original camera always moves
    shown: value => value('2d-hd') !== 'off' && !value('original camera'),
  })
  settings.add({
    name: 'touch size',
    page: 'Controls',
    group: 'Touch',
    label: 'Size of buttons',
    range: { from: 0.75, to: 1.5, step: 0.05, show: value => `${Math.round(100 * value)} %` },
    standard: 1,
    set: size,
    missing: () => (navigator.maxTouchPoints ? undefined : 'This device has no touch screen.'),
  })

  settings.add({
    name: 'full screen',
    page: 'Graphics',
    group: 'Screen',
    label: 'Full screen',
    hint: 'It also has a key, see Controls.',
    standard: false,
    set(value: boolean) {
      // A browser only does it for a click or a key, not when the page starts
      if (value !== isFull() && (!value || navigator.userActivation?.isActive)) void setFull(value)
    },
    missing: () =>
      document.fullscreenEnabled || isFull() ? undefined : 'This browser does not offer it.',
  })
  settings.add({
    name: 'old screen',
    page: 'Graphics',
    group: 'Screen',
    label: '4:3 picture',
    hint: 'The shape of the screens of 1998, with black bars beside it.',
    standard: false,
    set: shape,
  })
  settings.add({
    // The name that players know from version 1.5
    name: 'enhanced scaling',
    page: 'Graphics',
    group: 'Screen',
    label: 'Enhanced wide screen scaling',
    hint: 'Off stretches the control panel, as the original does: its buttons are wider.',
    standard: true,
    set: (value: boolean) => widen(!value),
    missing: () => (isWide() ? undefined : 'Only for a picture that is wider than 4:3.'),
  })
  addAll(FROM_ORIGINAL.graphics)
  settings.add({
    name: 'performance',
    page: 'Graphics',
    group: 'Screen',
    label: 'Performance',
    hint: 'Also with F3, or a tap with three fingers.',
    standard: false,
    set: measure,
  })

  addAll(FROM_ORIGINAL.sound)
  settings.add({
    name: 'sound behind',
    page: 'Sound',
    group: 'In the background',
    label: 'Keep playing',
    hint: 'Sounds and music go on while another window is in front.',
    standard: false,
    set: value => void (sound.behind = value),
  })

  // The original reads its file here
  game.hooks.add('apply_default_options', {
    after() {
      started = true
      // On a fast computer it chooses fine land itself. The picture has settings of its own for that
      globals.level_flags_2 |= FINE_LAND
      own.forEach(put)
    },
  })

  function changeSpeed(wanted: number) {
    const by = wanted - 1 - globals.extra_turns
    if (waits) waits--
    else if (by) {
      game.order(CHANGE_SPEED, by)
      waits = ANSWERS
    } else speed = undefined
  }

  return {
    mission() {
      if (!started) return
      // The start of the tutorial has just written this one
      if (read('tutorial seen')) settings.set('tutorial seen', true)
      // A new level has set back some of the others
      own.forEach(put)
      // Its orders do not count in the Rolling Demo
      speed = showsDemo(game) ? undefined : settings.get('game speed')
      waits = 0
    },
    tick({ turn }) {
      const full = isFull()
      if (settings.get('full screen') !== full) settings.set('full screen', full)
      if (!started) return
      for (const name of own) {
        const now = read(name)
        if (now === last.get(name) || rests(name)) continue
        last.set(name, now)
        settings.set(name, now)
      }
      if (turn && speed && !steady && !inMatch() && inMission(game)) changeSpeed(speed)
    },
  }
}

/** Where the settings were before, and the sizes of the screen that one of them meant. */
const [OPTIONS, ORIGINAL_KEYS, PERFORMANCE] = ['options', 'original keys', 'performance']
const SIZES = [1, 1.25, 1.6, 2]

/** Players keep what they have chosen on the pages of the original. Before anybody adds a setting. */
export function takeOver(settings: Settings): void {
  try {
    const options = localStorage.getItem(OPTIONS)
    if (options) {
      const old = { ...JSON.parse(options) } as Partial<Memory> & { size?: number; sharp?: number }
      for (const name of heldNames) {
        const { at, read } = HELD[name]
        const held = old[at]
        if (held !== undefined) settings.set(name, read(held))
      }
      if (old.sharp) settings.set('smooth edges', 'off')
      if (old.size) settings.set('world seen', SIZES[old.size])
    }
    if (localStorage.getItem(ORIGINAL_KEYS) !== null) settings.set('original keys', true)
    if (localStorage.getItem(PERFORMANCE) === 'true') settings.set('performance', true)
    for (const place of [OPTIONS, ORIGINAL_KEYS, PERFORMANCE]) localStorage.removeItem(place)
  } catch {
    // Broken, or the browser refuses
  }
}
