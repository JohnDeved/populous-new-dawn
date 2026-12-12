import hud from './original-hud.json' with { type: 'json' }
import { panelFrame, type PanelDraw } from './training-panel.ts'
import { swampCapacity } from './swamp.ts'

// 00504bc0 kind 12. Solid marks count victims, faded marks count remaining uses.
// Spacing comes from HFX75 even though the submitted silhouette is HFX81.
export function swampPanel(kills: number) {
  const { 75: icon, 52: tail } = hud.rects
  const columns = swampCapacity / 2,
    rowWidth = columns * (icon.w + 1) + 4,
    rowHeight = icon.h + 5,
    width = (rowWidth + 7) & ~7,
    left = Math.trunc((width - rowWidth) / 2),
    events: PanelDraw[] = []
  for (let row = 0; row < 2; row++) {
    const y = row * rowHeight
    panelFrame(events, left, y, rowWidth, rowHeight)
    for (let column = 0; column < columns; column++) {
      const x = left + 1 + column * (icon.w + 1)
      if (row * columns + column < kills) {
        events.push(['sprite', 81, x + 1, y + 2, 172, false], ['sprite', 81, x, y + 1, -1, false])
      } else events.push(['sprite', 81, x, y + 1, 172, true])
    }
  }
  events.push(['sprite', 52, left + Math.trunc((rowWidth - tail.w) / 2), 2 * rowHeight, -1, false])
  // Like worship panels, the reported height omits the second row. Keep the whole tail.
  return { width, height: 2 * rowHeight + tail.h, events }
}
