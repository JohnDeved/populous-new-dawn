/**
 * What a new player is asked before the first menu: how the world looks, and whether bugs of the original
 * are repaired. Both stand in the settings too.
 */
import type { Windows } from '../../parts.ts'

export interface Choice {
  modern: boolean
  improved: boolean
}

/** Nothing if the window does not come or breaks: then the game begins as it is. */
export async function askFirst(windows: Windows): Promise<Choice | undefined> {
  const [{ createElement }, { First }] = await Promise.all([windows.react(), import('./page.tsx')])
  return new Promise(done => {
    const answer = (choice?: Choice) => {
      close()
      done(choice)
    }
    const close = windows.add(
      'first choice',
      () => createElement(First, { onDone: answer }),
      error => {
        console.error(error)
        answer()
      }
    )
  })
}
