/**
 * Makes the film that shows a new player both looks (app/windows/first): the same seconds of a recorded game
 * of mission 1, seen by the same camera, once in each look. Both lie above each other in one film, which
 * has no seam. Again after the looks have changed.
 *
 *     node tools/looks.ts [work/looks]        the folder for the single pictures, 2 GB
 *
 * Needs `pnpm run dev` (or PAGE=http://...), ffmpeg, a graphics card and Chromium (CHROMIUM=...).
 */
import { execFile } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { promisify } from 'node:util'
import type { Camera } from '../app/parts.ts'
import type { Game } from '../bridge/game.ts'
import { openBrowser } from './browser.ts'

declare const game: Game
declare const camera: { at(tickPart: number, turnPart: number): Camera }
/** The page's clock, which only goes on when we say so. */
declare const clock: { stop(): void; step(milliseconds: number): void }

/** Classic comes first. */
const LOOKS = ['Original', '2D-HD']
const [WIDTH, HEIGHT, RATE] = [2560, 1440, 30]
/**
 * The Shaman blasts a Brave over the water (turn 146), raises a bridge of land, and her people walk over it.
 * In turns, of which 12 are a second. What fades out at the end comes before the film's first picture.
 */
const BEGIN = 137
/** Pictures of the film, and those behind them that fade into its beginning. */
const [PICTURES, FADE] = [418, 12]
/** Where the camera stands with the last picture, and its way in each, in units of the map and of its angle. */
const [PLACE, WAY] = [
  { x: 2299, y: 59381, angle: 42 },
  { x: 1.163, angle: 0.2326 },
]
/** It stands so far behind that place, and sees everything smaller than the usual view does. */
const [BEHIND, SMALLER] = [1200, 0.85]
/** `object.class` of rewards. They fly over the Stone Heads, and nobody new knows what they are. */
const REWARD = 6
/** The lights where the reach of a spell ends stand on the other side of the world. The engine does not hear of it. */
const AWAY = 0x8000
/** Bit of `object.render_flags`: only the drawing looks at it. */
const HIDDEN = 0x10
const FOLDER = 'app/windows/first'

const [folder = 'work/looks'] = process.argv.slice(2)
const browser = await openBrowser(true)

async function record(look: string, i: number) {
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
  await page.goto(`${address}?watch=speedrun-1&world&set=${look},world resolution:1`)
  await page.waitForFunction('globalThis.drawn')
  await page.addStyleTag({ content: 'body > :not(canvas) { display: none !important }' })
  await page.evaluate(
    async ({ begin, pictures, place, way, behind, smaller, reward, away, hidden }) => {
      Object.defineProperty(game, 'showsPanel', { get: () => false })
      const tick = game.tick.bind(game)
      game.tick = given => {
        tick(given)
        game.each(one => {
          if (one.class === reward) one.render_flags |= hidden
        })
      }
      const call = game.engine.call.bind(game.engine)
      game.engine.call = (name, ...given) => (name === 'spell_range' ? away : call(name, ...given))
      clock.stop()
      while (game.state.turn < begin) {
        // The page has to hand over what it draws next
        await new Promise(done => setTimeout(done))
        for (let times = 0; times < 40 && game.state.turn < begin; times++) clock.step(40)
      }
      const at = camera.at.bind(camera)
      let left = pictures
      camera.at = (...given) => {
        const view = at(...given)
        const angle = place.angle - way.angle * left
        const turned = (angle * Math.PI) / 1024
        return {
          ...view,
          x: place.x - way.x * left - behind * Math.sin(turned),
          y: place.y - behind * Math.cos(turned),
          angle,
          scale: view.scale * smaller,
        }
      }
      // What is made for this place gets to the card
      for (let times = 0; times < 20; times++) {
        await new Promise(done => setTimeout(done, 20))
        clock.step(1)
      }
      const { step } = clock
      clock.step = milliseconds => {
        left--
        step(milliseconds)
      }
    },
    {
      begin: BEGIN,
      pictures: PICTURES + FADE,
      place: PLACE,
      way: WAY,
      behind: BEHIND,
      smaller: SMALLER,
      reward: REWARD,
      away: AWAY,
      hidden: HIDDEN,
    }
  )
  for (let picture = 0; picture < PICTURES + FADE; picture++) {
    await page.evaluate(milliseconds => clock.step(milliseconds), 1000 / RATE)
    const name = String(picture).padStart(4, '0')
    await page.screenshot({ path: `${folder}/${i}/${name}.jpg`, quality: 100 })
  }
  console.log(`${look}: ${PICTURES + FADE} pictures`)
  await page.close()
}
await Promise.all(LOOKS.map(record))
await browser.close()

/**
 * The large one has every pixel of a wide screen. AV1 makes it small, but not every device plays it well. The
 * other one plays everywhere.
 */
const FILMS = [
  ['looks-large.mp4', '2560:1440', 'libsvtav1', '-preset', '4', '-crf', '55'],
  ['looks.mp4', '1920:1080', 'libx264', '-preset', 'slow', '-crf', '31'],
] as const
const ffmpeg = promisify(execFile)
const inputs = LOOKS.flatMap((_, i) => ['-framerate', `${RATE}`, '-i', `${folder}/${i}/%04d.jpg`])
await Promise.all(
  FILMS.map(([name, size, codec, ...quality]) => {
    // It begins behind the first pictures, and ends by fading into them
    const parts = [
      `[0]scale=${size}:flags=lanczos[classic]`,
      `[1]scale=${size}:flags=lanczos[modern]`,
      '[classic][modern]vstack,split[a][b]',
      `[a]trim=start_frame=${FADE},setpts=PTS-STARTPTS[film]`,
      `[b]trim=end_frame=${FADE},setpts=PTS-STARTPTS[first]`,
      `[film][first]xfade=duration=${FADE / RATE}:offset=${(PICTURES - FADE) / RATE},format=yuv420p`,
    ]
    const end = ['-c:v', codec, ...quality, '-movflags', '+faststart', `${FOLDER}/${name}`]
    return ffmpeg('ffmpeg', [
      '-v',
      'error',
      '-y',
      ...inputs,
      '-filter_complex',
      parts.join(';'),
      ...end,
    ])
  })
)
const first = ['-frames:v', '1', '-vf', 'scale=1280:-1', '-q:v', '5', `${FOLDER}/looks.jpg`]
await ffmpeg('ffmpeg', ['-v', 'error', '-y', '-i', `${FOLDER}/looks-large.mp4`, ...first])
