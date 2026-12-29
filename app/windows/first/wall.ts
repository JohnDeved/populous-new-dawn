/**
 * The wall of the menus as dark stone. For the second question it rises over the world from the bottom to the top,
 * along its own relief: what stands out comes first, cracks and carvings close last.
 */

/** What becomes of its colours: this part of them goes, then dark and light are further apart, then all is dark. */
const [GREY, CONTRAST, DARK] = [0.8, 1.7, 0.15]
/**
 * What makes its relief: how much brighter a place is than what lies around it, each in pixels of the menus, and
 * how much earlier it comes for that, as a part of the way to the top. From rocks to the grain.
 */
const RELIEF = [
  { of: 9, around: 48, counts: 0.3 },
  { of: 2, around: 11, counts: 0.2 },
  { of: 0, around: 3, counts: 0.08 },
] as const
/** Twice the usual difference is the most. */
const MOST = 2
/** What has just come is lit: for so long, and so many times as bright. */
const [LIT, LIGHT] = [0.16, 4]
/** The last step of `when`. */
const STEPS = 60_000

export interface Stone {
  /** The whole wall. */
  readonly whole: HTMLCanvasElement
  /** Paints the part that has come, 0 to 1. */
  paint(canvas: HTMLCanvasElement, part: number): void
}

/** The mean around each place, `radius` to all sides. */
function blur(values: Float32Array, width: number, height: number, radius: number): Float32Array {
  if (!radius) return values
  const across = width + 1
  const sums = new Float64Array(across * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      row += values[y * width + x]!
      sums[(y + 1) * across + x + 1] = sums[y * across + x + 1]! + row
    }
  }
  const means = new Float32Array(values.length)
  for (let y = 0; y < height; y++) {
    const [top, bottom] = [Math.max(y - radius, 0), Math.min(y + radius + 1, height)]
    for (let x = 0; x < width; x++) {
      const [left, right] = [Math.max(x - radius, 0), Math.min(x + radius + 1, width)]
      const sum =
        sums[bottom * across + right]! -
        sums[top * across + right]! -
        sums[bottom * across + left]! +
        sums[top * across + left]!
      means[y * width + x] = sum / ((bottom - top) * (right - left))
    }
  }
  return means
}

/** How far each place stands out, -1 to 1. The same everywhere, whether the wall is light or dark there. */
function reliefOf(light: Float32Array, width: number, height: number, of: number, around: number) {
  const [near, far] = [of, around].map(radius => blur(light, width, height, radius)) as [
    Float32Array,
    Float32Array,
  ]
  const out = near.map((value, i) => value - far[i]!)
  const usual = blur(out.map(Math.abs), width, height, 2 * around)
  return out.map((value, i) => {
    const times = value / (usual[i]! + 0.5) / MOST
    return Math.min(Math.max(times, -1), 1)
  })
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

/** When each pixel comes, 0 to `STEPS`. `light`: of the wall as the menus have it. */
function plan(light: Float32Array, width: number, height: number): Uint16Array {
  const all = RELIEF.reduce((sum, { counts }) => sum + counts, 1)
  const parts = new Float32Array(width * height)
  for (let i = 0; i < parts.length; i++) parts[i] = 1 - Math.floor(i / width) / height
  for (const { of, around, counts } of RELIEF)
    reliefOf(light, width, height, of, around).forEach(
      (value, i) => (parts[i]! += ((1 - value) / 2) * counts)
    )
  return Uint16Array.from(parts, part => (part / all) * STEPS)
}

export function readWall(wall: HTMLCanvasElement): Stone {
  const { width, height } = wall
  const whole = document.createElement('canvas')
  Object.assign(whole, { width, height })
  const paper = whole.getContext('2d')!
  const stone = wall.getContext('2d')!.getImageData(0, 0, width, height)
  const light = Float32Array.from({ length: width * height }, (_, i) =>
    stone.data.subarray(4 * i, 4 * i + 3).reduce((sum, colour) => sum + colour, 0)
  )
  darken(stone.data)
  paper.putImageData(stone, 0, 0)
  const shown = new ImageData(stone.data.slice(), width, height)
  const when = plan(light, width, height)

  return {
    whole,
    paint(canvas, part) {
      if (canvas.width !== width || canvas.height !== height)
        Object.assign(canvas, { width, height })
      const to = canvas.getContext('2d')!
      if (part <= 0) return to.clearRect(0, 0, width, height)
      if (part >= 1) return to.drawImage(whole, 0, 0)
      const [now, lit] = [part * STEPS * (1 + LIT), LIT * STEPS]
      const { data } = shown
      const from = stone.data
      for (let i = 0, at = 0; i < when.length; i++, at += 4) {
        const since = now - when[i]!
        if (since < 0) {
          data[at + 3] = 0
          continue
        }
        const times = since < lit ? 1 + (LIGHT - 1) * (1 - since / lit) : 1
        for (let j = at; j < at + 3; j++) data[j] = from[j]! * times
        data[at + 3] = 255
      }
      to.putImageData(shown, 0, 0)
    },
  }
}
