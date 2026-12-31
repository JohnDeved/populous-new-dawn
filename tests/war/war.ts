/**
 * The arena of whole matches.
 *
 *     node tests/war/war.ts match A B     until it is clear who is better, or `--pairs N`
 *     node tests/war/war.ts why A B       one page about the last matches of the two, or about files: `why A B FILE...`
 *     node tests/war/war.ts again FILE    plays a match again and looks whether it goes the same way
 *
 * A and B are files of minds, `champion` for the last one, `1` for the first, `old`, `idle`, or a village: `weak`,
 * `village`, `strong`.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { MINUTE, replay, type WarFile } from './file.ts'
import type { BodyName } from './hand.ts'
import {
  BOOK,
  find,
  Judge,
  MAPS,
  MATCHES,
  nameOf,
  type Pair,
  type Result,
  rules,
  tell,
} from './judge.ts'
import { load } from './wall.ts'
import { why } from './why.ts'

/** What `match` asks: whether A is at least about so much better, and not only as good. */
const CLAIMS = { worse: 0, better: 100 }
/** Files for one page of `why`. */
const RECENT = 40
const ANSWERS = { better: 'yes', not: 'no', open: 'not clear' }

const { values: given, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    maps: { type: 'string', default: 'training' },
    pairs: { type: 'string' },
    most: { type: 'string', default: '60' },
    body: { type: 'string', default: 'top' },
    seed: { type: 'string', default: '1' },
    cores: { type: 'string', default: '3' },
    out: { type: 'boolean', default: false },
  },
})
const say = (line: string) => void process.stdout.write(`${line}\n`)

function row(name: string, pairs: readonly Pair[]): string {
  const { matches, score } = tell(pairs)
  const all = pairs.flatMap(pair => pair.matches.map(one => one.score))
  const [won, open] = [1, 0.5].map(wanted => all.filter(one => one === wanted).length)
  return `${name.padEnd(9)}${String(matches).padStart(4)} matches  ${won} won, ${open} open  ${(100 * score).toFixed(1)} %`
}
function table(pairs: readonly Pair[]): string {
  const maps = Map.groupBy(pairs, ({ matches: [{ map }] }) => map)
  const { elo, margin } = tell(pairs)
  const all = `${row('all', pairs)}  ${elo > 0 ? '+' : ''}${elo} Elo (± ${margin})`
  return [...[...maps].map(([map, some]) => row(`map ${map}`, some)), all].join('\n')
}

/** The name of a mind, and the hash of its code. */
const whoIs = async (side: string) =>
  existsSync(side) ? `${nameOf(side)} ${(await load(side)).hash}` : side

async function match([first = '', second = '']: string[]): Promise<void> {
  const [a, b] = [find(first), find(second)]
  if (given.body !== 'top' && given.body !== 'middling') throw new Error(`No body ${given.body}`)
  const body: BodyName = given.body
  const maps =
    given.maps === 'training' || given.maps === 'exam'
      ? MAPS[given.maps]
      : given.maps.split(',').map(Number)
  const contest = {
    sides: [a, b] as const,
    body,
    maps,
    seed: Number(given.seed),
    playsOut: given.out,
  }
  // A mind that the wall stops, stops here
  const who = await Promise.all([a, b].map(whoIs))
  const judge = new Judge(Number(given.cores))
  const began = performance.now()
  try {
    say(`${nameOf(a)} against ${nameOf(b)}, body ${body}`)
    let answer: keyof typeof ANSWERS | undefined
    let pairs: Pair[]
    if (given.pairs) pairs = await judge.pairs(contest, Number(given.pairs))
    else {
      const claims = { ...CLAIMS, most: Number(given.most) }
      const progress = (all: Pair[]) => say(`  ${2 * all.length} matches: ${tell(all).elo} Elo`)
      ;({ answer, pairs } = await judge.decide(contest, claims, progress))
    }
    const results = pairs.flatMap(({ matches }) => matches)
    const hours = (performance.now() - began) / 3_600_000
    say(table(pairs))
    if (answer) say(`Better by about ${CLAIMS.better} Elo: ${ANSWERS[answer]}`)
    const told = (what: string, all: Result[], wrong: Result[]) => {
      const files = wrong.map(({ file }) => `\n  ${file}`).join('')
      if (all.length) say(`${what}: ${wrong.length} of ${all.length}${files}`)
    }
    const spoke = results.filter(({ rule }) => rule)
    told(
      'The rule for the end was wrong',
      spoke,
      spoke.filter(({ rule }) => rule === 'wrong')
    )
    const again = results.filter(({ isSame }) => isSame !== undefined)
    told(
      'Another match when played again',
      again,
      again.filter(({ isSame }) => !isSame)
    )
    const turns = results.reduce((sum, one) => sum + one.turns, 0)
    const middle = (turns / results.length / MINUTE).toFixed(1)
    say(`${middle} minutes each, ${Math.round(results.length / hours)} matches an hour`)
    const when = new Date().toISOString()
    const entry = { a: who[0], b: who[1], body, maps, seed: contest.seed }
    mkdirSync(BOOK, { recursive: true })
    appendFileSync(
      join(BOOK, 'ledger.jsonl'),
      `${JSON.stringify({ when, rules: rules(), ...entry, ...tell(pairs), answer })}\n`
    )
  } finally {
    await judge.end()
  }
}

async function explain([a = '', b = '', ...asked]: string[]): Promise<void> {
  if (asked.length) return say(await why(a, b, asked))
  const names = [nameOf(find(a)), nameOf(find(b))] as const
  const files = readdirSync(MATCHES)
    .filter(name => name.startsWith(`${names[0]}-${names[1]}-`))
    .map(name => join(MATCHES, name))
    .map(path => ({ path, at: statSync(path).mtimeMs }))
    .toSorted((x, y) => y.at - x.at)
    .slice(0, RECENT)
    .map(({ path }) => {
      const { players } = JSON.parse(readFileSync(path, 'utf8')) as WarFile
      return {
        path,
        codes: players
          .flatMap(({ code }) => code ?? [])
          .toSorted()
          .join(),
      }
    })
  // Only those of the last code, or the page is about two players at once
  const same = files.filter(({ codes }) => codes === files[0]!.codes)
  say(await why(...names, same.map(({ path }) => path).toSorted()))
}

async function playAgain([path = '']: string[]): Promise<void> {
  const file = JSON.parse(readFileSync(path, 'utf8')) as WarFile
  for (const seat of file.players.keys()) {
    const isSame = (await replay(file, undefined, seat)) === file.sum
    say(`Seen from seat ${seat}: ${file.turns} turns, ${isSame ? 'the same' : 'ANOTHER MATCH'}`)
    if (!isSame) process.exitCode = 1
  }
}

const COMMANDS: Record<string, (rest: string[]) => Promise<void>> = {
  match,
  why: explain,
  again: playAgain,
}
const [name = '', ...rest] = positionals
const command = COMMANDS[name]
if (command) await command(rest)
else say('node tests/war/war.ts match A B | why A B [FILE...] | again FILE')
