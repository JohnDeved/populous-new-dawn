/**
 * The weather of 2D-HD: a few numbers that change softly, and that all others read. It is only for the eye.
 * Each mission has its own, always the same, with the clock of the game: it stands still in a pause. The rules
 * and the recordings know nothing of it.
 */
import { uniform } from 'three/tsl'
import { Color } from 'three/webgpu'
import type { Weathers } from '../../parts.ts'
import { dice } from './clouds.ts'
import type { Air } from './moods.ts'

/** All from 0 to 1 if nothing else is said. */
interface Sky {
  /**
   * So much larger the clouds are, as a part of their thickness, how much one closed layer hides the sky behind
   * them, and how much of their shadows is left.
   */
  cover: number
  overcast: number
  shadow: number
  /** Light of the sun and of the sky beside the usual, how warm the sun is, and how much lighter shade gets. */
  sun: number
  sky: number
  warm: number
  /** So much of the hue of the sky goes, and so bright it is then. */
  grey: number
  bright: number
  /** So much more the far land fades, and so much nearer that begins. */
  haze: number
  near: number
  /** What falls or blows. */
  rain: number
  snow: number
  ash: number
  dust: number
  mist: number
  /** Beside the usual wind, and how far aside falls what falls, for each unit down. */
  wind: number
  slant: number
  /** How often it flashes. */
  flashes: number
  /** Heat over the ground, for the film. */
  heat: number
}

const CLEAR: Sky = {
  cover: 0,
  overcast: 0,
  shadow: 1,
  sun: 1,
  sky: 1,
  warm: 0,
  grey: 0,
  bright: 1,
  haze: 0,
  near: 0,
  rain: 0,
  snow: 0,
  ash: 0,
  dust: 0,
  mist: 0,
  wind: 1,
  slant: 0.1,
  flashes: 0,
  heat: 0,
}
/** What each kind has other than a clear day. Together sun and sky never give so little light that people get lost. */
const KINDS = {
  clear: {},
  sun: {
    near: 0.35,
    grey: 0.22,
    cover: -0.5,
    sun: 1.5,
    sky: 0.85,
    warm: 0.6,
    bright: 1.3,
    haze: 0.25,
    wind: 0.6,
    heat: 1,
  },
  overcast: {
    overcast: 0.8,
    cover: 0.1,
    shadow: 0.3,
    sun: 0.42,
    sky: 1.5,
    grey: 0.6,
    bright: 0.8,
    haze: 0.2,
  },
  rain: {
    overcast: 0.95,
    cover: 0.12,
    shadow: 0.1,
    sun: 0.24,
    sky: 1.5,
    grey: 0.75,
    bright: 0.62,
    haze: 0.38,
    near: 0.35,
    rain: 0.45,
    wind: 1.3,
    slant: 0.2,
  },
  storm: {
    overcast: 1,
    cover: 0.3,
    shadow: 0.1,
    sun: 0.16,
    sky: 1.32,
    grey: 0.85,
    bright: 0.32,
    haze: 0.42,
    near: 0.5,
    rain: 1,
    wind: 2.3,
    slant: 0.48,
    flashes: 1,
  },
  snow: {
    overcast: 0.92,
    cover: 0.1,
    shadow: 0.1,
    sun: 0.45,
    sky: 1.6,
    grey: 0.6,
    bright: 0.95,
    haze: 0.35,
    near: 0.3,
    snow: 0.55,
    wind: 0.8,
    slant: 0.35,
  },
  blizzard: {
    overcast: 1,
    cover: 0.2,
    shadow: 0.05,
    sun: 0.28,
    sky: 1.75,
    grey: 0.8,
    bright: 0.85,
    haze: 0.6,
    near: 0.85,
    snow: 1,
    wind: 2.4,
    slant: 1.5,
  },
  mist: {
    overcast: 0.35,
    mist: 1,
    cover: 0,
    shadow: 0.5,
    sun: 0.7,
    sky: 1.25,
    grey: 0.35,
    haze: 0.5,
    near: 0.7,
    wind: 0.4,
  },
  dust: { sun: 0.75, sky: 1.25, warm: 0.6, haze: 0.4, near: 0.6, dust: 1, wind: 2.1, slant: 5 },
  ash: {
    overcast: 0.6,
    cover: 0.1,
    shadow: 0.3,
    sun: 0.6,
    sky: 1.15,
    grey: 0.3,
    bright: 0.7,
    haze: 0.3,
    near: 0.3,
    ash: 1,
    slant: 0.3,
  },
} satisfies Record<string, Partial<Sky>>
type Kind = keyof typeof KINDS

