/**
 * What the speed test has found, as one zip file: tables to read, all numbers, the times of every picture, and
 * what each scene looked like. tools/speed-compare.ts puts two of them side by side.
 */
import { zip } from '../zip.ts'
import type { Pass, Summary } from './meter.ts'
import type { Station } from './stations.ts'

/** Changes when a tool that reads `report.json` would no longer understand it. */
export const FORMAT = 1

/** One picture that took long, with the dearest sections of its work. */
export interface Slow {
  /** Milliseconds since the scene is measured, and until the next picture. */
  at: number
  gap: number
  due: string
  work: number
  card?: number
  sections: { name: string; time: number }[]
}

/**
 * The world stands still and the same picture is drawn without a pause. So the card runs at full speed, and
 * nothing waits for the screen. Milliseconds per picture.
 */
export interface Still {
  pictures: number
  work: number
  card?: number
  /** Two halves of the same measurement are so far apart. */
  noise?: number
  passes: Pass[]
  /** So much less the card has to do without something in the world. */
  without: { name: string; saves: number }[]
}

export interface Scene extends Pick<Station, 'name' | 'about' | 'mission' | 'look' | 'hour'> {
  settings: string
  /** Pixels of the world each way, for one of the window, such as "100 %" or "auto, 80 %". */
  resolution: string
  /** Until the picture had this look, with its shaders, and then until the mission could be played. */
  dressing: number
  loading: number
  live: Summary
  passes: Pass[]
  slowest: Slow[]
  still: Still
  /** Of one picture. `sent`: bytes to the card per picture, on average. */
  calls: number
  triangles: number
  sent: number
  objects: number
  people: number
  /** Bytes of the card and of the page. The page only says it in some browsers. */
  memory: { card: number; page?: number }
  /** Of the engine at the end. The same on every machine with this version. */
  checksum: string
}

/** What tools read. Times are milliseconds. */
export interface SpeedResult {
  format: number
  version: string
  date: string
  about: string
  card: string
  software: boolean
  webgpu: boolean
  width: number
  height: number
  /** Pictures per second of the screen, 0 if unknown. */
  screen: number
  /** The card tells its time. */
  timed: boolean
  warnings: string[]
  scenes: Scene[]
  /** The last lines of the console. */
  console: readonly string[]
}

type Content = Uint8Array<ArrayBuffer>
const text = (content: string): Content => new TextEncoder().encode(content)

const digits = (number: number | undefined, places = 1) =>
  number === undefined || !Number.isFinite(number) ? '-' : number.toFixed(places)
export const percent = (part: number) => `${Math.round(100 * part)} %`

/** What a picture costs the card: at full speed if that is known. */
export const cardOf = ({ still, live }: Scene): number | undefined =>
  still.card ?? live.card?.average

/** Pictures per second that processor and card could make: an estimate. */
const possible = (scene: Scene): number =>
  1000 / Math.max(scene.live.work.average, cardOf(scene) ?? 0)

/** The card can be at work no longer than from one picture to the next. A little more is allowed. */
const MOST_BUSY = 1.3

/** Chrome with WebGL on Apple's cards counts the whole picture anew for each pass. */
export const clockIsWrong = ({ live }: Scene): boolean =>
  (live.card?.average ?? 0) > MOST_BUSY * (1000 / live.perSecond)

const plain = ({ name, share, processor }: Pass) => ({ name, share, processor })
/** The scene without all that the card has told. */
export function untimed({ live, passes, slowest, still, ...scene }: Scene): Scene {
  const { card: _, ...rest } = live
  return {
    ...scene,
    live: rest,
    passes: passes.map(plain),
    slowest: slowest.map(({ card: _card, ...one }) => one),
    still: {
      pictures: still.pictures,
      work: still.work,
      passes: still.passes.map(plain),
      without: [],
    },
  }
}

/** What keeps this scene from more pictures per second. */
export function limitOf(scene: Scene, screen: number): string {
  const { live } = scene
  const card = cardOf(scene)
  if (screen && live.perSecond > 0.97 * screen) return 'screen'
  const by = (card ?? 0) > live.work.average ? 'card' : 'processor'
  // The screen shows a picture that comes a little late only with the next change
  if (Math.max(card ?? 0, live.work.average) < 0.6 * live.middle)
    return card === undefined ? 'not known' : `waiting (${by})`
  return by
}

/** A line of the table on the screen: its name, then numbers of so many letters. */
const COLUMNS = [7, 7, 7, 6, 6, 6]
const row = (name: string, ...cells: string[]) =>
  name.padEnd(11) + cells.map((cell, i) => cell.padStart(COLUMNS[i]!)).join('')

