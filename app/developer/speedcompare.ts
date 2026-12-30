/** Two reports of the speed test side by side, for tools/speed-compare.ts. */
import { byDrawer, cardOf, type Scene, type SpeedResult } from './speedreport.ts'

/** Milliseconds, and a part of the time before. A smaller change is nothing, whatever the noise says. */
const [LEAST, SMALL] = [0.03, 0.03]

interface Row {
  name: string
  before: number | undefined
  after: number | undefined
  /** A smaller change says nothing. */
  noise: number
}

const line = ({ name, before, after }: Row): string => {
  const change = before && after !== undefined ? `${Math.round((after / before - 1) * 100)} %` : ''
  const numbers = [before, after].map(value => (value?.toFixed(2) ?? '-').padStart(9))
  return `  ${name.padEnd(34)}${numbers.join('')}${change.padStart(8)}`
}

const isClear = ({ before = 0, after = 0, noise }: Row) =>
  Math.abs(after - before) > Math.max(LEAST, noise, SMALL * before)

const sectionsOf = ({ live }: Scene) =>
  new Map(live.sections.map(({ name, average }) => [name, average]))

const far = ({ before = 0, after = 0 }: Row) => Math.abs(after - before)

/** Rows of two lists by name, the largest change first. */
function rowsOf(before: Map<string, number>, after: Map<string, number>, noise: number): Row[] {
  const names = [...new Set([...before.keys(), ...after.keys()])]
  return names
    .map(name => ({ name, before: before.get(name), after: after.get(name), noise }))
    .toSorted((a, b) => far(b) - far(a))
}

/** `all`: also what has not changed. */
export function compare(before: SpeedResult, after: SpeedResult, all = false): string {
  const lines = [`${before.version} -> ${after.version}, ms per picture`]
  const differs = (what: string, one: unknown, two: unknown) =>
    one === two || lines.push(`WARNING: another ${what}: ${one}, ${two}`)
  differs('card', before.card, after.card)
  differs('size', `${before.width} x ${before.height}`, `${after.width} x ${after.height}`)
  differs(
    'way to the card',
    before.webgpu ? 'WebGPU' : 'WebGL 2',
    after.webgpu ? 'WebGPU' : 'WebGL 2'
  )
  for (const { warnings, version } of [before, after])
    for (const warning of warnings) lines.push(`WARNING: ${version}: ${warning}`)

  for (const scene of after.scenes) {
    const old = before.scenes.find(({ name }) => name === scene.name)
    if (!old) {
      lines.push(`\n${scene.name}: only in the second report`)
      continue
    }
    const noise = (old.still.noise ?? 0) + (scene.still.noise ?? 0)
    const main: Row[] = [
      { name: 'card, still', before: cardOf(old), after: cardOf(scene), noise },
      {
        name: 'processor, live',
        before: old.live.work.average,
        after: scene.live.work.average,
        noise: 0,
      },
      {
        name: 'worst 1 % between pictures',
        before: old.live.hundredth,
        after: scene.live.hundredth,
        noise: 0,
      },
    ]
    const parts = [
      ...rowsOf(byDrawer(old.still.passes), byDrawer(scene.still.passes), noise).map(one => ({
        ...one,
        name: `card: ${one.name}`,
      })),
      ...rowsOf(sectionsOf(old), sectionsOf(scene), 0).map(one => ({
        ...one,
        name: `cpu: ${one.name}`,
      })),
    ]
    lines.push(`\n${scene.name}`, ...main.map(line))
    if (old.checksum !== scene.checksum) lines.push('  The engine played another game here')
    lines.push(...parts.filter(one => all || isClear(one)).map(line))
  }
  const gone = before.scenes.filter(({ name }) => !after.scenes.some(one => one.name === name))
  for (const { name } of gone) lines.push(`\n${name}: only in the first report`)
  return lines.join('\n')
}
