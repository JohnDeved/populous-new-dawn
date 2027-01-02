/**
 * The elements of letters.ts: all letters of a piece of text, a word, a letter, those that
 * the game does not have, and the words once more for who cannot
 * see them. They are of our own, so that no style of a window takes them for its own.
 */
export const [LETTERS, WORD, LETTER, OTHERS, WORDS] = [
  'game-letters',
  'game-word',
  'game-letter',
  'game-others',
  'game-words',
] as const
