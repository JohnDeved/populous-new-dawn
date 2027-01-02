/**
 * Who plays, and who has played: asks the records of the match server, see records.ts.
 *
 *   node server/matches.ts              what goes on now, and the last matches
 *                                       Of the player who had it worst: `moved` people who had to be elsewhere in a
 *                                       minute, `stood` the longest time the picture stood (about 90 is a good
 *                                       match), `hole` the longest in which nothing came, in milliseconds
 *   node server/matches.ts days         how many matches, players and minutes on each day, by the clock of Greenwich
 *   node server/matches.ts errors       which errors there were, and on what
 *   node server/matches.ts minutes ID   how each minute was for each player: his line, corrections, his computer
 *   node server/matches.ts replay ID    a match as a file, to play it again. Without ID: the last one
 *   node server/matches.ts watch ID     the same, and shows it on the live page, or on PAGE=http://localhost:5173/
 *   node server/matches.ts "SELECT …"   any other question
 *
 * It needs `wrangler login` once. `LOCAL=1` asks the database of `wrangler dev`.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { MatchFile } from '../bridge/match-file.ts'
import { isMinute, tellMinute } from '../bridge/match-minute.ts'

/** A match counts as one that runs as long as it was seen in these milliseconds. It writes once in a minute. */
const LIVES = 150_000
/** In one line: name, country, how it ended, pings, and how well the game ran there. */
const PERSON = `name || ' (' || coalesce(country, '?') || coalesce(', ' || how, '') ||
  coalesce(', ' || ping || ' ms, worst ' || worst, '') || CASE WHEN breaks THEN ', ' || breaks || ' breaks' ELSE '' END ||
  coalesce(', ' || machine, '') || coalesce(', ' || fps || ' fps, slow ' || low, '') ||
  CASE WHEN behind THEN ', behind ' || behind || ' times' ELSE '' END ||
  CASE WHEN errors THEN ', ' || errors || ' errors' ELSE '' END || ')'`
const WHO = `(SELECT group_concat(${PERSON}, char(10)) FROM people WHERE room = rooms.id AND `
const FIELDS = `map, ${WHO} team IS NOT NULL) AS players, ${WHO} team IS NULL) AS watch`
const LENGTH = 'round((coalesce(ended, seen) - began) / 60000.0, 1) AS minutes'

/** What went wrong in each match, for the player who had it worst. Older matches have only some of it. */
const WORST = `SELECT substr(room, 1, 8) AS id, max(json_extract(seen, '$.moved')) AS moved,
  max(json_extract(seen, '$.still[1]')) AS stood,
  max((SELECT max(value) FROM json_each(seen, '$.quiet'))) AS hole FROM minutes GROUP BY room`

const QUESTIONS: Record<string, [title: string, query: string][]> = {
  now: [
    [
      'Plays now',
      `SELECT began AS since, ${LENGTH}, ${FIELDS} FROM rooms
       WHERE state = 'plays' AND seen > ${Date.now() - LIVES} ORDER BY began`,
    ],
    [
      'Waits in a room',
      `SELECT made AS since, ${FIELDS} FROM rooms WHERE state = 'waits' AND made > ${Date.now() - 86_400_000}
       AND EXISTS (SELECT 1 FROM people WHERE room = rooms.id AND here) ORDER BY made`,
    ],
    [
      'The last matches',
      `SELECT substr(id, 1, 8) AS id, began, ${LENGTH}, ${FIELDS}, CASE WHEN state = 'over' THEN 'to the end'
       WHEN state = 'left' OR seen < ${Date.now() - LIVES} THEN 'all left' ELSE 'plays' END AS how, differs
       FROM rooms WHERE began IS NOT NULL ORDER BY rooms.began DESC LIMIT 20`,
    ],
  ],
  errors: [
    [
      'Errors',
      `SELECT rooms.began AS began, name, machine, errors, error, substr(version, 1, 9) AS version FROM people
       JOIN rooms ON rooms.id = room WHERE errors > 0 ORDER BY rooms.began DESC LIMIT 50`,
    ],
  ],
  days: [
    [
      'Days',
      `SELECT day, count(*) AS matches, names, round(sum(length) / 60000.0) AS minutes, sum(differs) AS differs FROM
       (SELECT date(began / 1000, 'unixepoch') AS day, coalesce(ended, seen) - began AS length, differs FROM rooms
        WHERE began IS NOT NULL) JOIN
       (SELECT date(began / 1000, 'unixepoch') AS named, count(DISTINCT name) AS names FROM rooms JOIN people ON
        room = rooms.id WHERE began IS NOT NULL AND team IS NOT NULL GROUP BY named) ON named = day
       GROUP BY day ORDER BY day DESC`,
    ],
  ],
}

function ask(query: string): Record<string, unknown>[] {
  const where = process.env.LOCAL ? '--local' : '--remote'
  let text: string
  try {
    text = execFileSync(
      'npx',
      [
        '--yes',
        'wrangler@4.177.0',
        'd1',
        'execute',
        'RECORDS',
        where,
        '--json',
        '--command',
        query,
      ],
      {
        cwd: import.meta.dirname,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 2 ** 26,
      }
    )
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string }
    // The first room makes the tables
    if (/no such table: (rooms|people|replays|minutes)\b/.test(stdout + stderr)) return []
    console.error(stderr || stdout)
    process.exit(1)
  }
  return (JSON.parse(text) as { results: Record<string, unknown>[] }[])[0]!.results
}

/** Times are milliseconds there. Here they are the time of this computer. */
const shown = (name: string, value: unknown) =>
  ['since', 'began', 'made', 'ended', 'seen'].includes(name) && typeof value === 'number'
    ? new Date(value).toLocaleString('sv').slice(5, 16)
    : value

