/**
 * The light of an hour of the day, and the colours of the sky. They are our own in all missions. The sky of the
 * original only says at which hour a mission begins. While the time runs, each picture has the light of its own
 * moment, without steps. It is only for the eye: the engine knows nothing of it.
 */
import { Color } from 'three/webgpu'
import { TURN } from '../../../bridge/clock.ts'
import type { Sky } from '../../parts.ts'
import type { Heaven } from './heaven.ts'
import { type Hues, paintedFor, ROWS } from './hues.ts'
import { type Air, PLAIN } from './moods.ts'

/** What an hour looks like. */
interface Light {
  /** Light of sun or moon, and how much of it falls on flat ground. */
  light: [colour: string, flat: number]
  /** As in `Mood`. */
  sky: [above: string, below: string, strength: number]
  /** The sky at the horizon, over it and high up, and what the sun adds low down under it. */
  hues: [low: string, middle: string, high: string]
  glow: [colour: string, strength: number]
  /** As in `Hues`. */
  clouds: [bright: string, body: string, dark: string]
  haze: number
  lamps: number
  /** 1 while the moon is in the sky. */
  night: number
}

/** Hours at which the sun, and the moon, stand where the light of a mission comes from. */
export const [USUAL, MOONLIT] = [9, 22.55]
/** The hours at which missions begin, by the time that their sky is painted for. */
export const BEGINS = { day: USUAL, evening: 17.8, night: MOONLIT }
/** The sun gives light from the first to the second, and the moon from there to the first. */
const [MORNING, EVENING] = [5.6, 20]
/** Hours of a day, and so much of its time belongs to the sun. */
const DAY = 24
const SUNNY = 0.65
/** Degrees of sun and moon at their highest, and how long they stay low: so `USUAL` has the usual height. */
const LONG = 1.5
const HIGHEST = PLAIN.sun[1] / Math.SQRT1_2 ** LONG
/** The light on the land is never flatter than this, in degrees, or all would lie in shadow. */
const FLATTEST = 16
/** What is lit from the side is never lit more than this height of the sun would do, as a sine. */
const STEEP = 0.36
/** Clouds have their full shadow when so much light falls on flat ground. */
const CASTS = 0.25
/** Seconds without a turn after which the game stands still. */
const STANDS = 0.3

const DAYLIGHT: Light = {
  light: ['#fff8ee', 1.15 * Math.sin((PLAIN.sun[1] * Math.PI) / 180)],
  sky: ['#e2e8ff', '#ece6dc', 0.38],
  hues: ['#cde4f8', '#83b8ec', '#4489d8'],
  glow: ['#fff0d0', 0],
  clouds: ['#ffffff', '#dfe8f4', '#8fa6c6'],
  haze: PLAIN.haze,
  lamps: PLAIN.lamps,
  night: 0,
}
const NIGHT: Light = {
  light: ['#9db8ff', 0.21],
  sky: ['#93adff', '#7484b8', 0.27],
  hues: ['#111d3c', '#08112b', '#03081a'],
  glow: ['#9db8ff', 0.02],
  clouds: ['#54669a', '#303e64', '#151d36'],
  haze: 0.4,
  lamps: 1.7,
  night: 1,
}
/** Between night and day: neither sun nor moon has light. */
const EARLY: Light = {
  light: ['#ffc4b0', 0],
  sky: ['#b4bcff', '#9088b0', 0.5],
  hues: ['#a88fae', '#5f6699', '#2c3c72'],
  glow: ['#ffb090', 0],
  clouds: ['#c9b0cc', '#8d86ac', '#4c5078'],
  haze: 0.5,
  lamps: 1.1,
  night: 0,
}
const LATE: Light = {
  light: ['#ff9a5c', 0],
  sky: ['#b0a8f4', '#94809c', 0.54],
  hues: ['#a8697c', '#5c4c84', '#28305f'],
  glow: ['#ff8a50', 0],
  clouds: ['#c08898', '#7f6890', '#3e3d66'],
  haze: 0.5,
  lamps: 1.1,
  night: 0,
}
const DAWN: Light = {
  light: ['#ffc9ae', 0.46],
  sky: ['#cdd0ff', '#d4b8c0', 0.49],
  hues: ['#f3c3bc', '#b9a8cc', '#6f8cc4'],
  glow: ['#ffb088', 0.45],
  clouds: ['#ffdccc', '#e4b9c2', '#8c84ac'],
  haze: 0.5,
  lamps: 0.55,
  night: 0,
}
const DUSK: Light = {
  light: ['#ffa45a', 0.6],
  sky: ['#c8bcf0', '#d8a890', 0.48],
  hues: ['#f0a070', '#b87c94', '#54609c'],
  glow: ['#ff8038', 0.7],
  clouds: ['#ffbc88', '#dc9088', '#66587e'],
  haze: 0.5,
  lamps: 0.6,
  night: 0,
}
/** The day. From one hour to the next all runs smoothly. */
const HOURS: [hour: number, light: Light][] = [
  [4.4, NIGHT],
  [MORNING, EARLY],
  [6.5, DAWN],
  [USUAL, DAYLIGHT],
  [12, { ...DAYLIGHT, light: ['#fffcf6', 0.8], haze: 0.32, lamps: 0.3 }],
  [16.2, { ...DAYLIGHT, light: ['#fff2dc', 0.72] }],
  [18.9, DUSK],
  [EVENING, LATE],
  [21.5, NIGHT],
]

