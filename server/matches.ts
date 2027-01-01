/**
 * Who plays, and who has played: asks the records of the match server, see records.ts.
 *
 *   node server/matches.ts              what goes on now, and the last matches
 *   node server/matches.ts days         how many matches, players and minutes on each day, by the clock of Greenwich
 *   node server/matches.ts "SELECT …"   any other question
 *
 * It needs `wrangler login` once. `LOCAL=1` asks the database of `wrangler dev`.
 */
import { execFileSync } from 'node:child_process'

/** A match counts as one that runs as long as it was seen in these milliseconds. It writes once in a minute. */
const LIVES = 150_000
const WHO = `(SELECT group_concat(name || ' (' || coalesce(country, '?') || ', ' || coalesce(ping || ' ms, worst ' ||
  worst, 'no ping') || CASE WHEN breaks THEN ', ' || breaks || ' breaks' ELSE '' END || ')', CASE WHEN 1 THEN ' | ' END)
  FROM people WHERE room = rooms.id AND `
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
  days: [
    [
      'Days',
      `SELECT date(began / 1000, 'unixepoch') AS day, count(*) AS matches,
       (SELECT count(DISTINCT name) FROM people JOIN rooms AS r ON r.id = room WHERE team IS NOT NULL AND
       date(r.began / 1000, 'unixepoch') = date(rooms.began / 1000, 'unixepoch')) AS names,
       round(sum(coalesce(ended, seen) - began) / 60000.0) AS minutes, sum(differs) AS differs
       FROM rooms WHERE began IS NOT NULL GROUP BY day ORDER BY day DESC`,
    ],
  ],
}

function ask(query: string): Record<string, unknown>[] {
  const where = process.env.LOCAL ? '--local' : '--remote'
  const text = execFileSync(
    'npx',
    ['--yes', 'wrangler@4.177.0', 'd1', 'execute', 'RECORDS', where, '--json', '--command', query],
    { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }
  )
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
  if (rows.length) console.table(named)
}
