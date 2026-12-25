import type { Game } from '../../../game/game.ts'

/** A text in the game's memory, with 16 bits per letter. */
export function wordsAt({ rules }: Game, address: number): string {
  let words = ''
  for (let code; (code = rules.data.getUint16(address, true)); address += 2)
    words += String.fromCharCode(code)
  return words
}
