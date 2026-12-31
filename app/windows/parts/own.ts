/** Over the page these are not for the game. It may hear that a key comes up, which it saw go down. */
const OWN =
  'pointerdown pointerup pointermove mousedown mouseup click contextmenu wheel keydown'.split(' ')

/** For the game the pointer is outside of the page then. */
const leave = () => document.documentElement.dispatchEvent(new PointerEvent('pointerleave'))

/** What the player does in here does not reach the game. */
export function keepInput(place: HTMLElement): void {
  for (const event of OWN) place.addEventListener(event, one => one.stopPropagation())
  place.addEventListener('pointerenter', leave)
}
