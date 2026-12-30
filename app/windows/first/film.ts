/**
 * The same seconds of mission 1 in both looks, from tools/looks.ts. They lie above each other in one film, so
 * they can never drift apart. The still picture is its beginning, until the film comes.
 */
import { arrived } from '../../late.ts'

const LARGE = new URL('./looks-large.mp4', import.meta.url).href
const SMALL = new URL('./looks.mp4', import.meta.url).href
const STILL = new URL('./looks.jpg', import.meta.url).href
/** Pixels of a row of the small film. */
const SMALL_WIDTH = 1920
/** What the browser has to play for the large one. */
const HARD = {
  contentType: 'video/mp4; codecs="av01.0.12M.08"',
  width: 2560,
  height: 2880,
  bitrate: 2_500_000,
  framerate: 30,
}
/** The part of the height that is cut off above, if the window is wider than the film. */
const ABOVE = 0.35

type Source = HTMLVideoElement | HTMLImageElement
const sizeOf = (source: Source) =>
  source instanceof HTMLVideoElement
    ? ([source.videoWidth, source.videoHeight] as const)
    : ([source.naturalWidth, source.naturalHeight] as const)

export interface Film {
  /** Classic up to `split`, a part of the width, and modern behind it. */
  paint(canvas: HTMLCanvasElement, split: number): void
  stop(): void
}

/** The large one only where its pixels are seen, and the device plays it without effort. */
async function choose(): Promise<string> {
  if (innerWidth * devicePixelRatio <= SMALL_WIDTH) return SMALL
  const can = await navigator.mediaCapabilities?.decodingInfo({ type: 'file', video: HARD })
  return can?.supported && can.smooth ? LARGE : SMALL
}

export function openFilm(): Film {
  const still = new Image()
  arrived(STILL).then(() => (still.src = STILL), console.error)
  const film = document.createElement('video')
  Object.assign(film, { muted: true, loop: true, playsInline: true })
  let over = false
  const play = () => {
    // A browser may refuse, for example to save power. Then the picture stands
    if (film.src && film.paused && !document.hidden) film.play().catch(() => {})
  }
  void choose()
    .catch(() => SMALL)
    .then(file => {
      if (over) return
      film.src = file
      play()
    })
  // The device has promised too much, or the file does not come
  film.addEventListener('error', () => {
    if (over || film.src !== LARGE) return
    film.src = SMALL
    play()
  })
  addEventListener('pointerdown', play, true)
  document.addEventListener('visibilitychange', play)

  return {
    paint(canvas, split) {
      const source = film.readyState >= film.HAVE_CURRENT_DATA ? film : still
      const [wide, both] = sizeOf(source)
      const [width, height] = [canvas.clientWidth, canvas.clientHeight].map(size =>
        Math.round(size * devicePixelRatio)
      ) as [number, number]
      if (!width || !height || !wide) return
      if (canvas.width !== width || canvas.height !== height)
        Object.assign(canvas, { width, height })
      const high = both / 2
      const scale = Math.max(width / wide, height / high)
      const [seenWide, seenHigh] = [width / scale, height / scale]
      const [left, top] = [(wide - seenWide) / 2, (high - seenHigh) * ABOVE]
      const paper = canvas.getContext('2d')!
      paper.imageSmoothingQuality = 'high'
      // On whole pixels, or the border would be blurred
      const border = Math.round(width * split)
      for (const [look, from, to] of [
        [0, 0, border],
        [1, border, width],
      ] as const) {
        if (to <= from) continue
        // Not up to the edge, or the other look shines through where they meet
        const edge = Math.max(0.5, 0.5 / scale)
        const x = left + from / scale
        const y = top + high * look + edge
        const [w, h] = [(to - from) / scale, seenHigh - 2 * edge]
        paper.drawImage(source, x, y, w, h, from, 0, to - from, height)
      }
    },
    stop() {
      over = true
      removeEventListener('pointerdown', play, true)
      document.removeEventListener('visibilitychange', play)
      film.pause()
      film.removeAttribute('src')
      film.load()
    },
  }
}
