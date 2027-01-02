/**
 * Where the player types, in a browser that does not use the fonts of a page, see letters.ts. The field keeps what he
 * types, but nobody sees it: over it lie the letters of the game, with a cursor and a mark of their own.
 */
import { LETTER, WORDS } from './letters-names.ts'

const FIELDS = ':is(.pop-field, .pop-words, .pop-select)'
/** What lies over a field, and in it the cursor and what is marked. */
export const FIELD = 'game-field'
const [CURSOR, MARK] = ['game-cursor', 'game-mark']
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export const FIELD_STYLE = `
${FIELD} { position: absolute; box-sizing: border-box; overflow: hidden; pointer-events: none; border: 0 solid transparent }
${FIELD} > div { display: flex; flex-direction: column; justify-content: center; min-height: 100%; white-space: pre; position: relative }
${FIELD}.lines > div { display: block; white-space: pre-wrap; overflow-wrap: anywhere }
${FIELD}.empty { opacity: 0.5 }
${CURSOR} { display: inline-block; width: 0; height: 0; position: relative }
${CURSOR}::before { content: ''; position: absolute; left: 0; bottom: -0.15em; width: max(1px, 0.06em); height: 1em; background: currentColor; animation: game-cursor 1s steps(2, jump-none) infinite }
@keyframes game-cursor { to { opacity: 0 } }
${MARK} { background: rgb(255 200 90 / 0.35) }
${FIELDS}.game-hidden { color: transparent !important; caret-color: transparent !important }
${FIELDS}.game-hidden:is(input) { font-size: 60% !important }
${FIELDS}.game-hidden::placeholder { color: transparent !important }
${FIELDS}.game-hidden::selection { background: transparent; color: transparent }`

const all = new Map<Field, { over: HTMLElement; was: string }>()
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
    all.set(field, { over, was: '' })
    field.after(over)
    field.addEventListener('click', event => pointAt(field, over, event as MouseEvent))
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
    if (now === one.was) reach(one.over)
    else paint(field, one.over, state)
    one.was = now
  }
  if (all.size) requestAnimationFrame(follow)
}
function stateOf(field: Field) {
  const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = field
  const place = { x, y, width, height, top: field.scrollTop }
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
  const { x, y, width, height, top, words, isEmpty } = state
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
  else {
    const mark = document.createElement(MARK)
    mark.append(words.slice(from, to))
    const cursor = document.createElement(CURSOR)
    row.append(words.slice(0, from), mark, cursor, words.slice(to))
  }
  inner.replaceChildren(row)
  over.scrollTop = top
}
/** The cursor stays in sight. A picture later, because by then the letters are there. */
function reach(over: HTMLElement) {
  if (over.classList.contains('lines')) return
  const cursor = over.querySelector<HTMLElement>(CURSOR)
  const { paddingLeft, paddingRight } = over.style
  const room = over.clientWidth - parseFloat(paddingLeft || '0') - parseFloat(paddingRight || '0')
  const at = cursor?.offsetLeft ?? 0
  const now = over.scrollLeft
  const wanted = cursor ? Math.min(Math.max(now, at + 1 - room), at) : 0
  if (Math.abs(wanted - now) > 0.5) over.scrollLeft = wanted
}
/** The cursor goes to the letter under the pointer: the browser has counted by letters of its own. */
function pointAt(field: Field, over: HTMLElement, { clientX: x, clientY: y }: MouseEvent) {
  if (field instanceof HTMLSelectElement || !field.value) return
  if (field.selectionStart !== field.selectionEnd) return
  const spots: { box: DOMRect; at: number }[] = []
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
  const high = parseFloat(getComputedStyle(over).lineHeight) / 2 || 10
  // A letter has no height, and stands on its line
  const line = spots.filter(({ box }) => Math.abs(box.bottom - high / 2 - y) <= high)
  const near = (line.length ? line : spots).toSorted(
    (a, b) =>
      Math.abs((a.box.left + a.box.right) / 2 - x) - Math.abs((b.box.left + b.box.right) / 2 - x)
  )[0]
  if (!near) return
  const place = near.at + Number(x > (near.box.left + near.box.right) / 2)
  field.setSelectionRange(place, place)
}
