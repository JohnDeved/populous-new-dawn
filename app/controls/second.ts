/**
 * Each action can have a second key. Everywhere but on the page it is an action of its own, with this behind the name:
 * so it is kept, found and refused like all others. A row of the original's table has its number as its name.
 */
const SECOND = ' (2)'
const ROW = 'row '

export const rowName = (action: number): string => ROW + action
export const secondOf = (name: number | string): string =>
  `${typeof name === 'number' ? rowName(name) : name}${SECOND}`
export const isSecond = (name: string): boolean => name.endsWith(SECOND)
/** The action itself. */
export const firstOf = (name: string): string =>
  isSecond(name) ? name.slice(0, -SECOND.length) : name
/** Number of the action in the original, if it is one of its own. */
export const rowOf = (name: string): number | undefined =>
  name.startsWith(ROW) ? Number(name.slice(ROW.length)) : undefined
