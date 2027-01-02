import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { asksForFull, toggleFull } from '../../full-screen.ts'
import { openFilm } from './film.ts'
import type { Choice } from './first.ts'
import { readWall, type Stone } from './wall.ts'
import { type Dress, type Light, paintShadows } from './light.ts'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './first.css'

/** Where the border stands when one side is pointed at. */
const [LEFT, RIGHT] = [0.1, 0.9]
/** It moves by itself so far to both sides, and so fast, until somebody takes it. More of the modern look comes first. */
const [SWAY, SWAYS] = [0.16, 1700]
/** Seconds to 1/e: by itself, and to a side or to the pointer. With the pointer it moves at once. */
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
/** Seconds in which the wall rises. At first only what it covers already would come. */
const [RISES, BEGINS] = [1.1, 0.16]
/** Milliseconds after which the window has its new size. Until then the wall is stretched. */
const RESTS = 150
/** Milliseconds in which it goes dark behind the last answer, as in first.css. */
const GOES = 500

const unitOf = (element: Element) =>
  parseFloat(getComputedStyle(element).getPropertyValue('--u')) || 1

/** As large as the menus will show it, pixel by pixel. */
function fit(canvas: HTMLCanvasElement, { width, height }: HTMLCanvasElement): void {
  const scale = Math.max(innerWidth / width, innerHeight / height)
  canvas.style.width = `${width * scale}px`
  canvas.style.height = `${height * scale}px`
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
  /** The wall that is always there, and the one that rises over the world. */
  const wall = useRef<HTMLCanvasElement>(null)
  const rising = useRef<HTMLCanvasElement>(null)
  const stone = useRef<Stone>(undefined)
  /** Where it is on its way, 0 to 1, where it goes, and what is painted. */
  const risen = useRef({ part: 0, goal: 0, painted: 0 })
  const shadows = useRef<HTMLCanvasElement>(null)
  const cut = useRef<HTMLDivElement>(null)
  const light = useRef<Light>({ x: innerWidth / 2, y: innerHeight / 2 })
  /** Where the player wants the border. Nothing: it sways. */
  const wanted = useRef<{ at: number; isPointer: boolean }>(undefined)
  const isSecond = modern !== undefined
  const { title, ask, answers } = QUESTIONS[Number(isSecond)]!

  useEffect(onShown, [onShown])
  useEffect(() => {
    const film = openFilm()
    const start = performance.now()
    /** `away`: what is left of its way to the goal. */
    let [split, away, last, wasPointer] = [0.5, 0, start, false]
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    function raise(passed: number) {
      const state = risen.current
      const way = isCalm ? 1 : passed / RISES
      state.part = Math.min(Math.max(state.part + (state.goal ? way : -way), 0), 1)
      if (state.part === state.painted || !rising.current || !stone.current) return
      state.painted = state.part
      const soft = state.part * state.part * (3 - 2 * state.part)
      stone.current.paint(rising.current, soft && BEGINS + (1 - BEGINS) * soft)
    }
    let next = requestAnimationFrame(function draw(now) {
      next = requestAnimationFrame(draw)
      const { at: goal, isPointer } = wanted.current ?? {
        at: 0.5 - SWAY * Math.sin((now - start) / SWAYS),
        isPointer: false,
      }
      const passed = (now - last) / 1000
      if (!isPointer || !wasPointer) away = split - goal
      wasPointer = isPointer
      away *= Math.min(Math.exp(-passed / (wanted.current ? QUICK : CALM)), 1)
      split = Math.min(Math.max(goal + away, 0), 1)
      last = now
      if (world.current) film.paint(world.current, split)
      if (cut.current) cut.current.style.left = `${split * 100}%`
      raise(passed)
      if (!page.current || !shadows.current) return
      const words = page.current.querySelectorAll<HTMLElement>('.first-word')
      paintShadows(shadows.current, dress, words, light.current, unitOf(page.current))
    })
    return () => {
      cancelAnimationFrame(next)
      film.stop()
    }
  }, [dress])

  useEffect(() => {
    let size = 0
    let rests: ReturnType<typeof setTimeout> | undefined
    const show = (content: HTMLCanvasElement) => {
      if (!wall.current || !rising.current) return
      const made = readWall(content)
      stone.current = made
      made.paint(wall.current, 1)
      stretch()
      risen.current.painted = NaN
    }
    /** Both walls over the whole window, as they are. */
    function stretch() {
      if (!wall.current || !rising.current) return
      for (const canvas of [wall.current, rising.current]) fit(canvas, wall.current)
    }
    const resize = () => {
      const own = ++size
      stretch()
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
    risen.current.goal = 1
    setLit(undefined)
    setModern(second)
  }
  const back = useCallback(() => {
    wanted.current = undefined
    risen.current.goal = 0
    setLit(undefined)
    setModern(undefined)
  }, [])

  /** The keys have chosen a row: the light stands in its middle. */
  const choseByKey = useCallback((button: HTMLElement) => {
    const { left, top, width, height } = button
      .querySelector('.first-word')!
      .getBoundingClientRect()
    light.current = { x: left + width / 2, y: top + height / 2 }
    setLit(button.dataset.row)
    if (button.dataset.row !== BACK)
      wanted.current = {
        at: button.dataset.row === QUESTIONS[0].answers[1][0] ? LEFT : RIGHT,
        isPointer: false,
      }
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
      else if (asksForFull(event)) toggleFull()
    }
    addEventListener('keydown', press, true)
    return () => removeEventListener('keydown', press, true)
  }, [back])

  function move(event: PointerEvent<HTMLElement>) {
    const { clientX: x, clientY: y, currentTarget, target } = event
    light.current = { x, y }
    const row = (target as Element).closest('button')?.dataset.row
    setLit(row)
    if (isSecond) return
    const side = answers.findIndex(([name]) => name === row)
    const isPointer = side < 0
    wanted.current = {
      at: isPointer ? x / currentTarget.clientWidth : side ? LEFT : RIGHT,
      isPointer,
    }
  }
  function leave() {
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
      onPointerLeave={leave}
      onPointerCancel={leave}
    >
      <canvas ref={world} />
      <canvas ref={wall} className="first-wall" />
      <canvas ref={rising} className="first-rising" />
      <canvas key={`${title} shadows`} ref={shadows} className="first-words" />
      {!isSecond && (
        <div className="first-cut" ref={cut}>
          <svg viewBox="0 0 24 12">
            <path d="M6 1 1 6l5 5M18 1l5 5-5 5" />
          </svg>
        </div>
      )}
      <section key={title} className="first-words">
        <h1>
          <b className="first-word">{title}</b>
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
