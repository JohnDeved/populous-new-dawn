/**
 * The weather of 2D-HD: a few numbers that change softly, and that all others read. It is only for the eye.
 * Each mission has its own, always the same, with the clock of the game: it stands still in a pause. The engine
 * and the recordings know nothing of it.
 */
import { uniform } from 'three/tsl'
import { Color, Vector2 } from 'three/webgpu'
import type { Weathers } from '../../parts.ts'
import { dice } from './clouds.ts'
import type { Air } from './moods.ts'
import { DRIVEN } from './wet.ts'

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
    haze: 0.9,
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
  dust: {
    overcast: 0.9,
    cover: -0.9,
    shadow: 0.2,
    sun: 0.42,
    sky: 1.5,
    bright: 0.92,
    haze: 0.95,
    near: 0.9,
    dust: 1,
    wind: 2.4,
    slant: 7,
  },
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
  lava: ['ash', 'overcast', 'ash'],
}
/** Fair weather is one of these. */
const FAIR: Record<Climate, Kind[]> = {
  mild: ['clear', 'clear', 'sun'],
  cold: ['clear'],
  desert: ['sun', 'clear'],
  lava: ['clear', 'ash'],
}
/**
 * With what the missions of the campaign and the maps of matches begin, by their sky in the original, their land and
 * their name: grey skies bring clouds and rain, snow falls in cold lands and ash over lava, and the last mission begins
 * in a storm. All others begin on a clear day.
 */
const OPENS: Partial<Record<number, Kind>> = {
  4: 'rain',
  6: 'overcast',
  7: 'mist',
  8: 'mist',
  11: 'storm',
  12: 'snow',
  13: 'sun',
  15: 'snow',
  16: 'sun',
  17: 'rain',
  18: 'snow',
  19: 'overcast',
  20: 'overcast',
  21: 'ash',
  22: 'dust',
  23: 'ash',
  25: 'storm',
  // Undiscovered Worlds: No Man's Land is full of lava, Fortress lies in the land of mission 22, and the others by their sky
  56: 'mist',
  57: 'rain',
  58: 'ash',
  60: 'overcast',
  61: 'dust',
  63: 'sun',
  74: 'overcast',
  76: 'storm',
  78: 'mist',
  // Eye of the Storm in the demo
  29: 'storm',
  // Maps for several players: Eye of the Storm, Linked Isles, Two On Two, Craters, Dead Sea and Face Off
  82: 'storm',
  100: 'overcast',
  120: 'sun',
  127: 'ash',
  128: 'mist',
  131: 'snow',
  // Those of the expansion. Barricade, Battlements and Angels lie in the land of mission 22
  85: 'dust',
  86: 'dust',
  101: 'dust',
  // Sliced Beetle and Two-way are parts of Face Off and Two On Two
  96: 'snow',
  97: 'sun',
  // Cog for two and for four: dark green land with pools under a green haze
  95: 'mist',
  124: 'mist',
  // Multiple Choice, the map of the demo and Clockwise have grey clouds
  99: 'overcast',
  134: 'overcast',
  138: 'overcast',
}
/** What the player has chosen, if that depends on the landscape. */
const wished = (wish: Weathers, climate: Climate): Kind => {
  if (wish === 'changing' || wish === 'off') return 'clear'
  if (wish === 'storm' && climate === 'cold') return 'blizzard'
  if (wish === 'storm' && climate === 'desert') return 'dust'
  if (wish === 'rain' && climate === 'lava') return 'ash'
  return wish
}

