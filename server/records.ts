/**
 * What is kept of a room, for the owner: who has played, from which country, how long, and how well the lines were.
 * No address, no chat, and nothing of the secret ids and codes. After 30 days it is gone. README.md has the questions.
 */
import type { Health } from '../app/match/health.ts'
import type { Database } from 'cloudflare:workers'

/** So long it is kept. */
const KEPT = 30 * 24 * 3600 * 1000
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, made INTEGER NOT NULL, began INTEGER, ended INTEGER,
   seen INTEGER NOT NULL, state TEXT NOT NULL, map INTEGER, turns INTEGER NOT NULL, differs INTEGER NOT NULL,
   version TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS rooms_made ON rooms (made)',
  `CREATE TABLE IF NOT EXISTS people (room TEXT NOT NULL, person INTEGER NOT NULL, name TEXT NOT NULL, country TEXT,
   team INTEGER, here INTEGER NOT NULL, ping INTEGER, worst INTEGER, breaks INTEGER NOT NULL, out INTEGER,
   how TEXT, machine TEXT, fps INTEGER, low INTEGER, behind INTEGER, errors INTEGER, error TEXT,
   PRIMARY KEY (room, person)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS replays (room TEXT PRIMARY KEY, turns INTEGER NOT NULL, time INTEGER,
   plan TEXT NOT NULL, orders BLOB NOT NULL, sums BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS minutes (room TEXT NOT NULL, seat INTEGER NOT NULL, turn INTEGER NOT NULL,
   seen TEXT NOT NULL, PRIMARY KEY (room, seat, turn)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS tracks (room TEXT NOT NULL, seat INTEGER NOT NULL, part INTEGER NOT NULL,
   track TEXT NOT NULL, PRIMARY KEY (room, seat, part)) WITHOUT ROWID`,
]

/** `waits`: nobody has started. `plays`. `over`: one team is left. `left`: all have gone before that, or before a start. */
export type State = 'waits' | 'plays' | 'over' | 'left'
export interface Entry {
  id: string
  /** Milliseconds since 1970. */
  made: number
  began?: number | undefined
  ended?: number | undefined
  state: State
  /** Right now. Who is not here any more has only looked in. */
  begins: boolean
  /** Somebody waits there, or the clock runs. */
  isSeen: boolean
  map?: number | undefined
  turns: number
  /** How often two games were not the same, since the last entry. */
  differs: number
  version: string
  people: Person[]
}
export interface Person {
  /** See `keyOf`. */
  key: number
  name: string
  country?: string | undefined
  /** None: he watches. */
  team?: number | undefined
  here: boolean
  /** The turn in which he was out. */
  out?: number | undefined
  /** `won` and `lost` are what his page says. `gave up`: he left before that. `gone`: nobody has
   * heard of him for long, or when the last of the others left. */
  how?: How | undefined
  lines: Lines
  health?: Health | undefined
}
export type How = 'won' | 'lost' | 'gave up' | 'gone'
/** What we have measured of somebody's line. `breaks`: since the last entry. */
export interface Lines {
  trips: number[]
  breaks: number
}
/** So many of the last ways there and back. */
const MEASURED = 240
export function measure({ trips }: Lines, trip: number): void {
  trips.push(trip)
  if (trips.length > MEASURED) trips.shift()
}
/** Of a hundred ways so many are not longer. */
const among = (trips: readonly number[], part: number) =>
  trips.toSorted((a, b) => a - b)[Math.floor((trips.length - 1) * part)] ?? null

/**
 * The same one in the same room, also after a break or a restart. Nobody can find his secret id from it, and in
 * another room he has another one.
 */
export function keyOf(room: string, id: string): number {
  let [a, b] = [0xdeadbeef, 0x41c6ce57]
  for (const letter of room + id) {
    const code = letter.codePointAt(0)!
    a = Math.imul(a ^ code, 0x9e3779b1)
    b = Math.imul(b ^ code, 0x5f356495)
  }
  a = Math.imul(a ^ (a >>> 16), 0x85ebca6b) ^ Math.imul(b ^ (b >>> 13), 0xc2b2ae35)
  b = Math.imul(b ^ (b >>> 16), 0x85ebca6b) ^ Math.imul(a ^ (a >>> 13), 0xc2b2ae35)
  return 2 ** 21 * (b >>> 0) + ((a >>> 0) & 0x1fffff)
}

