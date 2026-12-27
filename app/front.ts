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

let front = true
let behind = false

export const isInFront = (): boolean => front

/** The sound goes on while another window is in front, if some of the page is still seen. */
export const playBehind = (wanted: boolean): void => void (behind = wanted)
export const isHeard = (): boolean => !document.hidden && (behind || front)

/** Calls `change` whenever one of these may have changed. The result ends that. */
export function onFront(change: () => void): () => void {
  const hear = ({ type }: Event) => {
    if (type !== 'visibilitychange') front = type !== 'blur'
    change()
  }
  for (const [name, first] of EVENTS) addEventListener(name, hear, first)
  return () => EVENTS.forEach(([name, first]) => removeEventListener(name, hear, first))
}
