/** The scenes of the speed test. Each plays the same game, whatever was before it. */
import type { Game } from '../../bridge/game.ts'

/** What a scene can do with the world. */
export interface Hand {
  readonly game: Game
  /** Makes a person. Cells of the map, as everywhere here. */
  create(model: number, tribe: number, x: number, y: number): void
  /** The effects of a spell, without a Shaman. */
  cast(spell: number, x: number, y: number): void
}

export interface Station {
  name: string
  /** What it is for, in a few words. */
  about: string
  mission: number
  /** One of `PRESETS` in app/picture/settings.ts, and what is different, by the names of the settings. */
  look: 'Original' | 'Ultra' | 'Pixel art' | '2D-HD'
  set?: Record<string, unknown>
  /** Where the camera stands: cells of the map, and its angle, 2048 around. Missing: where the mission begins. */
  at?: readonly [x: number, y: number, angle: number]
  /** Only for 2D-HD: the time of the day, and the place of the free zoom, see app/controls/zoom.ts. */
  hour?: number
  zoom?: number | ((tick: number) => number)
  /** So many more people in one large battle, more than the original has room for. */
  crowd?: number
  begin?(hand: Hand, x: number, y: number): void
  /** With every tick. */
  move?(game: Game): void
}

/** Models of people. */
const [BRAVE, WARRIOR, PREACHER, FIREWARRIOR] = [2, 3, 4, 6]
/** Spells by the numbers of the engine. */
const [LIGHTNING, TORNADO, FIRESTORM, EARTHQUAKE, VOLCANO] = [3, 4, 8, 14, 16]
/** Action of the original's key for a higher view. */
const HIGHER = 0x2b
/** Steps of a circle. */
const CIRCLE = 2048

/** The largest town and army of the game, by the sea. */
const LARGEST = 25
const HOME = [0, 118, 0] as const
const COAST = [14, 118, 256] as const
const FIELD = [6, 122, 0] as const
/** In the lands of 2D-HD. The sun sets where the camera looks at `SUNSET`. */
const MEADOW = [12, 122, 512] as const
const SUNSET = [10, 8, 1620] as const
const DUNES = [84, 64, 1536] as const
const MIST = [124, 8, 512] as const
const LAVA = [28, 8, 512] as const

/** The camera turns and flies all the time. */
function flight({ player }: Game): void {
  player.camera_angle = (player.camera_angle + 10) % CIRCLE
  player.camera_x += Math.round(120 * Math.sin((player.camera_angle * Math.PI) / 1024))
  player.camera_y += Math.round(120 * Math.cos((player.camera_angle * Math.PI) / 1024))
}

/** The side of the field for a crowd, in cells, and how much of it lies before the camera. */
const [WIDE, AHEAD] = [26, 0.8]

/** Many people of two tribes among each other. Nobody stands where there is no land. */
export function crowd(hand: Hand, many: number, atX: number, atY: number): void {
  const side = Math.ceil(Math.sqrt(many))
  for (let i = 0; i < many; i++) {
    const [column, row] = [i % side, Math.floor(i / side)]
    const x = atX + (column / side - 0.5) * WIDE
    const y = atY + (row / side - 1 + AHEAD) * WIDE
    hand.create([BRAVE, WARRIOR, PREACHER, FIREWARRIOR][(column + row) % 4]!, column % 2, x, y)
  }
}

/** 320 Warriors and Firewarriors of two tribes. */
function battle(hand: Hand, atX: number, atY: number): void {
  for (let i = 0; i < 80; i++) {
    const [x, y] = [atX + (i % 16) * 0.5 - 4, atY + (i >> 4) * 0.8 - 2]
    hand.create(WARRIOR, 0, x, y)
    hand.create(WARRIOR, 1, x, y + 0.4)
    hand.create(FIREWARRIOR, 0, x + 0.2, y + 4)
    hand.create(FIREWARRIOR, 1, x + 0.2, y - 4)
  }
}

function fire(hand: Hand, x: number, y: number): void {
  hand.cast(FIRESTORM, x, y + 4)
  hand.cast(FIRESTORM, x - 4, y + 7)
  hand.cast(VOLCANO, x + 4, y + 9)
  hand.cast(EARTHQUAKE, x - 2, y + 5)
  hand.cast(TORNADO, x + 2, y + 3)
  for (let i = 0; i < 5; i++) hand.cast(LIGHTNING, x - 4 + 2 * i, y + 6)
}

const HD = { look: '2D-HD', hour: 9, zoom: 0 } as const
const CLEAR = { '2d-hd weather': 'clear' }
const DAY = { ...HD, mission: 10, set: CLEAR } as const

const FULL = { mission: LARGEST, look: 'Original', at: FIELD } as const

