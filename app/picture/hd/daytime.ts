/**
 * The light of an hour of the day, over the light that the mission has. Without an hour all stays as the
 * mission has it. It is only for the eye: the rules know nothing of it.
 */
import { Color } from 'three/webgpu'
import type { Sky } from '../../parts.ts'
import type { Heaven } from './heaven.ts'
import { type Hues, ROWS } from './hues.ts'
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

/** The hour at which the sun stands where the mission has it. */
export const USUAL = 9
/** The sun gives no light after the second and before the first, and the moon only then. */
const [MORNING, EVENING] = [5.6, 18.4]
/** Degrees of sun and moon at their highest, and how long they stay low: so `USUAL` has the usual height. */
const [HIGHEST, LONG] = [64, 1.5]
/** The light on the land is never flatter than this, in degrees, or all would lie in shadow. */
const FLATTEST = 13
/** What is lit from the side is never lit more than this height of the sun would do, as a sine. */
const STEEP = 0.36
/** The clock goes in minutes, a quarter of a degree each: the shadows make one small step and rest. */
const STEPS = 60
/** Hours of a day. */
const DAY = 24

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
  light: ['#9db8ff', 0.3],
  sky: ['#93adff', '#7484b8', 0.34],
  hues: ['#1c2f5c', '#101f48', '#081230'],
  glow: ['#9db8ff', 0.02],
  clouds: ['#7389c0', '#465884', '#222d4e'],
  share: 0.97,
  haze: 0.4,
  lamps: 1.1,
  night: 1,
}
/** Between night and day: neither sun nor moon has light. */
const EARLY: Light = {
  light: ['#ffc4b0', 0],
  sky: ['#b4bcff', '#9088b0', 0.46],
  hues: ['#a88fae', '#5f6699', '#2c3c72'],
  glow: ['#ffb090', 0],
  clouds: ['#c9b0cc', '#8d86ac', '#4c5078'],
  share: 0.9,
  haze: 0.5,
  lamps: 0.85,
  night: 0,
}
const LATE: Light = {
  light: ['#ff9a5c', 0],
  sky: ['#b0a8f4', '#94809c', 0.44],
  hues: ['#a8697c', '#5c4c84', '#28305f'],
  glow: ['#ff8a50', 0],
  clouds: ['#c08898', '#7f6890', '#3e3d66'],
  share: 0.9,
  haze: 0.5,
  lamps: 0.85,
  night: 0,
}
const DAWN: Light = {
  light: ['#ffc9ae', 0.46],
  sky: ['#cdd0ff', '#d4b8c0', 0.42],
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
  sky: ['#c8bcf0', '#d8a890', 0.4],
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

/** Between two lights. All colours are linear. */
function between(one: Light, two: Light, part: number) {
  const colour = (from: string, to: string) => new Color(from).lerp(new Color(to), part)
  const number = (from: number, to: number) => from + (to - from) * part
  const three = (from: Light['hues'], to: Light['hues']) =>
    from.map((own, i) => colour(own, to[i]!)) as [Color, Color, Color]
  return {
    light: colour(one.light[0], two.light[0]),
    flat: number(one.light[1], two.light[1]),
    above: colour(one.sky[0], two.sky[0]),
    below: colour(one.sky[1], two.sky[1]),
    open: number(one.sky[2], two.sky[2]),
    hues: three(one.hues, two.hues),
    glow: colour(one.glow[0], two.glow[0]).multiplyScalar(number(one.glow[1], two.glow[1])),
    clouds: three(one.clouds, two.clouds),
    share: number(one.share, two.share),
    haze: number(one.haze, two.haze),
    lamps: number(one.lamps, two.lamps),
    night: number(one.night, two.night),
  }
}

/** The light of an hour, 0 to 24. */
export function lightAt(hour: number) {
  const next = HOURS.findIndex(([at]) => at > hour)
  const [to, last] = [HOURS[Math.max(next, 0)]!, HOURS.at(next < 0 ? -1 : next - 1)!]
  const long = (to[0] - last[0] + DAY) % DAY
  const part = ((hour - last[0] + DAY) % DAY) / long
  return between(last[1], to[1], part * part * (3 - 2 * part))
}

/**
 * Where sun or moon stand, in degrees: around as in `Mood`, and above the horizon. They rise on the right
 * of the map and sink on its left.
 */
export function placeAt(hour: number): [around: number, high: number] {
  const isDay = hour >= MORNING && hour < EVENING
  const noon = DAY / 2
  const since = isDay
    ? hour - noon
    : ((hour > noon ? hour - DAY : hour) * noon) / (DAY - EVENING + MORNING)
  const way = Math.cos((since * Math.PI) / noon)
  return [-15 * since, HIGHEST * Math.sign(way) * Math.abs(way) ** LONG]
}

export class Daytime {
  private hues: Hues | undefined
  /** What the sky shows, in minutes, or nothing if it is the mission's own. */
  private shown: number | undefined
  /** The time of the last picture. */
  private time = NaN

  /** Another mission begins. The heaven has just taken these colours. */
  mission(hues: Hues): void {
    this.hues = hues
    this.shown = undefined
    this.time = NaN
  }

  /** A new picture at this time of the game, in seconds. Says whether all of the light was written anew. */
  look(time: number, sky: Sky, air: Air, heaven: Heaven): boolean {
    // After loading a game the time may be another one
    const step = time - this.time
    this.time = time
    if (sky.runs && step > 0 && step < 1) {
      sky.hour = ((sky.hour ?? USUAL) + (step * DAY) / (60 * sky.minutes)) % DAY
    }
    const { hues, shown } = this
    const wanted = sky.hour === undefined ? undefined : Math.round(sky.hour * STEPS) % (DAY * STEPS)
    if (!hues || wanted === shown) return false
    this.shown = wanted
    if (wanted === undefined) {
      air.show(PLAIN)
      heaven.dye(hues)
    } else shine(wanted / STEPS, hues, air, heaven)
    return true
  }
}

function shine(hour: number, own: Hues, air: Air, heaven: Heaven): void {
  const now = lightAt(hour)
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
}

/** The colours of the sky: those of the hour, with something of the mission's own. */
export function huesAt(now: ReturnType<typeof lightAt>, own: Hues): Hues {
  // A mission in the evening has no sky of the day, so by day it takes ours
  const dark = 1 - Math.min(Math.max(...own.rows.subarray(0, 3)) / 0.4, 1)
  const share = Math.max(now.share, dark)
  const rows = new Float32Array(own.rows.length)
  const [low, middle, high] = now.hues
  const [colour, beside, under] = [new Color(), new Color(), new Color()]
  for (let row = 0; row < ROWS; row++) {
    const up = row / (ROWS - 1)
    if (up < 0.5) colour.copy(low).lerp(middle, 2 * up)
    else colour.copy(middle).lerp(high, 2 * up - 1)
    beside.fromArray(own.rows, 6 * row)
    // What is painted under the sun goes with the day, or it would jump from the sun to the moon
    under.fromArray(own.rows, 6 * row + 3).lerp(beside, share)
    beside.lerp(colour, share).toArray(rows, 6 * row)
    under.lerp(colour, share)
    const near = (1 - up) ** 2
    under.r += now.glow.r * near
    under.g += now.glow.g * near
    under.b += now.glow.b * near
    under.toArray(rows, 6 * row + 3)
  }
  const clouds = own.clouds.map((one, i) => one.clone().lerp(now.clouds[i]!, share))
  return { rows, clouds: clouds as Hues['clouds'], isClosed: own.isClosed }
}
