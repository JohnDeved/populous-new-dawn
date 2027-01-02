/**
 * What new windows are made of, in the look of the original: ours and those of mods. `?scene=m1&parts`
 * shows all of them. Each works with the mouse, with fingers and with the keys: up and down go from one
 * to the next, left and right change it, Enter presses it.
 */
import {
  Children,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { asksForFull, toggleFull } from '../../full-screen.ts'
import { keyOfButton } from '../../mouse-keys.ts'
import type { KeyPress } from '../../parts.ts'
import { wear } from './art.ts'
import css from './parts.css?inline'

wear(css)

/** What the keys can choose. The small buttons of a choice belong to it. */
const CHOSEN =
  ':is(button, input, select, textarea, [tabindex="0"]):not(:disabled, [tabindex="-1"])'

interface Common {
  disabled?: boolean | undefined
}

/** What types, or opens a list of the browser: only these keys are for the window then. */
const [TYPES, LEAVES] = ['select, textarea', ['Escape', 'Tab']]

/** The part of a `List` that scrolls. */
const PANE = '.pop-list > div'
const scrollPage = (pane: Element | null, way: number) =>
  pane?.scrollBy({ top: way * 0.9 * pane.clientHeight })

/** A field for one line has the keys. */
const isTyped = () => document.activeElement?.matches('.pop-field') ?? false
const buttonOf = (target: EventTarget) => (target as Element).closest('button')

/** Beside a window a click does nothing, and the keys stay in it. */
const keep = (event: { target: unknown; currentTarget: unknown; preventDefault(): void }) => {
  if (event.target === event.currentTarget) event.preventDefault()
}

/**
 * A window over everything. The game gets no key and no click while it is open. `place`: in the middle, or
 * on the left side, so that the world beside it can be seen, or `short`, only as high as what is in it.
 */
export function Window({
  place = 'middle',
  title,
  onClose,
  children,
}: {
  place?: 'middle' | 'left' | 'short'
  title?: string
  onClose(): void
  children?: ReactNode
}) {
  const frame = useRef<HTMLDivElement>(null)
  /** What was pressed last. A label or a grey part does not get the keys, but they go on from there. */
  const pressed = useRef<Element>(null)
  useLayoutEffect(() => frame.current!.focus(), [])
  // The part that had the keys may be gone
  useLayoutEffect(() => {
    const now = document.activeElement
    // Nor does one that has turned grey
    if (now === document.body || now?.matches(':disabled')) frame.current!.focus()
  })

  function go(down: boolean) {
    const window = frame.current!
    let from = document.activeElement
    if (from === window && pressed.current?.isConnected) from = pressed.current
    if (!from || !window.contains(from)) from = window
    const all = [...window.querySelectorAll<HTMLElement>(CHOSEN)]
    const now = all.findIndex(one => one.contains(from))
    const behind = all.findIndex(
      one => from.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    const next = now >= 0 ? now + (down ? 1 : -1) : down ? behind : Math.max(behind, 0) - 1
    all.at(next % all.length)?.focus()
  }
  function onKeyDown(event: KeyboardEvent) {
    const { key, shiftKey, repeat } = event
    if (event.defaultPrevented) return
    const types = (event.target as Element).matches(TYPES)
    if (types && !LEAVES.includes(key)) return
    // From a field Esc only leads back to the window
    if (key === 'Escape' && types) frame.current!.focus()
    else if (key === 'Escape') onClose()
    else if (key === 'ArrowDown' || key === 'ArrowUp') go(key === 'ArrowDown')
    else if (key === 'Tab') go(!shiftKey)
    else if (key === 'PageDown' || key === 'PageUp')
      scrollPage(frame.current!.querySelector(PANE), key === 'PageDown' ? 1 : -1)
    else if (!asksForFull(event.nativeEvent)) return
    else if (!repeat) toggleFull()
    event.preventDefault()
  }
  return (
    <div className={`pop-over pop-${place}`} onPointerDown={keep} onMouseDown={keep}>
      <div
        className="pop-window"
        ref={frame}
        tabIndex={-1}
        onPointerDown={({ target }) => void (pressed.current = target as Element)}
        // A field gives the keys away only with the click. The window can move then, see match.css, and
        // the click would miss the button
        onMouseDown={event => isTyped() && buttonOf(event.target) && event.preventDefault()}
        onClickCapture={({ target }) => isTyped() && buttonOf(target)?.focus()}
        {...{ onKeyDown }}
      >
        {title && <h1>{title}</h1>}
        {children}
      </div>
    </div>
  )
}

export const Heading = ({ children }: { children?: ReactNode }) => (
  <h2 className="pop-heading">{children}</h2>
)

export const Text = ({ small, children }: { small?: boolean; children?: ReactNode }) => (
  <p className={small ? 'pop-text pop-small' : 'pop-text'}>{children}</p>
)

export function Button({
  onClick,
  disabled,
  children,
}: Common & { onClick(): void; children?: ReactNode }) {
  return (
    <button type="button" className="pop-button" {...{ onClick, disabled }}>
      {children}
    </button>
  )
}

export const SURE = 'Sure?'
/** The second click of a double click can come so late, in milliseconds. It is no yes. */
const TWICE = 500

/** Asks once more before it does something, for as long as it `lasts`. `what`: which of several things. */
export function useSure<What = void>(does: (what: What) => void, lasts?: number) {
  const [asked, setAsked] = useState<{ what: What; at: number }>()
  const forget = useCallback(() => setAsked(undefined), [])
  useEffect(() => {
    if (!asked || lasts === undefined) return
    const timer = setTimeout(forget, lasts)
    return () => clearTimeout(timer)
  }, [asked, lasts, forget])
  const asks = (what: What) => asked !== undefined && asked.what === what
  function press(what: What) {
    if (!asks(what)) return setAsked({ what, at: performance.now() })
    if (performance.now() - asked!.at < TWICE) return
    forget()
    does(what)
  }
  return { asks, press, forget }
}

/** A button that asks once more. It forgets that as soon as it loses the keys. */
export function Sure({ children, onClick }: { children: string; onClick(): void }) {
  const { asks, press, forget } = useSure(onClick)
  return (
    <span
      onBlur={forget}
      // In Safari a click gives a button no keys, and even takes them away
      onMouseDown={event => event.preventDefault()}
      onClick={({ target }) => (target as HTMLElement).focus()}
    >
      <Button onClick={() => press()}>{asks() ? SURE : children}</Button>
    </span>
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

/** For what has buttons in it: they do not get the keys, or Enter would press them. */
const takeKeys = (event: MouseEvent<HTMLElement>) => {
  event.preventDefault()
  event.currentTarget.focus()
}

interface Choices<T> extends Common {
  value: T
  /** `asks`: in a list this one asks once more, and the list stays for that. */
  choices: readonly (readonly [value: T, label: ReactNode, asks?: boolean])[]
  onChange(value: T): void
}

/** One of a few. A click goes to the next one, as in the original, and the arrows go both ways. */
export function Choice<T>({ value, choices, onChange, disabled }: Choices<T>) {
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
    <div
      className="pop-choice"
      tabIndex={disabled ? undefined : 0}
      {...{ onKeyDown }}
      onMouseDown={disabled ? undefined : takeKeys}
    >
      {arrow(-1)}
      <span onClick={() => go(1)}>{choices[now]?.[1]}</span>
      {arrow(1)}
    </div>
  )
}

/**
 * Pick from the whole list, or step through it with left and right while it is shut. With `children` they are
 * the button, for a small choice of what can be done with them, and `label` says what it is if they have no words.
 */
export function Dropdown<T>({
  value,
  choices,
  onChange,
  disabled,
  label: name,
  children,
}: Choices<T> & { label?: string; children?: ReactNode }) {
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const mouse = useRef<{ x: number; y: number; keys?: boolean }>(undefined)
  const [open, setOpen] = useState<{ at: DOMRect; count: number }>()
  const now = choices.findIndex(([one]) => one === value)
  // A mod can remove the entry that has the keys, or disable the whole setting.
  if (open && (disabled || open.count !== choices.length)) setOpen(undefined)
  const at = open?.at
  const position = at && {
    // What is small, on the left side, has more room on its right
    ...(children && at.left + at.right < innerWidth
      ? { left: `${at.left}px` }
      : { right: `calc(${innerWidth - at.right}px - 4 * var(--u))` }),
    minWidth: `calc(${children ? 0 : at.width}px + 8 * var(--u))`,
    '--room': `${Math.max(at.top, innerHeight - at.bottom)}px`,
  }

  const close = useCallback(() => {
    setOpen(undefined)
    button.current!.focus({ preventScroll: true })
  }, [])
  function pick(index: number) {
    close()
    if (now !== index) onChange(choices[index]![0])
  }
  const { asks, press, forget } = useSure(pick)

  // The list floats over the scrolling page. Open upwards if there is more room there.
  useLayoutEffect(() => {
    if (!at) return
    mouse.current = undefined
    const list = menu.current!
    const trigger = button.current!
    const { top, bottom } = at
    const below = innerHeight - bottom
    const up = below < list.offsetHeight && top > below
    list.style[up ? 'bottom' : 'top'] = `${up ? innerHeight - top : bottom}px`
    const current =
      list.querySelector<HTMLButtonElement>('.pop-current') ?? list.querySelector('button')
    current?.focus()

    const pane = trigger.closest(PANE)
    const scrolled = () => {
      if (trigger.getBoundingClientRect().top !== top) close()
    }
    const outside = (event: globalThis.PointerEvent) => {
      if (!trigger.parentElement!.contains(event.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside, true)
    pane?.addEventListener('scroll', scrolled)
    addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      pane?.removeEventListener('scroll', scrolled)
      removeEventListener('resize', close)
    }
  }, [at, close])

  // WebKit can send a move when the keys scroll a new row under a still mouse.
  function point({ clientX: x, clientY: y, pointerType, target }: PointerEvent) {
    if (pointerType !== 'mouse' || (mouse.current?.x === x && mouse.current.y === y)) return
    mouse.current = { x, y }
    if (target instanceof HTMLButtonElement && target !== document.activeElement)
      target.focus({ preventScroll: true })
  }

  // After a wheel or a drag, Enter must not pick a value that has scrolled out of sight.
  function followScroll() {
    const list = menu.current!
    const current = list.querySelector('button:focus')
    if (!current) return
    // :hover can still point to the old row when the scroll arrives.
    const pointer = mouse.current
    const under = pointer && !pointer.keys && document.elementFromPoint(pointer.x, pointer.y)
    if (under instanceof HTMLButtonElement && list.contains(under))
      return under.focus({ preventScroll: true })
    const { top, bottom } = current.parentElement!.getBoundingClientRect()
    const visible = (one: Element) => {
      const box = one.getBoundingClientRect()
      return box.top >= top - 1 && box.bottom <= bottom + 1
    }
    if (!visible(current))
      [...list.querySelectorAll('button')].find(visible)?.focus({ preventScroll: true })
  }

  function onKeyDown(event: KeyboardEvent) {
    const { key } = event
    if (!at) {
      if (children || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return
      event.preventDefault()
      const step = key === 'ArrowLeft' ? -1 : 1
      onChange(choices[(now + step + choices.length) % choices.length]![0])
      return
    }
    if (key === 'Escape' || key === 'Tab') {
      if (key === 'Escape') event.preventDefault()
      return close()
    }
    const items = [...menu.current!.querySelectorAll('button')]
    const index = items.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    const page = Math.max(1, Math.floor(menu.current!.clientHeight / items[index]!.offsetHeight))
    const next = {
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: items.length - 1,
      PageUp: index - page,
      PageDown: index + page,
    }[key]
    if (next === undefined) return
    event.preventDefault()
    if (mouse.current) mouse.current.keys = true
    items[Math.max(0, Math.min(next, items.length - 1))]!.focus()
  }

  return (
    <div className={children ? 'pop-choices' : 'pop-dropdown'} onKeyDown={onKeyDown}>
      <button
        type="button"
        ref={button}
        onClick={event => {
          forget()
          if (open) close()
          else setOpen({ at: event.currentTarget.getBoundingClientRect(), count: choices.length })
        }}
        aria-label={name}
        disabled={disabled || !choices.length}
      >
        {children ?? (
          <>
            <span>{choices[now]?.[1]}</span>
            <i />
          </>
        )}
      </button>
      {position && (
        <div
          className="pop-options"
          ref={menu}
          style={position}
          onScrollCapture={followScroll}
          onPointerMove={point}
          onPointerLeave={() => void (mouse.current = undefined)}
          onWheel={({ clientX: x, clientY: y }) => void (mouse.current = { x, y })}
          onMouseDown={event => event.preventDefault()}
        >
          <List>
            {choices.map(([, label, isAsked], index) => (
              <button
                type="button"
                key={index}
                tabIndex={-1}
                className={index === now ? 'pop-current' : ''}
                onClick={() => (isAsked ? press(index) : pick(index))}
                onBlur={forget}
              >
                {asks(index) ? SURE : label}
              </button>
            ))}
          </List>
        </div>
      )}
    </div>
  )
}

/** One of many, with the list of the browser. */
export function Select({ value, choices, onChange, disabled }: Choices<string>) {
  return (
    <select
      className="pop-select"
      onChange={event => onChange(event.target.value)}
      {...{ value, disabled }}
    >
      {choices.map(([one, label]) => (
        <option key={one} value={one}>
          {label}
        </option>
      ))}
    </select>
  )
}

/** Room for some lines. */
export function Words({ value, onChange }: { value: string; onChange(value: string): void }) {
  return (
    <textarea
      className="pop-words"
      rows={5}
      onChange={event => onChange(event.target.value)}
      // The keyboard on the glass may cover it
      onFocus={({ target }) => target.scrollIntoView({ block: 'nearest' })}
      {...{ value }}
    />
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

/** Units and milliseconds of a step while an arrow of the bar is held, and its width in units. */
const [SCROLL, EVERY, BAR] = [7, 25, 24]

/** Everything in it scrolls, with the bar of the original's encyclopaedia. Its arrows are on the handle. */
export function List({ children }: { children?: ReactNode }) {
  const pane = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const handle = useRef<HTMLDivElement>(null)
  /** Where the hand has taken the handle, or nothing. */
  const held = useRef<number>(undefined)
  const scrolls = useRef<ReturnType<typeof setInterval>>(undefined)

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
    place()
    const watch = new ResizeObserver(place)
    watch.observe(pane.current!)
    return () => watch.disconnect()
  })

  function hold(event: PointerEvent) {
    // The keys stay where they are
    event.stopPropagation()
    const { clientY: y, pointerId, button } = event
    // One hand and its first button. A second finger would leave the list running for ever
    if (button || held.current !== undefined || scrolls.current !== undefined) return
    // The keys or a newly opened list can move the page before its scroll event arrives.
    place()
    const at = handle.current!
    const { top, bottom } = at.getBoundingClientRect()
    if (y < top || y >= bottom) return scrollPage(pane.current, y < top ? -1 : 1)
    at.setPointerCapture(pointerId)
    // Its borders are the arrows
    const inside = y - top - at.clientTop
    if (inside >= 0 && inside < at.clientHeight) return void (held.current = y - at.offsetTop)
    const step = (Math.sign(inside) * SCROLL * bar.current!.offsetWidth) / BAR
    const scroll = () => void (pane.current!.scrollTop += step)
    scroll()
    scrolls.current = setInterval(scroll, EVERY)
  }
  const move = ({ clientY }: PointerEvent) => {
    if (held.current === undefined) return
    const { scrollHeight, clientHeight } = pane.current!
    const room = clientHeight - handle.current!.offsetHeight
    pane.current!.scrollTop = ((clientY - held.current) * (scrollHeight - clientHeight)) / room
  }
  function drop() {
    held.current = undefined
    clearInterval(scrolls.current)
    scrolls.current = undefined
  }
  useEffect(() => () => clearInterval(scrolls.current), [])
  return (
    <div className="pop-list">
      <div ref={pane} onScroll={place}>
        {children}
      </div>
      <aside
        ref={bar}
        onMouseDown={event => event.preventDefault()}
        onPointerDown={hold}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
      >
        <div ref={handle} />
      </aside>
    </div>
  )
}

/** A long one, such as Shift+Backspace, can go on in a second line. */
const inParts = (key: string) => key.replaceAll(/\+(?=.)/g, '+\u200b')

/** A key that the player can change: after a click it waits for another, or for a click on None. */
export function KeyField({
  value,
  onKey,
  onClear,
  onRest,
  waitsAtOnce = false,
}: {
  value: string
  /** It no longer waits. */
  onRest?(): void
  /** It waits from the start, without a click. */
  waitsAtOnce?: boolean
  /** False: it cannot be had, and the field goes on waiting. */
  onKey(event: KeyPress): boolean
  /** It is to have no key any more. */
  onClear(): void
}) {
  const [waits, setWaitsNow] = useState(waitsAtOnce)
  const [refused, setRefused] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (waitsAtOnce) button.current!.focus()
  }, [waitsAtOnce])
  function setWaits(now: boolean) {
    setWaitsNow(now)
    if (!now) onRest?.()
  }
  function onKeyDown(event: KeyboardEvent) {
    // Tab is never a key of the game, and leads on to None
    if (!waits || event.key === 'Tab') return
    event.preventDefault()
    // Not for the window either
    event.stopPropagation()
    const { key, nativeEvent } = event
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return
    give(key === 'Escape' ? undefined : nativeEvent)
  }
  function give(key: KeyPress | undefined) {
    const taken = key !== undefined && !onKey(key)
    setRefused(taken)
    setWaits(taken)
  }
  // The buttons at the side of a mouse are keys too, and lead back a page else
  function onMouseDown(event: MouseEvent) {
    if (!waits) return
    event.preventDefault()
    const key = keyOfButton(event)
    if (key) give(key)
  }
  function wait({ currentTarget }: MouseEvent<HTMLElement>) {
    // Safari does not do it
    currentTarget.focus()
    setRefused(false)
    setWaits(!waits)
  }
  function onBlur({ currentTarget, relatedTarget }: FocusEvent) {
    // None beside it needs its click
    if (!currentTarget.contains(relatedTarget)) setWaits(false)
  }
  function giveUp(event: KeyboardEvent) {
    // On None too it is not the window that closes
    if (!waits || event.key !== 'Escape' || event.defaultPrevented) return
    event.preventDefault()
    event.stopPropagation()
    setWaits(false)
  }
  function clear() {
    setWaits(false)
    onClear()
  }
  return (
    // The field keeps the keys until the click, also where the browser gives them to the window
    <div
      className="pop-keys"
      onMouseUp={event => keyOfButton(event) && event.preventDefault()}
      onKeyDown={giveUp}
      {...{ onBlur, onMouseDown }}
    >
      <button
        type="button"
        ref={button}
        className={waits ? 'pop-key pop-waits' : 'pop-key'}
        onClick={wait}
        // Space and Enter would press it again as they come up
        onKeyUp={event => waits && event.preventDefault()}
        {...{ onKeyDown }}
      >
        {waits ? (refused ? 'Taken' : value ? 'Key or' : 'Press a key') : inParts(value)}
      </button>
      {waits && value && <Button onClick={clear}>None</Button>}
    </div>
  )
}

/** The keys choose among the words of a Japanese, Chinese or Korean keyboard. Safari only says it with the number. */
export const isForWords = ({ nativeEvent }: KeyboardEvent): boolean =>
  nativeEvent.isComposing || nativeEvent.keyCode === 229

/** A line to type into. Enter takes it. */
export function Field({
  value,
  onChange,
  onEnter,
  placeholder,
}: {
  value: string
  onChange(value: string): void
  onEnter?(): void
  placeholder?: string
}) {
  function onKeyDown(event: KeyboardEvent) {
    if (isForWords(event)) return event.stopPropagation()
    if (event.key === 'Enter') onEnter?.()
    // The others are letters, and not for the window
    if (['Escape', 'Tab', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.stopPropagation()
  }
  return (
    <input
      type="text"
      className="pop-field"
      spellCheck={false}
      onChange={event => onChange(event.target.value)}
      {...{ value, placeholder, onKeyDown }}
    />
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
  children?: ReactNode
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
