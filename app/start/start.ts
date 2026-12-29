/**
 * Before the program has come: says so if the browser is too old, and loads the page again if the program does
 * not come, for nobody else can help then. The build puts it into index.html. For browsers since 2017,
 * see vite.config.ts. All times are in milliseconds.
 */
{
  const [HANGS, STALLS, AGAIN] = [17000, 12000, 3000]
  const GONE = 'The connection is gone. The game tries again by itself.'
  const OLD = 'This browser is too old for the game. Please update it.'
  /** The newest things that the game needs, without a polyfill. */
  const isNew =
    'DecompressionStream' in window &&
    'withResolvers' in Promise &&
    'groupBy' in Map &&
    'toSorted' in Array.prototype

  const message = document.getElementById('message')!
  const say = (text: string) => void (message.textContent = text)
  const pause = () => new Promise(done => setTimeout(done, AGAIN))

  if (isNew) watch()
  else {
    Object.assign(window, { tooOld: true })
    document.getElementById('loader')!.hidden = true
    say(OLD)
  }

  function watch() {
    let begun = false
    const late = setTimeout(again, HANGS)
    // From app/too-old.ts. What becomes of other scripts in the page, such as Cloudflare's, does not count:
    // an ad blocker stops them or lets them hang
    addEventListener('program', () => {
      begun = true
      clearTimeout(late)
    })
    // The program runs before this
    addEventListener('DOMContentLoaded', () => {
      clearTimeout(late)
      if (begun) return
      say(GONE)
      void again()
    })

    /** The page begins again once the whole program has come another way. */
    async function again() {
      // Scripts of others have a whole address
      const own = 'script[type=module][src]:not([src*="//"])'
      const { src } = document.querySelector<HTMLScriptElement>(own)!
      await pause()
      const isThere = !begun && (await comes(src))
      if (begun) return
      if (isThere) return location.reload()
      say(GONE)
      return again()
    }
  }

  /** All of a file, past the browser's store. Not if nothing more comes for a while. */
  async function comes(url: string): Promise<boolean> {
    const control = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const wait = () => {
      clearTimeout(timer)
      timer = setTimeout(() => control.abort(), STALLS)
    }
    wait()
    try {
      const { body } = await fetch(url, { cache: 'reload', signal: control.signal })
      for (const reader = body!.getReader(); !(await reader.read()).done;) wait()
      return true
    } catch {
      return false
    } finally {
      clearTimeout(timer)
    }
  }
}
