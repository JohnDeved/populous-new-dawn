import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import type { Room } from '../../parts.ts'

/** So long a hand can be on its way to what it has seen, in milliseconds. */
const LATE = 350

/** What each button says and where it is. */
const look = (box: Element) =>
  new Map(
    Array.from(box.querySelectorAll('button'), one => {
      const { x, y } = one.getBoundingClientRect()
      return [one, `${x} ${y} ${one.title} ${one.textContent}`]
    })
  )

/**
 * When somebody else moves, another button can come under the hand that is about to press. That one takes no click for
 * a moment. No button does if an open menu has changed or is gone, because then all below it is new.
 */
export function Calm({
  room,
  className = 'pop-room',
  children,
}: {
  room: Pick<Room, 'on'>
  className?: string
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  /** As it was before the last news. The page is not drawn anew while the room tells them. */
  const before = useRef<ReturnType<typeof look>>(undefined)
  const came = useRef(new WeakMap<Element, number>())
  const menu = useRef(-LATE)
  const skips = useRef(false)
  useEffect(() => room.on(() => void (before.current ??= look(box.current!))), [room])
  useLayoutEffect(() => {
    const old = before.current
    before.current = undefined
    if (!old) return
    const [now, at] = [look(box.current!), performance.now()]
    for (const [one, what] of now) if (old.get(one) !== what) came.current.set(one, at)
    for (const [one, what] of old)
      if (now.get(one) !== what && one.closest('.pop-options')) menu.current = at
  })
  const isNew = (target: EventTarget) => {
    const at = came.current.get((target as Element).closest('button') ?? box.current!) ?? -LATE
    return performance.now() - Math.max(at, menu.current) < LATE
  }
  return (
    <div
      {...{ className }}
      ref={box}
      onPointerDownCapture={({ target }) => void (skips.current = isNew(target))}
      onClickCapture={event => {
        // A press of a key has no number. It goes with its button, wherever that is
        const isLate = event.detail
          ? skips.current || isNew(event.target)
          : performance.now() - menu.current < LATE
        if (isLate) event.stopPropagation()
      }}
    >
      {children}
    </div>
  )
}
