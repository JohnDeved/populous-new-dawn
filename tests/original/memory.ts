/** Our memory for the scripts that compare it with the original's, all in one place. */
import { readFileSync } from 'node:fs'
import type { Game } from '../../bridge/game.ts'

const { globals } = JSON.parse(
  readFileSync(new URL('../../engine/names.json', import.meta.url), 'utf8')
) as { globals: Record<string, { name?: string }> }
/** `object_by_id` has another place in ours, see MOVED in engine/wasm.py, and so many entries in the original. */
const TABLE = 'object_by_id'
const [PLACE, SIZE] = [
  Number.parseInt(
    Object.keys(globals).find(at => globals[at]!.name === TABLE)!,
    16
  ),
  4 * 2000,
]

/**
 * All of our memory, with that table where the original has it too. Ours uses nothing there, so the game does not
 * notice.
 */
export function memoryOf({ engine }: Game): Uint8Array {
  const from = engine.address(TABLE)
  engine.bytes.copyWithin(PLACE, from, from + SIZE)
  return engine.bytes
}