const isFairOne = (kind: Kind) => kind === 'clear' || kind === 'sun'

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
const [RAIN, SNOW, DUST] = [2900, 330, 330]
/** Clouds of dust go so many times faster than other veils. */
const ROLLS = 4
/** Billows of veils turn into others so often in a second, and those of dust. */
const CHURNS = [0.02, 0.09] as const
/** Streams of sand go so far in a second, see `streaming` in wet.ts. */
const STREAMS = 0.25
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
  /** The same as the eye sees it on its way out. */
  private readonly seen: Sky = { ...CLEAR }
  /** Water on the ground, and fresh snow on ground and roofs. */
  readonly wet = uniform(0)
  readonly fresh = uniform(0)
  /** Sand that streams over the ground: how strong, and how far it has come, in steps of its own: see `streaming`. */
  readonly streams = uniform(new Vector2())

  /** So many times stronger than its own the wind of any weather is. */
  strength = 1
  /** Beside the usual wind. */
  get wind(): number {
    return this.now.wind * this.strength
  }
  /** Seconds of the wind: it runs faster in a storm. */
  blown = 0
  /** The same for veils, that a sandstorm drives faster. */
  rolled = 0
  /** How far their billows have turned into others. Added up, or all of it would run again while the speed changes. */
  churned = 0

  /** How far lines and flakes have fallen, and how strong the present flash is. */
  lines = 0
  /** So much more aside all falls in the present gust: about 1. */
  gust = 1
  flakes = 0
  flash = 0

  private wish: Weathers = 'clear'
  private climate: Climate = 'mild'
  private opens: Kind = 'clear'
  /** The kind that it is or becomes. */
  kind: Kind = 'clear'
  private random = dice(1)
  private from: Sky = { ...CLEAR }
  private to: Sky = { ...CLEAR }
  /** Seconds since the change began and how long it takes. */
  private since = 0
  private lasts = 0
  /** The row of the mission: its kind now, when that began, how long the change to it is, and when it ends. */
  private readonly row = { kind: 'clear' as Kind, begins: 0, lasts: 0, ends: 0, isFair: false }
  /** The time of the last picture, or none. */
  private time = NaN
  /** Chance for the flashes, seconds since the last one and until the next. */
  private luck = dice(2)
  private struck = Infinity
  private next = 0
  private readonly usual = Object.fromEntries(TONES.map(name => [name, new Color()])) as Record<
    (typeof TONES)[number],
    Color
  >
  private readonly cover = { x: 0, y: 0 }
  private hazy = 0

  /** Another mission begins. `bank`: of its landscape. The colours of `air` are those of its clear day. */
  mission(number: number, bank: string, wish: Weathers, air: Air): void {
    this.random = dice(977 * number)
    this.opens = OPENS[number] ?? 'clear'
    this.climate = CLIMATES.find(([banks]) => banks.includes(bank))?.[1] ?? 'mild'
    this.takes(air)
    this.wish = wish
    Object.assign(this.row, { ends: 0, isFair: false })
    this.time = NaN
    this.luck = dice(number)
    this.struck = Infinity
    this.next = between(EVERY, this.luck())
    this.advance(0)
    this.turnTo(wish === 'changing' ? this.row.kind : wished(wish, this.climate), 0)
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

  /**
   * A new picture. `time`: of the mission, in seconds, as saved games have it too. `open`: 0 to 1, how far the
   * eye is on its way out to the planet, from where there is hardly any weather.
   */
  look(time: number, wish: Weathers, air: Air, open = 0): void {
    // After loading a game the time may be another one
    const step = time - this.time
    const seconds = step > 0 && step < 1 ? step : 0
    this.time = time
    const isOther = wish !== this.wish
    this.wish = wish
    const isNext = this.advance(time)
    const { row } = this
    if (wish === 'changing' && (isOther || isNext)) {
      this.turnTo(row.kind, isOther ? FAST : row.lasts)
      // In a loaded game it began long ago
      if (!isOther && time - row.begins > 1) this.move(time - row.begins)
    } else if (isOther) this.turnTo(wished(wish, this.climate), FAST)
    this.move(seconds)
    this.strike(seconds)
    this.shine(air, open)
  }

  /** Goes on in the row of the mission to this time. Whether another kind has begun. */
  private advance(time: number): boolean {
    const { row, random, climate } = this
    let isNext = false
    while (time >= row.ends) {
      isNext = true
      const isFirst = !row.ends
      // After an opening that is not fair comes a fair time, as always
      row.isFair = isFirst ? isFairOne(this.opens) : !row.isFair
      const kinds = (row.isFair ? FAIR : COMES)[climate]
      row.begins = row.ends
      row.lasts = row.begins ? between(CHANGES, random()) : 0
      row.ends = row.begins + row.lasts + between(row.isFair ? GOOD : BAD, random())
      // The last ones of the bad are rare
      const at = row.isFair ? random() : random() * (0.6 + 0.4 * random())
      row.kind = isFirst ? this.opens : kinds[Math.floor(at * kinds.length)]!
    }
    return isNext
  }

  private move(seconds: number): void {
    const { now, from, to, wet, fresh } = this
    this.since += seconds
    const part = this.lasts ? Math.min(this.since / this.lasts, 1) : 1
    const soft = part * part * (3 - 2 * part)
    for (const name of PARTS) now[name] = from[name] + (to[name] - from[name]) * soft
    const blows = seconds * (0.7 + 0.3 * this.wind)
    this.blown += blows
    this.rolled += blows * (1 + (ROLLS - 1) * now.dust)
    this.churned += seconds * (CHURNS[0] + (CHURNS[1] - CHURNS[0]) * now.dust)
    this.lines =
      (this.lines +
        seconds *
          (now.dust > now.rain
            ? DUST
            : RAIN * (now.snow > now.rain ? 0.35 : 0.85 + 0.35 * now.rain))) %
      ROUND
    const calm = Math.sin(this.blown * 0.7) + Math.sin(this.blown * 1.13 + 2)
    this.gust = 1 + 0.09 * Math.min(this.wind, 2.5) * calm
    this.streams.value.y = (this.blown * STREAMS) % DRIVEN.loop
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
      this.next = between(EVERY, this.luck())
      this.struck = 0
      this.where = this.luck()
    }
    const at = this.struck
    const pulse = (begins: number, strong: number) =>
      at < begins ? 0 : strong * Math.min((at - begins) / 0.06, 1) * Math.exp((begins - at) / 0.16)
    this.flash = at < FLASH ? pulse(0, 0.7) + pulse(0.26, 1) : 0
  }
  /** Where the last flash is around the world, 0 to 1. */
  private where = 0

  /** The light of this weather. */
  private shine(air: Air, open: number): void {
    const { seen: now, usual, flash } = this
    // From the planet the sky is as ever, and the land has half of the weather's light
    for (const name of PARTS) {
      const part = name === 'sun' || name === 'sky' ? open / 2 : open
      now[name] = this.now[name] + (CLEAR[name] - this.now[name]) * part
    }
    const { r, g, b } = usual.light
    hot.copy(BLEACHED).multiplyScalar(Math.max(r, g, b))
    air.light.value.copy(usual.light).lerp(hot, now.warm).multiplyScalar(now.sun)
    for (const name of ['above', 'below'] as const) {
      air[name].value.copy(usual[name]).multiplyScalar(now.sky + FLASHES * flash)
    }
    // Night and bad weather together are no darker than the darker of the two
    const { light, above, below } = air
    const flat = (sun: Color, sky: Color) => lightOf(sun) * air.toSun.value.y + lightOf(sky)
    const [clear, dark] = [flat(usual.light, usual.above), flat(light.value, above.value)]
    const wanted = Math.min(clear, (USUAL * dark) / clear) * FLOOR
    if (dark < wanted) {
      const more = 1 + (wanted - dark) / lightOf(above.value)
      above.value.multiplyScalar(more)
      below.value.multiplyScalar(more)
    }
    const dim = now.bright
    for (const name of ['low', 'middle', 'high', 'haze'] as const) {
      veiled(air[name].value.copy(usual[name]), now.grey, dim + flash * 0.25)
    }
    // Far land bleaches in a blazing sun
    const { haze } = air
    const pale = Math.max(haze.value.r, haze.value.g, haze.value.b)
    haze.value.lerp(hot.copy(BLEACHED).multiplyScalar(pale), 0.55 * now.warm)
    // And driven snow is a white wall
    hot.copy(WHITE).multiplyScalar(1.5 * lightOf(above.value))
    haze.value.lerp(hot, Math.max(now.snow - 0.55, 0) * 1.4)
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
    this.streams.value.x = now.dust
    // Sand in the air has its hue, whatever is behind it
    for (const [name, share] of SANDED) sanded(air[name].value, share * now.dust)
    air.sandy.value.set(hued.r, hued.g, hued.b, SKY_SANDED * now.dust)
    air.overcast.value = now.overcast

    air.cover.value.set(this.cover.x + now.cover, this.cover.y * now.shadow)
    air.hazy.value = Math.min(this.hazy + now.haze, 0.95)
    air.dull.value.set(now.grey, dim)
    air.strike.value.set(2 * Math.PI * (this.where - 0.5), flash)
  }
}

