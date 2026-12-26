import type { Game } from '../../../game/game.ts'

/** A text in the game's memory, with 16 bits per letter. */
export const wordsAt = (game: Game, address: number): string => game.words(address)