const COLOURS = [
  'light',
  'above',
  'below',
  'low',
  'middle',
  'high',
  'glow',
  'bright',
  'body',
  'dark',
] as const
const NUMBERS = ['flat', 'open', 'haze', 'lamps', 'night'] as const
/** The same, all linear. */
type Shown = Record<(typeof COLOURS)[number], Color> & Record<(typeof NUMBERS)[number], number>

function shownOf({ light, sky, hues, glow, clouds, haze, lamps, night }: Light): Shown {
  const [low, middle, high] = hues.map(one => new Color(one)) as [Color, Color, Color]
  const [bright, body, dark] = clouds.map(one => new Color(one)) as [Color, Color, Color]
  return {
    light: new Color(light[0]),
    flat: light[1],
    above: new Color(sky[0]),
    below: new Color(sky[1]),
    open: sky[2],
    low,
    middle,
    high,
    bright,
    body,
    dark,
    haze,
    lamps,
    night,
    glow: new Color(glow[0]).multiplyScalar(glow[1]),
  }
}
const SHOWN = HOURS.map(([hour, light]) => [hour, shownOf(light)] as const)

/** Made once, because it is worked out for every picture. */
const now = shownOf(DAYLIGHT)
/** The light of an hour, 0 to 24. The next call changes it. */
export function lightAt(hour: number): Shown {
  const next = SHOWN.findIndex(([at]) => at > hour)
  const [to, two] = SHOWN[Math.max(next, 0)]!
  const [from, one] = SHOWN.at(next < 0 ? -1 : next - 1)!
  const way = ((hour - from + DAY) % DAY) / ((to - from + DAY) % DAY)
  const part = way * way * (3 - 2 * way)
  for (const name of COLOURS) now[name].lerpColors(one[name], two[name], part)
  for (const name of NUMBERS) now[name] = one[name] + (two[name] - one[name]) * part
  return now
}

/** The sun is in the sky, and not the moon. */
const isSunny = (hour: number): boolean => hour >= MORNING && hour < EVENING

/**
 * Where sun or moon stand, in degrees: around as in `Mood`, and above the horizon. They rise on the right
 * of the map and sink on its left. One goes down on one side as the other comes up on the other.
 */
export function placeAt(hour: number): [around: number, high: number] {
  const noon = DAY / 2
  const isDay = isSunny(hour)
  /** Hours from noon to where both rise, and where they set. The afternoon is longer than the morning. */
  const half = noon - MORNING
  const night = (hour - EVENING + DAY) % DAY
  const since = !isDay
    ? half * ((2 * night) / (MORNING - EVENING + DAY) - 1)
    : hour < noon
      ? hour - noon
      : ((hour - noon) * half) / (EVENING - noon)
  const way = Math.cos((since * Math.PI) / noon)
  return [-15 * since, HIGHEST * (way > 0 ? way ** LONG : way)]
}

