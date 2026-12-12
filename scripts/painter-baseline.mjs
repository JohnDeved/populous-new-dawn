// Recreate the retained comparison implementation locally, outside shipped assets.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

export const painterBaselineCommit =
  process.env.POPULOUS_PAINTER_BASELINE ?? 'e3c6cdb93228dc9038bc395a5d1ba4e9df006353'
export function preparePainterBaseline(commit = painterBaselineCommit) {
  const root = new URL('../', import.meta.url)
  const source = execFileSync('git', ['show', `${commit}:app/painter.ts`], {
    cwd: root,
    encoding: 'utf8',
  }).replaceAll("from './", "from '../../app/")
  mkdirSync(new URL('.tools/performance/', root), { recursive: true })
  writeFileSync(new URL('.tools/performance/painter-baseline.ts', root), source)
}

export async function installPainterBaseline(
  page,
  moduleUrl = '/.tools/performance/painter-baseline.ts'
) {
  await page.evaluate(async url => {
    const { Painter } = await import(url)
    const s = window.testScene
    const baseline = new Painter(s.view)
    // e3c6cdb called renderer.render directly in scene.ts. The scene's
    // onAfterRender still invokes the selected painter’s own cleanup.
    if (!('render' in baseline))
      baseline.render = (renderer, scene, camera) => renderer.render(scene, camera)
    window.painters = [baseline, s.view.painter]
    window.selectPainter = optimized => {
      s.view.painter = window.painters[Number(optimized)]
      s.view.painter.landFlags = s.world.land.flags
      s.view.painter.cells = s.world.objectCells
      s.view.uniforms.nativePainter.value = s.view.painter.texture
    }
  }, moduleUrl)
}