/** For the screen and the clipboard. */
export function describe(result: SpeedResult): string {
  const { scenes, warnings, screen, width, height, webgpu, card, timed } = result
  const rhythm = screen ? `, screen ${Math.round(screen)} per second` : ''
  return [
    ...warnings.map(warning => `WARNING: ${warning}\n`),
    'Speed test',
    `${webgpu ? 'WebGPU' : 'WebGL 2'}: ${card}`,
    `${width} x ${height} pixels${rhythm}\n`,
    row('', 'per s', 'middle', '1 %', 'cpu', 'card', 'could'),
    ...scenes.map(scene => {
      const { name, live } = scene
      const { perSecond, middle, hundredth, work } = live
      return row(
        name,
        ...[perSecond, middle, hundredth, work.average, cardOf(scene)].map(value => digits(value)),
        digits(possible(scene), 0)
      )
    }),
    `
per s: pictures per second, never more than the screen has
middle, 1 %: ms between pictures, in the middle and in the worst 1 %
cpu, card: ms of processor and graphics card per picture
could: pictures per second if the screen were faster. An ESTIMATE from cpu and card alone${timed ? '' : '. This browser does not tell the time of the card, so it counts only the cpu'}
`,
    result.about,
  ].join('\n')
}

const table = (head: string[], rows: string[][]) =>
  [
    `| ${head.join(' | ')} |`,
    `| ${head.map((_, i) => (i ? '---:' : '---')).join(' | ')} |`,
    ...rows.map(cells => `| ${cells.join(' | ')} |`),
  ].join('\n')

/** Who draws a pass: its name without the size of what it draws into. */
const drawerOf = (name: string) => name.replace(/(, \d+)$/, '').replace(/ \d+x\d+$/, '')

/** Milliseconds of the card for each drawer. */
export function byDrawer(passes: readonly Pass[]): Map<string, number> {
  const sums = new Map<string, number>()
  for (const { name, card = 0 } of passes)
    sums.set(drawerOf(name), (sums.get(drawerOf(name)) ?? 0) + card)
  return sums
}

const HOW = `## How to read this

- **Two measurements for each scene.** *Live*: the game runs for 4 seconds, and pictures come as the screen wants them. It shows stutter and the work of the processor. *Still*: the last picture is drawn again and again without a pause. It shows what the card has to do, at its full speed. A card with little to do slows down, so its live times are often longer. **Compare the still times of two versions, not the live ones.**
- **cpu** is the work of our own code while the game runs, all of it on one thread. A processor with little to do slows down too, so the still pictures, which leave out the engine, can take half of it. What the browser does afterwards does not show, only as missed pictures.
- **A pass** is one call of \`render\`. Its name says who draws it (a file in \`app/picture/hd/\`, or \`world\`, or \`window\` for the last step with the interface), what, and how many pixels that has. Its time is its own, without waiting for the one before. The browser may cut each time to 0.1 ms: a mean over many pictures is right, a single one is not.
- **"Without"** hides one thing in the world and measures again. That is the price of what is on the screen of it: what it hides has to be drawn then. The parts do not add up to the whole. Less than twice the noise says nothing.
- **A section** of the processor does not count what is listed on its own inside it. \`- name\` is a layer in \`app/picture/\`, \`- hd/name\` a file in \`app/picture/hd/\`, \`to the card\` all of Three.js.
- **The scenes** are in \`app/developer/stations.ts\`. The same game runs on every machine, so the same version has the same checksums. If one differs from another run, something has changed the engine, and the scenes cannot be compared.
- \`node tools/speed-compare.ts before.zip after.zip\` compares two reports of the same machine and window.

| File | Holds |
| --- | --- |
| \`report.json\` | all numbers of this page and more, not rounded |
| \`pictures.csv\` | each live picture: when, how long, what was due, and the time of each section |
| \`scenes/\` | what each scene looked like in its still picture |
`

export function markdown(result: SpeedResult): string {
  const { scenes, warnings, screen, width, height, webgpu, card, timed, version, date } = result
  // The mean is only good for the same number of pixels
  const light = scenes.filter(
    ({ look, resolution }) => look === '2D-HD' && !resolution.startsWith('auto')
  )
  return [
    '# Speed test of Populous: Stonehead\n',
    ...warnings.map(warning => `> **Warning:** ${warning}\n`),
    `- Version \`${version}\`, ${date}`,
    `- ${webgpu ? 'WebGPU' : 'WebGL 2'}: ${card}`,
    `- ${width} x ${height} pixels, screen ${screen ? `${digits(screen, 0)} per second` : 'not known'}`,
    `- The card ${timed ? 'tells' : 'does NOT tell'} its time`,
    ...result.about.split('\n').map(line => `- ${line}`),
    `\n${HOW}`,
    '## All scenes\n',
    table(
      [
        'Scene',
        'resolution',
        'per s',
        'middle',
        'worst 1 %',
        'worst',
        'missed',
        'cpu',
        'card, still',
        'card, live',
        'could',
        'limit',
        'draw calls',
        'triangles',
        'KB sent',
        'look, s',
        'loading, s',
      ],
      scenes.map(scene => {
        const { name, resolution, live, calls, triangles, sent, dressing, loading, still } = scene
        return [
          name,
          resolution,
          digits(live.perSecond),
          digits(live.middle),
          digits(live.hundredth),
          digits(live.worst),
          String(live.missed),
          digits(live.work.average, 2),
          digits(still.card, 2),
          digits(live.card?.average, 2),
          digits(timed ? possible(scene) : undefined, 0),
          limitOf(scene, screen),
          String(calls),
          String(Math.round(triangles)),
          // Only WebGPU has one place where it can be counted
          digits(webgpu ? sent / 1024 : undefined, 0),
          digits(dressing / 1000),
          digits(loading / 1000),
        ]
      })
    ),
    ...(timed && light.length ? ['\n## The card in 2D-HD, still, ms\n', matrix(light)] : []),
    ...scenes.map(scene => details(scene, timed)),
    ...(result.console.length ? ['\n## Console\n', '```', ...result.console, '```'] : []),
    '',
  ].join('\n')
}

