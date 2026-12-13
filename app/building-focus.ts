import type { GameScene } from './scene.ts'
import { browserPosition, wrappedDistance } from './world-coordinates.ts'
import type { GuardPost } from './guard-posts.ts'
import type { BuildingKind, World } from './world-types.ts'

// 0044b130 requests English help in panel order, independent of model number.
export const buildingControls = {
  hut: [768, 'unlockedHut'],
  tower: [769, 'unlockedTower'],
  camp: [770, 'unlockedCamp'],
  temple: [771, 'unlockedTemple'],
  spyHut: [772, 'unlockedSpyHut'],
  firewarriorHut: [773, 'unlockedFirewarriorHut'],
  boatHouse: [774, 'unlockedBoatHouse'],
  balloonHut: [775, 'unlockedBalloonHut'],
  guardPost: [776, 'unlockedGuardPost'],
} as const satisfies Record<
  Exclude<BuildingKind, 'prison'> | 'guardPost',
  readonly [number, keyof World]
>

export type BuildingControl = keyof typeof buildingControls

export function isBuildingControl(kind: string | null | undefined): kind is BuildingControl {
  return !!kind && Object.hasOwn(buildingControls, kind)
}

export function buildingControlEnabled(world: World, kind: BuildingControl) {
  // Mission 22 withholds model 1. A missing knowledge field remains distinct.
  return kind === 'hut' ? world.unlockedHut !== false : !!world[buildingControls[kind][1]]
}

// 0049da00 → 0040abe0. The cursors belong to the scene, like follower
// focus. A released secondary slot can immediately hold a different post.
export function focusBuildingControl(scene: GameScene, kind: BuildingControl) {
  const { world, buildingFocus } = scene
  if (world.inputMask || scene.overviewStage || !buildingControlEnabled(world, kind)) return

  if (kind === 'guardPost') {
    const { slots, order } = world.secondaryEffects
    const posts = order.map(i => slots[i]).filter((p): p is GuardPost => p?.kind === 'guardPost')
    const previous = posts.findIndex(p => p.serial === buildingFocus.guardPost)
    // Only the initial search skips age zero, even when a later post is closer.
    const post = previous < 0 ? posts.find(p => p.age > 0) : posts[(previous + 1) % posts.length]
    buildingFocus.guardPost = post?.serial
    if (post) scene.focus(browserPosition(post.position), { animate: true })
    return
  }

  // The active building list excludes class-9 plans. Class-2 huts are
  // eligible during construction and after both upgrades.
  const matches = world.buildings.filter(
    b => b.team === 'blue' && b.kind === kind && b.hp > 0 && !b.preparation
  )
  const previous = matches.findIndex(b => b.id === buildingFocus[kind])
  let target
  if (previous >= 0) target = matches[(previous + 1) % matches.length]
  else {
    const center = browserPosition(scene.cameraPosition)
    let nearest = Infinity
    for (const building of matches) {
      // 004503f0 truncates in native units before comparing. Keep the first tie.
      const distance = Math.floor(wrappedDistance(center, building) * 256)
      if (distance < nearest) {
        nearest = distance
        target = building
      }
    }
  }
  buildingFocus[kind] = target?.id
  if (target) {
    scene.focus(target, { animate: true })
    scene.objectPanels.inspectBuilding(target.id, 'explicit')
  }
}
