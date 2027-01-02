/**
 * How duels of Shamans feel over a bad line: all situations and lines, against plain lockstep and a game without
 * any way. Each run is one file, so it can be stopped and goes on where it was.
 *
 *     node tests/duels.ts run OUT                       what is missing in this folder, for 100 seconds
 *     node tests/duels.ts run OUT --only water          those with this in their name
 *     node tests/duels.ts run OUT --cores 3 --for 100 --seconds 300 --seeds 2
 *     node tests/duels.ts fair OUT --seeds 12           the same for who wins with 30 ms against 150 ms
 *     node tests/duels.ts table OUT                     tables of all that is there, and stories.txt
 *     node tests/duels.ts hands --seeds 3               two quick clicks, and which click saves from the fall
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readProgram } from '../bridge/built.ts'
import { add, type Counts, nothing, part, REACTION } from './duel-count.ts'
import { type DuelPlan, type DuelResult, playDuels, SCENES, type SceneName } from './duel-play.ts'
import { type HandResult, type HandTask, playHands } from './duel-hands.ts'
import { createPool, serve } from './pool.ts'

type Kept = DuelResult & { plan: DuelPlan }
type LineOf = Pick<DuelPlan, 'pings' | 'jitter' | 'spikes' | 'holes' | 'back'>

const LINES: Record<string, LineOf> = {
  30: { pings: [30, 30] },
  60: { pings: [60, 60] },
  100: { pings: [100, 100] },
  150: { pings: [150, 150] },
  200: { pings: [200, 200] },
  250: { pings: [250, 250] },
  '30-150': { pings: [30, 150] },
  wifi: { pings: [60, 60], jitter: 8, spikes: 0.02 },
  holes: { pings: [60, 60], jitter: 3, holes: 10 },
  uneven: { pings: [60, 250], back: 250 },
}
const MODES = ['match', 'lockstep', 'none'] as const
const SITUATIONS = [...Object.keys(SCENES), 'two'] as (SceneName | 'two')[]

/** `two` is 2 against 2 in the open field. */
function plansFor(seconds: number, seeds: number): DuelPlan[] {
  return Array.from({ length: seeds }, (_, i) => plansOf(seconds, i)).flat()
}
function plansOf(seconds: number, again: number): DuelPlan[] {
  const plans: DuelPlan[] = []
  for (const mode of MODES)
    for (const situation of SITUATIONS)
      for (const [line, given] of Object.entries(
        mode === 'none' ? { 0: { pings: [0, 0] } } : LINES
      ))
        for (const skill of ['top', 'middling'] as const) {
          const pings = situation === 'two' ? [...given.pings, ...given.pings] : given.pings
          plans.push({
            ...given,
            name: `${mode} ${situation} ${line} ${skill}${again ? ` ${again + 1}` : ''}`,
            scene: situation === 'two' ? 'field' : situation,
            mode,
            pings,
            skills: [skill],
            seconds,
            seed: 1 + SITUATIONS.indexOf(situation) + 1000 * again,
          })
        }
  return plans
}
/** Who has the longer way changes from run to run, and with it the side of the server. */
function fairPlans(seconds: number, seeds: number): DuelPlan[] {
  const plans: DuelPlan[] = []
  for (let seed = 1; seed <= seeds; seed++)
    for (const mode of ['match', 'lockstep'] as const)
      for (const scene of ['field', 'water'] as const)
        for (const skill of ['top', 'middling'] as const)
          for (const [least, most] of [
            [30, 150],
            [30, 250],
            [30, 30],
          ] as const) {
            const pings = seed % 2 ? [least, most] : [most, least]
            const name = `fair ${mode} ${scene} ${least}-${most} ${skill} ${seed}`
            plans.push({ name, scene, mode, pings, skills: [skill], seconds, seed: 100 + seed })
          }
  return plans
}

