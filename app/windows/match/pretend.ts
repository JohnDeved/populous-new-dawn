/** A room without a server, in every state that the windows have to show. For app/windows/parts/viewer.tsx. */
import type { MapPicture, NetworkMap, Room, RoomSeat, Talk, Watcher } from '../../parts.ts'

const NAMES: Record<NetworkMap['players'], Record<number, string>> = {
  2: {
    80: 'Hills Divide Us',
    82: 'Eye of the Storm',
    83: 'Two Crabs',
    84: 'Skirmish',
    85: 'Barricade',
    86: 'Battlements',
    94: 'All Around The World',
    95: 'Cog',
    96: 'Sliced Beetle',
    97: 'Two-way',
    99: 'Multiple Choice',
    134: 'Demo',
  },
  3: {
    100: 'Linked Isles',
    101: 'Angels',
    102: 'Canyon',
    109: 'Skirmish',
    111: 'Avenging Angels',
    112: 'Sandy Castles',
    119: 'Three Crabs',
  },
  4: {
    120: 'Two On Two',
    124: 'Cog',
    127: 'Craters',
    128: 'Dead Sea',
    131: 'Face Off',
    133: 'Pressure Point',
    138: 'Clockwise',
    139: 'Walls',
  },
}
const MAPS: NetworkMap[] = ([2, 3, 4] as const).flatMap(players =>
  Object.entries(NAMES[players]).map(([map, name]) => ({ map: Number(map), name, players }))
)
const SIZE = 128

function picture(map: number): MapPicture {
  const pixels = new Uint8ClampedArray(4 * SIZE * SIZE)
  for (let i = 0; i < SIZE * SIZE; i++) {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)]
    const high = Math.sin(x / 9 + map) + Math.cos(y / 11 + map) + Math.sin((x + y) / 17)
    pixels.set(high > 0 ? [90 + 40 * high, 120, 50, 255] : [30, 60, 110, 255], 4 * i)
  }
  const { players } = MAPS.find(one => one.map === map)!
  const starts = [20, 100, 24, 96].map((x, seat) => ({ x, y: seat % 3 ? 100 : 24 }))
  return { width: SIZE, height: SIZE, pixels, starts: starts.slice(0, players) }
}

const seat = (name: string, more: Partial<RoomSeat> = {}): RoomSeat => ({
  name,
  ready: false,
  out: false,
  here: true,
  team: 0,
  trip: 42,
  ...more,
})
const [ANN, BOB] = [seat('Ann'), seat('Bob', { ready: true, team: 1, trip: 168 })]
/** Cat updates, and Dan has not yet. */
const MIXED = [
  ANN,
  BOB,
  seat('Cat', { team: 1, here: false, old: true, updates: true }),
  seat('Dan', { team: 1, trip: 98, old: true }),
]
const LONG = [
  seat('WWWWWWWWWWWWWWW', { ready: true }),
  seat('Maximilian Moor', { team: 1, trip: 1312 }),
  seat('Zoë of Çatalhöy', { ready: true, team: 1, trip: 180 }),
  seat('Дмитрий Петров!'),
]
const watching = (...names: string[]): Watcher[] =>
  names.map((name, i) => ({ who: 4 + i, name, trip: 30 + 40 * i }))
const MANY = watching(
  'Cat',
  'Maximilian Moor',
  'Дмитрий Петров!',
  'WWWWWWWWWWWWWWW',
  'Zoë of Çatalhö',
  'Gus',
  'Hannah',
  'Ida'
)
const FOUR = [
  seat('Wolfgang', { trip: 38 }),
  seat('Berthold B', { ready: true, trip: 64 }),
  seat('Maximilian', { ready: true, trip: 91 }),
  seat('Zoe', { trip: 120 }),
]
const EIGHT = watching(
  'Dora',
  'Emil K',
  'Wilhelmina',
  'Fritz',
  'Hannah',
  'Gustav M',
  'Ida',
  'Theo van Berg'
)
/** `speakers`: with the fifth somebody who watches speaks too. */
const words = (count: number, speakers = 4): Talk[] =>
  Array.from({ length: count }, (_, i) => ({
    at: performance.now(),
    ...(i % 9 !== 8 && { from: i % speakers }),
    text:
      i % 9 === 8
        ? 'Somebody joined'
        : ['hi', 'Shall we play two against two on the big map, or each alone as before?', 'gg'][
            i % 3
          ]!,
  }))