/** Who draws, the dearest first, in each scene. */
function matrix(scenes: readonly Scene[]): string {
  const sums = scenes.map(({ still }) => byDrawer(still.passes))
  const total = (name: string) => sums.reduce((sum, one) => sum + (one.get(name) ?? 0), 0)
  const names = [...new Set(sums.flatMap(one => [...one.keys()]))]
  return table(
    ['Drawn by', 'mean', ...scenes.map(({ name }) => name.replace('HD ', ''))],
    names
      .toSorted((a, b) => total(b) - total(a))
      .map(name => [
        name,
        digits(total(name) / scenes.length, 2),
        ...sums.map(one => digits(one.get(name), 2)),
      ])
  )
}

function details(scene: Scene, timed: boolean): string {
  const { name, about, mission, look, hour, settings, live, still, passes, slowest, memory } = scene
  const own = new Map(passes.map(pass => [pass.name, pass]))
  const whole = still.card ?? 0
  const all = still.work
  return [
    `\n## ${name}\n`,
    `${about}. Mission ${mission}, ${look}${look === '2D-HD' ? ` at ${hour} o'clock` : ''}. Picture: \`${fileOf(scene)}\`\n`,
    `- ${settings}`,
    `- ${scene.objects} objects, ${scene.people} of them people. The card holds ${digits(memory.card / 1e6, 0)} MB${memory.page ? `, the page ${digits(memory.page / 1e6, 0)} MB` : ''}`,
    `- Checksum ${scene.checksum}`,
    `- Still: ${still.pictures} pictures, card ${digits(still.card, 2)} ms with a noise of ${digits(still.noise, 2)}, cpu ${digits(all, 2)} ms\n`,
    table(
      ['Pass', 'card, still', 'part', 'card, live', 'cpu to send it', 'in so many pictures'],
      still.passes.map(({ name: pass, card, share, processor }) => [
        pass,
        digits(card, 3),
        timed && whole ? percent((card ?? 0) / whole) : '-',
        digits(own.get(pass)?.card, 3),
        digits(processor, 3),
        percent(share),
      ])
    ),
    ...(still.without.length
      ? [
          '',
          table(
            ['Without', 'card saves, ms', 'part'],
            still.without.map(({ name: thing, saves }) => [
              thing,
              digits(saves, 2),
              percent(saves / whole),
            ])
          ),
        ]
      : []),
    '',
    table(
      ['Processor, live, ms', 'average', 'worst'],
      live.sections
        .filter(({ average }) => average >= 0.005)
        .toSorted((a, b) => b.average - a.average)
        .map(({ name: section, average, worst }) => [section, digits(average, 3), digits(worst)])
    ),
    '',
    table(
      ['Slowest pictures: at ms', 'took', 'due', 'cpu', 'card', 'most of the cpu'],
      slowest.map(({ at, gap, due, work, card, sections }) => [
        digits(at, 0),
        digits(gap),
        due,
        digits(work),
        digits(card),
        sections.map(({ name: section, time }) => `${section} ${digits(time)}`).join(', '),
      ])
    ),
  ].join('\n')
}

export const fileOf = ({ name }: { name: string }): string =>
  `scenes/${name.toLowerCase().replaceAll(' ', '-')}.jpg`

/** `pictures`: rows of `pictures.csv`. `seen`: a JPEG of each scene, by `fileOf`. */
export function pack(
  result: SpeedResult,
  pictures: readonly string[],
  seen: ReadonlyMap<string, Content>
): Blob {
  return zip(
    new Map<string, Content>([
      ['report.md', text(markdown(result))],
      ['report.json', text(JSON.stringify(result, null, 1))],
      ['pictures.csv', text(pictures.join('\n'))],
      ...seen,
    ]),
    new Date(result.date)
  )
}

/** Such as `stonehead-speed-8730f844-20261228-1118.zip`. */
export const nameOf = ({ version, date }: SpeedResult): string =>
  `stonehead-speed-${version}-${date.slice(0, 16).replaceAll(/[-:]/g, '').replace('T', '-')}.zip`
