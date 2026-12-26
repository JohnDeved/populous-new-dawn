import { type Picture, pictureOf } from './pictures.ts'

/** Fonts of the game screen. Letters are little pictures with their own colours. */
export const [NUMBERS, PLAIN, SMALL, MENU] = ['f00t1-0', 'f00t3-0', 'f00t4-0', 'f00t9-0'] as const

/** The letter of a font. Files begin with the space. */
export const letter = (font: string, text: string, at: number): Picture =>
  pictureOf(font, text.charCodeAt(at) - 32)

/** Width of a line. There are no gaps between letters. */
export function widthOf(font: string, text: string): number {
  let width = 0
  for (let i = 0; i < text.length; i++) width += letter(font, text, i).width
  return width
}

export const lineHeight = (font: string): number => letter(font, 'A', 0).height

/** A line can end behind each of these. */
export const ENDS = ' -,.:;'

/**
 * Lines as the original breaks them (0045ec10). It looks at the width before it takes the next
 * letter, so a line can be almost a letter wider than `limit`. `room` is the size of the
 * original's buffer, which also ends a line: 512 letters in the message box, 128 in tooltips.
 */
export function wrap(font: string, text: string, limit: number, room = 512): string[] {
  const lines: string[] = []
  for (let at = 0; ;) {
    const start = at
    let [width, end] = [0, -1]
    while (width < limit && at < text.length && at - start < room - 1) {
      if (ENDS.includes(text[at]!)) end = at + 1
      width += letter(font, text, at++).width
    }
    if (at === text.length) return [...lines, text.slice(start)]
    if (end >= 0) at = end
    lines.push(text.slice(start, text[end - 1] === ' ' ? end - 1 : at))
    while (text[at] === ' ') at++
  }
}