/** Landscapes by the letters of their files. All others are mild. */
const CLIMATES: [banks: string, climate: Climate][] = [
  ['gho', 'cold'],
  ['245lm', 'desert'],
  ['tu', 'lava'],
]
type Climate = 'mild' | 'cold' | 'desert' | 'lava'
/** What comes between two fair times, the last ones seldom. */
const COMES: Record<Climate, Kind[]> = {
  mild: ['overcast', 'rain', 'rain', 'mist', 'storm'],
  cold: ['snow', 'snow', 'snow', 'overcast', 'blizzard'],
  desert: ['dust', 'sun', 'sun', 'overcast'],
  lava: ['ash', 'overcast', 'ash', 'storm'],
}
/** Fair weather is one of these. */
const FAIR: Record<Climate, Kind[]> = {
  mild: ['clear', 'clear', 'sun'],
  cold: ['clear'],
  desert: ['sun', 'clear'],
  lava: ['clear', 'ash'],
}
/** What the player has chosen, if that depends on the landscape. */
const wished = (wish: Weathers, climate: Climate): Kind => {
  if (wish === 'changing' || wish === 'off') return 'clear'
  if (wish === 'storm' && climate === 'cold') return 'blizzard'
  if (wish === 'rain' && climate === 'lava') return 'ash'
  return wish
}

/** Seconds of the game: a fair time, a bad one, and from one to the other. */
const [GOOD, BAD, CHANGES] = [
  [360, 540],
  [120, 240],
  [25, 50],
] as const
/** If the player chooses another it comes faster. */
const FAST = 5
/** Seconds until the ground is wet and until it is dry again, and the same for fresh snow. */
const [WETS, DRIES, WHITENS, MELTS] = [35, 110, 280, 150]
/** Seconds between two flashes in a storm, and how long one is. */
const [EVERY, FLASH] = [[5, 16], 1.1] as const
/** The usual speed of what falls, in camera units a second: rain, snow, and what the wind blows. */
const [RAIN, SNOW, DUST] = [2900, 330, 260]
/** All falling comes back after so many units: each falls a whole number of quarters as fast. */
const ROUND = 32768

const between = ([from, to]: readonly [number, number], part: number) => from + (to - from) * part
/** `keys` of a sky, once. */
const PARTS = Object.keys(CLEAR) as (keyof Sky)[]

/** The colours of `Air` that change, as they are in clear weather. */
const TONES = [
  'light',
  'above',
  'below',
  'low',
  'middle',
  'high',
  'haze',
  'bright',
  'body',
  'dark',
] as const

export class Weather {
  readonly now: Sky = { ...CLEAR }
  /** Water on the ground, and fresh snow on ground and roofs. */
  readonly wet = uniform(0)
  readonly fresh = uniform(0)
  /** So many times stronger than its own the wind of any weather is. */
  strength = 1
  /** Beside the usual wind. */
  get wind(): number {
    return this.now.wind * this.strength
  }
  /** Seconds of the wind: it runs faster in a storm. */
  blown = 0
  /** How far lines and flakes have fallen, and how strong the present flash is. */
  lines = 0
  /** So much more aside all falls in the present gust: about 1. */
  gust = 1
  flakes = 0
  flash = 0

