/**
 * The two buttons at the side of a mouse. For the game they are keys, as in version 1.5: the player can put
 * anything on them. Else the browser goes a page back with them, and the game is gone.
 */
import type { KeyPress } from './parts.ts'

const NAMES: Record<number, string> = { 3: 'Mouse4', 4: 'Mouse5' }

/** The key that this button is. */
export function keyOfButton(
  event: Pick<MouseEvent, 'button' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>
): KeyPress | undefined {
  const name = NAMES[event.button]
  const { shiftKey, ctrlKey, altKey, metaKey } = event
  return name ? { code: name, key: name, shiftKey, ctrlKey, altKey, metaKey } : undefined
}
