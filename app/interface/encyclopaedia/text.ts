/**
 * Breaks a text of the encyclopaedia into lines and pieces (00425400). Tags stand in the text:
 * `<t>` title, `<b>` bold, `<r>` new line, `<a 13>` link to a topic, `<i 9>` picture. Bold
 * looks like the rest, but a tag begins a new piece, and that changes where a line can end.
 */
import { ENDS, letter, lineHeight, PLAIN, SMALL, widthOf } from '../fonts.ts'
import { HFX } from '../items.ts'
import { pictureOf } from '../pictures.ts'

/** Words in one font, or a picture. The place counts from the top left corner of the text. */
export interface Piece {
  x: number
  y: number
  width: number
  /** Of its line. */
  height: number
  words: string
  font: string
  /** The topic it leads to, counted from 983, or -1. */
  link: number
  /** Number in HFX. */
  picture?: number
}

export interface Page {
  height: number
  pieces: Piece[]
}

/** What the loop knows of a piece before the text is laid out: its part of the text. */
interface Part extends Pick<Piece, 'font' | 'link' | 'picture'> {
  from: number
  to: number
}

const NO_LINK = -1
/** Between two lines. */
const GAP = 4
const TAG = /<([^ >]*) *([^ >]*)[^>]*>/y

/** `pictureAt` gives the number in HFX for the one in the tag. */
export function layOut(text: string, limit: number, pictureAt: (number: number) => number): Page {
  const lines: { height: number; parts: Part[] }[] = []
  let font: string = SMALL
  let link = NO_LINK
  let at = 0
  let line!: (typeof lines)[number]
  let part!: Part
  /** Width of the line and of its last piece, and the last place in that piece to end the line. */
  let [width, own, end] = [0, 0, -1]

  const newLine = (parts: Part[] = []) => {
    line = { height: lineHeight(font), parts }
    lines.push(line)
    width = 0
  }
  const newPart = () => {
    part = { from: at, to: at, font, link }
    line.parts.push(part)
    own = 0
    end = -1
  }

  newLine()
  newPart()
  while (at < text.length) {
    TAG.lastIndex = at
    const tag = TAG.exec(text)
    if (tag) {
      part.to = at = TAG.lastIndex
      const number = Number(tag[2])
      if (tag[1] === 't') font = PLAIN
      else if (tag[1] === '/t') font = SMALL
      else if (tag[1] === 'a') link = number
      else if (tag[1] === '/a') link = NO_LINK
      else if (tag[1] === 'r') newLine()
      else if (tag[1] === 'i') {
        const picture = pictureAt(number)
        const size = pictureOf(HFX, picture)
        width += size.width
        if (width > limit) {
          // Its own width is forgotten
          newLine()
          newPart()
        }
        part.picture = picture
        line.height = Math.max(line.height, size.height)
      } else if (tag[1] !== 'b' && tag[1] !== '/b') continue
      newPart()
      continue
    }
    const size = letter(font, text, at)
    own += size.width
    width += size.width
    part.to = ++at
    if (ENDS.includes(text[at - 1]!)) end = at
    if (width > limit && end !== at) {
      if (end < 0 && own !== width) {
        // The whole piece goes to the next line
        line.parts.pop()
        newLine([part])
        width = own
      } else {
        at = part.to = end < 0 ? at - 1 : end
        newLine()
        newPart()
        continue
      }
    }
    line.height = Math.max(line.height, size.height)
  }

  const pieces: Piece[] = []
  let y = 0
  for (const { height, parts } of lines) {
    let x = 0
    for (const { from, to, ...look } of parts) {
      const words = text.slice(from, to).replace(/<[^>]*>/g, '')
      const wide =
        look.picture === undefined ? widthOf(look.font, words) : pictureOf(HFX, look.picture).width
      if (words.trim() || look.picture !== undefined)
        pieces.push({ ...look, x, y, width: wide, height, words })
      x += wide
    }
    y += height + GAP
  }
  return { height: y - GAP, pieces }
}