  private wish: Weathers = 'clear'
  private climate: Climate = 'mild'
  /** The kind that it is or becomes. */
  kind: Kind = 'clear'
  private random = dice(1)
  private from: Sky = { ...CLEAR }
  private to: Sky = { ...CLEAR }
  /** Seconds since the change began and how long it takes, and until the next one. */
  private since = 0
  private lasts = 0
  private left = 0
  private isFair = true
  /** The time of the last picture, or none. */
  private time = NaN
  /** Seconds since the last flash and until the next one. */
  private struck = Infinity
  private next = 0
  private readonly usual = Object.fromEntries(TONES.map(name => [name, new Color()])) as Record<
    (typeof TONES)[number],
    Color
  >
  private readonly cover = { x: 0, y: 0 }
  private hazy = 0

  /** Another mission begins. `bank`: of its landscape. The colours of `air` are those of its clear day. */
  mission(seed: number, bank: string, wish: Weathers, air: Air): void {
    this.random = dice(977 * seed)
    this.climate = CLIMATES.find(([banks]) => banks.includes(bank))?.[1] ?? 'mild'
    this.takes(air)
    this.wish = wish
    this.isFair = true
    this.time = NaN
    this.struck = Infinity
    this.next = between(EVERY, this.random())
    this.left = between(GOOD, this.random())
    this.turnTo(wished(wish, this.climate), 0)
    this.move(0)
    this.wet.value = Math.min(this.now.rain * 2, 1)
    this.fresh.value = Math.min(this.now.snow * 2, 1)
  }

  /** Takes over the light of a clear hour. All of `TONES`, `cover` and `hazy` have to be new in it. */
  takes(air: Air): void {
    for (const name of TONES) this.usual[name].copy(air[name].value)
    const { x, y } = air.cover.value
    this.cover.x = x
    this.cover.y = y
    this.hazy = air.hazy.value
  }

  private turnTo(kind: Kind, lasts: number): void {
    this.kind = kind
    this.from = { ...this.now }
    this.to = { ...CLEAR, ...KINDS[kind] }
    this.since = 0
    this.lasts = lasts
  }

  /** A new picture at this time of the game, in seconds. */
  look(time: number, wish: Weathers, air: Air): void {
    // After loading a game the time may be another one
    const step = time - this.time
    const seconds = step > 0 && step < 1 ? step : 0
    this.time = time
    if (wish !== this.wish) {
      this.wish = wish
      this.turnTo(wished(wish, this.climate), FAST)
    }
    if (wish === 'changing') this.change(seconds)
    this.move(seconds)
    this.strike(seconds)
    this.shine(air)
  }

  private change(seconds: number): void {
    this.left -= seconds
    if (this.left > 0) return
    const { random, climate } = this
    this.isFair = !this.isFair
    const kinds = (this.isFair ? FAIR : COMES)[climate]
    const takes = between(CHANGES, random())
    this.left = takes + between(this.isFair ? GOOD : BAD, random())
    // The last ones of the bad are rare
    const at = this.isFair ? random() : random() * (0.6 + 0.4 * random())
    this.turnTo(kinds[Math.floor(at * kinds.length)]!, takes)
  }

  private move(seconds: number): void {
    const { now, from, to, wet, fresh } = this
    this.since += seconds
    const part = this.lasts ? Math.min(this.since / this.lasts, 1) : 1
    const soft = part * part * (3 - 2 * part)
    for (const name of PARTS) now[name] = from[name] + (to[name] - from[name]) * soft
    this.blown += seconds * (0.7 + 0.3 * this.wind)
    this.lines =
      (this.lines + seconds * (now.dust > now.rain ? DUST : RAIN * (0.85 + 0.35 * now.rain))) %
      ROUND
    const calm = Math.sin(this.blown * 0.7) + Math.sin(this.blown * 1.13 + 2)
    this.gust = 1 + 0.09 * Math.min(this.wind, 2.5) * calm
    this.flakes = (this.flakes + seconds * SNOW * (0.8 + 0.5 * this.wind)) % ROUND
    const near = (has: number, wanted: number, up: number, down: number) =>
      wanted > has ? Math.min(has + seconds / up, wanted) : Math.max(has - seconds / down, wanted)
    wet.value = near(wet.value, Math.min(now.rain * 2, 1), WETS, DRIES)
    fresh.value = near(fresh.value, Math.min(now.snow * 2, 1), WHITENS, MELTS)
  }