/** The hue of a blazing sun, and how much of the sky's light a flash adds. */
const BLEACHED = new Color('#fff3dc')
const WHITE = new Color('#e6eaf2')
const hot = new Color()
const FLASHES = 0.6
/** All clouds take so much of a flash. Those where it is get more, see `Heaven.lit`. */
const CLOUDS = 0.3

/** Light on flat ground on a usual day, and so much of the darker one is left at night in bad weather. */
const [USUAL, FLOOR] = [1.05, 1.05]
const lightOf = ({ r, g, b }: Color) => 0.3 * r + 0.6 * g + 0.1 * b

/**
 * Sand in the air, and how much of its hue each colour takes in a sandstorm. The sky has as much as its horizon. None gets
 * brighter by it, and so the storm is not `warm`: that makes a blue night pale, and far things would shine in the haze.
 */
const SAND = new Color('#d09a58')
const hued = SAND.clone().multiplyScalar(1 / lightOf(SAND))
const SKY_SANDED = 0.98
const SANDED = [
  ['haze', 0.95],
  ['low', 0.98],
  ['middle', 0.98],
  ['high', 0.98],
  ['bright', 0.97],
  ['body', 0.97],
  ['dark', 0.95],
  ['light', 0.38],
  ['above', 0.62],
  ['below', 0.5],
] as const

function sanded(colour: Color, share: number): void {
  if (share) colour.lerp(hot.copy(hued).multiplyScalar(lightOf(colour)), share)
}

/** Less hue, and so bright. The grey of rain is a little blue. */
function veiled(colour: Color, grey: number, bright: number): Color {
  const all = lightOf(colour)
  colour.r += (0.92 * all - colour.r) * grey
  colour.g += (all - colour.g) * grey
  colour.b += (1.12 * all - colour.b) * grey
  return colour.multiplyScalar(bright)
}
