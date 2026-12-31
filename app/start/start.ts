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

    /** The page begins again once the whole program has come another way, or once the page names another one. */
    async function again() {
      // Scripts of others have a whole address
      const own = 'script[type=module][src]:not([src*="//"])'
      const { src } = document.querySelector<HTMLScriptElement>(own)!
      await pause()
      const isThere = !begun && ((await comes(src)) || (await isOther(src)))
      if (begun) return
      if (isThere) return location.reload()
      say(GONE)
      return again()
    }
  }

  /** The host no longer has this program, and the page of the game names a newer one. */
  async function isOther(src: string): Promise<boolean> {
    const page = await textOf(location.href)
    const names = (name: string) => page?.includes(name) ?? false
    // Without it, this is a page of somebody else, such as the login of a hotel
    return names('assets/index-') && !names(new URL(src).pathname.split('/').at(-1)!)
  }

  /** Some hosts give a page in place of a file that they do not have. */
  const comes = async (url: string) => /^(?!\s*<)/.test((await textOf(url)) ?? '<')

  /** All of a file, past the browser's store. Nothing if the host does not have it, or nothing more comes. */
  async function textOf(url: string): Promise<string | undefined> {
    const control = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const wait = () => {
      clearTimeout(timer)
      timer = setTimeout(() => control.abort(), STALLS)
    }
    wait()
    try {
      const { ok, body } = await fetch(url, { cache: 'reload', signal: control.signal })
      if (!ok) return
      const decoder = new TextDecoder()
      let text = ''
      for (const reader = body!.getReader(); ;) {
        const { done, value } = await reader.read()
        if (done) return text
        text += decoder.decode(value, { stream: true })
        wait()
      }
    } catch {
      return
    } finally {
      clearTimeout(timer)
    }
  }
}