type Shown = Partial<Omit<Room, 'on'>>
const four = { map: 133, seed: 1, next: '' }
/** By the name of the button that shows it. */
export const STATES: Record<string, Shown> = {
  Enter: { state: 'none' },
  'Not found': { state: 'none', notice: 'This game does not exist any more.', link: '' },
  'Over, and goes on': { state: 'none', notice: 'This game is over.', link: '', goesOn: true },
  'Another version': {
    state: 'none',
    notice:
      'Not all have the same version of the game. Load the page again, all of you, and create a new game.',
  },
  Connects: { state: 'enters' },
  'Host alone': { seats: [ANN, null, null, null], missing: 'Send the link to your friends' },
  Host: { seats: [ANN, BOB, null, null], talk: words(3), missing: undefined },
  'Host, 1 vs 1 and one watches': {
    seats: [ANN, BOB, null, null],
    options: four,
    watchers: watching('Cat'),
    talk: words(5, 5),
  },
  'Host, 1 vs 2': {
    seats: [ANN, { ...BOB, trip: 38 }, seat('Cat', { ready: true, team: 1, trip: 66 }), null],
    options: four,
    watchers: watching('Eve', 'Finn'),
    talk: words(3),
    missing: undefined,
  },
  'Host, 1 vs 3': {
    seats: [
      ANN,
      BOB,
      seat('Cat', { ready: true, team: 1, trip: 66 }),
      seat('Dan', { team: 1, trip: 98 }),
    ],
    options: four,
    watchers: watching('Eve'),
    talk: words(3),
    missing: 'Waiting for Dan',
  },
  'Host, 2 vs 2 and eight watch': {
    seats: FOUR.map((one, i) => ({ ...one, team: i % 2 })),
    options: four,
    watchers: EIGHT,
    talk: words(5, 5),
    missing: 'Waiting for Zoe',
  },
  'One team': {
    seats: [ANN, { ...BOB, team: 0 }, null, null],
    options: four,
    missing: 'A match needs two teams',
  },
  'Wants a colour': {
    seats: [ANN, { ...BOB, wants: 2 }, seat('Cat', { team: 2, wants: 0 }), null],
    options: four,
    host: 1,
    missing: 'Waiting for you',
  },
  'New version, you': {
    seats: MIXED,
    options: four,
    you: 3,
    watchers: watching('Eve'),
    talk: words(3),
    update: {
      title: 'New version',
      text: 'You keep your place, the room stays open',
      button: ['Update', () => {}],
    },
  },
  'New version, still old': {
    seats: MIXED,
    options: four,
    you: 3,
    watchers: watching('Eve'),
    update: {
      title: 'New version',
      text: 'It has not come yet. This is still the old one.',
      button: ['Try again', () => {}],
    },
  },
  'New version, others': {
    seats: MIXED,
    options: four,
    watchers: watching('Eve').map(one => ({ ...one, old: true })),
    talk: words(3),
    missing: 'Waiting for Cat, Dan and Eve to update',
    isNewest: true,
  },
  Watching: {
    seats: [ANN, BOB, null, null],
    options: four,
    you: 5,
    watchers: watching('Cat', 'Dan'),
    missing: 'Waiting for Ann to start',
  },
  'Host, watches': {
    seats: [null, BOB, seat('Cat', { team: 2 }), null],
    options: four,
    you: 4,
    host: 4,
    watchers: watching('Ann'),
    missing: 'Waiting for Cat',
  },
  'Watching, full': {
    seats: LONG,
    options: four,
    you: 5,
    watchers: watching('Cat', 'Dan'),
    missing: 'Waiting for Maximilian Moor',
  },
  Loads: {
    seats: [ANN, BOB, null, null],
    loaded: false,
    picture: () => undefined,
    missing: 'Loading the map',
  },
  'No file': {
    seats: [ANN, BOB, null, null],
    loaded: false,
    notice: 'A file of this map is missing. Load the page again.',
  },
  Guest: {
    seats: [ANN, { ...BOB, ready: false }, null, null],
    you: 1,
    talk: words(3),
    missing: 'Waiting for you',
  },
  Full: {
    seats: LONG,
    options: four,
    watchers: MANY,
    talk: words(50, 5),
    missing: 'Waiting for Maximilian Moor and Дмитрий Петров!',
  },
  'Full, guest': {
    seats: LONG,
    options: four,
    watchers: MANY,
    you: 2,
    talk: words(50, 5),
    missing: 'Waiting for Maximilian Moor and Дмитрий Петров!',
  },
  'All against all': {
    seats: FOUR.map((one, team) => ({ ...one, team })),
    options: four,
    watchers: EIGHT,
    talk: words(50, 5),
    missing: 'Waiting for Zoe',
  },
  'Three alone': {
    seats: [ANN, { ...BOB, ready: false }, seat('Cat', { ready: true, team: 2 }), null],
    options: four,
    you: 1,
    watchers: watching('Eve', 'Finn'),
    talk: words(3),
    missing: 'Waiting for you',
  },
  '2 vs 1 vs 1': {
    seats: FOUR.map((one, i) => ({ ...one, team: Math.max(0, i - 1) })),
    options: four,
    watchers: watching('Dora'),
    talk: words(3),
    missing: 'Waiting for Zoe',
  },
  'Line gone': {
    seats: [ANN, { ...BOB, here: false }, null, null],
    notice: 'Connection lost. Trying again...',
  },
  Won: {
    state: 'ended',
    result: 'won',
    seats: LONG,
    options: four,
    watchers: MANY,
    talk: words(12),
  },
  Lost: { state: 'ended', result: 'lost', seats: [ANN, { ...BOB, out: true }, null, null] },
  'In a match': { state: 'plays', seats: LONG, options: four, talk: words(9) },
  'In a match, long lines': {
    state: 'plays',
    seats: LONG,
    options: four,
    watchers: MANY,
    talk: words(9).map((one, i) => ({ ...one, from: i % 4, text: 'So long a line. '.repeat(13) })),
  },
  'Match, trouble': {
    state: 'plays',
    seats: [ANN, { ...BOB, here: false }, seat('Cat', { out: true, team: 2 }), null],
    notice: 'Catching up...',
    watchers: watching('Cat', 'Дмитрий Петров!'),
    talk: words(9),
  },
  Watches: {
    state: 'plays',
    seats: LONG,
    options: four,
    you: -1,
    watches: true,
    eyes: 1,
    notice: 'Catching up... 43%',
    talk: words(9),
  },
  'Has watched': {
    state: 'ended',
    seats: LONG,
    options: four,
    you: -1,
    watches: true,
    winners: [1, 2],
    talk: words(12),
  },
}

