import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { toggleFull } from '../../full-screen.ts'
import type { Choice } from './first.ts'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './first.css'

/**
 * The same seconds of mission 1 in both looks, from tools/looks.ts. They lie above each other in one film,
 * so they can never drift apart. The still picture is its beginning, until the film comes.
 */
const FILM = new URL('./looks.mp4', import.meta.url).href
const STILL = new URL('./looks.jpg', import.meta.url).href
/** The part of the height that is cut off above, if the window is wider than the film. */
const ABOVE = 0.35
/** Where the border stands when one side is pointed at. */
const [LEFT, RIGHT] = [0.1, 0.9]
/** It moves by itself so far to both sides, and so fast, until somebody takes it. */
const [SWAY, SWAYS] = [0.16, 1700]
/** Seconds to 1/e: by itself, and behind the pointer. */
const [CALM, QUICK] = [0.33, 0.05]
/** More pixels than this for one of the page show nothing new: the film has no more. */
const FINEST = 2

const QUESTIONS = [
  {
    title: 'Graphics',
    ask: 'How should the world look?',
    answers: [
      ['Classic', 'The look of 1998, drawn sharper.'],
      ['Modern', 'New light, shadows, water and weather.'],
    ],
  },
  {
    title: 'Gameplay',
    ask: 'How should the game play?',
    answers: [
      ['Original', 'Plays exactly like the game of 1998, with all its bugs.'],
      ['Improved', 'The same game, but bugs that can stop it are repaired.'],
    ],
  },
] as const

type Source = HTMLVideoElement | HTMLImageElement
const sizeOf = (source: Source) =>
  source instanceof HTMLVideoElement
    ? [source.videoWidth, source.videoHeight]
    : [source.naturalWidth, source.naturalHeight]

/** Classic up to `split`, a part of the width, and modern behind it. */
function paint(canvas: HTMLCanvasElement, source: Source, split: number): void {
  const ratio = Math.min(devicePixelRatio, FINEST)
  const [width, height] = [canvas.clientWidth, canvas.clientHeight].map(size =>
    Math.round(size * ratio)
  ) as [number, number]
  const [wide, both] = sizeOf(source) as [number, number]
  if (!width || !height || !wide) return
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
  const high = both / 2
  const scale = Math.max(width / wide, height / high)
  const [seenWide, seenHigh] = [width / scale, height / scale]
  const [left, top] = [(wide - seenWide) / 2, (high - seenHigh) * ABOVE]
  const paper = canvas.getContext('2d')!
  for (const [look, from, to] of [
    [0, 0, split],
    [1, split, 1],
  ] as const) {
    if (to <= from) continue
    // A pixel less, or the other look shines through where they meet
    const y = top + high * look + 0.5
    paper.drawImage(
      source,
      left + seenWide * from,
      y,
      seenWide * (to - from),
      seenHigh - 1,
      width * from,
      0,
      width * (to - from),
      height
    )
  }
}

export function First({ onDone }: { onDone(choice: Choice): void }) {
  const [modern, setModern] = useState<boolean>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const cut = useRef<HTMLDivElement>(null)
  const picks = useRef<HTMLDivElement>(null)
  /** Where the player wants the border. Nothing: it sways. */
  const wanted = useRef<number>(undefined)
  const isSecond = modern !== undefined
  const { title, ask, answers } = QUESTIONS[Number(isSecond)]!

  useEffect(() => {
    const still = new Image()
    still.src = STILL
    const film = document.createElement('video')
    Object.assign(film, { src: FILM, muted: true, loop: true, playsInline: true })
    const play = () => {
      // A browser may refuse, for example to save power. Then the picture stands
      if (film.paused && !document.hidden) film.play().catch(() => {})
    }
    play()
    addEventListener('pointerdown', play, true)
    document.addEventListener('visibilitychange', play)
    let [split, last] = [0.5, performance.now()]
    let next = requestAnimationFrame(function draw(now) {
      next = requestAnimationFrame(draw)
      const goal = wanted.current ?? 0.5 + SWAY * Math.sin(now / SWAYS)
      const part = 1 - Math.exp((last - now) / 1000 / (wanted.current === undefined ? CALM : QUICK))
      split += (goal - split) * Math.min(Math.max(part, 0), 1)
      last = now
      const source = film.readyState >= film.HAVE_CURRENT_DATA ? film : still
      if (canvas.current) paint(canvas.current, source, split)
      if (cut.current) cut.current.style.left = `${split * 100}%`
    })
    return () => {
      cancelAnimationFrame(next)
      removeEventListener('pointerdown', play, true)
      document.removeEventListener('visibilitychange', play)
      film.pause()
      film.removeAttribute('src')
      film.load()
    }
  }, [])

  function choose(second: boolean) {
    if (isSecond) onDone({ modern, improved: second })
    else {
      // The world is seen behind the next question as he wants it
      wanted.current = second ? 0 : 1
      setModern(second)
      if (picks.current?.contains(document.activeElement))
        (document.activeElement as HTMLElement).blur()
    }
  }
  const back = useCallback(() => {
    wanted.current = undefined
    setModern(undefined)
  }, [])

  useEffect(() => {
    // The game gets none of them
    const press = (event: KeyboardEvent) => {
      event.stopPropagation()
      const { key, repeat, ctrlKey, altKey, metaKey } = event
      if (ctrlKey || altKey || metaKey) return
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const right = key === 'ArrowRight'
        picks.current?.querySelectorAll('button')[Number(right)]?.focus()
        event.preventDefault()
      } else if (repeat) return
      else if (key === 'Escape') back()
      else if (key.toLowerCase() === 'f') toggleFull()
    }
    addEventListener('keydown', press, true)
    return () => removeEventListener('keydown', press, true)
  }, [back])

  const move = ({ clientX, currentTarget }: PointerEvent<HTMLElement>) => {
    if (!isSecond) wanted.current = clientX / currentTarget.clientWidth
  }
  /** A side that is pointed at takes most of the window. */
  const show = (second: boolean) => {
    if (!isSecond) wanted.current = second ? LEFT : RIGHT
  }
  return (
    <main
      className={isSecond ? 'first second' : 'first'}
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={() => {
        if (!isSecond) wanted.current = undefined
      }}
    >
      <canvas ref={canvas} />
      <div className="first-shade" />
      {!isSecond && (
        <div className="first-cut" ref={cut}>
          <svg viewBox="0 0 24 12">
            <path d="M6 1 1 6l5 5M18 1l5 5-5 5" />
          </svg>
        </div>
      )}
      <section key={title}>
        <h1>{title}</h1>
        <p>{ask}</p>
        <div className="first-picks" ref={picks}>
          {answers.map(([name, text], i) => (
            <button
              key={name}
              type="button"
              onClick={() => choose(Boolean(i))}
              onFocus={() => show(Boolean(i))}
              onPointerMove={event => {
                event.stopPropagation()
                show(Boolean(i))
              }}
              onPointerDown={event => event.stopPropagation()}
            >
              <b>{name}</b>
              {text}
            </button>
          ))}
        </div>
        <footer>
          {isSecond && (
            <button type="button" onClick={back}>
              <kbd>Esc</kbd> Back
            </button>
          )}
          You can change this later in the options.
        </footer>
      </section>
    </main>
  )
}
