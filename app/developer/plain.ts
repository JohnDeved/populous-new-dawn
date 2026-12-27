import type { Report } from '../parts.ts'

const LOOK = `position: fixed; inset: 0; z-index: 103; overflow: auto; box-sizing: border-box; padding: 5vh 5vw;
  background: #100a04; color: #f0e4c0; font: 17px/1.5 Georgia, serif; touch-action: auto`
const PART = 'display: block; box-sizing: border-box; margin: 6px 0 14px; font: inherit'
/** Nothing of it is for the game. */
const EVENTS = 'keydown keyup pointerdown pointerup mousedown mouseup wheel'.split(' ')

/** The window for a report with nothing but the browser, for when React or the picture does not work. */
export function showPlain(report: Report): () => void {
  const { stopped, complaint, kinds, mods } = report
  const box = document.createElement('div')
  box.style.cssText = LOOK
  for (const event of EVENTS) box.addEventListener(event, one => one.stopPropagation())
  function add<Name extends keyof HTMLElementTagNameMap>(
    name: Name,
    words = '',
    to: HTMLElement = box
  ) {
    const part = document.createElement(name)
    part.textContent = words
    part.style.cssText = PART
    to.append(part)
    return part
  }
  function button(words: string, act: () => void) {
    const made = add('button', words)
    made.style.cssText = `${PART}; display: inline-block; margin-right: 12px; padding: 6px 12px`
    made.addEventListener('click', act)
    return made
  }

  add('b', stopped ? 'The game has stopped' : 'Report a bug')
  if (stopped) add('div', stopped.error)
  const kind = add('select')
  for (const [value, words] of kinds) kind.add(new Option(words, value))
  kind.value = complaint.kind
  const label = add('label', 'Visible right now ')
  const visible = add('input', '', label)
  visible.type = 'checkbox'
  visible.checked = complaint.visible
  visible.style.display = 'inline'
  add('div', 'What is wrong, and what did you do before?')
  const words = add('textarea')
  words.rows = 5
  words.style.width = '100%'
  words.value = complaint.words
  add('small', report.content)
  if (mods) add('small', mods)
  const save = button('Save the report', async () => {
    Object.assign(complaint, {
      kind: kind.value,
      visible: visible.checked,
      words: words.value,
    })
    save.disabled = true
    try {
      said.textContent = `Saved as ${await report.save()}. Please send this file on Discord: `
      const link = add('a', report.address, said)
      link.href = report.address
      link.target = '_blank'
      link.rel = 'noreferrer'
      link.style.color = 'inherit'
    } catch (error) {
      said.textContent = `The report could not be made: ${error}`
      save.disabled = false
    }
  })
  for (const [name, go] of stopped?.ways ?? [['Back', report.close]]) button(name, go)
  const said = add('output')
  document.body.append(box)
  return () => box.remove()
}
