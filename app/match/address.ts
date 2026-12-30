/** The address of the page with this room, or without one. `new` makes one. */
export function addressOf(code: string): URL {
  const address = new URL(location.href)
  if (code) address.searchParams.set('match', code)
  else address.searchParams.delete('match')
  return address
}
/** From now on the page leads to the room, also after a reload. */
export const goTo = (code: string): void => history.replaceState(null, '', addressOf(code))
