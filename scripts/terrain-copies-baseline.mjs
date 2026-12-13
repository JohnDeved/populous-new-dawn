// Retain the real previous selector, not a new approximation of its work.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

export const terrainCopiesBaseline = 'be78f473d1358cb1d437a2c7a6c2fe7bc91484eb'

// The live view uses two historical methods. Loading the entire old class
// also imports the retired HealthBars module.
const memberSlice = (source, start, next) => {
  const end = '\n  }\n'
  const i = source.indexOf(`\n${start}\n`),
    j = i < 0 ? -1 : source.indexOf(`\n${next}\n`, i + 1),
    text = j < 0 ? '' : source.slice(i + 1, j + 1)
  if (
    !text ||
    source.includes(`\n${start}\n`, i + 1) ||
    text.indexOf(end) !== text.length - end.length
  )
    throw new Error(
      `terrain baseline ${terrainCopiesBaseline}: missing or inexact boundaries for "${start.trim()}" before "${next.trim()}"`
    )
  return text
}

export function terrainCopiesSource(source) {
  const methods =
    memberSlice(
      source,
      '  update(',
      '  relative(p: { x: number; z: number }, height: number, unwrapped = false) {'
    ) +
    memberSlice(
      source,
      '  updateTerrainVisibility(object: THREE.Object3D) {',
      '  prepare(scene: THREE.Scene) {'
    )
  return `import * as THREE from 'three'
import { visibleTerrainCells } from '../../app/terrain-visibility.ts'
import { cameraConfig, cameraConfigIndex, cameraMatrix, circularMeshBounds, polygonMeshBounds, type CameraConfig } from '../../app/projection.ts'

export class RenderView {
${methods}}
`
}

export function prepareTerrainCopiesBaseline() {
  const root = new URL('../', import.meta.url)
  const source = execFileSync('git', ['show', `${terrainCopiesBaseline}:app/render-view.ts`], {
    cwd: root,
    encoding: 'utf8',
  })
  mkdirSync(new URL('.tools/performance/', root), { recursive: true })
  writeFileSync(
    new URL('.tools/performance/terrain-baseline.ts', root),
    terrainCopiesSource(source)
  )
}

export async function installTerrainCopiesBaseline(page) {
  await page.evaluate(async () => {
    const { RenderView } = await import('/.tools/performance/terrain-baseline.ts')
    const { terrainTiles } = await import('/app/terrain-visibility.ts')
    const s = window.testScene,
      update = s.view.updateTerrainVisibility,
      viewUpdate = s.view.update
    window.selectViewportBounds = optimized => {
      s.view.update = optimized ? viewUpdate : RenderView.prototype.update
      s.updateView()
    }
    window.selectTerrainCopies = optimized => {
      s.view.updateTerrainVisibility = optimized
        ? update
        : RenderView.prototype.updateTerrainVisibility
      if (!optimized)
        s.scene.traverse(object => {
          if (!object.isInstancedMesh || !object.userData.terrainGrid) return
          const matrix = object.matrixWorld.clone()
          terrainTiles.forEach(([x, z], i) =>
            object.setMatrixAt(i, matrix.makeTranslation(x * 256, 0, z * 256))
          )
          object.count = terrainTiles.length
          object.instanceMatrix.needsUpdate = true
        })
    }
  })
}
