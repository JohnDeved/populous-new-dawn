/**
 * The light of an hour of the day, over the light that the mission has. Without an hour all stays as the
 * mission has it. While the time runs, each picture has the light of its own moment, without steps. It is
 * only for the eye: the rules know nothing of it.
 */
import { Color } from 'three/webgpu'
import { TURN } from '../../../game/clock.ts'
import type { Sky } from '../../parts.ts'
import type { Heaven } from './heaven.ts'
import { brightness, type Hues, isDark, isNight, ROWS } from './hues.ts'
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
  /** So much of these colours is in place of the mission's own, 0 to 1. */
  share: number
  haze: number
  lamps: number
  /** 1 while the moon is in the sky. */
  night: number
}

/** Hours at which the sun, and the moon, stand where the light of a mission comes from. */
export const [USUAL, MOONLIT] = [9, 21.375]
/** The sun gives light from the first to the second, and the moon from there to the first. */
const [MORNING, EVENING] = [5.6, 18.4]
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
/** Seconds of the game from the light of the mission to that of the hour. */
const BLENDS = 60
/** Seconds without a turn after which the game stands still. */
const STANDS = 0.3

const DAYLIGHT: Light = {
  light: ['#fff8ee', 1.15 * Math.sin((PLAIN.sun[1] * Math.PI) / 180)],
  sky: ['#e2e8ff', '#ece6dc', 0.38],
  hues: ['#cde4f8', '#83b8ec', '#4489d8'],
  glow: ['#fff0d0', 0],
  clouds: ['#ffffff', '#dfe8f4', '#8fa6c6'],
  share: 0,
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
  share: 0.97,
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
  share: 0.9,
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
  share: 0.9,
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
  share: 0.85,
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
  share: 0.85,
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
  [15, { ...DAYLIGHT, light: ['#fff2dc', 0.72] }],
  [17.5, DUSK],
  [EVENING, LATE],
  [19.8, NIGHT],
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
const NUMBERS = ['flat', 'open', 'share', 'haze', 'lamps', 'night'] as const
/** The same, all linear. */
type Shown = Record<(typeof COLOURS)[number], Color> & Record<(typeof NUMBERS)[number], number>

function shownOf({ light, sky, hues, glow, clouds, share, haze, lamps, night }: Light): Shown {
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
    share,
    haze,
    lamps,
    night,
    glow: new Color(glow[0]).multiplyScalar(glow[1]),
  }
}
const SHOWN = HOURS.map(([hour, light]) => [hour, shownOf(light)] as const)
const PLAINLY = shownOf(DAYLIGHT)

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

/**
 * Where sun or moon stand, in degrees: around as in `Mood`, and above the horizon. They rise on the right
 * of the map and sink on its left. One goes down on one side as the other comes up on the other.
 */
export function placeAt(hour: number): [around: number, high: number] {
  const noon = DAY / 2
  const isDay = hour >= MORNING && hour < EVENING
  const since = isDay
    ? hour - noon
    : ((hour > noon ? hour - DAY : hour) * (EVENING - noon)) / MORNING
  const way = Math.cos((since * Math.PI) / noon)
  return [-15 * since, HIGHEST * (way > 0 ? way ** LONG : way)]
}

/** The hour after so many seconds, if a day takes so many minutes. */
export function later(hour: number, seconds: number, minutes: number): number {
  let [at, left] = [hour, seconds / (60 * minutes)]
  // The night goes faster. A change between them may lie on the way
  while (left > 0) {
    const isDay = at >= MORNING && at < EVENING
    const pace = isDay ? (EVENING - MORNING) / SUNNY : (DAY - EVENING + MORNING) / (1 - SUNNY)
    const until = isDay ? EVENING - at : (MORNING - at + DAY) % DAY
    const step = Math.min(left * pace, until)
    left = step < until ? 0 : left - step / pace
    at = step < until ? (at + step) % DAY : isDay ? EVENING : MORNING
  }
  return at
}

export class Daytime {
  private hues: Hues | undefined
  /** What the sky shows: an hour, or nothing if it is the mission's own light, and how much is left of that. */
  private shown: number | undefined
  private shownRest = 0
  /** Seconds until the light of the mission is gone. */
  private rest = 0
  /** The hour to which the time has run. Another one in the sky is one that the player has picked. */
  private ran: number | undefined
  /** The time of the last picture, the last turn, and when that was. */
  private time = NaN
  private turn = NaN
  private played = NaN