  /** Far lightning: two soft flashes, never faster than an eye likes. */
  private strike(seconds: number): void {
    this.struck += seconds
    this.next -= seconds * this.now.flashes
    if (this.next < 0) {
      this.next = between(EVERY, this.random())
      this.struck = 0
      this.where = this.random()
    }
    const at = this.struck
    const pulse = (begins: number, strong: number) =>
      at < begins ? 0 : strong * Math.min((at - begins) / 0.06, 1) * Math.exp((begins - at) / 0.16)
    this.flash = at < FLASH ? pulse(0, 0.7) + pulse(0.26, 1) : 0
  }
  /** Where the last flash is around the world, 0 to 1. */
  private where = 0

  /** The light of this weather. */
  private shine(air: Air): void {
    const { now, usual, flash } = this
    const { r, g, b } = usual.light
    hot.copy(BLEACHED).multiplyScalar(Math.max(r, g, b))
    air.light.value.copy(usual.light).lerp(hot, now.warm).multiplyScalar(now.sun)
    for (const name of ['above', 'below'] as const) {
      air[name].value.copy(usual[name]).multiplyScalar(now.sky + FLASHES * flash)
    }
    const dim = now.bright
    for (const name of ['low', 'middle', 'high', 'haze'] as const) {
      veiled(air[name].value.copy(usual[name]), now.grey, dim + flash * 0.25)
    }
    // Far land bleaches in a blazing sun
    const { haze } = air
    const pale = Math.max(haze.value.r, haze.value.g, haze.value.b)
    haze.value.lerp(hot.copy(BLEACHED).multiplyScalar(pale), 0.55 * now.warm)
    // The sun does not reach clouds that lie close to each other
    const closed = now.overcast
    const heavy = 1 - 0.75 * (1 - Math.min(dim, 1))
    veiled(
      air.bright.value
        .copy(usual.bright)
        .lerp(usual.body, 0.85 * closed)
        .lerp(usual.dark, 0.5 * closed),
      now.grey,
      heavy * Math.min(0.55 + 0.45 * now.sun, 1) + flash * CLOUDS
    )
    // Their forms are soft then, without bright rims
    veiled(
      air.body.value.copy(usual.body).lerp(usual.dark, 0.45 * closed),
      now.grey,
      heavy * 0.95 + flash * 0.8 * CLOUDS
    )
    veiled(air.dark.value.copy(usual.dark), now.grey, Math.min(dim, 1) + flash * 0.4)
    air.overcast.value = now.overcast
    air.cover.value.set(this.cover.x + now.cover, this.cover.y * now.shadow)
    air.hazy.value = Math.min(this.hazy + now.haze, 0.95)
    air.dull.value.set(now.grey, dim)
    air.strike.value.set(2 * Math.PI * (this.where - 0.5), flash)
  }
}

/** The hue of a blazing sun, and how much of the sky's light a flash adds. */
const BLEACHED = new Color('#fff3dc')
const hot = new Color()
const FLASHES = 0.6
/** All clouds take so much of a flash. Those where it is get more, see `Heaven.lit`. */
const CLOUDS = 0.3

/** Less hue, and so bright. The grey of rain is a little blue. */
function veiled(colour: Color, grey: number, bright: number): Color {
  const all = 0.3 * colour.r + 0.6 * colour.g + 0.1 * colour.b
  colour.r += (0.92 * all - colour.r) * grey
  colour.g += (all - colour.g) * grey
  colour.b += (1.12 * all - colour.b) * grey
  return colour.multiplyScalar(bright)
}
