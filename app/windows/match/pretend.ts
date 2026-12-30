/** A room without a server, in every state that the windows have to show. For app/windows/parts/viewer.tsx. */
import type { Drawn, NetworkMap, Room, RoomSeat, Talk } from '../../parts.ts'

const MAPS: NetworkMap[] = [
  { map: 82, name: 'Eye of the Storm', players: 2 },
  { map: 94, name: 'All Around The World', players: 2 },
  { map: 109, name: 'Skirmish 3', players: 3 },
  { map: 128, name: 'Dead Sea', players: 4 },
  { map: 133, name: 'Pressure Point', players: 4 },
]
const SIZE = 128

function picture(map: number): Drawn {
  const pixels = new Uint8ClampedArray(4 * SIZE * SIZE)
  for (let i = 0; i < SIZE * SIZE; i++) {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)]
    const high = Math.sin(x / 9 + map) + Math.cos(y / 11 + map) + Math.sin((x + y) / 17)
    pixels.set(high > 0 ? [90 + 40 * high, 120, 50, 255] : [30, 60, 110, 255], 4 * i)
  }
  return { width: SIZE, height: SIZE, pixels }
}

const seat = (name: string, more: Partial<RoomSeat> = {}): RoomSeat => ({
  name,
  ready: false,
  out: false,
  here: true,
  trip: 42,
  ...more,
})
const [ANN, BOB] = [seat('Ann'), seat('Bob', { ready: true, trip: 168 })]
const LONG = [
  seat('WWWWWWWWWWWWWWW', { ready: true }),
  seat('Maximilian Moor', { trip: 1312 }),
  seat('Zoë of Çatalhöy', { ready: true, trip: 180 }),
  seat('Дмитрий Петров!', { ready: true }),
]
const words = (count: number): Talk[] =>
  Array.from({ length: count }, (_, i) => ({
    at: performance.now(),
    ...(i % 9 !== 8 && { from: i % 4 }),
    text:
      i % 9 === 8
        ? 'Somebody joined'
        : ['hi', 'Shall we play two against two on the big map, or each alone as before?', 'gg'][
            i % 3
          ]!,
  }))

type Shown = Partial<Omit<Room, 'on'>>
const four = { map: 133, teams: [2, 3, 3, 2], seed: 1, next: '' }
/** By the name of the button that shows it. */
export const STATES: Record<string, Shown> = {
  Enter: { state: 'none' },
  'Not found': { state: 'none', notice: 'This game does not exist any more.', link: '' },
  'Another version': {
    state: 'none',
    notice:
      'Not all have the same version of the game. Load the page again, all of you, and create a new game.',
  },
  Connects: { state: 'enters' },
  'Host alone': { seats: [ANN, null, null, null], missing: 'Nobody else is here.' },
  Host: { seats: [ANN, BOB, null, null], talk: words(3), missing: 'Ann is not ready.' },
  Loads: { seats: [ANN, BOB, null, null], loaded: false, picture: () => undefined },
  'No file': {
    seats: [ANN, BOB, null, null],
    loaded: false,
    notice: 'A file of this map is missing. Load the page again.',
  },
  Guest: { seats: [ANN, BOB, null, null], you: 1, talk: words(3), missing: 'Ann is not ready.' },
  Four: { seats: LONG, options: four, talk: words(50) },
  'Four, guest': { seats: LONG, options: four, you: 2, talk: words(50) },
  'No place': {
    seats: [ANN, null, null, BOB],
    missing: 'The map has no place for Bob.',
    talk: words(2),
  },
  'Line gone': {
    seats: [ANN, { ...BOB, here: false }, null, null],
    notice: 'Connection lost. Trying again...',
  },
  Won: { state: 'ended', result: 'won', seats: LONG, options: four, talk: words(12) },
  Lost: { state: 'ended', result: 'lost', seats: [ANN, { ...BOB, out: true }, null, null] },
  'In a match': { state: 'plays', seats: LONG, options: four, talk: words(9) },
  'Match, trouble': {
    state: 'plays',
    seats: [ANN, { ...BOB, here: false }, seat('Cat', { out: true }), null],
    notice: 'Catching up...',
    watchers: ['Cat', 'Дмитрий Петров!'],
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
    missing:
      'The next game has no free place. Ask a player for its link, and watch it once it has begun.',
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
    you: 0,
    host: 0,
    options: { map: 82, teams: [1, 1, 1, 1], seed: 1, next: '' },
    maps: MAPS,
    link: 'https://stonehead.app/?match=abcdefghjkmn',
    talk: [],
    notice: undefined,
    trip: 38,
    loaded: true,
    result: undefined,
    watches: false,
    winners: undefined,
    living: [0, 1, 2, 3],
    eyes: undefined,
    watchers: [],
    watch: eyes => change({ eyes }),
    missing: undefined,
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
    sit(to) {
      const seats = room.seats.map((_, i) =>
        i === to ? room.seats[room.you]! : i === room.you ? null : room.seats[i]!
      )
      change({ seats, you: to, host: room.host === room.you ? to : room.host })
    },
    ready: ready => mine({ ready }),
    choose: options => change({ options: { ...room.options, ...options } }),
    kick: whom => change({ seats: room.seats.map((one, i) => (i === whom ? null : one)) }),
    start: () => change({ state: 'plays' }),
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
