/**
 * Compares the camera of our engine with the original, picture by picture.
 *
 *     node tests/original/camera.ts work/camera [NAME ...] [--all]
 *     node tests/original/camera.ts work/camera --write
 *
 * tests/original/camera.py makes the recordings. Each starts from the same memory and gets the same
 * calls. First the engine alone, which have to agree everywhere. Then with our own movement
 * by the player's hands (app/controls/), at different speeds of the display: `apart` is the
 * largest distance to the original when both show the same moment, and at the end.
 *
 * `--all` prints every picture that differs, not only the first. `--write` takes the
 * recorded movements over into the test of app/controls/hands.ts.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { CameraMan } from '../../app/controls/camera.ts'
import { type Drag, merge, NO_DRAG, PANS, TURNS_VIEW } from '../../app/controls/hands.ts'
import { DRAG_END, DRAG_START } from '../../app/controls/touch.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'

interface Shot {
  /** Made between two pictures. */
  calls: [name: string, ...given: (number | number[])[]][]
  /** Made by the keys. */
  given: [name: string, ...given: number[]][]
  pointer: [number, number]
  turns: number
  length: number
  place: [number, number, number]
  /** While the picture is drawn: with the shake, if the ground shakes. */
  drawn: [number, number, number]
  view: string
  preset: number
  mode: number
  globe: number[]
  flat: number
  steps: number
  world: number
}

const TEST = 'app/controls/hands.json'
const RATES = [40, 60, 144]
/** The camera command for movement. */
const MOVES = 2

const [folder = 'work/camera', ...rest] = process.argv.slice(2)
const all = rest.includes('--all')
const named = rest.filter(name => !name.startsWith('--'))
const program = readProgram()

interface Moved {
  bits: number
  drag: Drag
  dx: number
  dy: number
}

/** The state of the camera, as the recording has it. */
function shot(game: Game) {
  const { globals, player, engine } = game
  const view = engine.address('current_view')
  const globe = game.view('tex_struct_1', engine.address('globe_tex_struct'))
  return {
    place: [player.camera_x, player.camera_y, player.camera_angle],
    view: Buffer.from(engine.bytes.subarray(view, view + game.sizeOf('view_settings'))).toString(
      'hex'
    ),
    preset: globals.vconfig_index_start,
    mode: globals.draw_mode,
    globe: [globe.x | 0, globe.y | 0],
    flat: globals.globe_flat,
    steps: globals.view_change_left,
    world: globals.world_view_step,
  }
}

/** What the player's hands did in each picture. */
function* movements(shots: Shot[]): Generator<Moved> {
  let drag: Drag = NO_DRAG
  let last = shots[0]!.pointer
  for (const { given, pointer } of shots) {
    const [x, y] = pointer
    let bits = 0
    for (const [name, kind, more] of given) {
      if (name === 'merge_camera_input' && kind === MOVES) bits = merge(bits, more!)
      if (name !== 'process_cmd') continue
      if (kind === DRAG_START) drag = y > 390 ? TURNS_VIEW : PANS
      if (kind === DRAG_END) drag = NO_DRAG
    }
    if (!drag) bits = merge(bits, (x < 1 ? 4 : x > 638 ? 8 : 0) | (y < 1 ? 1 : y > 478 ? 2 : 0))
    yield { bits, drag, dx: x - last[0], dy: y - last[1] }
    last = pointer
  }
}

/** Plays a recording. `move` comes before each tick, `check` after it. */
function play(
  shots: Shot[],
  memory: string,
  part: (game: Game) => { before?(i: number): void; after(i: number): void }
) {
  const { image, milliseconds } = readImage(gunzipSync(readFileSync(memory)))
  const game = new Game(program)
  game.restore(image)
  game.milliseconds = milliseconds
  const { before, after } = part(game)
  const point = game.engine.allocate(4)
  for (const [i, wanted] of shots.entries()) {
    for (const [name, ...given] of wanted.calls) {
      if (name === 'shake') {
        game.globals.camera_shake = given[0] as number
        game.globals.load_level_flags |= 0x40
        continue
      }
      if (Array.isArray(given[0])) {
        game.engine.data.setUint16(point, given[0][0]!, true)
        game.engine.data.setUint16(point + 2, given[0][1]!, true)
        given[0] = point
      }
      game.engine.call(name, ...(given as number[]))
    }
    before?.(i)
    const [x, y] = wanted.pointer
    game.tick({
      turn: wanted.turns > 0,
      controls() {
        game.point({ screen: { x, y }, ground: { x: 0, y: 0 } })
        for (const [name, ...given] of wanted.given) game.engine.call(name, ...given)
      },
    })
    after(i)
  }
}

