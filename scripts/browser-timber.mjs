import { openGame, settleOpeningMessages } from './browser-game.mjs'
import { launchOptions } from './local-render/harness.mjs'

export function timberBrowserOptions(browserPath) {
  if (browserPath) return launchOptions(browserPath)
  // Keep Playwright's own shell lookup, without its unsafe SwiftShader opt-in.
  return {
    headless: true,
    chromiumSandbox: true,
    ignoreDefaultArgs: true,
    args: ['--remote-debugging-pipe'],
    timeout: 30000,
  }
}

// The first Mission 1 notice can arrive after the input mask clears. Finish
// that public interaction before either fixture freezes the world.
export async function openTimberGame(browser) {
  const { page, errors } = await openGame(browser)
  await settleOpeningMessages(page)
  const entry = await page.evaluate(() => {
    const scene = window.testScene,
      world = scene.world,
      gl = scene.renderer.getContext(),
      debug = gl.getExtension('WEBGL_debug_renderer_info')
    if (
      world.outcome.level !== 1 ||
      world.status !== 'playing' ||
      world.paused ||
      world.inputMask ||
      scene.messageModal ||
      world.messages.slots.some(message => message && message.flags & 0x20002) ||
      gl.isContextLost()
    )
      throw Error('Mission 1 still blocked before timber input on turn ' + world.turn)
    return {
      turn: world.turn,
      renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
    }
  })
  console.log('Mission 1 ready', browser.version(), entry)
  return { page, errors }
}

// Playwright serializes this into the page. A catch-up frame can consume both
// the immediate order and its release before the next browser poll. Keep the
// existing scene and harvest observers, then restore them after the second stop.
export function resumeUntilTimberInterruption(follower) {
  const { world, gameClock } = window.testScene
  const afterTurn = gameClock.afterTurn
  let interruptedAt
  gameClock.afterTurn = () => {
    afterTurn()
    if (interruptedAt === undefined) {
      const brave = world.units.find(unit => unit.id === follower)
      if (!brave?.native?.immediateCommand) return
      interruptedAt = world.turn
    } else {
      if (world.turn < interruptedAt + 4) return
      gameClock.afterTurn = afterTurn
    }
    world.speed = 0
  }
  world.speed = 2
}
