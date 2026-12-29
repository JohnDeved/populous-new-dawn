/**
 * Makes the film that shows a new player both looks (app/windows/first): the same seconds of a recorded game
 * of mission 1, seen by the same camera, once in each look. Both lie above each other in one film, which
 * has no seam. Again after the looks have changed.
 *
 *     node tools/looks.ts [work/looks]        the folder for the single pictures, about 1 GB
 *
 * Needs `pnpm run dev` (or PAGE=http://...), ffmpeg, a graphics card and Chromium (CHROMIUM=...).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import type { Camera } from '../app/parts.ts'
import type { Game } from '../game/game.ts'
import { openBrowser } from './browser.ts'

declare const game: Game
declare const camera: { at(tickPart: number, turnPart: number): Camera }
/** The page's clock, which only goes on when we say so. */
declare const clock: { stop(): void; step(milliseconds: number): void }

/** Classic comes first. */
const LOOKS = ['Original', '2D-HD']
const [WIDTH, HEIGHT, RATE] = [1280, 720, 30]
/** The Shaman raises a bridge of land and her people walk over it. In turns, of which 12 are a second. */
const BEGIN = 206
/** Pictures of the film, and those behind them that fade into its beginning. */
const [PICTURES, FADE] = [240, 18]
/** So far the camera moves meanwhile, in units of the map and of its angle. */
const [WAY, TURN] = [300, 60]
const FOLDER = 'app/windows/first'

const [folder = 'work/looks'] = process.argv.slice(2)
const browser = await openBrowser(true)

for (const [i, look] of LOOKS.entries()) {
  mkdirSync(`${folder}/${i}`, { recursive: true })
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
  page.on('pageerror', error => console.log(look, error.message))
  await page.addInitScript(() => {
    const [frame, now] = [requestAnimationFrame.bind(window), performance.now.bind(performance)]
    let waiting: FrameRequestCallback[] = []
    let time: number | undefined
    performance.now = () => time ?? now()
    window.requestAnimationFrame = draw => {
      if (time !== undefined) return waiting.push(draw)
      return frame(() => (time === undefined ? draw(now()) : waiting.push(draw)))
    }
    const own: typeof clock = {
      stop: () => void (time = now()),
      step(milliseconds) {
        time! += milliseconds
        for (const draw of waiting.splice(0)) draw(time!)
      },
    }
    Object.assign(globalThis, { clock: own })
  })
  const address = process.env.PAGE ?? 'http://localhost:5173/'
  await page.goto(`${address}?watch=speedrun-1&world&set=${look}`)
  await page.waitForFunction('globalThis.drawn')
  await page.addStyleTag({ content: 'body > :not(canvas) { display: none !important }' })
  await page.evaluate(
    async ([begin, pictures, way, turn]) => {
      Object.defineProperty(game, 'showsPanel', { get: () => false })
      clock.stop()
      while (game.state.turn < begin!) {
        // The page has to hand over what it draws next
        await new Promise(done => setTimeout(done))
        for (let tick = 0; tick < 40 && game.state.turn < begin!; tick++) clock.step(40)
      }
      // What has been made for the picture meanwhile gets to the card
      for (let times = 0; times < 20; times++) {
        await new Promise(done => setTimeout(done, 20))
        clock.step(1)
      }
      const at = camera.at.bind(camera)
      const from = { ...at(1, 1) }
      let shown = 0
      camera.at = () => {
        const part = shown++ / pictures! - 0.5
        return { ...from, x: from.x + way! * part, angle: from.angle + turn! * part }
      }
    },
    [BEGIN, PICTURES + FADE, WAY, TURN]
  )
  for (let picture = 0; picture < PICTURES + FADE; picture++) {
    await page.evaluate(milliseconds => clock.step(milliseconds), 1000 / RATE)
    const name = String(picture).padStart(4, '0')
    await page.screenshot({ path: `${folder}/${i}/${name}.png` })
  }
  console.log(`${look}: ${PICTURES + FADE} pictures`)
  await page.close()
}
await browser.close()

// The film begins behind the first pictures, and ends by fading into them
const parts = [
  '[0][1]vstack,split[a][b]',
  `[a]trim=start_frame=${FADE},setpts=PTS-STARTPTS[film]`,
  `[b]trim=end_frame=${FADE},setpts=PTS-STARTPTS[first]`,
  `[film][first]xfade=duration=${FADE / RATE}:offset=${(PICTURES - FADE) / RATE},format=yuv420p`,
]
const ffmpeg = (...given: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...given])
const inputs = LOOKS.flatMap((_, i) => ['-framerate', `${RATE}`, '-i', `${folder}/${i}/%04d.png`])
const quality = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-movflags', '+faststart']
ffmpeg(...inputs, '-filter_complex', parts.join(';'), ...quality, `${FOLDER}/looks.mp4`)
ffmpeg('-i', `${FOLDER}/looks.mp4`, '-frames:v', '1', '-q:v', '6', `${FOLDER}/looks.jpg`)
