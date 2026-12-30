/**
 * Whether the page is in front of other windows, for all that rests while it is not. It goes by events:
 * `document.hasFocus` can be late, and wrong on a phone.
 */

/**
 * Not every phone says that the window is in front again, but a finger does, and before a film keeps it
 * for itself. The others must not come first, or a field that loses the focus would count too.
 */
const EVENTS = [
  ['blur', false],
  ['focus', false],
  ['visibilitychange', false],
  ['pointerdown', true],
] as const

/** Milliseconds in which a call is heard. */
const CALLS = 4000

let front = true
let behind = false
/** Somebody is called back to the page: until then the sound is heard, in whatever window he is. */
let called = 0
/** The title of the page while it does not call. */
let title: string | undefined

export const isInFront = (): boolean => front

/** The sound goes on while another window is in front, if some of the page is still seen. */
export const playBehind = (wanted: boolean): void => void (behind = wanted)
export const isHeard = (): boolean =>
  performance.now() < called || (!document.hidden && (behind || front))

/**
 * Says something to a player who looks elsewhere: in the title until he is back, and the sound is heard for a
 * moment. True: he does look elsewhere, so play one.
 */
export function call(words: string): boolean {
  if (front && !document.hidden) return false
  title ??= document.title
  document.title = words
  called = performance.now() + CALLS
  changed()
  setTimeout(changed, CALLS + 100)
  return true
}
const listeners = new Set<() => void>()
const changed = () => listeners.forEach(change => change())

/** Calls `change` whenever one of these may have changed. The result ends that. */
export function onFront(change: () => void): () => void {
  const hear = ({ type }: Event) => {
    if (type !== 'visibilitychange') front = type !== 'blur'
    if (title !== undefined && front && !document.hidden) {
      document.title = title
      title = undefined
    }
    change()
  }
  listeners.add(change)
  for (const [name, first] of EVENTS) addEventListener(name, hear, first)
  return () => {
    listeners.delete(change)
    EVENTS.forEach(([name, first]) => removeEventListener(name, hear, first))
  }
}