/** Writes down how a room is now. What was known before and is not now stays, such as a line before a restart. */
export async function write(db: Database, one: Entry): Promise<void> {
  const room = db
    .prepare(
      `INSERT INTO rooms VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) ON CONFLICT (id) DO UPDATE SET
       began = coalesce(began, ?3), ended = coalesce(ended, ?4), seen = CASE WHEN ?11 THEN ?5 ELSE seen END,
       state = CASE WHEN state = 'over' OR (state = 'plays' AND ?6 = 'waits') THEN state ELSE ?6 END, map = coalesce(?7, map),
       turns = max(turns, ?8), differs = differs + ?9, version = ?10`
    )
    .bind(
      one.id,
      one.made,
      one.began ?? null,
      one.ended ?? null,
      Date.now(),
      one.state,
      one.map ?? null,
      one.turns,
      one.differs,
      one.version,
      Number(one.isSeen)
    )
  const person = db.prepare(
    `INSERT INTO people VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)
     ON CONFLICT (room, person) DO UPDATE SET
     name = ?3, country = coalesce(?4, country), team = ?5, here = ?6, ping = coalesce(?7, ping),
     worst = max(coalesce(?8, worst), coalesce(worst, ?8)), breaks = breaks + ?9, out = coalesce(out, ?10),
     how = CASE WHEN how IN ('won', 'lost') THEN how ELSE coalesce(?11, how) END, machine = coalesce(?12, machine),
     fps = coalesce(?13, fps), low = coalesce(min(?14, low), ?14, low), behind = max(coalesce(behind, ?15), coalesce(?15, behind)),
     errors = max(coalesce(errors, ?16), coalesce(?16, errors)), error = coalesce(error, ?17)`
  )
  const people = one.people.map(({ key, name, country, team, here, out, how, lines, health }) =>
    person.bind(
      one.id,
      key,
      name,
      country ?? null,
      team ?? null,
      Number(here),
      among(lines.trips, 0.5),
      among(lines.trips, 0.95),
      lines.breaks,
      out ?? null,
      how ?? null,
      health?.on ?? null,
      health?.fps ?? null,
      health?.low ?? null,
      health?.behind ?? null,
      health?.errors ?? null,
      health?.error ?? null
    )
  )
  // Who has gone before the match begins has not played it. The others stay in the table, and only who goes costs a write
  const left = 'room = ?1 AND person NOT IN (SELECT value FROM json_each(?2))'
  const gone = db
    .prepare(
      one.begins
        ? `DELETE FROM people WHERE ${left}`
        : `UPDATE people SET here = 0 WHERE here AND ${left}`
    )
    .bind(one.id, JSON.stringify(one.people.map(({ key }) => key)))
  await db.batch([...TABLES.map(table => db.prepare(table)), gone, room, ...people])
}

/** All that it takes to play a match again, see bridge/match-file.ts. */
export interface Replay {
  room: string
  /** Closed turns. */
  turns: number
  /** When the version of the players was released. So one finds it again. */
  time?: number | undefined
  plan: object
  /** 20 bytes for each order, as they went to the players. */
  orders: readonly Uint8Array[]
  /** Of the game after some turns. They say whether it is the same one when it is played again. */
  sums: ReadonlyMap<number, number>
}
/** A row can have 2 MB. That is 95,000 orders even if nothing could be packed. */
const FITS = 1_900_000

async function packed(bytes: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}
/** Writes it down, or what came after the last time. An object that is built again has all orders, and only newer sums. */
export async function keep(db: Database, one: Replay): Promise<void> {
  const all = new Uint8Array(one.orders.length * 20)
  for (const [i, order] of one.orders.entries()) all.set(order, 20 * i)
  const sums = Uint32Array.from([...one.sums].flat())
  const [orders, known] = await Promise.all([packed(all), packed(new Uint8Array(sums.buffer))])
  if (orders.byteLength + known.byteLength > FITS) return
  await db.batch([
    ...TABLES.map(table => db.prepare(table)),
    db
      .prepare(
        `INSERT INTO replays VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (room) DO UPDATE SET
         turns = ?2, plan = ?4, orders = ?5,
         sums = CASE WHEN length(?6) > length(sums) THEN ?6 ELSE sums END WHERE ?2 >= turns`
      )
      .bind(one.room, one.turns, one.time ?? null, JSON.stringify(one.plan), orders, known),
  ])
}

/** How a minute of a match was for one player, as his page says it. It has the form of bridge/match-minute.ts. */
export async function keepMinute(
  db: Database,
  room: string,
  seat: number,
  one: Clean
): Promise<void> {
  await db.batch([
    ...TABLES.map(table => db.prepare(table)),
    db
      .prepare('INSERT OR IGNORE INTO minutes VALUES (?1, ?2, ?3, ?4)')
      .bind(room, seat, one.turn, JSON.stringify(one)),
  ])
}
/** A part of when all came on his screen, see bridge/match-track.ts. Nobody here reads it. */
export const isTrack = (said: unknown): said is string =>
  typeof said === 'string' && /^[A-Za-z\d+/]{2,1900}={0,2}$/.test(said)
