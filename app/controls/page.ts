/** Elements of the page that take keys, clicks and touches themselves. The last one can scroll. */
const TAKERS = 'a, button, input, select, textarea, .box, #windows'

/** The event belongs to one of them, not to the game. */
export const isOnPage = ({ target }: Pick<Event, 'target'>): boolean =>
  target instanceof Element && target.closest(TAKERS) !== null
