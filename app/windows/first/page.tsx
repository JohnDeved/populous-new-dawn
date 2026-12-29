import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { toggleFull } from '../../full-screen.ts'
import { openFilm } from './film.ts'
import type { Choice } from './first.ts'
import { cursorOf, type Dress, type Light, paintLight } from './light.ts'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './first.css'

/** Where the border stands when one side is pointed at. */
const [LEFT, RIGHT] = [0.1, 0.9]
/** It moves by itself so far to both sides, and so fast, until somebody takes it. */
const [SWAY, SWAYS] = [0.16, 1700]
/** Seconds to 1/e: by itself, and behind the pointer. */
const [CALM, QUICK] = [0.33, 0.05]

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
      ['Improved', 'Bug fixes and gameplay system improvements.'],
    ],
  },
] as const
const BACK = 'Back'
/** Milliseconds after which the window has its new size. Until then the wall is stretched. */
const RESTS = 150
/** Milliseconds in which it goes dark behind the last answer, as in first.css. */
const GOES = 500

const unitOf = (element: Element) =>
  parseFloat(getComputedStyle(element).getPropertyValue('--u')) || 1

/** Shows the wall as large as the menus will show it, pixel by pixel. */
function paintWall(canvas: HTMLCanvasElement, wall: HTMLCanvasElement): void {
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio)
  canvas.height = Math.round(canvas.clientHeight * devicePixelRatio)
  const paper = canvas.getContext('2d')!
  paper.imageSmoothingEnabled = false
  const scale = Math.max(canvas.width / wall.width, canvas.height / wall.height)
  paper.drawImage(wall, 0, 0, wall.width * scale, wall.height * scale)
}

interface RowGiven {
  name: string
  text?: string
  isLit: boolean
  onChoose(): void
  /** The keys stand on it now. */
  onKey(button: HTMLElement): void
}
function Row({ name, text, isLit, onChoose, onKey }: RowGiven) {
  return (
    <button
      type="button"
      data-row={name}
      className={isLit ? 'first-lit' : undefined}
      onClick={event => {
        // The second press of a double click belongs to the question before
        if (event.detail < 2) onChoose()
      }}
      onFocus={event => {
        if (event.currentTarget.matches(':focus-visible')) onKey(event.currentTarget)
      }}
    >
      <b className="first-word">{name}</b>
      {text && <small>{text}</small>}
    </button>
  )
}

interface Given {
  dress: Dress
  /** The wall for the window as it is now. */
  wallFor(): Promise<HTMLCanvasElement>
  /** It is on the screen. */
  onShown(): void
  onDone(choice: Choice): void
}

