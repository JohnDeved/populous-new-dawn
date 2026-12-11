import { endIndexedSearch, nextIndexedSearch, startIndexedSearch } from './indexed-search.ts'

// Presentation-only versions follow each live flag array, never the save format.
const visibilityRevisions = new WeakMap<Uint32Array, number>()

export const terrainVisibilityRevision = (flags: Uint32Array) => visibilityRevisions.get(flags) ?? 0

function markVisibilityChanged(flags: Uint32Array) {
  visibilityRevisions.set(flags, terrainVisibilityRevision(flags) + 1)
}

export function revealAllExploredLand(flags: Uint32Array) {
  let changed = false
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] & 8) continue
    flags[i] |= 8
    changed = true
  }
  if (changed) markVisibilityChanged(flags)
}

// 0x450610 mode 2 (motion) and the flag-write part of 0x44ff80's mode-3
// startup visits. Native scenery registration and textures are separate.
export function revealExploredLand(
  flags: Uint32Array,
  search: Uint8Array,
  cell: number,
  radius: 5 | 7 = 5
) {
  const id = startIndexedSearch(search, 2, 0, 0, radius)
  if (!id) return 0
  let changed = 0
  try {
    let point: ReturnType<typeof nextIndexedSearch>
    while ((point = nextIndexedSearch(search, id))) {
      const x = ((cell & 255) + point.x * 2) & 254,
        y = (((cell >>> 8) & 255) + point.y * 2) & 254,
        index = (y << 6) | (x >>> 1)
      if (flags[index] & 8) continue
      flags[index] |= 8
      changed++
    }
  } finally {
    endIndexedSearch(search, id)
  }
  if (changed) markVisibilityChanged(flags)
  return changed
}
