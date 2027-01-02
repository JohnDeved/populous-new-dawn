/**
 * Recommends a Chromium browser to who plays in another one. And who has one that runs the game in a slow mode reads how
 * to leave that. Once, over the main menu.
 */
import { late } from '../../late.ts'
import type { Complain, Windows } from '../../parts.ts'
import { isInterpreted, isSlow } from './slow.ts'

/** Where the browser keeps that he has read it. */
const [PLACE, PLACE_SLOW] = ['browser note', 'slow browser note']
/** Milliseconds that the start of the game waits for the window at most. */
const LASTS = 5000

export interface Browser {
  name: string
  /** Another browser would help. */
  free: boolean
  /** It runs the page without its compiler, see slow.ts. */
  slow?: boolean
}

/** Nothing for Chromium, which is Chrome, Edge, Opera, Brave, Samsung and more. `points`: how many fingers it knows. */
export function browserOf(agent: string, points = 0): Browser | undefined {
  if (/Chrom(e|ium)\//.test(agent)) return undefined
  // On these every browser is Safari inside, whatever its name. An iPad says that it is a Mac
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && points > 1))
    return { name: 'Safari', free: false }
  const name = /Firefox\//.test(agent)
    ? 'Firefox'
    : /Safari\//.test(agent)
      ? 'Safari'
      : 'this browser'
  return { name, free: true }
}

/**
 * Loads the window. The result puts it into the page, and is for when the letters and pictures of the game are
 * there. Nothing may tick until that is over, or who hurries is in a game before the window has come. `forced`:
 * always, for trying it, with `slow` as if the browser were that.
 */
export function tellBrowser(
  windows: Windows,
  forced: string | null,
  complain: Complain
): (() => Promise<void>) | undefined {
  const { userAgent, maxTouchPoints } = navigator
  const isForced = forced !== null
  const other = browserOf(userAgent, maxTouchPoints)
  const slow = forced === 'slow' || (!other && !isForced && !wasTold(PLACE_SLOW) && isSlow())
  const name = /Edg\w*\//.test(userAgent) ? 'Edge' : 'this browser'
  const browser = slow || isForced ? { ...(other ?? { name, free: true }), slow } : other
  const place = slow ? PLACE_SLOW : PLACE
  if (!browser || (!isForced && wasTold(place))) return undefined
  const files = Promise.all([windows.react(), late(() => import('./note.tsx'))()])
  const failed = (error: unknown) => complain(error, 'browser')
  files.catch(failed)
  return () =>
    new Promise<void>(goOn => {
      // The game does not hang on this window. If it comes later, it is there in the next main menu
      setTimeout(goOn, LASTS)
      files.then(([{ createElement }, { Note }]) => {
        // At the start there is much to do, so it is asked once more before anybody reads it
        if (slow && !isForced && !isInterpreted()) return goOn()
        const given = { ...browser, onThere: goOn, onClose }
        const close = windows.add('browser', () => createElement(Note, given), failed)
        function onClose() {
          close()
          try {
            localStorage.setItem(place, 'read')
          } catch {}
        }
      }, goOn)
    })
}

function wasTold(place: string): boolean {
  try {
    return localStorage.getItem(place) !== null
  } catch {
    return false
  }
}
