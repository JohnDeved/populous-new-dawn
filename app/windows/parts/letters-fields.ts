/**
 * Where the player types, in a browser that does not use the fonts of a page, see letters.ts. The field keeps what he
 * types, but nobody sees it: over it lie the letters of the game, with a cursor and a mark of their own.
 */
import { LETTER, WHOLE, WORD, WORDS } from './letters-names.ts'

const FIELDS = ':is(.pop-field, .pop-words, .pop-select)'
/** What lies over a field, and in it the cursor and what is marked. */
export const FIELD = 'game-field'
const [CURSOR, MARK] = ['game-cursor', 'game-mark']
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export const FIELD_STYLE = `
/* What is around a field carries its letters along when a list scrolls */
:has(> ${FIELD}) { position: relative }
${FIELD} { position: absolute; box-sizing: border-box; overflow: hidden; pointer-events: none; border: 0 solid transparent }
${FIELD} > div { display: flex; flex-direction: column; justify-content: center; min-height: 100%; white-space: pre; position: relative }
/* Chrome would break there, whatever white-space says */
${FIELD}:not(.lines) wbr { display: none }
${FIELD}.lines > div { display: block; white-space: pre-wrap; overflow-wrap: anywhere }
${FIELD}.empty { opacity: 0.5 }
${CURSOR} { display: inline-block; width: 0; height: 0; position: relative }
${CURSOR}::before { content: ''; position: absolute; left: 0; bottom: -0.15em; width: max(1px, 0.06em); height: 1em; background: currentColor; animation: game-cursor 1s steps(2, jump-none) infinite }
@keyframes game-cursor { to { opacity: 0 } }
${MARK} { background: rgb(255 200 90 / 0.35) }
${FIELD}.lines ${WHOLE}:not(.long) { display: inline-block; white-space: nowrap }
${WHOLE} ${WORD} { display: inline !important; white-space: inherit !important }
${FIELDS}.game-hidden { color: transparent !important; caret-color: transparent !important }
${FIELDS}.game-hidden:is(input) { font-size: 60% !important }
${FIELDS}.game-hidden::placeholder { color: transparent !important }
${FIELDS}.game-hidden::selection { background: transparent; color: transparent }`

/** `isNew`: in this picture. */
const all = new Map<Field, { over: HTMLElement; was: string; isNew: boolean }>()
/** Height of a line in the font of this style, or nothing if it is none of ours. */
let lineOf: (style: CSSStyleDeclaration) => number | undefined
/** New fields in here get their letters. */
export function findFields(place: Element, line: typeof lineOf): void {
  lineOf = line
  const found = [...(place.matches(FIELDS) ? [place] : []), ...place.querySelectorAll(FIELDS)]
  for (const field of found as Field[]) {
    if (all.has(field)) continue
    if (!all.size) requestAnimationFrame(follow)
    const over = document.createElement(FIELD)
    over.ariaHidden = 'true'
    over.append(document.createElement('div'))
    field.classList.add('game-hidden')
    all.set(field, { over, was: '', isNew: false })
    field.after(over)
    if (!(field instanceof HTMLSelectElement)) hearMouse(field, over)
  }
}

