/**
 * What is kept of a room, for the owner: who has played, from which country, how long, and how well the lines were.
 * No address, no chat, and nothing of the secret ids and codes. After 30 days it is gone. README.md has the questions.
 */
import type { Database } from 'cloudflare:workers'

/** So long it is kept. */
const KEPT = 30 * 24 * 3600 * 1000
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, made INTEGER NOT NULL, began INTEGER, ended INTEGER,
   seen INTEGER NOT NULL, state TEXT NOT NULL, map INTEGER, turns INTEGER NOT NULL, differs INTEGER NOT NULL,
   version TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS rooms_made ON rooms (made)',
  `CREATE TABLE IF NOT EXISTS people (room TEXT NOT NULL, number INTEGER NOT NULL, name TEXT NOT NULL, country TEXT,
   team INTEGER, here INTEGER NOT NULL, ping INTEGER, worst INTEGER, breaks INTEGER NOT NULL, out INTEGER,
   PRIMARY KEY (room, number)) WITHOUT ROWID`,
]

/** `waits`: nobody has started. `plays`. `over`: one team is left. `left`: all have gone before that. */
export type State = 'waits' | 'plays' | 'over' | 'left'
export interface Entry {
  id: string
  /** Milliseconds since 1970. */
  made: number
  began?: number | undefined
  ended?: number | undefined
  state: State
  map?: number | undefined
  turns: number
  /** How often two games were not the same. */
  differs: number
  version: string
  people: Person[]
}
export interface Person {
  number: number
  name: string
  country?: string | undefined
  /** None: he watches. */
  team?: number | undefined
  here: boolean
  /** The turn in which he was out. */
  out?: number | undefined
  lines: Lines
}
/** What we have measured of somebody's line. */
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

/** Writes down how a room is now. What was known before and is not now stays, such as a line before a restart. */
export async function write(db: Database, one: Entry): Promise<void> {
  const room = db
    .prepare(
      `INSERT INTO rooms VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) ON CONFLICT (id) DO UPDATE SET
       began = coalesce(began, ?3), ended = coalesce(ended, ?4), seen = ?5,
       state = CASE WHEN state = 'over' THEN state ELSE ?6 END, map = coalesce(?7, map),
       turns = max(turns, ?8), differs = max(differs, ?9), version = ?10`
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
      one.version
    )
  const person = db.prepare(
    `INSERT INTO people VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) ON CONFLICT (room, number) DO UPDATE SET
     name = ?3, country = coalesce(?4, country), team = ?5, here = ?6, ping = coalesce(?7, ping),
     worst = max(coalesce(?8, worst), coalesce(worst, ?8)), breaks = max(breaks, ?9), out = coalesce(out, ?10)`
  )
  const people = one.people.map(({ number, name, country, team, here, out, lines }) =>
    person.bind(
      one.id,
      number,
      name,
      country ?? null,
      team ?? null,
      Number(here),
      among(lines.trips, 0.5),
      among(lines.trips, 0.95),
      lines.breaks,
      out ?? null
    )
  )
  // Who has gone before the match begins has not played it. The others stay in the table, and only who goes costs a write
  const begins = one.state === 'plays' && one.turns === 0
  const left = 'room = ?1 AND number NOT IN (SELECT value FROM json_each(?2))'
  const gone = db
    .prepare(
      begins
        ? `DELETE FROM people WHERE ${left}`
        : `UPDATE people SET here = 0 WHERE here AND ${left}`
    )
    .bind(one.id, JSON.stringify(one.people.map(({ number }) => number)))
  await db.batch([...TABLES.map(table => db.prepare(table)), gone, room, ...people])
}

/** Once a day. */
export async function forget(db: Database): Promise<void> {
  const before = Date.now() - KEPT
  await db.batch([
    ...TABLES.map(table => db.prepare(table)),
    db
      .prepare('DELETE FROM people WHERE room IN (SELECT id FROM rooms WHERE made < ?1)')
      .bind(before),
    db.prepare('DELETE FROM rooms WHERE made < ?1').bind(before),
  ])
}
