const MISSIONS = 25

/** A row of numbers, one for each mission: `?missions` in the address, and after a mission. */
export function createMissions(play: (mission: number) => void) {
  const row = document.createElement('nav')
  row.style.cssText = 'position: fixed; top: 0; right: 0; background: #000; font: 14px system-ui'
  for (let mission = 1; mission <= MISSIONS; mission++) {
    const button = document.createElement('button')
    button.textContent = String(mission)
    button.addEventListener('click', () => {
      // Or a space would press it again
      button.blur()
      play(mission)
    })
    row.append(button)
  }
  // The game does not hear of clicks here
  for (const name of ['pointerdown', 'pointerup', 'mousedown', 'mouseup']) {
    row.addEventListener(name, event => event.stopPropagation())
  }
  document.body.append(row)
  return { show: (shown: boolean) => void (row.hidden = !shown) }
}
