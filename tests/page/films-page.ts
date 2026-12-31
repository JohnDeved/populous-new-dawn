/**
 * Plays the films in Chromium and measures how far pictures and sound are apart.
 *
 *     PAGE=http://localhost:5173/ node tests/page/films-page.ts [blogo] [p3intro1] [outro] [pop3mask] [trailer]
 *
 * Each picture that is painted gets its number by its colours, which tests/original/films.py has compared with
 * the original. Its place in the sound comes from the starts of the sounds and the browser's own time of
 * what leaves the speakers. The original shows a picture 25 to 50 ms before the begin of the sound with
 * the same number, see tests/original/films-clock.py.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Tqi } from '../../app/interface/film/tqi.ts'
import type { PackIndex } from '../../app/files/files.ts'
import { openBrowser } from '../../tools/browser.ts'

const PICTURES = 25
const chosen = process.argv.slice(2)
const names = chosen.length ? chosen : ['blogo', 'p3intro1', 'outro', 'pop3mask', 'trailer']
const { films }: PackIndex = JSON.parse(readFileSync('packs/index.json', 'utf8'))

/** The same in the page: a number for all the colours of a picture. */
const mark = (pixels: Uint8ClampedArray) => {
  let sum = pixels.length
  for (let i = 0; i < pixels.length; i += 4)
    sum = (Math.imul(sum, 31) + pixels[i]! + pixels[i + 1]!) | 0
  return sum
}

const mean = (all: number[]) => Math.round(all.reduce((sum, one) => sum + one, 0) / all.length)

interface Painted {
  mark: number
  /** Seconds of the sound since its begin, as it left the speakers then. */
  heard: number
}

const browser = await openBrowser()
for (const name of names) {
  const film = Buffer.concat(films[name]!.map(file => readFileSync(join('packs', file))))
  const marks: number[] = []
  const tqi = new Tqi()
  for (let at = 0; at < film.length; at += film.readUInt32LE(at + 4)) {
    if (film.toString('latin1', at, at + 4) !== 'pIQT') continue
    marks.push(mark(tqi.decode(film.subarray(at + 8, at + film.readUInt32LE(at + 4))).pixels))
  }

  const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
  page.on('pageerror', error => console.log('error', error.message))
  page.on('console', message => message.type() === 'error' && console.log(message.text()))
  await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}mods/index.json`)
  const found = await page.evaluate(
    async ([wanted, parts, code]) => {
      const markOf = new Function(`return ${code}`)() as (pixels: Uint8ClampedArray) => number
      const painted: Painted[] = []
      const starts: number[] = []
      let context: BaseAudioContext | undefined
      const { start } = AudioBufferSourceNode.prototype
      AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...given) {
        context = this.context
        starts.push(given[0]!)
        start.apply(this, given)
      }
      const paper = CanvasRenderingContext2D.prototype
      const putImageData: (image: ImageData, x: number, y: number) => void = paper.putImageData
      paper.putImageData = function (
        this: CanvasRenderingContext2D,
        image: ImageData,
        x: number,
        y: number
      ) {
        putImageData.call(this, image, x, y)
        let heard = NaN
        if (context) {
          const { contextTime, performanceTime } = (context as AudioContext).getOutputTimestamp()
          heard = contextTime! + (performance.now() - performanceTime!) / 1000 - starts[0]!
        }
        painted.push({ mark: markOf(image.data), heard })
      }
      const path = '/app/interface/film/films.ts'
      const { createFilms } = await import(path)
      const addresses = parts.map(file => new URL(`/packs/${file}`, location.href).href)
      const problems: string[] = []
      const game = {
        events: { tell() {}, on() {} },
        complain: (error: unknown) => problems.push(String(error)),
      }
      const before = performance.now()
      await createFilms(game, async () => addresses).play(wanted)
      const seconds = (performance.now() - before) / 1000
      const seams = starts.slice(1).map((time, i) => time - starts[i]!)
      return {
        painted,
        sounds: starts.length,
        seams,
        seconds,
        problems,
        left: document.body.children.length,
      }
    },
    [name, films[name]!, mark.toString()] as const
  )
  await page.close()

  let number = -1
  const apart: number[] = []
  for (const one of found.painted) {
    const next = marks.indexOf(one.mark, number + 1)
    if (next < 0) continue
    // Pictures that look the same follow each other: which one it was cannot be seen
    const same = marks[next + 1] === one.mark || marks[next - 1] === one.mark
    number = next
    if (!same && Number.isFinite(one.heard)) apart.push(1000 * (one.heard - next / PICTURES))
  }
  const sorted = apart.toSorted((a, b) => a - b)
  const at = (part: number) => Math.round(sorted[Math.floor(part * (sorted.length - 1))]!)
  const gaps = found.seams
    .map(seam => Math.round(seam * 22050))
    .filter(gap => gap !== 896 && gap !== 868)
  console.log(
    `${name}: ${marks.length} pictures, ${found.painted.length} painted, last one ${number}; ` +
      `${found.sounds} sounds, ${gaps.length} breaks; ${found.seconds.toFixed(1)} s. ` +
      `Picture against the begin of its sound: ${at(0)} to ${at(1)} ms, middle ${at(0.5)}, 90 % ${at(0.05)} to ${at(0.95)}, ` +
      `first 100: ${mean(apart.slice(0, 100))}, last 100: ${mean(apart.slice(-100))}` +
      (found.problems.length ? ` PROBLEMS ${found.problems}` : '')
  )
}

// A mouse button ends a film, also while another one is held from before
const page = await browser.newPage()
await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}mods/index.json`)
await page.mouse.down()
const played = page.evaluate(async file => {
  const path = '/app/interface/film/films.ts'
  const { createFilms } = await import(path)
  const game = { events: { tell() {}, on() {} }, complain: console.error }
  const address = new URL(`/packs/${file}`, location.href).href
  const before = performance.now()
  await createFilms(game, async () => [address]).play('')
  return performance.now() - before
}, films.blogo![0]!)
await page.waitForTimeout(1500)
await page.mouse.down({ button: 'right' })
const milliseconds = await Promise.race([played, page.waitForTimeout(3000)])
if (!milliseconds) process.exitCode = 1
console.log(milliseconds ? 'A second button ends a film' : 'BAD: a second button ends no film')
await browser.close()