const TESTED: Station[] = [
  {
    name: 'Town',
    about: 'the largest town, nothing happens',
    mission: LARGEST,
    look: 'Original',
    at: HOME,
  },
  {
    name: 'Coast',
    about: 'a wide view with much sea',
    mission: LARGEST,
    look: 'Original',
    at: COAST,
  },
  {
    name: 'Flight',
    about: 'the camera turns and moves',
    mission: LARGEST,
    look: 'Original',
    at: HOME,
    move: flight,
  },
  {
    name: 'Battle',
    about: '320 more people fight',
    mission: LARGEST,
    look: 'Original',
    at: FIELD,
    begin: battle,
  },
  { ...FULL, name: 'Crowd 1000', about: '1,000 more people', crowd: 1000 },
  { ...FULL, name: 'Crowd 2000', about: '2,000 more people', crowd: 2000 },
  { ...FULL, name: 'Crowd 4000', about: '4,000 more people', crowd: 4000 },
  {
    name: 'Fire',
    about: 'nine large spells on the town',
    mission: LARGEST,
    look: 'Original',
    at: HOME,
    begin: fire,
  },
  {
    name: 'High view',
    about: 'the town from above',
    mission: LARGEST,
    look: 'Original',
    at: HOME,
    begin: ({ game }) => game.action(HIGHER),
  },
  {
    name: 'Ultra',
    about: 'the town with the finest land and models',
    mission: LARGEST,
    look: 'Ultra',
    at: HOME,
  },
  { ...DAY, name: 'HD day', about: 'the usual view on a clear day' },
  { ...DAY, name: 'HD medium', about: 'the same on Medium', set: { ...CLEAR, '2d-hd': 'medium' } },
  { ...DAY, name: 'HD low', about: 'the same on Low', set: { ...CLEAR, '2d-hd': 'low' } },
  { ...DAY, name: 'HD flight', about: 'the same while the camera turns and moves', move: flight },
  { ...DAY, name: 'HD close', about: 'close up, with strong blur', zoom: -0.8 },
  { ...DAY, name: 'HD planet', about: 'the whole world', zoom: 3 },
  {
    ...DAY,
    name: 'HD zoom',
    about: 'from close up to the whole world and back',
    zoom: tick => 1 - 1.8 * Math.cos((tick * Math.PI) / 80),
  },
  { ...DAY, name: 'HD meadow', about: 'grass all over the picture', at: MEADOW },
  {
    ...DAY,
    name: 'HD evening',
    about: 'low sun over water: mirror, glitter and rays',
    at: SUNSET,
    hour: 17.9,
  },
  {
    ...HD,
    name: 'HD desert',
    about: 'noon in a blazing sun: sand and hot air',
    mission: 5,
    at: DUNES,
    hour: 12,
    set: { '2d-hd weather': 'sun' },
  },
  {
    ...HD,
    name: 'HD storm',
    about: 'rain, wet ground, clouds and flashes',
    mission: 1,
    hour: 11,
    set: { '2d-hd weather': 'storm' },
  },
  {
    ...HD,
    name: 'HD snow',
    about: 'snow, and mist over unseen land',
    mission: 18,
    at: MIST,
    set: { '2d-hd weather': 'snow' },
  },
  {
    ...HD,
    name: 'HD lava',
    about: 'a sea of lava with ash in the air',
    mission: 23,
    at: LAVA,
    hour: 16,
    set: { '2d-hd weather': 'changing' },
  },
  { ...HD, name: 'HD night', about: 'moonlight and lit windows', mission: 2, hour: 23, set: CLEAR },
  {
    ...HD,
    name: 'HD town',
    about: 'the largest town in the morning',
    mission: LARGEST,
    at: HOME,
    set: CLEAR,
  },
  {
    ...HD,
    name: 'HD battle',
    about: '320 more people fight at sunset',
    mission: LARGEST,
    at: FIELD,
    hour: 18.6,
    set: CLEAR,
    begin: battle,
  },
  {
    ...HD,
    name: 'HD crowd 4000',
    about: '4,000 more people',
    mission: LARGEST,
    at: FIELD,
    hour: 16,
    set: CLEAR,
    crowd: 4000,
  },
  {
    ...HD,
    name: 'HD fire',
    about: 'nine large spells at night: lights, smoke and glow',
    mission: LARGEST,
    at: HOME,
    hour: 23,
    set: CLEAR,
    begin: fire,
  },
]

/** With the resolution that a player gets who has not chosen one. */
const asPlayed = (name: string): Station => {
  const one = TESTED.find(station => station.name === name)!
  return {
    ...one,
    name: name.replace('HD', 'HD auto'),
    about: `${one.about}, with the resolution that players get`,
    set: { ...one.set, 'world resolution': 'auto' },
  }
}

/** The tested ones have all pixels, so that reports of any two versions can be compared. */
export const STATIONS: Station[] = [
  ...TESTED,
  ...['HD day', 'HD flight', 'HD battle', 'HD fire'].map(asPlayed),
]

/** Those that the address asks for: `?speedtest=HD night,HD day`, or a look: `?speedtest=2D-HD`. All without a wish. */
export function chosen(wish: string): Station[] {
  const names = wish.split(',').map(name => name.trim().toLowerCase())
  const found = STATIONS.filter(({ name, look }) =>
    [name, look].some(one => names.includes(one.toLowerCase()))
  )
  return found.length ? found : STATIONS
}
