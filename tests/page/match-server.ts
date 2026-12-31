/** The real match server without a network, for pages. */
import { mock } from 'node:test'
import type { BrowserContext } from 'playwright-core'

/** From now on it answers the lines of each browser window that is given. */
export async function matchServer() {
  const { Place, answers } = await import('../../server/place.ts')
  // Its clock is for tests that turn it
  mock.timers.reset()
  const places = new Map<string, InstanceType<typeof Place>>()
  return (context: BrowserContext) =>
    context.routeWebSocket(/match\.stonehead\.app/, route => {
      const { pathname, searchParams } = new URL(route.url())
      const own = places.get(pathname) ?? new Place()
      places.set(pathname, own)
      const player = own.join('', Object.fromEntries(searchParams))
      const { socket } = player
      const bring = (data: unknown) =>
        route.send(data instanceof Uint8Array ? Buffer.from(data) : (data as string))
      for (const news of socket.got.splice(0))
        bring(news instanceof Uint8Array ? news : JSON.stringify(news))
      socket.heard = bring
      socket.closed = () => void route.close()
      route.onMessage(data => {
        if (typeof data !== 'string') return player.bytes(new Uint8Array(data).buffer)
        const answer = answers.get(data)
        if (answer) route.send(answer)
        else player.say(data)
      })
      route.onClose(() => {
        delete socket.closed
        player.gone()
      })
    })
}
