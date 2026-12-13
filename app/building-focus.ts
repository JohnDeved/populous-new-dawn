import type { GameScene } from './scene.ts'
import { browserPosition, wrappedDistance } from './world-coordinates.ts'
import type { GuardPost } from './guard-posts.ts'

// 0049da00 → 0040abe0. The cursors belong to the scene, like follower
// focus. A released secondary slot can immediately hold a different post.
export function focusBuildingControl(scene: GameScene, kind: 'hut' | 'guardPost') {
  const { world, buildingFocus } = scene
  if (world.inputMask || scene.overviewStage) return

  if (kind === 'guardPost') {
    if (!world.unlockedGuardPost) return
    const { slots, order } = world.secondaryEffects
    const posts = order.map(i => slots[i]).filter((p): p is GuardPost => p?.kind === 'guardPost')
    const previous = posts.findIndex(p => p.serial === buildingFocus.guardPost)
    // Only the initial search skips age zero, even when a later post is closer.
    const post = previous < 0 ? posts.find(p => p.age > 0) : posts[(previous + 1) % posts.length]
    buildingFocus.guardPost = post?.serial
    if (post) scene.focus(browserPosition(post.position), { animate: true })
    return
  }

  if (world.unlockedHut === false) return

  // The active building list excludes class-9 plans. Class-2 huts are
  // eligible during construction and after both upgrades.
  const huts = world.buildings.filter(
    b => b.team === 'blue' && b.kind === 'hut' && b.hp > 0 && !b.preparation
  )
  const previous = huts.findIndex(b => b.id === buildingFocus.hut)
  let target
  if (previous >= 0) target = huts[(previous + 1) % huts.length]
  else {
    const center = browserPosition(scene.cameraPosition)
    let nearest = Infinity
    for (const hut of huts) {
      // 004503f0 truncates in native units before comparing. Keep the first tie.
      const distance = Math.floor(wrappedDistance(center, hut) * 256)
      if (distance < nearest) {
        nearest = distance
        target = hut
      }
    }
  }
  buildingFocus.hut = target?.id
  if (target) {
    scene.focus(target, { animate: true })
    scene.objectPanels.inspectBuilding(target.id, 'explicit')
  }
}
