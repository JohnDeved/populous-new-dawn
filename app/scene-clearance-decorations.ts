import * as THREE from 'three'
import { hfxBaseDraw } from './hfx-base-draw.ts'
import art from './original-hfx-base.json' with { type: 'json' }
import { spriteBucket, spriteCoordinate } from './projection.ts'
import { clearanceDecorations } from './removable-clearance.ts'
import type { GameScene } from './scene.ts'
import { makeClearanceTexture } from './clearance-texture.ts'

const sceneSprites = new WeakMap<GameScene, Map<number, THREE.Sprite>>()

const providers = new WeakMap<GameScene, ReturnType<typeof makeClearanceTexture>>()
export function clearanceProvider(scene: GameScene) {
  let provider = providers.get(scene)
  if (provider) return provider
  provider = makeClearanceTexture()
  providers.set(scene, provider)
  scene.disposeListeners.push(() => {
    // releaseGroup disposes non-cache maps; only the provider owns this one.
    for (const sprite of sceneSprites.get(scene)?.values() ?? []) sprite.material.map = null
    provider.dispose()
    providers.delete(scene)
    sceneSprites.delete(scene)
  })
  return provider
}
export function updateClearanceDecorations(scene: GameScene) {
  const decorations = clearanceDecorations(scene.world)
  let sprites = sceneSprites.get(scene)
  if (!sprites) {
    if (!decorations.length) return
    sceneSprites.set(scene, (sprites = new Map()))
  }
  const visible = new Set<number>()
  for (const prop of decorations) {
    if (prop.status === 'retired') continue
    const frame = art.frames.find(frame => frame.model === prop.model)
    if (!frame) continue
    const heightAtFoot = scene.y(prop)
    const view = scene.view.config
    const flags = view.scaledSprites ? 0x100 : 0
    const bucket = spriteBucket(scene.view.project(prop, heightAtFoot).z, -300)
    const size = (n: number) => (flags ? spriteCoordinate(n, bucket, flags, view) : n)
    const draw = hfxBaseDraw(art, prop.model, size(frame.w), size(frame.h))
    if (!draw) continue
    visible.add(prop.id)
    let sprite = sprites.get(prop.id)
    if (!sprite) {
      const map = clearanceProvider(scene).texture
      sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map,
          color: 0xffffff,
          alphaTest: 0.5,
          depthWrite: true,
          depthTest: true,
          toneMapped: false,
        })
      )
      sprite.raycast = () => {}
      sprite.name = 'clearance-hfx-' + prop.model
      sprite.userData.atlasTransform = new THREE.Vector4()
      sprites.set(prop.id, sprite)
      scene.ground.add(sprite)
    }
    scene.locate(sprite, prop, heightAtFoot)
    sprite.scale.set(draw.size[0], draw.size[1], 1)
    sprite.center.set(draw.center[0], draw.center[1])
    sprite.userData.atlasTransform.set(...draw.atlasTransform)
  }
  for (const [id, sprite] of sprites) {
    if (visible.has(id)) continue
    scene.ground.remove(sprite)
    sprite.material.map = null
    scene.releaseGroup(sprite)
    sprites.delete(id)
  }
}
