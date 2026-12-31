/**
 * A small card at the lower right, for a new version and for files that are not there yet. It is part of the main
 * program and made of nothing but the browser, because it has to show when other files do not come. The player can
 * go on without a look at it. Shift+Tab leads to its buttons, and Esc back to the game. Tab does too, except in the
 * menus before a game, which have it themselves.
 */
import { keepInput } from '../parts/own.ts'
import style from './card.css?inline'

export interface Words {
  title: string
  /** Without it the card is only a small tag, and its title is the button. */
  text?: string
  /** The last one is the usual one. */
  buttons?: readonly (readonly [name: string, act: () => void])[]
  /** Something is on its way. */
  moves?: boolean
  /** Somebody waits, so nothing covers it. */
  over?: boolean
  /** Leaves room for the line of the game below it, or for the star map, which has its planets there. */
  above?: boolean
  top?: boolean
}

/** Milliseconds in which it takes no click, because that was meant for what was there before. */
const NEW = 400

/** Puts it into the page, takes it away or changes it. `isDressed`: the letters of the game are there. */
export type Card = (words: Words | undefined, isDressed: () => boolean) => void

export function createCard(): Card {
  document.head.append(Object.assign(document.createElement('style'), { textContent: style }))
  const card = document.createElement('aside')
  card.id = 'card'
  card.setAttribute('aria-live', 'polite')
  keepInput(card)
  card.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') (document.activeElement as HTMLElement).blur()
  })
  let [now, since]: [Words | undefined, number] = [undefined, 0]
  addEventListener(
    'keydown',
    event => {
      const isOurs = event.shiftKey || now?.above || now?.over
      const button = card.isConnected && card.querySelector('button')
      if (event.key !== 'Tab' || !isOurs || !button || card.contains(document.activeElement)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      button.focus()
    },
    true
  )
  let shown = ''

  return (words, isDressed) => {
    now = words
    const next = words ? JSON.stringify(words) + words.buttons?.map(([name]) => name).join() : ''
    if (next === shown) return
    shown = next
    since = performance.now()
    card.replaceChildren()
    if (!words) return card.remove()
    const { title, text, buttons = [], moves, over, above, top } = words
    const kinds = { tag: !text, moves, over, above, top, plain: !isDressed() }
    card.className = Object.entries(kinds)
      .flatMap(([kind, is]) => (is ? [kind] : []))
      .join(' ')
    if (text) {
      add(card, 'h2', title)
      add(card, 'p', text)
    }
    if (moves) add(card, 'i')
    const row = text && buttons.length ? add(card, 'footer') : card
    buttons.forEach(([name], i) =>
      add(row, 'button', name).addEventListener('click', () => {
        if (performance.now() - since > NEW) now?.buttons?.[i]?.[1]()
      })
    )
    if (!card.isConnected) document.body.append(card)
  }
}

function add(to: HTMLElement, name: string, words = ''): HTMLElement {
  const part = document.createElement(name)
  part.textContent = words
  to.append(part)
  return part
}
