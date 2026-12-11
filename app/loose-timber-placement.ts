import { buildingFootprintCells, buildingOutsidePoint } from './building-shapes.ts'
import { endIndexedSearch, nextIndexedSearch, startIndexedSearch } from './indexed-search.ts'
import { random } from './native-math.ts'
import { terrainPointHeight } from './native-terrain.ts'
import rules from './original-rules.json' with { type: 'json' }
import { restingCellCollision } from './person-collision.ts'
import type { NativePoint, World } from './world-types.ts'

type PlacementWorld = Pick<World, 'land' | 'indexedSearch' | 'buildingFootprints' | 'randomState'>
type Position = Pick<NativePoint, 'x' | 'y'>
const tileIndex = (x: number, y: number) => ((y & 65535) >>> 9) * 128 + ((x & 65535) >>> 9)

// 0x4a8660. Open water bypasses the dry-cell mask and walk-bit checks.
function findTimberCell(w: PlacementWorld, source: Position) {
  const { land, indexedSearch } = w
  const id = startIndexedSearch(indexedSearch, 2, 0, 0, 16)
  if (!id) return source
  try {
    for (
      let offset = nextIndexedSearch(indexedSearch, id);
      offset;
      offset = nextIndexedSearch(indexedSearch, id)
    ) {
      const x = (source.x + offset.x * 512) & 0xfe00
      const y = (source.y + offset.y * 512) & 0xfe00
      const index = tileIndex(x, y)
      const category = land.categories[index] & 15
      const kind = rules.terrainCategoryFlags[category]
      if (kind & 0x3c) continue
      const flags = land.flags[index]
      if (
        kind & 1 &&
        (flags & 0x606 || restingCellCollision({ flags, category }, land.walkMasks[0], { x, y }))
      )
        continue
      return { x, y }
    }
    return source
  } finally {
    endIndexedSearch(indexedSearch, id)
  }
}

const neighbors = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const

// 0x4a8ce0. Ordinary live plans and registered buildings store the same
// rotated shape anchor in buildingFootprints. Their outside points coincide.
function adjustForEntrance(w: PlacementWorld, point: Position) {
  for (const [dx, dy] of neighbors) {
    const neighbor = tileIndex(point.x + dx * 512, point.y + dy * 512)
    if (!(w.land.flags[neighbor] & 0x600)) continue
    const slot = w.land.buildingIds[neighbor] & 1023
    // Browser IDs can share the native low ten bits. Resolve the object
    // registered at this tile, including when a later footprint overlaps it.
    let occupant
    for (const pose of w.buildingFootprints.values())
      if ((pose.id & 1023) === slot && buildingFootprintCells(pose).includes(neighbor))
        occupant = pose
    if (!occupant) continue
    const outside = buildingOutsidePoint(occupant)
    if (tileIndex(outside.x, outside.y) === tileIndex(point.x, point.y)) {
      point.x += dx * 200
      point.y += dy * 200
      return
    }
  }
}

// 0x4a6cc0, after class-5/model-11 allocation succeeds. The original advances
// the shared search pool and consumes two world RNG draws even if no site opens.
export function looseTimberPosition(w: PlacementWorld, source: Position): NativePoint {
  const site = findTimberCell(w, source)
  const point = { x: (site.x & 0xfe00) + 256, y: (site.y & 0xfe00) + 256 }
  adjustForEntrance(w, point)
  point.x = (point.x + 32 - (random(w) & 63)) & 65535
  point.y = (point.y + 32 - (random(w) & 63)) & 65535
  return { ...point, h: terrainPointHeight(w.land, point) }
}
