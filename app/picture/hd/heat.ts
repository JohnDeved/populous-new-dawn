/** Hours of the day at which the ground of a desert gets hot and cools down. */
const [WARMS, COOLS] = [
  [7, 10.5],
  [17.5, 20],
] as const

const step = ([from, to]: readonly [number, number], value: number) => {
  const part = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return part * part * (3 - 2 * part)
}

/**
 * How much the air shimmers over the ground, 0 to 1: in deserts on every day, elsewhere only in a blazing sun.
 * `clouds`: how much of the sky they close. `more`: the heat of the weather.
 */
export function warmth(isDesert: boolean, hour: number, clouds = 0, more = 0): number {
  const day = step(WARMS, hour) * (1 - step(COOLS, hour))
  const usual = isDesert ? 1 - clouds : 0
  return Math.min(Math.max(usual, 0) + more * (isDesert ? 0.5 : 0.7), 1) * day
}
