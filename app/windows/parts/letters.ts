/**
 * The letters of the game as pictures, for a browser that does not use the fonts of a page: a setting, or an add-on
 * that guards the player. Each piece of text in one of our fonts gets its letters behind it, as wide and as high as
 * those of the font, so lines break at the same places. Nothing of this runs where the font works, see art.ts.
 *
 * React keeps its own pieces of text. They stay where they are, but empty, and when it writes into one of them, or the
 * page makes a new one, the letters are made anew before anybody sees it.
 */
import type { Drawn } from '../../parts.ts'
import { FIRST, sheetOf, TINTS } from './font.ts'
import { FIELD_STYLE, findFields } from './letters-fields.ts'
import { LETTER, LETTERS, OTHERS, WHOLE, WORD, WORDS } from './letters-names.ts'

/** Pixels of a letter in its `font-size`, and letters in a row of a sheet. */
const [EM, ROW] = [16, 16]
/** In this nothing is for the eyes, or the browser draws it itself. */
const LEFT_OUT = 'script, style, title, textarea, select, svg'

interface Face {
  /** Of its classes and variables. */
  key: string
  widths: number[]
  /** From the line on which letters stand up to the top, and down to the lowest. In `font-size`s, as all here. */
  up: number
  down: number
  rules: HTMLStyleElement
  /** Its sheets. */
  files: string[]
}
const faces = new Map<string, Face>()
let watcher: MutationObserver | undefined

/** A height of a font, as browsers round it. */
const whole = (height: number) => `round(${height.toFixed(4)}em, 1px)`
/** A space is less than ours by this, or a line that just fits would break for a rounding. */
const SPARE = 0.01
/** Variable with the fonts that a style wants. */
const WANTED = '--game-fonts'
const em = (pixels: number) => `${+(pixels / EM).toFixed(5)}em`
const variable = (key: string, palette: string) => `--letters-${key}-${palette}`

/**
 * These fonts are not used, so their letters are drawn from now on. New ones take the place of those of before. If not
 * even pictures come, the browser keeps its own letters, or nobody could read anything.
 */
export async function drawLetters(
  all: Record<string, { height: number; letters: Drawn[] }>
): Promise<void> {
  const fresh = Object.entries(all).map(([name, font]) => ({
    name,
    ...font,
    ...sheetsOf(name, font.letters),
  }))
  try {
    const first = new Image()
    first.src = fresh[0]!.files[0]!
    await first.decode()
  } catch (error) {
    return console.error('The letters cannot be drawn:', error)
  }
  for (const { name, height, letters, key, wide, high, files } of fresh) {
    const before = faces.get(name)
    const size = `${em(ROW * wide)} ${em(Math.ceil(letters.length / ROW) * high)}`
    const rules = before?.rules ?? document.head.appendChild(document.createElement('style'))
    const sheets = TINTS.map(([palette], i) => `${variable(key, palette)}: url("${files[i]}");`)
    rules.textContent = [
      `:root { ${sheets.join(' ')} --${key}: var(${variable(key, 'plain')}) }`,
      `.${key} ${LETTER}::before { background-image: var(--${key}); background-size: ${size}; top: calc(var(--down) - ${em(height)}) }`,
      ...letters.map((letter, i) => {
        const at = `${em(-(i % ROW) * wide)} ${em(-Math.floor(i / ROW) * high)}`
        const own = `.${key} .l${FIRST + i}`
        return `${own} { width: ${em(letter.width)} } ${own}::before { width: ${em(letter.width)}; height: ${em(letter.height)}; background-position: ${at} }`
      }),
    ].join('\n')
    for (const file of before?.files ?? []) URL.revokeObjectURL(file)
    const widths = letters.map(({ width }) => width / EM)
    const down = Math.max(...letters.map(letter => letter.height)) - height
    faces.set(name, { key, widths, up: height / EM, down: down / EM, rules, files })
  }
  if (!watcher) watch()
  tint()
  draw(placesIn(document.body))
  findFields(document.body, lineOf)
}
/** A picture with all letters for each palette, in fields of this size. */
function sheetsOf(name: string, letters: Drawn[]) {
  const [wide, high] = (['width', 'height'] as const).map(
    side => Math.max(...letters.map(letter => letter[side])) + 1
  ) as [number, number]
  const files = TINTS.map((_, i) => {
    const sheet = sheetOf(letters, i, ROW, wide, high)
    return URL.createObjectURL(new Blob([sheet], { type: 'image/svg+xml' }))
  })
  return { key: name.toLowerCase().replaceAll(' ', '-'), wide, high, files }
}