  /** Another mission begins, after so many turns if it was saved. The heaven has just taken these colours. */
  mission(hues: Hues, turn: number, sky: Sky): void {
    this.hues = hues
    this.shown = undefined
    this.time = NaN
    sky.first = this.first
    if (!sky.runs) return
    const seconds = (turn * TURN) / 1000
    this.ran = sky.hour = later(this.first, seconds, sky.minutes)
    this.rest = Math.max(BLENDS - seconds, 0)
  }

  /** The hour with which the light of the mission goes on. */
  private get first(): number {
    return this.hues && isDark(this.hues) ? MOONLIT : USUAL
  }

  /**
   * A new picture at this time of the game, in seconds. Says whether all of the light was written anew.
   */
  look(time: number, turn: number, sky: Sky, air: Air, heaven: Heaven): boolean {
    // After loading a game the time may be another one
    const step = time - this.time
    this.time = time
    if (turn !== this.turn) this.played = time
    this.turn = turn
    if (sky.hour !== undefined && sky.hour !== this.ran) this.rest = 0
    if (!sky.runs) this.rest = 0
    else if (sky.hour === undefined) {
      sky.hour = this.first
      this.rest = BLENDS
    } else if (step > 0 && step < 1 && time - this.played < STANDS) {
      sky.hour = later(sky.hour, step, sky.minutes)
      this.rest = Math.max(this.rest - step, 0)
    }
    const { hues, rest } = this
    const { hour } = sky
    this.ran = hour
    if (!hues || (hour === this.shown && rest === this.shownRest)) return false
    this.shown = hour
    this.shownRest = rest
    if (hour === undefined) {
      air.show(PLAIN)
      heaven.dye(hues)
    } else shine(hour % DAY, rest / BLENDS, hues, air, heaven)
    return true
  }
}

/** `rest`: so much is left of the light of the mission, 0 to 1. */
function shine(hour: number, rest: number, own: Hues, air: Air, heaven: Heaven): void {
  lightAt(hour)
  now.share = Math.max(now.share, 0.9 * (1 - dayOf(own)))
  const soft = rest * rest * (3 - 2 * rest)
  for (const name of ['light', 'above', 'below'] as const) now[name].lerp(PLAINLY[name], soft)
  for (const name of ['flat', 'open', 'haze', 'lamps'] as const)
    now[name] += (PLAINLY[name] - now[name]) * soft
  now.night += (Number(isNight(own)) - now.night) * soft
  now.share *= 1 - soft
  now.glow.multiplyScalar(1 - soft)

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
  heaven.dye(huesAt(now, own))
  air.night.value = now.night
  // They turn from the sun to the moon while neither has light
  air.cover.value.y *= Math.min(now.flat / CASTS, 1)
}

const part = (value: number) => Math.min(Math.max(value, 0), 1)
/** 1 for a sky of the day, 0 for one of an evening or a night: those are red or dark. */
function dayOf({ rows }: Hues): number {
  const middle = 6 * (ROWS >> 1)
  const [red, green, blue] = [rows[middle]!, rows[middle + 1]!, rows[middle + 2]!]
  return (
    part((blue - red) * 10 + 0.5) * part((brightness({ r: red, g: green, b: blue }) - 0.06) / 0.06)
  )
}

const seen: Hues = {
  rows: new Float32Array(ROWS * 6),
  clouds: [new Color(), new Color(), new Color()],
  isClosed: false,
}
const [colour, beside, under] = [new Color(), new Color(), new Color()]
/** The colours of the sky: those of the hour, with something of the mission's own. The next call changes them. */
export function huesAt(
  { low, middle, high, glow, bright, body, dark, share }: Shown,
  own: Hues
): Hues {
  const { rows } = seen
  for (let row = 0; row < ROWS; row++) {
    const up = row / (ROWS - 1)
    if (up < 0.5) colour.lerpColors(low, middle, 2 * up)
    else colour.lerpColors(middle, high, 2 * up - 1)
    beside.fromArray(own.rows, 6 * row)
    // What is painted under the sun goes with the day, or it would jump from the sun to the moon
    under.fromArray(own.rows, 6 * row + 3).lerp(beside, share)
    beside.lerp(colour, share).toArray(rows, 6 * row)
    under.lerp(colour, share)
    const near = (1 - up) ** 2
    under.r += glow.r * near
    under.g += glow.g * near
    under.b += glow.b * near
    under.toArray(rows, 6 * row + 3)
  }
  ;[bright, body, dark].forEach((one, i) => seen.clouds[i]!.lerpColors(own.clouds[i]!, one, share))
  seen.isClosed = own.isClosed
  return seen
}
