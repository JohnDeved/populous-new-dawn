/**
 * Who plays, and who has played: asks the records of the match server, see records.ts.
 *
 *   node server/matches.ts              what goes on now, and the last matches
 *   node server/matches.ts days         how many matches, players and minutes on each day, by the clock of Greenwich
 *   node server/matches.ts errors       which errors there were, and on what
 *   node server/matches.ts "SELECT …"   any other question
 *
 * It needs `wrangler login` once. `LOCAL=1` asks the database of `wrangler dev`.
 */
import { execFileSync } from 'node:child_process'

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
      `SELECT began AS began, ${LENGTH}, ${FIELDS}, CASE WHEN state = 'over' THEN 'to the end'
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
      { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    )
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string }
    // The first room makes the tables
    if (/no such table: (rooms|people)\b/.test(stdout + stderr)) return []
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

const [asked = 'now'] = process.argv.slice(2)
for (const [title, query] of QUESTIONS[asked] ?? [['', asked]]) {
  const rows = ask(query)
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
