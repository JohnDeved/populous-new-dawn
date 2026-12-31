/**
 * The keyboard on the glass, for names of saved games and players. Browsers only show it for a field,
 * so there is an unseen one, and what appears in it goes to the game as keys.
 */

/** The key is for the words that a keyboard offers, such as a Japanese one. Safari only says it with the number. */
export const isForWords = ({ isComposing, keyCode }: KeyboardEvent): boolean =>
  isComposing || keyCode === 229

/** Something to delete, because a field that is empty tells nothing of a backspace. */
const FILLED = '.'.repeat(64)

/** A letter, or a key by its name, goes down and comes up. Its place only counts for A to Z and digits. */
function press(key: string) {
  const code =
    key.length > 1
      ? key
      : key === ' '
        ? 'Space'
        : /\d/.test(key)
          ? `Digit${key}`
          : `Key${/[a-z]/i.test(key) ? key.toUpperCase() : 'A'}`
  for (const name of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(name, { code, key }))
}

export class Typing {
  private field: HTMLInputElement | undefined
  private known = FILLED

  /**
   * `touched`: this is the moment of a touch, else the browser may refuse. The player may have put
   * the keyboard away, and only a new focus brings it back.
   */
  show(wanted: boolean, touched = false): void {
    if (wanted === Boolean(this.field)) {
      if (touched) this.field?.blur()
      if (touched) this.field?.focus()
      return
    }
    this.field?.remove()
    this.field = undefined
    if (!wanted) return
    const field = (this.field = document.createElement('input'))
    Object.assign(field, { autocomplete: 'off', autocapitalize: 'off', spellcheck: false })
    field.setAttribute('autocorrect', 'off')
    // Smaller letters would make some browsers zoom in
    field.style.cssText = `position: fixed; inset: 0 auto auto 0; opacity: 0; font-size: 16px;
      pointer-events: none`
    field.addEventListener('input', () => this.hear(field.value))
    field.addEventListener('keydown', event => {
      if (!isForWords(event) && ['Enter', 'Escape'].includes(event.key)) press(event.key)
    })
    document.body.append(field)
    field.value = this.known = FILLED
    field.focus()
  }

  /** Keyboards change whole words at once. */
  private hear(value: string): void {
    const { known } = this
    let same = 0
    while (same < known.length && known[same] === value[same]) same++
    for (let i = same; i < known.length; i++) press('Backspace')
    for (const letter of value.slice(same)) press(letter)
    this.known = value
  }
}
