/** Which effects are the smoke of buildings, for 2D-HD. Apart from smoke.ts, because every look loads this. */

/** Kinds: over a full hut, a puff that comes and goes, that of damaged and burnt houses, and dust from broken ground. */
export const [STEADY, PUFF, HEAVY, EARTH] = [0, 1, 2, 3]
/** First pictures of the three in the original. */
const PICTURES = [1329, 1385, 1345]
export const plumeOf = (picture: number): number => PICTURES.indexOf(picture)
/** Texels of a card: of the first two kinds, of the third and of the last. */
export const [LIGHT_CARD, HEAVY_CARD, EARTH_CARD] = [
  [44, 64],
  [64, 84],
  [60, 44],
] as const
/** Kind, age and a chance number in one: `kind` * 65536 + 256 * `age` + `luck`, both 0 to 255. */
export const plumeCode = (kind: number, age: number, luck: number): number =>
  kind * 65536 + (Math.min(Math.max(age * 255, 0), 255) | 0) * 256 + (luck & 255)
