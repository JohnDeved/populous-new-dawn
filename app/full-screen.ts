/**
 * The whole screen for the page. The key for it, the button and the row of the options end here. The player
 * can also use F11, Esc or a gesture of his phone, so nobody keeps the state: all ask the browser.
 */
import type { KeyPress, Screen } from './parts.ts'

/** Which the browsers have, and the types do not know. */
interface More {
  /** Only on an iPhone or iPad: the page was opened from the home screen, or not. */
  standalone?: boolean
  keyboard?: { lock?(keys: string[]): Promise<void> }
}
const more = () => navigator as More

/** Where the browser keeps, until its tab closes, that the page has filled the screen. */
const PLACE = 'full screen'

/** What the browser says about its window. One serves all pictures. */
let [fills, isApp]: MediaQueryList[] = []
let explains = false

/** Whether the browser gives it to a page at all. */
export const canFill = () => Boolean(document.fullscreenEnabled)

/** By us, by the browser's own key, or because the home screen has opened the page like this. */
export function isFull(): boolean {
  fills ??= matchMedia('(display-mode: fullscreen)')
  return fills.matches || Boolean(document.fullscreenElement)
}

/** What the interface shows about it, see `Screen.full`. */
export function offer(): Screen['full'] {
  isApp ??= matchMedia('(display-mode: standalone)')
  if (isFull() || isApp.matches || more().standalone) return undefined
  if (canFill()) return 'button'
  // An iPhone only gives it to pages on its home screen
  if (more().standalone === undefined) return undefined
  return explains ? 'advice' : 'button'
}

/** Browsers only allow it in the moment of a key, a click or a touch. */
export async function setFull(wanted: boolean): Promise<void> {
  try {
    if (!wanted) return await document.exitFullscreen()
    keep()
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    // The browser does not allow it here
    return
  }
  // Else Esc leaves it and never opens the menu, and with Ctrl these close the page or open another. Only Chromium can
  more()
    .keyboard?.lock?.(['Escape', 'KeyW', 'KeyT', 'KeyN'])
    .catch(() => {})
  // The original's picture is wide, so a phone lies on its side where the browser can turn it
  const { orientation } = screen as { orientation?: { lock?(to: string): Promise<void> } }
  orientation?.lock?.('landscape').catch(() => {})
}

/** The key for it, until the player chooses another. A browser looks for words with Ctrl or Command. */
let asks = ({ key, ctrlKey, altKey, metaKey }: KeyPress) =>
  key.toLowerCase() === 'f' && !(ctrlKey || altKey || metaKey)
/** The player wants the full screen with this key, or no longer. */
export const asksForFull = (event: KeyPress): boolean => asks(event)
export function setFullKey(isKey: typeof asks): void {
  asks = isKey
}

/** In or out. Where the browser cannot do it, the button says how to get there. */
export function toggleFull(): void {
  if (canFill()) void setFull(!document.fullscreenElement)
  else explains = !explains
}

export function hideAdvice(): void {
  explains = false
}

/** The page may fill the screen without being asked: not twice in a visit, or a player who has left it is back in it. */
export function mayFill(): boolean {
  if (!canFill() || offer() !== 'button') return false
  try {
    return sessionStorage.getItem(PLACE) === null
  } catch {
    // The browser keeps nothing, so nobody knows
    return false
  }
}
function keep() {
  try {
    sessionStorage.setItem(PLACE, 'seen')
  } catch {}
}
