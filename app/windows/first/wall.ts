/**
 * The wall of the menus as dark stone. For the second question it rises over the world in broken pieces, from the
 * bottom to the top, and the cracks between them close last.
 */

/** What becomes of its colours: this part of them goes, then dark and light are further apart, then all is dark. */
const [GREY, CONTRAST, DARK] = [0.8, 1.7, 0.15]
/** Distance of the pieces, across and down, in pixels of the menus, and how far they leave an even grid. */
const [WIDE, HIGH, UNEVEN] = [30, 21, 0.9]
/** Parts of the way to the top: how much earlier a piece can come than another, how far a crack is behind, and the grain. */
const [APART, CRACK, GRAIN] = [0.34, 0.07, 0.012]
/** Pixels from the border of a piece to that of the next one. */
const GAP = 1.6
/** What has just come is lit. For so long, and in this colour, added to the stone. */
const [LIT, LIGHT] = [0.08, [58, 50, 38]] as const
/** The last step of `when`. */
const STEPS = 60_000

export interface Stone {
  /** The whole wall. */
  readonly whole: HTMLCanvasElement
  /** Breaks it, so that the first picture of the way up does not wait for that. */
  prepare(): void
  /** Paints the part that has come, 0 to 1. */
  paint(canvas: HTMLCanvasElement, part: number): void
}

/** Always the same number between 0 and 1 for a place. */
function chance(x: number, y: number, kind: number): number {
  let value = Math.imul(x, 374_761_393) ^ Math.imul(y, 668_265_263) ^ Math.imul(kind, 974_634_541)
  value = Math.imul(value ^ (value >>> 13), 1_274_126_177)
  return ((value ^ (value >>> 16)) >>> 0) / 2 ** 32
}

function darken(pixels: Uint8ClampedArray): void {
  for (let at = 0; at < pixels.length; at += 4) {
    const [red, green, blue] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!]
    const grey = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    for (let i = 0; i < 3; i++) {
      const colour = pixels[at + i]! * (1 - GREY) + grey * GREY
      const clear = (colour - 127.5) * CONTRAST + 127.5
      pixels[at + i] = Math.min(Math.max(clear, 0), 255) * DARK
    }
  }
}

/** When each pixel comes, 0 to `STEPS`. */
function plan(width: number, height: number): Uint16Array {
  const when = new Uint16Array(width * height)
  // The middle of each piece, one row and column more on all sides
  const [columns, rows] = [Math.ceil(width / WIDE) + 2, Math.ceil(height / HIGH) + 2]
  const middles = new Float32Array(3 * columns * rows)
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const at = 3 * (row * columns + column)
      middles[at] = (column - 0.5 + (chance(column, row, 1) - 0.5) * UNEVEN) * WIDE
      middles[at + 1] = (row - 0.5 + (chance(column, row, 2) - 0.5) * UNEVEN) * HIGH
      middles[at + 2] = chance(column, row, 3)
    }
  const all = 1 + APART + CRACK + GRAIN
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / HIGH) + 1
    for (let x = 0; x < width; x++) {
      const column = Math.floor(x / WIDE) + 1
      let [nearest, next, piece] = [Infinity, Infinity, 0]
      for (let r = Math.max(row - 1, 0); r <= Math.min(row + 1, rows - 1); r++)
        for (let c = Math.max(column - 1, 0); c <= Math.min(column + 1, columns - 1); c++) {
          const at = 3 * (r * columns + c)
          const [dx, dy] = [x - middles[at]!, y - middles[at + 1]!]
          const distance = Math.sqrt(dx * dx + dy * dy)
          if (distance < nearest) {
            next = nearest
            nearest = distance
            piece = at
          } else if (distance < next) next = distance
        }
      // Most of a piece comes at once
      const down = (0.7 * middles[piece + 1]! + 0.3 * y) / height
      const early = middles[piece + 2]! * APART
      const crack = next - nearest < GAP ? CRACK : 0
      const part = 1 - Math.min(Math.max(down, 0), 1) + early + crack + chance(x, y, 4) * GRAIN
      when[y * width + x] = (part / all) * STEPS
    }
  }
  return when
}

export function breakWall(wall: HTMLCanvasElement): Stone {
  const { width, height } = wall
  const whole = document.createElement('canvas')
  Object.assign(whole, { width, height })
  const paper = whole.getContext('2d')!
  const stone = wall.getContext('2d')!.getImageData(0, 0, width, height)
  darken(stone.data)
  paper.putImageData(stone, 0, 0)
  const shown = new ImageData(stone.data.slice(), width, height)
  let when: Uint16Array | undefined

  return {
    whole,
    prepare: () => void (when ??= plan(width, height)),
    paint(canvas, part) {
      if (canvas.width !== width || canvas.height !== height)
        Object.assign(canvas, { width, height })
      const to = canvas.getContext('2d')!
      if (part <= 0) return to.clearRect(0, 0, width, height)
      if (part >= 1) return to.drawImage(whole, 0, 0)
      when ??= plan(width, height)
      const [now, lit] = [part * STEPS * (1 + LIT), LIT * STEPS]
      const { data } = shown
      const from = stone.data
      for (let i = 0, at = 0; i < when.length; i++, at += 4) {
        const since = now - when[i]!
        if (since < 0) {
          data[at + 3] = 0
          continue
        }
        const light = since < lit ? 1 - since / lit : 0
        data[at] = from[at]! + light * LIGHT[0]
        data[at + 1] = from[at + 1]! + light * LIGHT[1]
        data[at + 2] = from[at + 2]! + light * LIGHT[2]
        data[at + 3] = 255
      }
      to.putImageData(shown, 0, 0)
    },
  }
}
