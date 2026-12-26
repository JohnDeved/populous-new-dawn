import type { Game } from '../../game/game.ts'
import type { Picture, Screen } from '../parts.ts'
import { clockStep } from './meter.ts'

const OBJECTS = 2000
/** `object.class` of people. */
const PERSON = 1
/** Names of graphics cards that are none. */
const SOFTWARE = /swiftshader|llvmpipe|basic render/i

const whole = (number: number) => Math.round(number).toLocaleString('en')
const megabytes = (bytes: number) => `${whole(bytes / 1e6)} MB`

/** What the game runs on, and how much there is to draw. */
export class Machine {
  /** Of the last picture. */
  calls = 0
  triangles = 0
  screen: Screen | undefined
  /** Of the last count. */
  objects = 0
  people = 0
  /** Milliseconds. Some browsers cut their clock to whole ones. */
  readonly clock = clockStep()
  /** Name of the card. Without WebGPU, or besides, WebGL knows it. */
  readonly card: string
  readonly webgpu: boolean
  private readonly game: Game
  private readonly picture: Picture
  /** Place of `class` in an object. */
  private readonly kind: number

  constructor(game: Game, picture: Picture) {
    this.game = game
    this.picture = picture
    const { fields } = game.rules.description.records.object!
    this.kind = fields.find(([, , name]) => name === 'class')![0]
    const { device } = picture.inside()!.renderer.backend as { device?: GPUDevice }
    this.webgpu = device !== undefined
    const { vendor = '', architecture = '', description = '' } = device?.adapterInfo ?? {}
    const name = [vendor, architecture, description].filter(Boolean).join(' ')
    this.card = [name, cardOfWebGL()].filter(Boolean).join(' / ') || 'unknown card'
  }

  /** The processor draws. Then no time says anything about a real card. */
  get software(): boolean {
    return SOFTWARE.test(this.card)
  }

  /** At the end of a picture. */
  look(screen: Screen): void {
    const { render } = this.picture.inside()!.renderer.info
    this.calls = render.drawCalls
    this.triangles = render.triangles
    this.screen = screen
  }

  count(): void {
    const { rules, globals } = this.game
    this.objects = this.people = 0
    for (let id = 1; id < OBJECTS; id++) {
      const address = rules.data.getUint32(globals.object_by_id + 4 * id, true)
      const kind = address && rules.bytes[address + this.kind]
      if (!kind) continue
      this.objects++
      if (kind === PERSON) this.people++
    }
  }

  /** Real pixels of the canvas. */
  get size(): { width: number; height: number } {
    const { width, height } = this.picture.inside()!.renderer.domElement
    return { width, height }
  }

  /** What is drawn, as text. */
  drawn(): string {
    const { game, picture, screen } = this
    const { renderer } = picture.inside()!
    const { width, height } = this.size
    const scale = screen ? Number(screen.scale.toFixed(2)) : 1
    const smoothing = renderer.samples ? `smoothing ${renderer.samples} x` : 'no smoothing'
    const { memory } = performance as { memory?: { usedJSHeapSize: number } }
    const page = memory ? `page ${megabytes(memory.usedJSHeapSize)}, ` : ''
    const rules = megabytes(game.rules.memory.buffer.byteLength)
    const card = megabytes(renderer.info.memory.total)
    return [
      `${whole(this.calls)} draw calls, ${whole(this.triangles)} triangles`,
      `${whole(this.objects)} objects, ${whole(this.people)} of them people`,
      `${width} x ${height} pixels, scale ${scale}, ${smoothing}`,
      `${this.webgpu ? 'WebGPU' : 'WebGL 2'}: ${this.card}${this.software ? ' (NO CARD, SOFTWARE)' : ''}`,
      `Memory: ${page}rules ${rules}, card ${card}`,
    ].join('\n')
  }

  /** Where these numbers come from, for a chat. */
  about(): string {
    const { game } = this
    const { width, height } = screen
    return [
      `Populous: New Dawn, version ${import.meta.env.VITE_VERSION ?? 'unknown'}`,
      `Mission ${game.read('level_number')}, turn ${game.state.turn}`,
      navigator.userAgent,
      `Screen ${width} x ${height}, ${devicePixelRatio} pixels per CSS pixel, window ${innerWidth} x ${innerHeight}`,
      `Clock of the browser: steps of ${Number(this.clock.toFixed(3))} ms`,
    ].join('\n')
  }
}

/** WebGL often gives the whole name of the card, WebGPU only its family. */
function cardOfWebGL(): string {
  const gl = document.createElement('canvas').getContext('webgl2')
  const names = gl?.getExtension('WEBGL_debug_renderer_info')
  const name = names ? String(gl!.getParameter(names.UNMASKED_RENDERER_WEBGL)) : ''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}