export function First({ dress, wallFor, onShown, onDone }: Given) {
  const [modern, setModern] = useState<boolean>()
  /** The row that is lit: under the pointer, or chosen by the keys. */
  const [lit, setLit] = useState<string>()
  const [goes, setGoes] = useState(false)
  const page = useRef<HTMLElement>(null)
  const world = useRef<HTMLCanvasElement>(null)
  const wall = useRef<HTMLCanvasElement>(null)
  const glow = useRef<HTMLCanvasElement>(null)
  const cut = useRef<HTMLDivElement>(null)
  const light = useRef<Light>({ x: innerWidth / 2, y: innerHeight / 2, glows: false })
  /** Where the player wants the border. Nothing: it sways. */
  const wanted = useRef<number>(undefined)
  const isSecond = modern !== undefined
  const { title, ask, answers } = QUESTIONS[Number(isSecond)]!

  useEffect(onShown, [onShown])
  useEffect(() => {
    const film = openFilm()
    let [split, last] = [0.5, performance.now()]
    let next = requestAnimationFrame(function draw(now) {
      next = requestAnimationFrame(draw)
      const goal = wanted.current ?? 0.5 + SWAY * Math.sin(now / SWAYS)
      const part = 1 - Math.exp((last - now) / 1000 / (wanted.current === undefined ? CALM : QUICK))
      split += (goal - split) * Math.min(Math.max(part, 0), 1)
      last = now
      if (world.current) film.paint(world.current, split)
      if (cut.current) cut.current.style.left = `${split * 100}%`
      if (!page.current || !glow.current) return
      const words = page.current.querySelectorAll<HTMLElement>('.first-word')
      paintLight(glow.current, dress, words, light.current, unitOf(page.current), now)
    })
    return () => {
      cancelAnimationFrame(next)
      film.stop()
    }
  }, [dress])

  useEffect(() => {
    let size = 0
    const show = (content: HTMLCanvasElement) => {
      if (!page.current || !wall.current) return
      page.current.style.setProperty('--arrow', cursorOf(dress, unitOf(page.current)))
      paintWall(wall.current, content)
    }
    let rests: ReturnType<typeof setTimeout> | undefined
    const resize = () => {
      const own = ++size
      clearTimeout(rests)
      rests = setTimeout(() => {
        void wallFor().then(content => own === size && show(content))
      }, RESTS)
    }
    show(dress.wall)
    addEventListener('resize', resize)
    return () => {
      size = -1
      clearTimeout(rests)
      removeEventListener('resize', resize)
    }
  }, [dress, wallFor])

  function choose(second: boolean) {
    if (isSecond) {
      // A second press would already end the film that comes now
      setGoes(true)
      setTimeout(() => onDone({ modern, improved: second }), GOES)
      return
    }
    setLit(undefined)
    setModern(second)
  }
  const back = useCallback(() => {
    wanted.current = undefined
    setLit(undefined)
    setModern(undefined)
  }, [])

  /** The keys have chosen a row: the light stands in its middle, and the arrow is gone. */
  const choseByKey = useCallback((button: HTMLElement) => {
    const { left, top, width, height } = button
      .querySelector('.first-word')!
      .getBoundingClientRect()
    light.current = { x: left + width / 2, y: top + height / 2, glows: false }
    page.current?.classList.add('first-keys')
    setLit(button.dataset.row)
    if (button.dataset.row !== BACK)
      wanted.current = button.dataset.row === QUESTIONS[0].answers[1][0] ? LEFT : RIGHT
  }, [])

  useEffect(() => {
    // The game gets none of them
    const press = (event: KeyboardEvent) => {
      event.stopPropagation()
      const { key, repeat, ctrlKey, altKey, metaKey } = event
      if (ctrlKey || altKey || metaKey) return
      const rows = [...page.current!.querySelectorAll('button')]
      const go = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 0, ArrowDown: 2 }[key]
      if (go !== undefined) {
        rows[Math.min(go, rows.length - 1)]!.focus()
        event.preventDefault()
      } else if (key === 'Enter' && repeat) event.preventDefault()
      else if (repeat) return
      else if (key === 'Escape') back()
      else if (key.toLowerCase() === 'f') toggleFull()
    }
    addEventListener('keydown', press, true)
    return () => removeEventListener('keydown', press, true)
  }, [back])

  function move(event: PointerEvent<HTMLElement>) {
    const { clientX: x, clientY: y, pointerType, buttons, currentTarget, target } = event
    light.current = { x, y, glows: pointerType === 'mouse' || buttons > 0 }
    currentTarget.classList.remove('first-keys')
    const row = (target as Element).closest('button')?.dataset.row
    setLit(row)
    if (isSecond) return
    const side = answers.findIndex(([name]) => name === row)
    wanted.current = side < 0 ? x / currentTarget.clientWidth : side ? LEFT : RIGHT
  }
  function leave() {
    light.current.glows = false
    setLit(undefined)
    if (!isSecond) wanted.current = undefined
  }
  return (
    <main
      ref={page}
      className={['first', isSecond && 'first-second', goes && 'first-goes']
        .filter(Boolean)
        .join(' ')}
      onPointerMove={move}
      onPointerDown={move}
      onPointerUp={event => {
        if (event.pointerType !== 'mouse') light.current.glows = false
      }}
      onPointerLeave={leave}
      onPointerCancel={leave}
    >
      <canvas ref={world} />
      <canvas ref={wall} className="first-wall" />
      <canvas ref={glow} />
      {!isSecond && (
        <div className="first-cut" ref={cut}>
          <svg viewBox="0 0 24 12">
            <path d="M6 1 1 6l5 5M18 1l5 5-5 5" />
          </svg>
        </div>
      )}
      <section key={title}>
        <h1>
          <b className="first-word first-heading">{title}</b>
        </h1>
        <small>{ask}</small>
        <div className="first-rows">
          {answers.map(([name, text], i) => (
            <Row
              key={name}
              {...{ name, text }}
              isLit={lit === name}
              onChoose={() => choose(Boolean(i))}
              onKey={choseByKey}
            />
          ))}
        </div>
        <footer>
          <small>You can change this later in the options.</small>
          {isSecond && <Row name={BACK} isLit={lit === BACK} onChoose={back} onKey={choseByKey} />}
        </footer>
      </section>
    </main>
  )
}