/** Nothing tells of each change: React writes a value, a list scrolls, a window gets wider. */
function follow() {
  for (const [field, one] of all) {
    if (!field.isConnected) {
      one.over.remove()
      all.delete(field)
      continue
    }
    if (one.over.previousSibling !== field) field.after(one.over)
    // React has written its classes anew
    field.classList.add('game-hidden')
    const state = stateOf(field)
    const now = JSON.stringify(state)
    if (now !== one.was) {
      const { scrollTop, scrollLeft } = one.over
      paint(field, one.over, state)
      // Without its letters it is shorter for a moment, and the browser scrolls it back
      queueMicrotask(() => Object.assign(one.over, { scrollTop, scrollLeft }))
    } else if (one.isNew) reach(one.over)
    one.isNew = now !== one.was
    one.was = now
  }
  if (all.size) requestAnimationFrame(follow)
}
function stateOf(field: Field) {
  const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = field
  const place = { x, y, width, height }
  if (field instanceof HTMLSelectElement)
    return { ...place, words: field.selectedOptions[0]?.label ?? '', isEmpty: false }
  const { value, placeholder, selectionStart, selectionEnd } = field
  const hasKeys = document.activeElement === field
  return {
    ...place,
    words: value || placeholder,
    isEmpty: !value,
    ...(hasKeys && { from: value ? selectionStart! : 0, to: value ? selectionEnd! : 0 }),
  }
}
function paint(field: Field, over: HTMLElement, state: ReturnType<typeof stateOf>) {
  const { x, y, width, height, words, isEmpty } = state
  const { from, to } = { from: undefined, to: undefined, ...state } as {
    from?: number
    to?: number
  }
  // As it is when nothing is hidden
  field.classList.remove('game-hidden')
  field.style.height = ''
  const style = getComputedStyle(field)
  Object.assign(over.style, {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    lineHeight: style.lineHeight,
    left: `${x}px`,
    top: `${y}px`,
    width: `${width}px`,
    height: `${height}px`,
    borderWidth: style.borderWidth,
    padding: style.padding,
    textAlign: style.textAlign,
  })
  // One line is as high as its font at least
  const line = lineOf(style)
  if (field instanceof HTMLInputElement && line !== undefined) {
    const sides = [
      style.borderTopWidth,
      style.borderBottomWidth,
      style.paddingTop,
      style.paddingBottom,
    ].reduce((sum, side) => sum + parseFloat(side), 0)
    field.style.height =
      over.style.height = `${Math.max(line, parseFloat(style.lineHeight) || 0) + sides}px`
  }
  field.classList.add('game-hidden')
  over.classList.toggle('lines', field instanceof HTMLTextAreaElement)
  over.classList.toggle('empty', isEmpty)
  const inner = over.firstElementChild as HTMLElement
  const row = document.createElement('span')
  if (from === undefined || to === undefined) row.append(words)
  else row.append(...withCursor(words, from, to))
  inner.replaceChildren(row)
  // Once it has its letters: one that is longer than a line breaks like any other
  queueMicrotask(() => {
    for (const whole of row.querySelectorAll<HTMLElement>(WHOLE))
      whole.classList.toggle('long', whole.offsetWidth > inner.clientWidth)
  })
}
/** A line can end there. */
const isSpace = (one: string) => /[^\S\xa0]/.test(one)
/** So much of the text around this place has to stay on one line, see `partsOf`. Nothing before a space. */
export function wholeAround(text: string, at: number): [from: number, to: number] {
  const canEnd = (i: number) => {
    const [before, behind] = [text[i - 1], text[i]]
    if (before === undefined || behind === undefined) return true
    return isSpace(before) || isSpace(behind) || (before === '-' && behind !== '-')
  }
  let [from, to] = [at, at]
  while (!canEnd(from)) from--
  // Before a word it goes with that word, or the cursor would stay on the line above
  if (at < text.length && !isSpace(text[at]!)) to++
  while (!canEnd(to)) to++
  return [from, to]
}
/** The text with what is marked and the cursor. A word that they cut stays one, or a half of it could go to another line. */
function withCursor(words: string, from: number, to: number): (Node | string)[] {
  const wholes = [from, to].map(place => wholeAround(words, place))
  const cuts = [0, from, to, words.length, ...wholes.flat()].toSorted((a, b) => a - b)
  const row: (Node | string)[] = []
  let whole: HTMLElement | undefined
  let end = 0
  for (const [i, at] of cuts.entries()) {
    if (at === cuts[i - 1]) continue
    if (at >= end) whole = undefined
    // As in `partsOf`: behind a hyphen a line can end
    if (!whole && words[at - 1] === '-') row.push(document.createElement('wbr'))
    const around = wholes.find(([first, last]) => first === at && first < last)
    if (around && !whole) {
      ;[, end] = around
      row.push((whole = document.createElement(WHOLE)))
    }
    const put = (one: Node | string) => (whole ? whole.append(one) : row.push(one))
    if (at === to) put(document.createElement(CURSOR))
    const text = words.slice(
      at,
      cuts.find(next => next > at)
    )
    if (!text || at === words.length) continue
    if (at < from || at >= to) put(text)
    else {
      const mark = document.createElement(MARK)
      mark.append(text)
      put(mark)
    }
  }
  return row
}
/** The cursor stays in sight. A picture later, because by then the letters are there. */
function reach(over: HTMLElement) {
  const cursor = over.querySelector(CURSOR)
  const sides = getComputedStyle(over)
  const [box, around] = [cursor, over].map(one => one?.getBoundingClientRect())
  const inside = (edge: 'Left' | 'Right' | 'Top' | 'Bottom') =>
    parseFloat(sides[`padding${edge}`]) + parseFloat(sides[`border${edge}Width`])
  if (!box) return over.classList.contains('lines') ? undefined : void (over.scrollLeft = 0)
  if (over.classList.contains('lines')) {
    // It has no height, and stands on its line
    const high = parseFloat(sides.lineHeight) || 0
    const above = box.bottom - high - (around!.top + inside('Top'))
    const below = box.bottom + high / 3 - (around!.bottom - inside('Bottom'))
    over.scrollTop += Math.min(above, 0) + Math.max(below, 0)
  } else {
    const before = box.left - (around!.left + inside('Left'))
    const behind = box.left + 1 - (around!.right - inside('Right'))
    over.scrollLeft += Math.min(before, 0) + Math.max(behind, 0)
  }
}

/** From where to where the word goes that has this letter, as a double click takes it. */
export function wordAround(text: string, at: number): [from: number, to: number] {
  for (const { index, 0: word } of text.matchAll(
    /[\p{L}\p{M}\p{N}_]+|\s+|[^\p{L}\p{M}\p{N}_\s]+/gu
  ))
    if (at < index + word.length || index + word.length === text.length)
      return [index, index + word.length]
  return [0, 0]
}
/**
 * A click, a mark by the mouse and the wheel. The browser would count by its own letters, which lie elsewhere. A finger
 * only sets the cursor: for all else the system has its own ways.
 */