/**
 * The part of the wins of the first, and how far the truth can be from it in 19 of 20 cases. The duels of one run
 * have the same line and the same clocks, so the runs count, not only the number of duels.
 */
function share(runs: [first: number, second: number][]): [part: number, margin: number] {
  const all = runs.reduce((a, [first, second]) => a + first + second, 0)
  if (!all) return [0, 1]
  const p = runs.reduce((a, [first]) => a + first, 0) / all
  const between = runs.reduce((a, [first, second]) => a + (first - p * (first + second)) ** 2, 0)
  return [p, 1.96 * Math.max(Math.sqrt((p * (1 - p)) / all), Math.sqrt(between) / all)]
}

/**
 * How often in 10 minutes, and how far the truth can be from it in 19 of 20 cases. After no case at all it is the
 * most that is still likely.
 */
function rate(runs: Kept[], of: (counts: Counts) => number): string {
  const each = runs.map(({ counts }) => {
    const all = counts.reduce(add, nothing())
    return { many: of(all), time: all.time / 600_000 }
  })
  const [many, time] = [sumUp(each.map(one => one.many)), sumUp(each.map(one => one.time))]
  if (!many) return `0, less than ${(3 / time).toFixed(1)}`
  const between = sumUp(each.map(one => (one.many - (many / time) * one.time) ** 2))
  const margin = (1.96 * Math.sqrt(Math.max(many, between))) / time
  return `${(many / time).toFixed(1)} +- ${margin.toFixed(1)}`
}
const sumUp = (all: number[]) => all.reduce((a, b) => a + b, 0)

const HEADS = [
  'run',
  'min',
  'casts',
  '1 revived',
  '2 hit taken back',
  '2 other way',
  '2 fall taken back',
  '3 hit unseen',
  '3 how far',
  `4 seen < ${REACTION}`,
  '4 warned 5/50',
  '5 own jumps',
  '5 other >=64',
  '5 >=256',
  '5 how far 50/99',
  '6 cancelled',
  '6 moved',
  '7 cast',
  '7 hit',
  '7 cast sure',
  '7 hit sure',
  'falls per hit',
  'off mean/95/99',
  'dead late 50/95',
  'cast missed 50/95',
  'news to picture',
  'click after a hole, 1 s, 50/95',
]
const per = (many: number, all: number) => (all ? ((many * 100) / all).toFixed(1) : '-')
const at = (all: number[], ...parts: number[]) =>
  all.length ? parts.map(one => Math.round(part(all, one))).join('/') : '-'
function row(name: string, counts: Counts): string[] {
  const minutes = counts.time / 60_000
  const each = (many: number) => (minutes ? ((many * 10) / minutes).toFixed(1) : '-')
  /** For 10 minutes, and for 100 casts. */
  const both = (many: number, all: number) => `${each(many)} / ${per(many, all)}`
  const { jumps, casts, enemy } = counts
  const others = jumps.filter(({ self, far }) => !self && far >= 64)
  return [
    name,
    minutes.toFixed(1),
    String(casts),
    both(counts.revived, casts),
    both(counts.takenBack, casts),
    both(counts.otherWay, casts),
    both(counts.softened, casts),
    both(counts.unseen, enemy),
    at(counts.unseenFar, 0.5, 0.95),
    both(counts.sudden, enemy),
    at(counts.warned, 0.05, 0.5),
    each(jumps.filter(({ self }) => self).length),
    each(others.length),
    each(others.filter(({ far }) => far >= 256).length),
    at(
      others.map(({ far }) => far),
      0.5,
      0.99
    ),
    both(counts.cancelled, casts),
    both(counts.moved, casts),
    at(counts.toCast, 0.5, 0.95),
    at(counts.toHit, 0.5, 0.95),
    at(counts.castSure, 0.5, 0.95),
    at(counts.hitSure, 0.5, 0.95),
    (counts.struck ? counts.falls / counts.struck : 0).toFixed(2),
    `${Math.round(sumUp(counts.off) / (counts.off.length || 1))}/${at(counts.off, 0.95, 0.99)}`,
    at(counts.deadLate, 0.5, 0.95),
    at(counts.missed, 0.5, 0.95),
    at(counts.newsLate, 0.5, 0.95),
    at(counts.afterHole, 0.5, 0.95),
  ]
}
const jumped = (least: number) => (counts: Counts) =>
  counts.jumps.filter(one => !one.self && one.far >= least).length
