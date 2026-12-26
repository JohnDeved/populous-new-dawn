import type { Game } from '../../../game/game.ts'

/** A text in the game's memory, with 16 bits per letter. */
export function wordsAt({ rules }: Game, address: number): string {
  let words = ''
  for (let code; (code = rules.data.getUint16(address, true)); address += 2)
    words += String.fromCharCode(code)
  return words
}

/** The memory must have room for the text and the 0 behind it. */
export function writeWords({ rules }: Game, address: number, words: string): void {
  for (let i = 0; i <= words.length; i++)
    rules.data.setUint16(address + 2 * i, words.charCodeAt(i) || 0, true)
}
