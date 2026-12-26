import type { Saves } from '../parts.ts'

/**
 * `?saves` in the address, and beside the list of missions: all saved games, the automatic one
 * too. Each can be loaded or kept as a file, and a file can come back.
 */
export function createSaveList(saves: Saves): void {
  const list = document.createElement('nav')
  list.style.cssText =
    'position: fixed; top: 24px; right: 0; background: #000; font: 14px system-ui'
  const button = (text: string, action: () => unknown) => {
    const made = document.createElement('button')
    made.textContent = text
    made.addEventListener('click', async () => {
      // Or a space would press it again
      made.blur()
      await action()
      show()
    })
    return made
  }

  const file = document.createElement('input')
  file.type = 'file'
  file.addEventListener('change', async () => {
    const [chosen] = file.files ?? []
    if (chosen && !(await saves.add(chosen)))
      alert('This is no saved game, it is damaged, or all 8 places are full')
    file.value = ''
    show()
  })

  function show() {
    const rows = saves.list().map(({ slot, name, mission, date }) => {
      const row = document.createElement('div')
      row.style.color = '#fff'
      row.append(
        `${slot}: ${name}, ${mission ? `mission ${mission}` : 'star map'}, ${new Date(date).toLocaleString()} `,
        button('Load', () => saves.load(slot)),
        button('File', () => keep(slot, mission)),
        button('Delete', () => saves.remove(slot))
      )
      return row
    })
    list.replaceChildren(
      button('Open a file', () => file.click()),
      ...rows
    )
  }

  async function keep(slot: number, mission: number) {
    const content = await saves.file(slot)
    if (!content) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(content)
    link.download = `populous-${mission || 'star-map'}.save`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  // The game does not hear of clicks here
  for (const name of ['pointerdown', 'pointerup', 'mousedown', 'mouseup'])
    list.addEventListener(name, event => event.stopPropagation())
  // The game may have saved since
  list.addEventListener('pointerenter', show)
  document.body.append(list)
  void saves.opened.then(show)
}