const SURE: [name: string, of: (counts: Counts) => number][] = [
  ['1 revived', counts => counts.revived],
  ['2 hit taken back', counts => counts.takenBack],
  ['2 other way', counts => counts.otherWay],
  ['2 fall taken back', counts => counts.softened],
  ['3 hit unseen', counts => counts.unseen],
  ['5 other >=64', jumped(64)],
  ['5 >=256', jumped(256)],
  ['6 moved', counts => counts.moved],
]
const table = (heads: string[], rows: string[][]) =>
  [heads, heads.map(() => '---'), ...rows].map(cells => `| ${cells.join(' | ')} |`).join('\n')

const sum = (some: Kept[], fits = (_seat: number, _run: Kept) => true) =>
  some
    .flatMap(one => one.counts.filter((_, seat) => fits(seat, one)))
    .reduce((a, b) => add(a, b), nothing())

function tables(folder: string): void {
  const all = readdirSync(folder)
    .filter(name => name.endsWith('.json'))
    .map(name => JSON.parse(readFileSync(join(folder, name), 'utf8')) as Kept)
  const runs = all.filter(({ name }) => !name.startsWith('fair'))
  const text: string[] = []
  const put = (title: string, groups: Map<string, Kept[]>) => {
    const rows: string[][] = []
    for (const [name, some] of [...groups].toSorted(([a], [b]) =>
      a.localeCompare(b, 'en', { numeric: true })
    )) {
      if (!name.includes('30-150')) {
        rows.push(row(name, sum(some)))
        continue
      }
      for (const ping of [30, 150])
        rows.push(
          row(
            `${name}, he has ${ping}`,
            sum(some, (seat, { plan }) => plan.pings[seat] === ping)
          )
        )
    }
    if (rows.length) text.push(`## ${title}\n\n${table(HEADS, rows)}`)
  }
  const by = (key: (words: string[]) => string) =>
    Map.groupBy(runs, ({ name }) => key(name.split(' ')))
  text.push(
    `Two numbers with a stroke are for 10 minutes of duel and for 100 casts, or 5, 50, 95, 99 of 100 cases. Milliseconds and units. 3, 4: casts of the enemy; all others: his own.`
  )
  put(
    'By line, all situations',
    by(([mode, , line]) => `${mode} ${line}`)
  )
  put(
    'By situation, all lines',
    by(([mode, situation]) => `${mode} ${situation}`)
  )
  put(
    'By skill, all lines',
    by(([mode, , , skill]) => `${mode} ${skill}`)
  )
  put(
    'Every run',
    by(words => words.slice(0, 4).join(' '))
  )
  const sure = [...by(([mode, , line]) => `${mode} ${line}`)]
    .filter(([name]) => name.startsWith('match'))
    .toSorted(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
    .map(([name, some]) => [name, ...SURE.map(([, of]) => rate(some, of)), String(some.length)])
  if (sure.length) {
    const heads = ['line', ...SURE.map(([name]) => name), 'runs']
    text.push(`## How sure the counts are, in 10 minutes\n\n${table(heads, sure)}`)
  }
  const checks = all.reduce(
    (a, b) => ({
      same: a.same + b.same,
      differ: a.differ + b.differ,
      orders: a.orders + b.orders,
      late: a.late + b.late,
    }),
    { same: 0, differ: 0, orders: 0, late: 0 }
  )
  text.push(`Turns compared: ${checks.same}, not equal: ${checks.differ}.`)
  const lines = [...by(([mode, , line]) => `${mode} ${line}`)].toSorted(([a], [b]) =>
    a.localeCompare(b, 'en', { numeric: true })
  )
  const totals = lines.map(([name, some]) => {
    const total = (of: (one: Kept) => number) => some.reduce((a, b) => a + of(b), 0)
    const [orders, moved] = [total(one => one.orders), total(one => one.late)]
    const minutes = total(({ plan }) => (plan.seconds * plan.pings.length) / 60)
    const stood = total(one => one.stood)
    return [
      name,
      String(orders),
      String(moved),
      per(moved, orders),
      ((stood * 10) / minutes).toFixed(1),
    ]
  })
  if (totals.length) {
    const heads = [
      'line',
      'orders',
      'too late for their turn',
      '%',
      'turns that came late to the screen, in 10 min',
    ]
    text.push(`## Orders and turns\n\n${table(heads, totals)}`)
    const jumps = lines.flatMap(([name, some]) => {
      const { jumps: found, time } = sum(some)
      return (['foot', 'cast', 'air'] as const).flatMap(during =>
        [true, false].flatMap(isOwn => {
          const far = found
            .filter(one => one.during === during && one.self === isOwn)
            .map(one => one.far)
          if (!far.length) return []
          const often = ((far.length * 600_000) / time).toFixed(1)
          return [[name, isOwn ? 'own' : 'other', during, often, at(far, 0.5, 0.95, 0.99)]]
        })
      )
    })
    const what = ['line', 'Shaman', 'she was', 'in 10 min', 'how far 50/95/99']
    text.push(`## Jumps of 32 units and more\n\n${table(what, jumps)}`)
  }

  const wins = ['top', 'middling', ''].flatMap(skill => {
    const fair = Map.groupBy(
      all.filter(({ name }) => name.startsWith('fair') && name.includes(skill)),
      ({ name }) => name.split(' ').slice(1, 4).join(' ')
    )
    return [...fair].toSorted().map(([name, some]) => {
      // The one with the shorter way comes first, or the first player
      const pairs = some.map(({ plan, won }): [number, number] =>
        plan.pings[0]! <= plan.pings[1]! ? won : [won[1], won[0]]
      )
      const total = (of: (run: number) => number) => String(some.reduce((a, _, i) => a + of(i), 0))
      const [middle, margin] = share(pairs).map(one => (one * 100).toFixed(1))
      return [
        `${name} ${skill || 'both skills'}`,
        total(i => pairs[i]![0]),
        total(i => pairs[i]![1]),
        total(i => some[i]!.both),
        total(i => some[i]!.open),
        `${middle} % +- ${margin}`,
      ]
    })
  })
  if (wins.length) {
    const heads = [
      'duels',
      'won by the first (30 ms)',
      'by the other',
      'both died',
      'no end',
      'share of the first, 19 of 20 times',
    ]
    text.push(`## Who wins with equal skill\n\n${table(heads, wins)}`)
  }
  writeFileSync(join(folder, 'table.md'), `${text.join('\n\n')}\n`)

  // The worst one of each situation, and the worst one over a line without jitter and holes
  const stories = SITUATIONS.flatMap(situation => {
    const some = runs
      .filter(({ name }) => name.startsWith(`match ${situation} `))
      .toSorted((a, b) => b.worst.weight - a.worst.weight)
    const steady = some.find(({ plan }) => !plan.jitter)
    return [...new Set([some[0], steady])].flatMap(one =>
      one ? [`# ${one.name}\n\n${one.worst.text}`] : []
    )
  })
  writeFileSync(join(folder, 'stories.txt'), `${stories.join('\n\n')}\n`)
  console.log(text.filter(one => !one.startsWith('## Every run')).join('\n\n'))
}

const fileOf = (name: string) => `${name.replaceAll(' ', '_')}.json`
async function runAll(folder: string, plans: DuelPlan[], cores: number, limit: number) {
  mkdirSync(folder, { recursive: true })
  const there = new Set(readdirSync(folder))
  const left = plans.filter(({ name }) => !there.has(fileOf(name)))
  const total = left.length
  const pool = createPool<DuelPlan, DuelResult>(import.meta.url, cores, readProgram())
  const began = performance.now()
  await Promise.all(
    Array.from({ length: cores }, async () => {
      while (left.length && performance.now() - began < limit * 1000) {
        const plan = left.shift()!
        const result = await pool.ask(plan)
        writeFileSync(join(folder, fileOf(plan.name)), JSON.stringify({ ...result, plan }))
      }
    })
  )
  await pool.end()
  console.log(`${total - left.length} runs done, ${left.length} left`)
}

/** Milliseconds from one click to the next, and the moments of a click, seen from the picture of the push. */
const GAPS = [60, 100, 200]
const MOMENTS = Array.from({ length: 10 }, (_, i) => 50 * i - 300)
const good = (some: HandResult) =>
  some.length ? `${some.filter(one => one.good).length} of ${some.length}` : '-'
async function hands(cores: number, seeds: number) {
  const pool = createPool<HandTask, HandResult>(import.meta.url, cores, readProgram())
  const pings = [30, 60, 100, 150, 200, 250]
  const chosen = pings.map(async ping => {
    const each = GAPS.map(gap =>
      pool.ask({ what: 'choose', mode: 'match', ping, gap, seconds: 60, seed: 5 })
    )
    return [String(ping), ...(await Promise.all(each)).map(good)]
  })
  const saved = (['lockstep', 'match'] as const).flatMap(mode =>
    pings.map(async ping => {
      const each = Array.from({ length: seeds }, (_, i) =>
        pool.ask({ what: 'answer', mode, ping, seconds: 200, seed: 300 + i })
      )
      const all = (await Promise.all(each)).flat()
      const cells = MOMENTS.map(from => good(all.filter(({ at: x }) => x >= from && x < from + 50)))
      return [`${mode} ${ping}`, ...cells]
    })
  )
  const clicks = table(['ping', ...GAPS.map(gap => `${gap} ms`)], await Promise.all(chosen))
  console.log(`A click on somebody, and one on the ground so much later: he goes\n\n${clicks}\n`)
  const answers = table(['ping', ...MOMENTS.map(from => `${from}`)], await Promise.all(saved))
  const what =
    'A click for a cast, in 50 ms from so many after the picture of the push: no hard landing'
  console.log(`${what}\n\n${answers}`)
  await pool.end()
}

const work = (task: DuelPlan | HandTask): Promise<DuelResult | HandResult> =>
  'what' in task ? playHands(task) : playDuels(task)
if (!serve(import.meta.url, work) && import.meta.main) {
  const [what, folder, ...rest] = process.argv.slice(2)
  const option = (name: string, other: string) =>
    rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1]! : other
  if (what === 'hands') {
    rest.unshift(folder ?? '')
    await hands(Number(option('cores', '3')), Number(option('seeds', '3')))
  } else if (!folder || !['run', 'fair', 'table'].includes(what!)) {
    console.log(
      'node tests/duels.ts run|fair|table OUT [--only name] [--cores 3] [--for 100] [--seconds 300] [--seeds 1]'
    )
    process.exitCode = 1
  } else if (what === 'table') tables(folder)
  else {
    const seconds = Number(option('seconds', '300'))
    const isFair = what === 'fair'
    const seeds = Number(option('seeds', isFair ? '12' : '1'))
    const plans = isFair ? fairPlans(seconds, seeds) : plansFor(seconds, seeds)
    const wanted = plans.filter(({ name }) => new RegExp(option('only', '')).test(name))
    await runAll(folder, wanted, Number(option('cores', '3')), Number(option('for', '100')))
  }
}
