import hud from './original-hud.json' with { type: 'json' }
import { chargeFills } from './hud-charge.ts'

export type OccupantPanelCapacity = 1 | 3 | 4 | 5

export interface OccupantPanelState {
  capacity?: OccupantPanelCapacity
  occupants: { model: number; selected: boolean }[]
  active: boolean
  cost: number
  progress: number
  dismantling: boolean
  warning: boolean
  turn: number
  controlHover?: boolean
  controlPressed?: boolean
}
export type PanelDraw =
  | ['fill', number, number[], number]
  | ['line', number, number[]]
  | ['sprite', number, number, number, number, boolean]
const rects = hud.rects as Record<string, { x: number; y: number; w: number; h: number }>

export function panelFrame(events: PanelDraw[], left: number, top: number, w: number, h: number) {
  events.push(
    ['fill', 154, [left + 1, top + 1, left + w - 1, top + h - 1], 171],
    ['line', 157, [left, top, left, top + h]],
    ['line', 157, [left, top, left + w, top]],
    ['line', 150, [left + w - 1, top, left + w - 1, top + h - 1]],
    ['line', 150, [left, top + h - 1, left + w, top + h - 1]]
  )
}

export function panelControl(
  events: PanelDraw[],
  x: number,
  y: number,
  s: Pick<OccupantPanelState, 'dismantling' | 'turn' | 'controlHover' | 'controlPressed'>
) {
  let sprite = s.controlHover ? 50 : 49
  if (s.dismantling) sprite = s.turn & 2 ? 47 : 46
  events.push(['sprite', sprite, x, y, -1, false])
  if (s.controlHover && s.controlPressed)
    events.push(['sprite', s.dismantling ? 48 : 51, x, y, -1, false])
}

function occupantPanelGeometry(capacity: OccupantPanelCapacity, charged: boolean) {
  const icon = rects[75],
    button = rects[46],
    rowWidth = (icon.w + 1) * capacity + 4,
    contentWidth = rowWidth + button.w + 4,
    width = (contentWidth + 7) & ~7,
    x = Math.trunc((width - contentWidth) / 2),
    y = charged ? 6 : 0
  return { icon, button, rowWidth, contentWidth, width, x, y }
}

export function occupantPanelControlLayout(
  s: Pick<OccupantPanelState, 'capacity' | 'active' | 'cost'>
) {
  const capacity = s.capacity ?? 5,
    { icon, rowWidth, x, y } = occupantPanelGeometry(capacity, s.active && !!s.cost)
  return {
    people: Array.from({ length: capacity }, (_, i) => ({
      x: x + 1 + i * (icon.w + 1),
      y: y + 1,
    })),
    control: { x: x + rowWidth, y },
  }
}

export function occupantPanelControls(capacity: OccupantPanelCapacity, charged: boolean) {
  const layout = occupantPanelControlLayout({ capacity, active: charged, cost: charged ? 1 : 0 })
  return { occupants: layout.people, control: layout.control }
}

// 0x504bc0, kinds 5/7: one row of building occupants, control and tail.
// Panel allocation, input commands and lifetime are separate from its artwork.
export function occupantPanel(s: OccupantPanelState) {
  const capacity = s.capacity ?? 5,
    { icon, button, rowWidth, contentWidth, width, x, y } = occupantPanelGeometry(
      capacity,
      s.active && !!s.cost
    ),
    tail = rects[52],
    rowHeight = icon.h + 5,
    events: PanelDraw[] = []
  if (y) {
    panelFrame(events, x, 0, contentWidth, 6)
    if (!s.warning || s.turn & 4)
      for (const fill of chargeFills(s.progress * 4096, s.cost * 4096, contentWidth - 2))
        events.push(['fill', fill.palette, [x + 1, 1, x + 1 + fill.width, 4], 255])
  }
  panelFrame(events, x, y, rowWidth, rowHeight)
  for (let i = 0; i < capacity; i++) {
    const person = s.occupants[i],
      left = x + 1 + i * (icon.w + 1)
    if (!person) events.push(['sprite', 75, left, y + 1, 172, true])
    else {
      const sprite = 73 + person.model
      events.push(
        ['sprite', sprite, left + 1, y + 2, 172, false],
        ['sprite', sprite, left, y + 1, -1, false]
      )
      if (person.selected)
        events.push(['sprite', 53, left + Math.trunc((icon.w - rects[53].w) / 2), y, -1, false])
    }
  }
  panelFrame(events, x + rowWidth, y, button.w + 4, rowHeight)
  panelControl(events, x + rowWidth + 3, y + 3, s)
  events.push(['sprite', 52, x + Math.trunc((contentWidth - tail.w) / 2), y + rowHeight, -1, false])
  return { width, height: y + rowHeight + tail.h, events }
}

export function drawOccupantPanel(
  canvas: HTMLCanvasElement,
  atlas: HTMLImageElement,
  state: OccupantPanelState
) {
  if (!atlas?.complete || !atlas.naturalWidth) return
  const key = JSON.stringify({
    ...state,
    turn: (state.warning ? state.turn & 4 : 0) | (state.dismantling ? state.turn & 2 : 0),
  })
  if (canvas.dataset.layout === key) return
  const layout = occupantPanel(state)
  paintPanel(canvas, atlas, layout)
  canvas.dataset.layout = key
}

// The atlas contains HFX81 without pre-tinted variants. Derive its
// silhouette once per loaded atlas without reading back the pixels.
const swampMasks = new WeakMap<HTMLImageElement, HTMLCanvasElement>()
function swampMask(atlas: HTMLImageElement) {
  const cached = swampMasks.get(atlas)
  if (cached) return cached
  const { 81: r } = rects,
    { 172: tint } = hud.colors,
    mask = document.createElement('canvas')
  mask.width = r.w
  mask.height = r.h
  const ctx = mask.getContext('2d')!
  ctx.drawImage(atlas, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, r.w, r.h)
  swampMasks.set(atlas, mask)
  return mask
}

export function paintPanel(
  canvas: HTMLCanvasElement,
  atlas: HTMLImageElement,
  layout: { width: number; height: number; events: PanelDraw[] }
) {
  canvas.width = layout.width
  canvas.height = layout.height
  const context = canvas.getContext('2d')!
  context.imageSmoothingEnabled = false
  for (const draw of layout.events) {
    if (draw[0] === 'sprite') {
      const [, id, x, y, tint, faded] = draw
      if (id === 81 && tint === 172) {
        context.globalAlpha = faded ? 85 / 255 : 1
        context.drawImage(swampMask(atlas), x, y)
        context.globalAlpha = 1
        continue
      }
      let key: string | number = id
      if (tint === 130) key = `vehicle-${id}-pressed`
      else if (tint >= 0) key = `panel-${id}-${faded ? 'empty' : 'shadow'}`
      const r = rects[key]
      // Tail uses inverse ghost alpha; disabled raw controls retain their colors.
      context.globalAlpha = 1
      if (id === 52) context.globalAlpha = 170 / 255
      else if (tint < 0 && faded) context.globalAlpha = 85 / 255
      context.drawImage(atlas, r.x, r.y, r.w, r.h, x, y, r.w, r.h)
      context.globalAlpha = 1
    } else {
      const [kind, color, [left, top, right, bottom]] = draw
      context.fillStyle = hud.colors[color]
      if (kind === 'fill') {
        context.globalAlpha = draw[3] / 255
        context.fillRect(left, top, right - left, bottom - top)
        context.globalAlpha = 1
      } else context.fillRect(left, top, Math.max(1, right - left), Math.max(1, bottom - top))
    }
  }
}
