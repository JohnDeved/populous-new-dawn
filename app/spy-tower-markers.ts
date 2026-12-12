import constants from './original-constants.json' with { type: 'json' }
import { tribeForTeam, type World } from './world-types.ts'

export interface SpyTowerCoverage {
  tribe: number
  x: number
  y: number
  radius: number
}

// Unique type-2 MWSEARCH cells, compressed to symmetric inclusive row spans.
// MWSEARCH.DAT SHA-256: 0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0.
// The source rows are contiguous; each base-32 digit gives the half-width
// for the corresponding absolute row offset. Native enumeration order is unused.
const rows = [
  '0',
  '11',
  '222',
  '3332',
  '44432',
  '555543',
  '6666543',
  '77776653',
  '888887654',
  '9999987754',
  'aaaaa998764',
  'bbbbbaa98764',
  'cccccbbaa9864',
  'ddddddccba9875',
  'eeeeeeddcbba875',
  'ffffffeeddcba975',
  'ggggggffeedcca975',
  'hhhhhhgggfeedcb985',
  'iiiiiiihhggfedcba86',
  'jjjjjjjiihhgffedba86',
  'kkkkkkkjjiihhgfedca86',
  'lllllllkkkjjihggfdcb96',
  'mmmmmmmlllkkjiihgfecb96',
  'nnnnnnnmmmllkkjihgfedb96',
  'ooooooonnnmmllkjjihgedb96',
  'ppppppppoonnnmllkjihgfdc97',
  'qqqqqqqqpppoonnmlkkjigfeca7',
  'rrrrrrrrqqqppoonmmlkjihfeca7',
  'ssssssssrrrqqppoonmlkjihgeca7',
  'ttttttttsssrrrqpponnmlkjhgeda7',
  'uuuuuuuutttsssrrqpponmlkjigfda7',
  'vvvvvvvvuuuuttssrrqpoonmljihfdb7',
]

const spyRadius = (height: number) => {
  // 0040b450 reads 005a717c after the shipped balance overrides. Use the Tower's
  // signed native height, not the elevated resident position.
  const base = constants.SPY_DT_RADIUS
  const radius = base + ((height * 32 * base) >> 16)
  return radius ? Math.min(31, radius & 255) : 0
}

function visit({ x, y, radius }: SpyTowerCoverage, apply: (cell: number) => void) {
  const spans = rows[radius]
  for (let dy = -radius; dy <= radius; dy++) {
    const width = Number.parseInt(spans[Math.abs(dy)], 32)
    const base = ((y + dy) & 127) * 128
    for (let dx = -width; dx <= width; dx++) apply(base + ((x + dx) & 127))
  }
}

// The native caller consumes a per-tribe dirty byte after object processing.
// Geometry alone does not set it. Reconcile only the bits owned here.
export function refreshSpyTowerMarkers(w: World) {
  const dirty = w.spyTowerDirtyTribes ?? 0
  if (!(dirty & 15)) return
  delete w.spyTowerDirtyTribes
  const previous = w.spyTowerMarkers ?? []
  const current = previous.filter(marker => !(dirty & (1 << marker.tribe)))
  for (const b of w.buildings) {
    if (b.kind !== 'tower' || b.hp <= 0 || b.progress < 1 || !b.admission?.inside) continue
    const tribe = tribeForTeam(b.team)
    if (tribe < 0 || tribe > 3 || !(dirty & (1 << tribe))) continue
    const person = w.objectCells.objects.get(b.admission.occupants[0])
    if (
      !person ||
      !('class' in person) ||
      person.class !== 1 ||
      !('model' in person) ||
      person.model !== 5 ||
      person.flags2 & 1
    )
      continue
    const radius = spyRadius(Math.round(b.foundation * 45))
    if (!radius) continue
    const x = ((b.anchor?.x ?? Math.round((b.x + 8) * 256)) >>> 9) & 127
    const y = ((b.anchor?.y ?? Math.round((-b.z - 8) * 256)) >>> 9) & 127
    current.push({ tribe, x, y, radius })
  }
  for (let tribe = 0; tribe < 4; tribe++) {
    const bit = 1 << tribe
    if (!(dirty & bit)) continue
    const covered = new Set<number>()
    for (const marker of current)
      if (marker.tribe === tribe) visit(marker, cell => covered.add(cell))
    for (const marker of previous)
      if (marker.tribe === tribe)
        visit(marker, cell => {
          if (!covered.has(cell)) w.land.regions[cell] &= ~bit
        })
    for (const cell of covered) w.land.regions[cell] |= bit
  }
  if (current.length) w.spyTowerMarkers = current
  else delete w.spyTowerMarkers
}
