/**
 * What a new player is asked before the first menu: how the world looks, and whether bugs of the original
 * are repaired. Both stand in the settings too.
 */
import { late } from '../../late.ts'
import type { Art, Windows } from '../../parts.ts'

export interface Choice {
  modern: boolean
  improved: boolean
}

/** Nothing if the window does not come or breaks: then the game begins as it is. Needs the pack `menu`. */
export async function askFirst(
  windows: Windows,
  art: Art,
  onShown: () => void
): Promise<Choice | undefined> {
  const [{ createElement }, { First }, { dressMenu }, menu] = await Promise.all([
    windows.react(),
    late(() => import('./page.tsx'))(),
    late(() => import('./light.ts'))(),
    art.menu(innerWidth, innerHeight),
  ])
  const dress = dressMenu(menu)
  return new Promise(done => {
    const answer = (choice?: Choice) => {
      close()
      done(choice)
    }
    const close = windows.add(
      'first choice',
      () => createElement(First, { dress, wallFor: resize, onShown, onDone: answer }),
      error => {
        console.error(error)
        answer()
      }
    )
  })
  async function resize() {
    return dressMenu(await art.menu(innerWidth, innerHeight)).wall
  }
}