function tell(asked: string) {
  for (const [title, query] of QUESTIONS[asked] ?? [['', asked]]) {
    const rows = ask(query)
    // By itself, because the table comes with the first minute that somebody sends
    const worst = asked === 'now' ? ask(WORST) : []
    for (const row of rows) {
      const found = worst.find(({ id }) => id === row.id) ?? {}
      for (const [name, value] of Object.entries(found)) if (value !== null) row[name] = value
    }
    if (title) console.log(`\n${title}: ${rows.length || 'nobody'}`)
    const named = rows.map(row =>
      Object.fromEntries(Object.entries(row).map(([name, value]) => [name, shown(name, value)]))
    )
    for (const { players, watch, ...row } of named) {
      console.log(
        Object.entries(row)
          .map(([name, value]) => `${name} ${value ?? '-'}`)
          .join(' | ')
      )
      for (const line of `${players ?? ''}`.split('\n').filter(Boolean)) console.log(`    ${line}`)
      for (const line of `${watch ?? ''}`.split('\n').filter(Boolean))
        console.log(`    watches: ${line}`)
    }
  }
}

interface Kept {
  room: string
  turns: number
  time: number | null
  plan: string
  /** Bytes. */
  orders: number
  sums: number
}
/** So many bytes at once. Each is two letters, and a text of D1 can have 2 MB. */
const PART = 900_000
function bytesOf({ room, ...lengths }: Kept, what: 'orders' | 'sums') {
  const parts = Array.from({ length: Math.ceil(lengths[what] / PART) }, (_, i) => {
    const part = `hex(substr(${what}, ${1 + i * PART}, ${PART}))`
    const [row] = ask(`SELECT ${part} AS part FROM replays WHERE room = '${room}'`)
    return Buffer.from(row!.part as string, 'hex')
  })
  return gunzipSync(Buffer.concat(parts))
}
/** A match in the form of bridge/match-file.ts, in the folder work. */
function saveReplay(id: string): string | undefined {
  if (/[^\da-f-]/.test(id)) return void console.log('That is no ID')
  const [row] = ask(
    `SELECT room, replays.turns AS turns, time, plan, length(orders) AS orders, length(sums) AS sums FROM replays
     JOIN rooms ON rooms.id = room WHERE room LIKE '${id}%' ORDER BY began DESC LIMIT 1`
  ) as unknown as Kept[]
  if (!row) return void console.log('There is no such match')
  const { version, out, ...plan } = JSON.parse(row.plan) as MatchFile['plan'] &
    Pick<MatchFile, 'version' | 'out'>
  const [given, heard] = [bytesOf(row, 'orders'), bytesOf(row, 'sums')]
  const orders = Array.from({ length: given.length / 20 }, (_, i) => [
    given.readUInt32LE(20 * i),
    ...given.subarray(20 * i + 4, 20 * i + 20),
  ]).toSorted(([a], [b]) => a! - b!)
  const sums = Array.from({ length: heard.length / 8 }, (_, i): [number, number] => [
    heard.readUInt32LE(8 * i),
    heard.readUInt32LE(8 * i + 4),
  ])
  const minutes = minutesOf(row.room)
  const file: MatchFile = {
    version,
    plan,
    turns: row.turns,
    result: undefined,
    out,
    orders,
    sums,
    ...(minutes.length && { minutes }),
  }
  const folder = new URL('../work/', import.meta.url)
  mkdirSync(folder, { recursive: true })
  const name = `match-${row.room.slice(0, 8)}.json.gz`
  writeFileSync(new URL(name, folder), gzipSync(JSON.stringify(file), { level: 9 }))
  const released = row.time ? new Date(row.time * 1000).toISOString() : 'an unknown time'
  console.log(`${orders.length} orders in ${row.turns} turns, version ${version} of ${released}`)
  console.log(`To play it again: node tests/original/replay.ts work/${name}`)
  console.log(`As one of them has seen it: node tests/match-seat.ts work/${name} SEAT`)
  return name
}

/** Older matches have none. */
const minutesOf = (id: string) =>
  ask(`SELECT seat, seen FROM minutes WHERE room LIKE '${id}%' ORDER BY seat, turn`).flatMap(
    row => {
      const one: unknown = JSON.parse(row.seen as string)
      return isMinute(one) ? [{ ...one, seat: row.seat as number }] : []
    }
  )
function tellMinutes(id: string) {
  if (!/^[\da-f-]{4,}$/.test(id)) return console.log('That is no ID')
  const [kept] = ask(`SELECT plan FROM replays WHERE room LIKE '${id}%'`)
  const names = kept ? (JSON.parse(kept.plan as string) as MatchFile['plan']).names : []
  const all = Map.groupBy(minutesOf(id), ({ seat }) => seat)
  if (!all.size) console.log('There are no minutes of this match')
  for (const [seat, minutes] of all) {
    console.log(`\n${names?.[seat] ?? 'somebody'}, seat ${seat}: ${minutes.at(-1)!.about ?? ''}`)
    for (const one of minutes) console.log(tellMinute(one))
  }
}

const [asked = 'now', id = ''] = process.argv.slice(2)
if (asked === 'minutes') tellMinutes(id)
else if (asked === 'replay') saveReplay(id)
else if (asked === 'watch') {
  const name = saveReplay(id)
  const { PAGE = 'https://stonehead.app/' } = process.env
  if (name) {
    const file = readFileSync(new URL(`../work/${name}`, import.meta.url)).toString('base64')
    const opens = process.platform === 'darwin' ? 'open' : 'xdg-open'
    // A program does not get a longer word
    if (file.length > 800_000)
      console.log('Too long for an address. Start the page here, see README.md, Records')
    else execFileSync(opens, [`${PAGE}?watch=match#${file}`])
  }
} else tell(asked)
