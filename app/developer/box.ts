/** Clicks here are not for the game. */
const CLICKS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']

const STYLE = `
.box {
  position: fixed; z-index: 10; box-sizing: border-box; pointer-events: none;
  top: max(4px, env(safe-area-inset-top)); right: max(4px, env(safe-area-inset-right));
  width: 32em; max-width: calc(100vw - 8px); padding: 0.5em;
  background: #191919e6; color: #efefef;
  font: max(11px, 1vmin) / 1.25 ui-monospace, Menlo, Consolas, monospace;
}
.box pre { margin: 0 0 0.5em; font: inherit; white-space: pre-wrap }
.box canvas { display: block; position: static; width: 100%; height: auto }
.box button {
  pointer-events: auto; touch-action: manipulation; font: inherit; color: inherit;
  background: #474747; border: 0; border-radius: 0.3em; padding: 0.6em 0.8em; margin-right: 0.4em;
}
.box textarea { pointer-events: auto; display: block; width: 100%; height: 8em; font: inherit }
.box.less .more { display: none }
.box.scrolls { pointer-events: auto; overflow: auto; max-height: calc(100dvh - 8px) }
@media (max-height: 700px) and (min-width: 640px) {
  .box:not(.less, .scrolls) { width: 60em; columns: 2 }
}
@media (max-height: 420px) and (min-width: 640px) {
  .box:not(.less, .scrolls) { width: 80em; columns: 3; column-gap: 1em; font-size: 10px }
}`

/** A dark box over the game, with small text. Only its buttons take clicks. */
export function createBox(): HTMLElement {
  const style = document.createElement('style')
  style.textContent = STYLE
  const box = document.createElement('div')
  box.className = 'box'
  box.append(style)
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
  for (const click of CLICKS) button.addEventListener(click, event => event.stopPropagation())
  button.addEventListener('click', () => {
    // Or a space would press it again
    button.blur()
    act()
  })
  box.append(button)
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
      box.querySelector('textarea')?.remove()
      box.append(field)
      field.select()
    }
  })
}
