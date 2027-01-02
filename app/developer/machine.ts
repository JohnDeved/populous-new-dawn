import type { Game } from '../../bridge/game.ts'
import type { Picture, Screen } from '../parts.ts'
import { clockStep } from './meter.ts'

/** `object.class` of people. */
const PERSON = 1
/** Names of graphics cards that are none. */
const SOFTWARE = /swiftshader|llvmpipe|basic render/i

const whole = (number: number) => Math.round(number).toLocaleString('en')
const megabytes = (bytes: number) => `${whole(bytes / 1e6)} MB`

/**
 * In few words what a player has, for the records of a match. The card is asked only once. `isSlow`: the browser has no
 * compiler.
 */
export function computerOf(picture: Picture, isSlow: () => boolean): () => string {
  let card: string | undefined
  return () => {
    card ??= cardOf(picture)
      .card.replace(/^ANGLE \(|\)$/g, '')
      .slice(0, 80)
    const size = `${innerWidth} x ${innerHeight} at ${Number(devicePixelRatio.toFixed(2))}`
    return `${card}; ${navigator.hardwareConcurrency} cores; ${size}; ${picture.about()}${isSlow() ? '; no JIT' : ''}`
  }
}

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
    const { fields } = game.engine.description.records.object!
    this.kind = fields.find(([, , name]) => name === 'class')![0]
    ;({ card: this.card, webgpu: this.webgpu } = cardOf(picture))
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
    const { engine, globals } = this.game
    this.objects = this.people = 0
    for (let id = 1, end = this.game.objects; id < end; id++) {
      const address = engine.data.getUint32(globals.object_by_id + 4 * id, true)
      const kind = address && engine.bytes[address + this.kind]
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
    const { memory } = performance as { memory?: { usedJSHeapSize: number } }
    const page = memory ? `page ${megabytes(memory.usedJSHeapSize)}, ` : ''
    const engine = megabytes(game.engine.memory.buffer.byteLength)
    const card = megabytes(renderer.info.memory.total)
    return [
      `${whole(this.calls)} draw calls, ${whole(this.triangles)} triangles`,
      `${whole(this.objects)} objects, ${whole(this.people)} of them people`,
      `${width} x ${height} pixels, scale ${scale}`,
      `Settings: ${picture.about()}`,
      `${this.webgpu ? 'WebGPU' : 'WebGL 2'}: ${this.card}${this.software ? ' (NO CARD, SOFTWARE)' : ''}`,
      `Memory: ${page}engine ${engine}, card ${card}`,
    ].join('\n')
  }

  /** Where these numbers come from, for a chat. */
  about(): string {
    const { game } = this
    const { width, height } = screen
    return [
      `Populous: Stonehead, version ${import.meta.env.VITE_VERSION ?? 'unknown'}`,
      `Mission ${game.read('level_number')}, turn ${game.state.turn}`,
      navigator.userAgent,
      `Screen ${width} x ${height}, ${devicePixelRatio} pixels per CSS pixel, window ${innerWidth} x ${innerHeight}`,
      `Clock of the browser: steps of ${Number(this.clock.toFixed(3))} ms`,
    ].join('\n')
  }
}

/** Name of the card, and whether WebGPU draws. */
export function cardOf(picture: Picture): { card: string; webgpu: boolean } {
  const { device } = picture.inside()!.renderer.backend as { device?: GPUDevice }
  const { vendor = '', architecture = '', description = '' } = device?.adapterInfo ?? {}
  const name = [vendor, architecture, description].filter(Boolean).join(' ')
  const card = [name, cardOfWebGL()].filter(Boolean).join(' / ') || 'unknown card'
  return { card, webgpu: device !== undefined }
}

/** WebGL often gives the whole name of the card, WebGPU only its family. */
function cardOfWebGL(): string {
  const gl = document.createElement('canvas').getContext('webgl2')
  const names = gl?.getExtension('WEBGL_debug_renderer_info')
  const name = names ? String(gl!.getParameter(names.UNMASKED_RENDERER_WEBGL)) : ''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}
