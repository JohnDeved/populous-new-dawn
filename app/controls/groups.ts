/** In which groups the page shows the keys, in this order. What a mod adds stands behind them. */
export const [CAMERA, PEOPLE, BUILDINGS, SPELLS, TEAMS, MARKERS, ALLIES, GAME] = [
  'Keys for the camera',
  'Keys for people',
  'Keys for buildings',
  'Keys for spells',
  'Keys for groups',
  'Keys for markers',
  'Keys for allies',
  'Keys for the game',
] as const
const ORDER: readonly string[] = [CAMERA, PEOPLE, BUILDINGS, SPELLS, TEAMS, MARKERS, ALLIES, GAME]

/** Action of the original: turn the building in hand. */
export const TURN = 123
/** By the numbers of the original. All others are for the game. */
const ROWS: [group: string, actions: number[]][] = [
  // Nearer, farther, the world, north, the Shaman, home, and following somebody
  [CAMERA, [42, 43, 21, 197, 174, 93, 150, 96, 97]],
  // Scatter, guard, end guard, to arms, the last ones again, only nearby, stay selected
  [PEOPLE, [192, 193, 98, 191, 152, 151, 180]],
  [BUILDINGS, [TURN]],
  [TEAMS, Array.from({ length: 18 }, (_, i) => 132 + i)],
  [MARKERS, [30, 31, 32, 33, 34, 35, 36, 37]],
]
export const groupOfRow = (action: number): string =>
  ROWS.find(([, actions]) => actions.includes(action))?.[0] ?? GAME

/** Group by group. Within one they stay as they come. */
export const inGroups = <T extends { group?: string }>(rows: readonly T[]): T[] => {
  const placeOf = ({ group }: T) => {
    const place = ORDER.indexOf(group ?? '')
    return place < 0 ? ORDER.length : place
  }
  return rows.toSorted((a, b) => placeOf(a) - placeOf(b))
}
