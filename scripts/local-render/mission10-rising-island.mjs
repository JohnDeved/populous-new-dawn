import { resolve } from 'node:path'
import { bindGame, showAllMissions, settleOpeningMessages } from '../browser-game.mjs'

export default async function mission10Island({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 10', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(
    () => window.testScene.world.flyby.flags & 1 || !window.testScene.world.inputMask
  )
  await settleOpeningMessages(page)
  const framing = await page.evaluate(() => {
    const scene = window.testScene
    scene.world.speed = 0
    scene.focus({ x: -5, z: -73 })
    const gl = scene.renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      viewport: [innerWidth, innerHeight],
      renderer: gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
    }
  })
  await page.screenshot({ path: resolve(output, 'receiver-before.png') })
  const route = await page.evaluate(async () => {
    const { probeMission10Island } = await import('/scripts/probe-mission10-rising-island.mjs')
    const scene = window.testScene,
      observation = probeMission10Island(scene.world)
    scene.focus({ x: -5, z: -73 })
    cancelAnimationFrame(scene.frame)
    scene.animate(performance.now())
    return observation
  })
  await page.screenshot({ path: resolve(output, 'receiver-after.png') })
  return { ...framing, ...route }
}
