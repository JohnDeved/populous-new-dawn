/** In the box these are not for the game. It may hear that a key comes up, which it saw go down. */
const OWN = 'pointerdown pointerup mousedown mouseup click contextmenu wheel keydown'.split(' ')

const STYLE = `
.box {
  position: fixed; z-index: 10; box-sizing: border-box; pointer-events: none;
  top: max(4px, env(safe-area-inset-top)); right: max(4px, env(safe-area-inset-right));
  width: 32em; max-width: calc(100vw - 8px); padding: 0 0.5em 0.5em;
  background: #191919e6; color: #efefef;
  font: max(11px, 1vmin) / 1.25 ui-monospace, Menlo, Consolas, monospace;
}
.box pre { margin: 0 0 0.5em; font: inherit; white-space: pre-wrap }
.box canvas { display: block; position: static; width: 100%; height: auto }
.box nav { position: sticky; top: 0; margin: 0 -0.5em; padding: 0.5em; background: #191919 }
.box button {
  pointer-events: auto; touch-action: manipulation; font: inherit; color: inherit;
  background: #474747; border: 0; border-radius: 0.3em; padding: 0.6em 0.8em; margin-right: 0.4em;
}
.box textarea { pointer-events: auto; display: block; width: 100%; height: 8em; font: inherit }
.box.less .more { display: none }
.box.scrolls { pointer-events: auto; overflow: auto; max-height: calc(100dvh - 8px) }
@media (max-width: 639px), (max-height: 450px) {
  .box:not(.less) { pointer-events: auto; overflow: auto; max-height: calc(100dvh - 8px) }
}
@media (min-width: 640px) and (min-height: 451px) and (max-height: 700px) {
  .box:not(.less, .scrolls) { width: 60em; columns: 2 }
}`

/**
 * A dark box over the game, with small text. The buttons are at the top, where they are always
 * seen. Only they take clicks, unless the box has to scroll.
 */
export function createBox(): HTMLElement {
  const style = document.createElement('style')
  style.textContent = STYLE
  const box = document.createElement('div')
  box.className = 'box'
  box.append(style, document.createElement('nav'))
  for (const event of OWN) box.addEventListener(event, given => given.stopPropagation())
  return box
}

export function addText(box: HTMLElement, kind = ''): HTMLElement {
  const text = document.createElement('pre')
  text.className = kind
  box.append(text)
  return text
}

export function addButton(box: HTMLElement, name: string, act: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.textContent = name
  button.addEventListener('click', () => {
    // Or a space would press it again
    button.blur()
    act()
  })
  box.querySelector('nav')!.append(button)
  return button
}

/** A button that puts text on the clipboard. Where that is forbidden, the text can be marked. */
export function addCopy(box: HTMLElement, text: () => string): void {
  const button = addButton(box, 'Copy', async () => {
    try {
      await navigator.clipboard.writeText(text())
      button.textContent = 'Copied'
      setTimeout(() => (button.textContent = 'Copy'), 1500)
    } catch {
      const field = document.createElement('textarea')
      field.value = text()
      field.addEventListener('blur', () => field.remove())
      button.parentElement!.append(field)
      field.select()
    }
  })
}
