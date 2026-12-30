/** A small file that every version of the page has, and how long its answer may take in milliseconds. */
const [SMALL, LASTS] = ['manifest.webmanifest', 5000]

/** Over once the line works. It asks only once, because somebody waits for what comes next. */
export async function reach(): Promise<void> {
  const { status } = await fetch(`${import.meta.env.BASE_URL}${SMALL}`, {
    method: 'HEAD',
    cache: 'no-store',
    signal: AbortSignal.timeout(LASTS),
  })
  if (status >= 500) throw new Error(`The server says ${status}`)
}

/**
 * Gives a program file that is only needed later: `late(() => import('./page.tsx'))`. A browser remembers
 * one that did not come, and does not ask for it again before the page is loaded anew. So the line has to
 * work first. After an error the next call tries again.
 */
export function late<T>(load: () => Promise<T>, ask = reach): () => Promise<T> {
  let file: Promise<T> | undefined
  return () =>
    (file ??= ask()
      .then(load)
      .catch((error: unknown) => {
        file = undefined
        throw error
      }))
}
