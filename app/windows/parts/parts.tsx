/**
 * What new windows are made of, in the look of the original: ours and those of mods. `?viewer=parts`
 * shows all of them. Each works with the mouse, with fingers and with the keys: up and down go from one
 * to the next, left and right change it, Enter presses it.
 */
import {
  Children,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { toggleFull } from '../../full-screen.ts'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './parts.css'

/** What the keys can choose. The small buttons of a choice belong to it. */
const CHOSEN = ':is(button, input, [tabindex="0"]):not(:disabled, [tabindex="-1"])'

interface Common {
  disabled?: boolean | undefined
}

/** Beside a window a click does nothing, and the keys stay in it. */
const keep = (event: { target: unknown; currentTarget: unknown; preventDefault(): void }) => {
  if (event.target === event.currentTarget) event.preventDefault()
}

/**
 * A window over everything. The game gets no key and no click while it is open. `place`: in the middle, or
 * on the left side, so that the world beside it can be seen.
 */
export function Window({
  place = 'middle',
  title,
  onClose,
  children,
}: {
  place?: 'middle' | 'left'
  title?: string
  onClose(): void
  children: ReactNode
}) {
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => frame.current!.focus(), [])

  function onKeyDown(event: KeyboardEvent) {
    const { key, shiftKey, ctrlKey, altKey, metaKey, repeat } = event
    if (event.defaultPrevented) return
    const down = key === 'ArrowDown' || (key === 'Tab' && !shiftKey)
    if (key === 'Escape') onClose()
    else if (down || key === 'ArrowUp' || key === 'Tab') {
      const all = [...frame.current!.querySelectorAll<HTMLElement>(CHOSEN)]
      const now = all.indexOf(document.activeElement as HTMLElement)
      const next = now < 0 ? 0 : (now + (down ? 1 : all.length - 1)) % all.length
      all[next]?.focus()
    } else if (key.toLowerCase() !== 'f' || ctrlKey || altKey || metaKey) return
    else if (!repeat) toggleFull()
    event.preventDefault()
  }
  return (
    <div className={`pop-over pop-${place}`} onPointerDown={keep} onMouseDown={keep}>
      <div className="pop-window" ref={frame} tabIndex={-1} onKeyDown={onKeyDown}>
        {title && <h1>{title}</h1>}
        {children}
      </div>
    </div>
  )
}

export const Heading = ({ children }: { children: ReactNode }) => (
  <h2 className="pop-heading">{children}</h2>
)

export const Text = ({ small, children }: { small?: boolean; children: ReactNode }) => (
  <p className={small ? 'pop-text pop-small' : 'pop-text'}>{children}</p>
)

export function Button({
  onClick,
  disabled,
  children,
}: Common & { onClick(): void; children: ReactNode }) {
  return (
    <button type="button" className="pop-button" {...{ onClick, disabled }}>
      {children}
    </button>
  )
}

/** On or off. */
export function Switch({
  value,
  onChange,
  disabled,
}: Common & { value: boolean; onChange(value: boolean): void }) {
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    onChange(event.key === 'ArrowRight')
  }
  return (
    <button
      type="button"
      className={value ? 'pop-switch pop-on' : 'pop-switch'}
      onClick={() => onChange(!value)}
      {...{ onKeyDown, disabled }}
    >
      <span>{value ? 'On' : 'Off'}</span>
      <i />
    </button>
  )
}

/** One of a few. A click goes to the next one, as in the original, and the arrows go both ways. */
export function Choice<T>({
  value,
  choices,
  onChange,
  disabled,
}: Common & {
  value: T
  choices: readonly (readonly [value: T, label: string])[]
  onChange(value: T): void
}) {
  const now = choices.findIndex(([one]) => one === value)
  const go = (way: number) => {
    const next = choices[(now + way + choices.length) % choices.length]
    if (!disabled && next) onChange(next[0])
  }
  function onKeyDown(event: KeyboardEvent) {
    const way = { ArrowLeft: -1, ArrowRight: 1, Enter: 1, ' ': 1 }[event.key]
    if (!way) return
    event.preventDefault()
    go(way)
  }
  const arrow = (way: number) => (
    <button
      type="button"
      className="pop-button"
      tabIndex={-1}
      onClick={() => go(way)}
      disabled={disabled}
    >
      {way < 0 ? '<' : '>'}
    </button>
  )
  return (
    <div className="pop-choice" tabIndex={disabled ? undefined : 0} {...{ onKeyDown }}>
      {arrow(-1)}
      <span onClick={() => go(1)}>{choices[now]?.[1]}</span>
      {arrow(1)}
    </div>
  )
}

/** Steps of the keys and the wheel from one end to the other. */
const STEPS = 20