/** The hour after so many seconds, if a day takes so many minutes. */
export function later(hour: number, seconds: number, minutes: number): number {
  let [at, left] = [hour, seconds / (60 * minutes)]
  // The night goes faster. A change between them may lie on the way
  while (left > 0) {
    const isDay = isSunny(at)
    const pace = isDay ? (EVENING - MORNING) / SUNNY : (DAY - EVENING + MORNING) / (1 - SUNNY)
    const until = isDay ? EVENING - at : (MORNING - at + DAY) % DAY
    const step = Math.min(left * pace, until)
    left = step < until ? 0 : left - step / pace
    at = step < until ? (at + step) % DAY : isDay ? EVENING : MORNING
  }
  return at
}

export class Daytime {
  /** One layer of clouds hides all the sky. */
  private isClosed = false
  /** The hour that the sky shows. */
  private shown = NaN
  /** The time of the last picture, the last turn, and when that was. */
  private time = NaN
  private turn = NaN
  private played = NaN
  /** The hour at which this mission has begun. */
  private first: number = USUAL

  /** Another mission begins, after so many turns if it was saved. If it goes on the hour stays. */
  mission(hues: Hues, turn: number, sky: Sky, goesOn = false): void {
    this.isClosed = hues.isClosed
    this.shown = NaN
    this.time = NaN
    this.first = BEGINS[paintedFor(hues)]
    if (goesOn) return
    sky.hour = sky.runs ? later(this.first, (turn * TURN) / 1000, sky.minutes) : this.first
  }

  /**
   * A new picture at this time of the game, in seconds. Says whether all of the light was written anew. `match`: the
   * seconds of a match until now. All players have the same hour, also who has come late or was away.
   */
  look(time: number, turn: number, sky: Sky, air: Air, heaven: Heaven, match?: number): boolean {
    // After loading a game the time may be another one
    const step = time - this.time
    this.time = time
    if (turn !== this.turn) this.played = time
    this.turn = turn
    if (sky.runs && match !== undefined) sky.hour = later(this.first, match, sky.minutes)
    else if (sky.runs && step > 0 && step < 1 && time - this.played < STANDS)
      sky.hour = later(sky.hour, step, sky.minutes)
    if (sky.hour === this.shown) return false
    this.shown = sky.hour
    shine(sky.hour % DAY, this.isClosed, air, heaven)
    return true
  }
}

function shine(hour: number, isClosed: boolean, air: Air, heaven: Heaven): void {
  lightAt(hour)
  const [around, high] = placeAt(hour)
  const held = Math.max(high, FLATTEST)
  const steep = Math.max(Math.sin((held * Math.PI) / 180), STEEP)
  air.show({
    ...PLAIN,
    sun: [around, held],
    light: [now.light, now.flat / steep],
    sky: [now.above, now.below, now.open],
    haze: now.haze,
    lamps: now.lamps,
  })
  air.rise = (high * Math.PI) / 180
  heaven.dye(huesAt(now, isClosed))
  air.night.value = now.night
  air.isMoon.value = Number(!isSunny(hour))
  // They turn from the sun to the moon while neither has light
  air.cover.value.y *= Math.min(now.flat / CASTS, 1)
}

const seen: Hues = {
  rows: new Float32Array(ROWS * 6),
  clouds: [new Color(), new Color(), new Color()],
  isClosed: false,
}
const colour = new Color()
/** The colours of the sky at an hour. The next call changes them. */
export function huesAt(
  { low, middle, high, glow, bright, body, dark }: Shown,
  isClosed: boolean
): Hues {
  const { rows } = seen
  for (let row = 0; row < ROWS; row++) {
    const up = row / (ROWS - 1)
    if (up < 0.5) colour.lerpColors(low, middle, 2 * up)
    else colour.lerpColors(middle, high, 2 * up - 1)
    colour.toArray(rows, 6 * row)
    // Under the sun
    const near = (1 - up) ** 2
    colour.r += glow.r * near
    colour.g += glow.g * near
    colour.b += glow.b * near
    colour.toArray(rows, 6 * row + 3)
  }
  ;[bright, body, dark].forEach((one, i) => void seen.clouds[i]!.copy(one))
  seen.isClosed = isClosed
  return seen
}