/** It does at once what the player asks of it. */
export function pretendRoom(shown: Shown): Room {
  const tellers = new Set<() => void>()
  const change = (what: Shown) => {
    Object.assign(room, what)
    for (const tell of tellers) tell()
  }
  const pictures = MAPS.map(({ map }) => [map, picture(map)] as const)
  const mine = (what: Partial<RoomSeat>) =>
    change({
      seats: room.seats.map((one, i) => (one && i === room.you ? { ...one, ...what } : one)),
    })
  const room: Room = {
    state: 'waits',
    seats: [null, null, null, null],
    get teams() {
      const seats = room.seats.flatMap((one, i) => (one ? [{ team: one.team, i }] : []))
      return [...Map.groupBy(seats, ({ team }) => team).values()].map(all => all.map(({ i }) => i))
    },
    you: 0,
    host: 0,
    options: { map: 82, seed: 1, next: '' },
    maps: MAPS,
    link: 'https://stonehead.app/?match=abcdefghjkmn',
    talk: [],
    draft: '',
    types() {},
    notice: undefined,
    trip: 38,
    loaded: true,
    goesOn: false,
    result: undefined,
    watches: false,
    winners: undefined,
    living: [0, 1, 2, 3],
    eyes: undefined,
    watchers: [],
    watch: eyes => change({ eyes }),
    missing: undefined,
    isNewest: false,
    update: undefined,
    picture: map => pictures.find(([one]) => one === map)?.[1],
    create: () => change({ state: 'waits', ...STATES['Host alone'] }),
    enter(link) {
      if (link.length < 10) return false
      change({ state: 'enters' })
      return true
    },
    leave: () => change({ state: 'none' }),
    again: () => change({ state: 'waits' }),
    name: name => mine({ name }),
    move({ seat: to, team, watch }, who = room.you) {
      const all = [...room.seats]
      const free = room.watchers.find(one => one.who === who)
      const one = all[who] ?? (free && seat(free.name, { team: 4 }))
      if (!one) return
      const others = room.watchers.filter(other => other.who !== who)
      if (all[who]) all[who] = null
      const at = watch ? 4 + others.length : (to ?? (free ? all.indexOf(null) : who))
      if (watch) others.push({ who: at, name: one.name })
      else {
        if (all[at]) all[who] = all[at]!
        all[at] = { ...one, team: team ?? one.team }
      }
      const now = (number: number) => (number === who ? at : number === at ? who : number)
      const [you, host] = [now(room.you), now(room.host)]
      change({ seats: all, watchers: others, you, host })
    },
    ready: ready => mine({ ready }),
    choose: options => change({ options: { ...room.options, ...options } }),
    kick: whom =>
      change({
        seats: room.seats.map((one, i) => (i === whom ? null : one)),
        watchers: room.watchers.filter(({ who }) => who !== whom),
      }),
    start: () => change({ state: 'plays' }),
    allies: [],
    beacons: [],
    show() {},
    say(text) {
      if (text.trim())
        change({ talk: [...room.talk, { text, from: room.you, at: performance.now() }].slice(-50) })
      return true
    },
    time: milliseconds => milliseconds,
    on(given) {
      tellers.add(given)
      return () => void tellers.delete(given)
    },
  }
  return Object.assign(room, shown)
}