export function Slider({
  value,
  from,
  to,
  step = 1,
  show = String,
  onChange,
  disabled,
}: Common & {
  value: number
  from: number
  to: number
  step?: number
  show?(value: number): string
  onChange(value: number): void
}) {
  const input = useRef<HTMLInputElement>(null)
  const go = (way: number) => {
    const steps = Math.max(1, Math.round((to - from) / step / STEPS))
    // The step may be a fraction, and so would be the sum
    const wanted = from + (Math.round((value - from) / step) + way * steps) * step
    onChange(Math.min(Math.max(Number(wanted.toFixed(6)), from), to))
  }
  function onKeyDown(event: KeyboardEvent) {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!way) return
    event.preventDefault()
    go(way)
  }
  // Only the chosen one, or it would change while the player scrolls past it
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- anew with every value
  useEffect(() => {
    const bar = input.current!
    const turn = (event: WheelEvent) => {
      if (document.activeElement !== bar) return
      event.preventDefault()
      go(event.deltaY < 0 ? 1 : -1)
    }
    bar.addEventListener('wheel', turn, { passive: false })
    return () => bar.removeEventListener('wheel', turn)
  })
  return (
    <div className="pop-slider">
      <input
        type="range"
        ref={input}
        min={from}
        max={to}
        onChange={event => onChange(Number(event.target.value))}
        {...{ value, step, onKeyDown, disabled }}
      />
      <span>{show(value)}</span>
    </div>
  )
}

export function Tabs({
  pages,
  open,
  onOpen,
}: {
  pages: readonly string[]
  open: string
  onOpen(page: string): void
}) {
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!way) return
    event.preventDefault()
    const next = (pages.indexOf(open) + way + pages.length) % pages.length
    onOpen(pages[next]!)
    ;(event.currentTarget.children[next] as HTMLElement).focus()
  }
  return (
    <nav className="pop-tabs" onKeyDown={onKeyDown}>
      {pages.map(page => (
        <button
          type="button"
          key={page}
          className={page === open ? 'pop-open' : ''}
          // With the keys one stands for all of them
          tabIndex={page === open ? 0 : -1}
          onClick={() => onOpen(page)}
        >
          {page}
        </button>
      ))}
    </nav>
  )
}

/** Everything in it scrolls, with the bar of the original's encyclopaedia. */
export function List({ children }: { children: ReactNode }) {
  const pane = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const handle = useRef<HTMLDivElement>(null)
  /** Where the hand has taken the handle, or nothing. */
  const held = useRef<number>(undefined)

  /** The handle is as long on its way as the pane in the list. */
  function place() {
    const { scrollTop, scrollHeight, clientHeight } = pane.current!
    const { style } = handle.current!
    const share = clientHeight / scrollHeight
    // Without the bar the text is wider, but never higher
    bar.current!.hidden = scrollHeight <= clientHeight
    style.height = `${100 * share}%`
    const room = clientHeight - handle.current!.offsetHeight
    style.top = `${(room * scrollTop) / Math.max(scrollHeight - clientHeight, 1)}px`
  }
  // The window has another size, or the list something else in it
  useLayoutEffect(() => {
    const watch = new ResizeObserver(place)
    watch.observe(pane.current!)
    return () => watch.disconnect()
  })

  const hold = (event: PointerEvent<HTMLElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    held.current = event.clientY - handle.current!.offsetTop
  }
  const move = ({ clientY }: PointerEvent) => {
    if (held.current === undefined) return
    const { scrollHeight, clientHeight } = pane.current!
    const room = clientHeight - handle.current!.offsetHeight
    pane.current!.scrollTop = ((clientY - held.current) * (scrollHeight - clientHeight)) / room
  }
  const drop = () => void (held.current = undefined)
  return (
    <div className="pop-list">
      <div ref={pane} onScroll={place}>
        {children}
      </div>
      <aside ref={bar}>
        <div
          ref={handle}
          onPointerDown={hold}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
        />
      </aside>
    </div>
  )
}

/** A key that the player can change: after a click it waits for another. */
export function KeyField({
  value,
  onKey,
}: {
  value: string
  /** False: it cannot be had, and the field goes on waiting. */
  onKey(event: globalThis.KeyboardEvent): boolean
}) {
  const [waits, setWaits] = useState(false)
  const [refused, setRefused] = useState(false)
  function onKeyDown(event: KeyboardEvent) {
    if (!waits) return
    event.preventDefault()
    // Not for the window either
    event.stopPropagation()
    const { key, nativeEvent } = event
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return
    const taken = key !== 'Escape' && !onKey(nativeEvent)
    setRefused(taken)
    setWaits(taken)
  }
  function wait() {
    setRefused(false)
    setWaits(!waits)
  }
  return (
    <button
      type="button"
      className={waits ? 'pop-key pop-waits' : 'pop-key'}
      onClick={wait}
      onBlur={() => setWaits(false)}
      // Space and Enter would press it again as they come up
      onKeyUp={event => waits && event.preventDefault()}
      {...{ onKeyDown }}
    >
      {waits ? (refused ? 'Taken' : 'Press a key') : value}
    </button>
  )
}

/** Something with its name on the left. `missing`: why it is not here, then it is grey. */
export function Row({
  label,
  hint,
  missing,
  children,
}: {
  label: string
  hint?: string | undefined
  missing?: string | undefined
  children: ReactNode
}) {
  const below = missing ?? hint
  return (
    <div className={missing ? 'pop-row pop-missing' : 'pop-row'}>
      <div>{label}</div>
      {Children.only(children)}
      {below && <small>{below}</small>}
    </div>
  )
}