export async function keepTrack(
  db: Database,
  room: string,
  seat: number,
  part: number,
  track: string
): Promise<void> {
  await db.batch([
    ...TABLES.map(table => db.prepare(table)),
    db
      .prepare('INSERT OR IGNORE INTO tracks VALUES (?1, ?2, ?3, ?4)')
      .bind(room, seat, part, track),
  ])
}

/**
 * A match for who has its link, as bridge/match-kept.ts reads it. The name of a room in the records is made by chance, and
 * only the owner has it. Nothing is unpacked here: the free plan has 10 milliseconds for an answer.
 */
export async function replayOf(db: Database, room: string): Promise<object | undefined> {
  const [found, minutes, tracks] = await db.batch<Record<string, unknown>>([
    db
      .prepare(
        'SELECT turns, time, plan, hex(orders) AS orders, hex(sums) AS sums FROM replays WHERE room = ?1'
      )
      .bind(room),
    db.prepare('SELECT seat, seen FROM minutes WHERE room = ?1 ORDER BY seat, turn').bind(room),
    db.prepare('SELECT seat, track FROM tracks WHERE room = ?1 ORDER BY seat, part').bind(room),
  ])
  const [replay] = found!.results
  return replay && { ...replay, minutes: minutes!.results, tracks: tracks!.results }
}

/** Once a day. */
export async function forget(db: Database): Promise<void> {
  const before = Date.now() - KEPT
  await db.batch([
    ...TABLES.map(table => db.prepare(table)),
    db
      .prepare('DELETE FROM people WHERE room IN (SELECT id FROM rooms WHERE made < ?1)')
      .bind(before),
    db
      .prepare('DELETE FROM replays WHERE room IN (SELECT id FROM rooms WHERE made < ?1)')
      .bind(before),
    db
      .prepare('DELETE FROM minutes WHERE room IN (SELECT id FROM rooms WHERE made < ?1)')
      .bind(before),
    db
      .prepare('DELETE FROM tracks WHERE room IN (SELECT id FROM rooms WHERE made < ?1)')
      .bind(before),
    db.prepare('DELETE FROM rooms WHERE made < ?1').bind(before),
  ])
}

/** What a page says of itself. Anybody can send anything. */
export function healthOf(said: unknown): Health | undefined {
  if (typeof said !== 'object' || said === null) return undefined
  const all = said as Record<string, unknown>
  const number = (name: string, most = 9999) => {
    const value = all[name]
    return typeof value === 'number' && value >= 0 ? Math.round(Math.min(value, most)) : undefined
  }
  const text = (name: string, most: number) => {
    const value = all[name]
    const clean =
      typeof value === 'string' ? value.replace(/\p{C}/gu, '').trim().slice(0, most) : ''
    return clean || undefined
  }
  const [fps, low, error, { result }] = [number('fps'), number('low'), text('error', 160), all]
  return {
    on: text('on', 40) ?? 'unknown',
    ...(fps !== undefined && { fps }),
    ...(low !== undefined && { low }),
    behind: number('behind') ?? 0,
    errors: number('errors') ?? 0,
    ...(error && { error }),
    ...((result === 'won' || result === 'lost') && { result }),
  }
}

/** Numbers under short names, in lists of two levels at most, and one text. */
type Clean = { turn: number; about?: string } & Record<string, unknown>
/** Names, letters of a name, and entries of a list. */
const [NAMES, NAME, ENTRIES] = [30, 12, 120]
/**
 * A minute as a page says it. Anybody can send anything, and a later page can send more, so this only looks at the form:
 * numbers, and nothing that could be a word but `about`.
 */
export function minuteOf(said: unknown): Clean | undefined {
  if (typeof said !== 'object' || said === null) return undefined
  const clean = (value: unknown, depth = 0): unknown => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
    if (!Array.isArray(value) || depth > 1 || value.length > ENTRIES) return undefined
    return value.map(one => clean(one, depth + 1) ?? 0)
  }
  const { about, ...all } = said as Record<string, unknown>
  const known = Object.entries(all)
    .slice(0, NAMES)
    .filter(([name]) => name.length <= NAME && /^[a-z]+$/.test(name))
    .map(([name, value]) => [name, clean(value)])
  const one = Object.fromEntries(known) as Clean
  if (!Number.isInteger(one.turn) || one.turn < 0) return undefined
  if (typeof about === 'string') one.about = about.replace(/\p{C}/gu, '').trim().slice(0, 400)
  return one
}