/** The engine alone. Gives the number of pictures that differ. */
function compare(name: string, shots: Shot[], memory: string): number {
  let wrong = 0
  play(shots, memory, game => ({
    after(i) {
      const [ours, wanted] = [shot(game), shots[i]!]
      const different = (Object.keys(ours) as (keyof typeof ours)[]).filter(
        // On the ground nobody sees where the globe stands
        key => String(ours[key]) !== String(wanted[key]) && (key !== 'globe' || wanted.mode === 2)
      )
      if (!different.length) return
      if (!wrong++ || all) {
        const text = different.map(key => `${key} ${ours[key]}, not ${wanted[key]}`)
        console.log(`${name}: picture ${i}: ${text.join('; ')}`)
      }
    },
  }))
  return wrong
}

const near = (way: number, whole: number) => way - whole * Math.round(way / whole)
const apart = (a: number[], b: number[]) => [
  Math.hypot(near(a[0]! - b[0]!, 0x10000), near(a[1]! - b[1]!, 0x10000)),
  Math.abs(near(a[2]! - b[2]!, 0x800)),
]
const jumps = ({ calls }: Shot) =>
  calls.some(([name, , , atOnce]) => name === 'request_camera_focus' && atOnce)

/** With our hands on the camera, at a rate. One line per movement, from jump to jump. */
function withHands(shots: Shot[], memory: string, rate: number): string[] {
  const moves = [...movements(shots)]
  const lines: string[] = []
  let [worst, end, way] = [[0, 0], [0, 0], 0]
  const close = () => {
    const [place, angle] = [0, 1].map(k => `${worst[k]!.toFixed(0)} / ${end[k]!.toFixed(0)}`)
    lines.push(`way ${way.toFixed(0)}, place ${place}, angle ${angle}`)
    ;[worst, end, way] = [[0, 0], [0, 0], 0]
  }
  play(shots, memory, game => {
    const camera = new CameraMan(game)
    camera.at(1, 1)
    return {
      before(i) {
        if (i && jumps(shots[i]!)) close()
        const { bits, drag, dx, dy } = moves[i]!
        const seconds = shots[i]!.length / 1000
        const pictures = Math.max(1, Math.round(seconds * rate))
        for (let k = 0; k < pictures; k++) {
          camera.move(seconds / pictures, bits, drag, dx / pictures, dy / pictures)
          camera.at(1, 1)
        }
        camera.before()
      },
      after(i) {
        camera.after()
        const { x, y, angle, shake } = camera.at(1, 1)
        const { place, drawn, mode } = shots[i]!
        // Drawn as the globe in the picture that ends it, and before the first nobody knows
        const onGlobe = mode || !i || shots[i - 1]!.mode
        end = apart([x, y, angle], place)
        const wanted = [near(drawn[0] - place[0], 0x10000), near(drawn[1] - place[1], 0x10000)]
        const shown = [shake?.x ?? 0, shake?.y ?? 0, shake?.angle ?? 0]
        if (!onGlobe && String(shown) !== String([...wanted, near(drawn[2] - place[2], 0x800)])) {
          lines.push(`picture ${i} shakes by ${shown}, not as the original`)
          failed = true
        }
        worst = worst.map((w, k) => Math.max(w, end[k]!))
        if (i && !jumps(shots[i]!)) way += apart(shots[i]!.place, shots[i - 1]!.place)[0]!
      },
    }
  })
  close()
  return lines
}

/** The recorded movements for the test: start, and per picture what was done and the place. */
function recorded(name: string, shots: Shot[]) {
  const moves = [...movements(shots)]
  const parts: { name: string; start: number[]; pictures: number[] }[] = []
  for (const [i, { place, calls }] of shots.entries()) {
    if (jumps(shots[i]!)) {
      const [, [x, y], angle] = calls[0] as [string, [number, number], number]
      parts.push({ name: `${name} ${parts.length + 1}`, start: [x, y, angle], pictures: [] })
    }
    const { bits, drag, dx, dy } = moves[i]!
    parts.at(-1)!.pictures.push(bits, drag, dx, dy, ...place)
  }
  return parts
}

let failed = false
const written: unknown[] = []
for (const file of readdirSync(folder).toSorted()) {
  const name = file.slice(0, -'.json'.length)
  if (!file.endsWith('.json') || (named.length && !named.includes(name))) continue
  const shots = JSON.parse(readFileSync(`${folder}/${file}`, 'utf8')) as Shot[]
  const memory = `${folder}/${name}.memory`
  const wrong = compare(name, shots, memory)
  failed ||= wrong > 0
  console.log(`${name}: ${wrong} of ${shots.length} pictures differ`)
  for (const rate of RATES) {
    for (const line of withHands(shots, memory, rate)) console.log(`  ${rate}: ${line}`)
  }
  if (['keys', 'drag'].includes(name)) written.push(...recorded(name, shots))
}
if (rest.includes('--write')) writeFileSync(TEST, JSON.stringify(written))
process.exitCode = failed ? 1 : 0
