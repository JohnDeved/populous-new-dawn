/**
 * Which letter the player's keyboard has at a place. The camera goes by places, and the key file of version 1.5 by
 * letters, as Windows does: on a French keyboard Z lies where the American one has W. Only Chromium tells it. Without
 * that each letter is where the American keyboard has it.
 */
interface Keyboard {
  getLayoutMap?(): Promise<Iterable<[place: string, letter: string]>>
}
let letters = new Map<string, string>()
const tellers = new Set<() => void>()
/** It comes a moment after the page, and keys by letters are somewhere else then. */
export const onLayout = (tell: () => void): void => void tellers.add(tell)
export function learnLayout(given: Iterable<[place: string, letter: string]>): void {
  letters = new Map([...given].filter(([, letter]) => /^[a-z]$/.test(letter)))
  for (const tell of tellers) tell()
}
const { keyboard } = globalThis.navigator as unknown as { keyboard?: Keyboard }
// A page in a frame may not ask
keyboard?.getLayoutMap?.().then(learnLayout, () => {})

/** 'Z' for KeyW on a French keyboard. Nothing for a place without a letter. */
export const letterAt = (place: string): string | undefined =>
  letters.size ? letters.get(place)?.toUpperCase() : /^Key(.)$/.exec(place)?.[1]
/** Whether this letter has a key on the keyboard. False: nobody knows. */
export const hasLetter = (letter: string): boolean => [...letters.values()].includes(letter)
/** The same the other way around. */
export const placeOfLetter = (letter: string): string =>
  [...letters].find(([, one]) => one === letter.toLowerCase())?.[0] ?? `Key${letter.toUpperCase()}`
