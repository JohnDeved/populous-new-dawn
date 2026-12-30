/** Recommends a Chromium browser to who plays in another one. Once, over the main menu. */
import { late } from '../../late.ts'
import type { Complain, Windows } from '../../parts.ts'

/** Where the browser keeps that he has read it. */
const PLACE = 'browser note'

export interface Browser {
  name: string
  /** Another browser would help. */
  free: boolean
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
 * always, for trying it.
 */
export function tellBrowser(
  windows: Windows,
  forced: boolean,
  complain: Complain
): (() => Promise<void>) | undefined {
  const browser =
    browserOf(navigator.userAgent, navigator.maxTouchPoints) ??
    (forced ? { name: 'this browser', free: true } : undefined)
  if (!browser || (!forced && wasTold())) return undefined
  const files = Promise.all([windows.react(), late(() => import('./note.tsx'))()])
  // Heard of below
  files.catch(() => {})
  return async () => {
    try {
      const [{ createElement }, { Note }] = await files
      await new Promise<void>((onThere, onError) => {
        const given = { ...browser, onThere, onClose }
        const close = windows.add('browser', () => createElement(Note, given), onError)
        function onClose() {
          close()
          try {
            localStorage.setItem(PLACE, 'read')
          } catch {}
        }
      })
    } catch (error) {
      complain(error, 'browser')
    }
  }
}

function wasTold(): boolean {
  try {
    return localStorage.getItem(PLACE) !== null
  } catch {
    return false
  }
}
