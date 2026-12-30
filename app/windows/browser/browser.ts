/** Tells who plays in a browser that is no Chromium, once and in the main menu, that the game is made for that. */
import { late } from '../../late.ts'
import type { Windows } from '../../parts.ts'

/** Where the browser keeps that he has read it. */
const PLACE = 'browser note'

export interface Browser {
  name: string
  /** Another browser would help. */
  free: boolean
}

/** Nothing for Chromium, which is Chrome, Edge, Opera, Brave, Samsung and more. `points`: how many fingers it knows. */
export function browserOf(agent: string, points = 0): Browser | undefined {
  // On these every browser is Safari inside, whatever its name. An iPad says that it is a Mac
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && points > 1))
    return { name: 'Safari', free: false }
  if (/Chrom(e|ium)\//.test(agent)) return undefined
  const name = /Firefox\//.test(agent)
    ? 'Firefox'
    : /Safari\//.test(agent)
      ? 'Safari'
      : 'this browser'
  return { name, free: true }
}

/** `forced`: always, for trying it. */
export async function tellBrowser(windows: Windows, forced: boolean): Promise<void> {
  const browser =
    browserOf(navigator.userAgent, navigator.maxTouchPoints) ??
    (forced ? { name: 'this browser', free: true } : undefined)
  if (!browser || (!forced && wasTold())) return
  const [{ createElement }, { Note }] = await Promise.all([
    windows.react(),
    late(() => import('./note.tsx'))(),
  ])
  const close = windows.add('browser', () =>
    createElement(Note, {
      ...browser,
      onClose() {
        close()
        try {
          localStorage.setItem(PLACE, 'read')
        } catch {}
      },
    })
  )
}

function wasTold(): boolean {
  try {
    return localStorage.getItem(PLACE) !== null
  } catch {
    // Without a place to keep it he would see it at each visit
    return true
  }
}
