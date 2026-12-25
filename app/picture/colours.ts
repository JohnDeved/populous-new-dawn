/**
 * The colours of a landscape. The original mixes and lights the raw numbers of its palette, so
 * nothing here is ever converted: textures have no colour space, and the picture goes out as it is.
 */
import { clamp, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Game } from '../../game/game.ts'
import type { Files } from '../parts.ts'

/** The warm glow of light above 32 (0046c340). */
const WARM = [0xfd / 255, 0xb9 / 255, 0x35 / 255] as const

export class Colours {
  /** Number or letter of the landscape in the names of its files. */
  bank = ''
  /** 256 times red, green, blue and an unused byte. */
  palette: Uint8Array = new Uint8Array(1024)
  /** The same as pixels. */
  readonly pixels = new Uint32Array(256)

  private readonly game: Game
  private readonly files: Files

  constructor(game: Game, files: Files) {
    this.game = game
    this.files = files
  }

  mission(): void {
    this.bank = bankOf(this.game, this.files)
    this.palette = this.file('pal0')
    for (let i = 0; i < 256; i++) {
      const [red, green, blue] = this.palette.subarray(4 * i, 4 * i + 3)
      this.pixels[i] = red! | (green! << 8) | (blue! << 16) | (255 << 24)
    }
  }

  /** A file of the landscape, such as `disp0`. */
  file(name: string): Uint8Array {
    return needed(this.files, `data/${name}-${this.bank}.dat`)
  }
}

/** The original takes landscape 0 where a palette is missing (0042a140). */
function bankOf(game: Game, files: Files): string {
  const bank = game.state.landscape_bank.toString(36)
  return files.read(`data/pal0-${bank}.dat`) ? bank : '0'
}

/** The files that land and sky need for the mission in memory. */
export function landscapeFiles(game: Game): string[] {
  const bank = game.state.landscape_bank.toString(36)
  return ['data/watdisp.dat', 'data/skylens.dat', ...filesOf(bank), ...filesOf('0')]
}

const filesOf = (bank: string) => [
  ...['pal0', 'bigf0', 'cliff0', 'fade0', 'disp0', 'sky0'].map(name => `data/${name}-${bank}.dat`),
  ...['b', '1', '2'].map(name => `data/d3d/dsky0-${bank}${name}.png`),
]

export function needed(files: Files, path: string): Uint8Array {
  const file = files.read(path)
  if (!file) throw new Error(`${path} is missing`)
  return file
}

/** How much of its own colour a surface shows in this light, 32 is all of it. */
export const shade = (light: Node<'float'>) => clamp(light.mul(8 / 255), 0, 1)
/** What light above 32 adds. */
export const glow = (light: Node<'float'>) =>
  clamp(light.sub(32).mul(5 / 256), 0, 1).mul(vec3(...WARM))