function watch() {
  document.head.append(
    Object.assign(document.createElement('style'), {
      textContent: `
${LETTER} { display: inline-block; position: relative; height: 0 }
${LETTER}::before { content: ''; position: absolute; left: 0; background-repeat: no-repeat }
${WORD} { white-space: nowrap }
${WORD}.breaks { display: inline-block; max-width: 100%; white-space: normal }
${WORD}.long { white-space: normal }
/* They would be larger than those of the small font, as in match.css */
.populous-small ${OTHERS} { font-size: 65% }
${WORDS} { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
${FIELD_STYLE}`,
    })
  )
  watcher = new MutationObserver(all => {
    const places = new Set<Element>()
    for (const { type, target, addedNodes } of all) {
      if (target === document.head) tint()
      // Another class can bring another of our fonts, such as the lit one under the pointer
      if (type === 'attributes') {
        for (const place of placesIn(target as Element)) places.add(place)
        continue
      }
      // All that we write ourselves is taken out below. So React has written this
      if (target instanceof Text) {
        said.delete(target)
        if (target.parentElement) places.add(target.parentElement)
      } else if (target instanceof Element) places.add(target)
      for (const node of addedNodes)
        if (node instanceof Element) {
          for (const place of placesIn(node)) places.add(place)
          findFields(node, lineOf)
        }
    }
    draw(places)
  })
  const wanted = { childList: true, subtree: true, characterData: true, attributeFilter: ['class'] }
  watcher.observe(document.body, wanted)
  watcher.observe(document.head, { childList: true })
}

/**
 * The colours of the letters are palettes of the font. Each rule that chooses one chooses a sheet too. And each rule with
 * one of our fonts says so in a variable, which no add-on with a font of its own knows.
 */
const tinted = new WeakSet<CSSRule>()
function tint() {
  const visit = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (tinted.has(rule)) continue
      tinted.add(rule)
      const { style, cssRules } = rule as CSSStyleRule
      const [, fonts] =
        /font(?:-family)?:[^;]*?(['"]?Populous[^;!]*)/.exec(style?.cssText ?? '') ?? []
      if (fonts) style.setProperty(WANTED, fonts)
      const chosen = style?.getPropertyValue('font-palette').replace('--', '')
      for (const { key } of chosen ? faces.values() : []) {
        const sheet = variable(key, chosen === 'normal' ? 'plain' : `${chosen}`)
        style.setProperty(`--${key}`, chosen === 'inherit' ? 'inherit' : `var(${sheet})`)
      }
      if (cssRules?.length) visit(cssRules)
    }
  }
  for (const sheet of document.styleSheets)
    try {
      visit(sheet.cssRules)
    } catch {
      // One of another host, by an add-on. Nobody may read it, and none of ours is in there
    }
}

/** All elements in here with text in them. */
function placesIn(node: Element): Set<Element> {
  const places = new Set<Element>()
  const all = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  while (all.nextNode()) places.add(all.currentNode.parentElement!)
  return places
}