function hearMouse(field: HTMLInputElement | HTMLTextAreaElement, over: HTMLElement) {
  let isMouse = true
  /** What stays marked while the other end moves. */
  let held: [from: number, to: number] = [0, 0]
  const mark = (from: number, to: number) => {
    const [first, last] = [Math.min(from, held[0]), Math.max(to, held[1])]
    field.setSelectionRange(first, last, from < held[0] ? 'backward' : 'forward')
  }
  const placeAt = ({ clientX, clientY }: MouseEvent) => spotAt(over, field.value, clientX, clientY)
  const pull = (event: MouseEvent) => {
    const { place } = placeAt(event)
    mark(place, place)
  }
  field.addEventListener('pointerdown', event => {
    isMouse = (event as PointerEvent).pointerType !== 'touch'
  })
  field.addEventListener('mousedown', given => {
    const event = given as MouseEvent
    if (!isMouse || event.button || field.disabled) return
    event.preventDefault()
    field.focus()
    if (!field.value) return
    const { place, letter } = placeAt(event)
    if (event.detail > 2) held = [0, field.value.length]
    // On the second half of a space it is the word behind it
    else if (event.detail === 2)
      held = wordAround(field.value, field.value[letter]?.trim() ? letter : place)
    else if (!event.shiftKey) held = [place, place]
    else {
      const isBack = field.selectionDirection === 'backward'
      const end = (isBack ? field.selectionEnd : field.selectionStart) ?? 0
      held = [end, end]
      return mark(place, place)
    }
    mark(...held)
    addEventListener('mousemove', pull)
    addEventListener('mouseup', () => removeEventListener('mousemove', pull), { once: true })
  })
  field.addEventListener('click', event => {
    if (isMouse || !field.value || field.selectionStart !== field.selectionEnd) return
    const { place } = placeAt(event as MouseEvent)
    field.setSelectionRange(place, place)
  })
  field.addEventListener('wheel', event => {
    const { deltaY, deltaMode } = event as WheelEvent
    over.scrollTop += deltaMode ? 16 * deltaY : deltaY
  })
}
const middle = ({ left, right }: DOMRect) => (left + right) / 2
const halfway = ({ top, bottom }: DOMRect) => (top + bottom) / 2
/** A letter, a space or a line break, and which of the text it is. */
interface Spot {
  box: DOMRect
  at: number
}
/** `middle` and `bottom` of the letters that the browser would have there. */
interface Line {
  middle: number
  bottom: number
  own: Spot[]
}
/** The letter at this point of the screen, and the place before or behind it that is nearer. */
function spotAt(
  over: HTMLElement,
  text: string,
  x: number,
  y: number
): { letter: number; place: number } {
  const spots: Spot[] = []
  let at = 0
  const range = document.createRange()
  const visit = (node: Node) => {
    if (node instanceof Text)
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        spots.push({ box: range.getBoundingClientRect(), at: at++ })
      }
    else if (node instanceof Element && node.localName === LETTER)
      spots.push({ box: node.getBoundingClientRect(), at: at++ })
    else if (!(node instanceof Element) || node.localName !== WORDS)
      for (const child of node.childNodes) visit(child)
  }
  visit(over)
  const row = over.firstElementChild!.firstElementChild!
  const style = getComputedStyle(row)
  // The browser says of each line where letters of its own would be. Ours have the same middle
  const lines: Line[] = []
  for (const box of row.getClientRects())
    // Chrome names a line once for each part of it
    if (halfway(box) > (lines.at(-1)?.bottom ?? -Infinity))
      lines.push({ middle: halfway(box), bottom: box.bottom, own: [] })
  let of = 0
  for (const spot of spots) {
    // A letter has no height, and stands on its line. A space can reach into the next line, but its middle does not
    while (lines[of + 1] && halfway(spot.box) > lines[of]!.bottom) of++
    lines[of]?.own.push(spot)
  }
  const line = parseFloat(style.lineHeight) || 0
  const last = lines.at(-1)
  // Behind a line break at the end is one more, which the browser only makes for the cursor
  if (last?.own.length && text.endsWith('\n'))
    lines.push({ middle: last.middle + line, bottom: last.bottom + line, own: [] })
  // Our letters are higher than a line, and where two lines meet the lower one counts
  const high = Math.max(lineOf(style) ?? 0, line)
  const isEmpty = ({ own }: Line) => own.every(one => text[one.at] === '\n')
  const found = lines.findLast(one => y >= one.middle - (isEmpty(one) ? line : high) / 2)
  const [near] = ((found ?? lines[0])?.own ?? []).toSorted(
    (one, other) => Math.abs(middle(one.box) - x) - Math.abs(middle(other.box) - x)
  )
  if (!near) return { letter: text.length, place: text.length }
  // Nothing of this line comes behind its end
  const isBehind = x > middle(near.box) && text[near.at] !== '\n'
  const place = near.at + Number(isBehind)
  // Never into an emoji, which is two in the text
  const isInside = /^[\ud800-\udbff][\udc00-\udfff]/.test(text.slice(place - 1, place + 1))
  return { letter: near.at, place: place + Number(place > 0 && isInside) }
}
