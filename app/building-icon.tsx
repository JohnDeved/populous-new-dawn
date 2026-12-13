import original from './original-building-icons.json'
import guardPost from './original-guard-post.json'
import type { BuildingKind } from './world-types'

// Exact normal-art identities from native descriptors 005cc458 + 66 * slot.
// The pressed atlas keeps these crops. Integer half sizes match 0049d690.
export function BuildingIcon({ kind }: { kind: BuildingKind }) {
  // Prison is a wider model type, not one of the eight admitted HUD entries.
  // Never substitute invented art for an unsupported identity.
  if (!(kind in original.icons)) return null
  const icon = original.icons[kind as keyof typeof original.icons]
  return (
    <i
      aria-hidden="true"
      style={{
        display: 'inline-block',
        width: icon.w,
        height: icon.h,
        flex: 'none',
        pointerEvents: 'none',
        imageRendering: 'pixelated',
        marginLeft: -Math.floor(icon.w / 2),
        marginTop: -Math.floor(icon.h / 2),
        backgroundImage: "var(--building-press, url('/original/building-icons.png'))",
        backgroundRepeat: 'no-repeat',
        backgroundPosition: `-${icon.x}px -${icon.y}px`,
      }}
    />
  )
}

// Ninth panel descriptor icon HFX1036 (scripts/import-guard-post.py).
export function GuardPostIcon() {
  const { width, height } = guardPost.icon
  return (
    <i
      className="guard-post-icon"
      aria-hidden="true"
      style={{
        display: 'inline-block',
        width,
        height,
        flex: 'none',
        pointerEvents: 'none',
        imageRendering: 'pixelated',
        marginLeft: -Math.floor(width / 2),
        marginTop: -Math.floor(height / 2),
        backgroundImage: "var(--building-press, url('/original/guard-post-icon.png'))",
        backgroundRepeat: 'no-repeat',
      }}
    />
  )
}