const namesIn = (fonts: string) =>
  fonts.split(',').map(name => name.trim().replace(/^["']|["']$/g, ''))
/** Which of ours is wanted here, and what the browser takes instead. Firefox puts its own before one that it refuses. */
function faceOf(style: CSSStyleDeclaration): { face: Face; rest: string } | undefined {
  const names = namesIn(style.fontFamily)
  const ours = [...names, ...namesIn(style.getPropertyValue(WANTED))].find(name => faces.has(name))
  const rest = names.filter(name => name !== ours).join(', ')
  return ours === undefined ? undefined : { face: faces.get(ours)!, rest: rest || 'serif' }
}
function lineOf(style: CSSStyleDeclaration): number | undefined {
  const { face } = faceOf(style) ?? {}
  const size = parseFloat(style.fontSize)
  return face && Math.round(face.up * size) + Math.round(face.down * size)
}

/** What stands in an empty piece of text of React. */
const said = new WeakMap<Text, string>()
/** Pieces of text side by side are one for the browser, in a row of other things too. So they get letters together. */
interface Run {
  texts: Text[]
  letters: HTMLElement | undefined
}
function runsIn(place: Element): Run[] {
  const runs: Run[] = []
  let now: Run | undefined
  for (const node of Array.from(place.childNodes)) {
    if (node instanceof Text) {
      if (!now) runs.push((now = { texts: [], letters: undefined }))
      now.texts.push(node)
    } else if (!(node instanceof HTMLElement) || node.localName !== LETTERS) now = undefined
    // Its text has gone, or is one with that of another
    else if (!now || now.letters) node.remove()
    else now.letters = node
  }
  return runs
}

function draw(places: ReadonlySet<Element>) {
  const wanted = [...places].flatMap(place => {
    if (!place.isConnected || place.closest(`${LETTERS}, ${LEFT_OUT}`)) return []
    const runs = runsIn(place)
    if (!runs.length) return []
    const style = getComputedStyle(place)
    const { fontSize, overflowWrap, display } = style
    const found = faceOf(style)
    if (!found) return []
    // Where it breaks words, one that does not fit at all breaks at each letter
    const fits = overflowWrap === 'normal' ? Infinity : widthAround(place) / parseFloat(fontSize)
    const isRow = /flex|grid/.test(display)
    return runs.map(run => ({ ...run, ...found, fits, isRow }))
  })
  for (const { texts, letters, face, rest, fits, isRow } of wanted) {
    for (const text of texts) if (text.data) said.set(text, text.data)
    const words = texts.map(text => said.get(text) ?? '').join('')
    // In a row of things space alone is none
    if (!words || (isRow && !words.trim())) {
      letters?.remove()
      continue
    }
    const key = `${face.key} ${fits < Infinity ? Math.round(fits) : ''} ${words}`
    const own = letters ?? document.createElement(LETTERS)
    if (own.dataset.key !== key) {
      const { space, above, below } = measured(rest)
      own.className = face.key
      own.dataset.key = key
      // The line lies where the font of the browser has it, and the heights of a font are whole pixels. A space is as
      // wide as ours
      const ours = `${whole(face.up)} - ${whole(face.down)}`
      const theirs = `${whole(above)} - ${whole(below)}`
      own.style.setProperty('--down', `calc((${ours} - (${theirs})) / 2)`)
      own.style.wordSpacing = `${(face.widths[0]! - space - SPARE).toFixed(4)}em`
      own.replaceChildren(...lettersOf(words, face, fits))
    }
    if (own.previousSibling !== texts.at(-1)) texts.at(-1)!.after(own)
    for (const text of texts) if (text.data) text.data = ''
  }
  // All of this was ours
  watcher?.takeRecords()
}
/** Of what the lines of this element lie in. */
function widthAround(place: Element): number {
  let at: Element | null = place
  while (at && (at.localName === WHOLE || getComputedStyle(at).display === 'inline'))
    at = at.parentElement
  return at?.clientWidth || Infinity
}

/** A line can end in spaces, at a mark that nobody sees, and behind a hyphen. */
const MAY_END = '\u200b'
/** Words, and what lies between them. */
export const partsOf = (words: string): string[] =>
  words
    .replaceAll(/-(?=[^\s-])/g, `-${MAY_END}`)
    .split(/([^\S\xa0]+|\u200b)/)
    .filter(Boolean)
function lettersOf(words: string, face: Face, fits: number): (Node | string)[] {
  const hidden = document.createElement(WORDS)
  hidden.textContent = words
  const parts = partsOf(words)
  return [
    hidden,
    ...parts.map(part => {
      if (part === MAY_END) return document.createElement('wbr')
      if (!part.trim()) return part
      const word = document.createElement(WORD)
      let width = 0
      let others = ''
      const put = () => {
        // What the game has no letter for the browser draws, as it does beside the font
        if (others)
          word.append(Object.assign(document.createElement(OTHERS), { textContent: others }))
        others = ''
      }
      for (const letter of part) {
        const code = letter.codePointAt(0)!
        const own = face.widths[code - FIRST]
        width += own ?? 0.5
        if (!own) others += letter
        else {
          put()
          word.append(Object.assign(document.createElement(LETTER), { className: `l${code}` }))
        }
      }
      put()
      if (fits < Infinity) word.className = width > fits ? 'long' : 'breaks'
      word.ariaHidden = 'true'
      return word
    }),
  ]
}

/** Of the font that the browser takes instead: a space, and its heights above the line and below. */
const known = new Map<string, { space: number; above: number; below: number }>()
function measured(font: string) {
  const before = known.get(font)
  if (before) return before
  const context = document.createElement('canvas').getContext('2d')!
  context.font = `100px ${font}`
  const { width, fontBoundingBoxAscent, fontBoundingBoxDescent } = context.measureText(' ')
  const now = {
    space: width / 100,
    above: fontBoundingBoxAscent / 100,
    below: fontBoundingBoxDescent / 100,
  }
  known.set(font, now)
  return now
}
