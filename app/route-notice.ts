import native from './original-tooltips.json' with { type: 'json' }
import type { World } from './world-types.ts'
import { ROUTE_FAILURE_TEXT } from './world-rules.ts'

// 0044d7f0 modes 4, 10 and 9 share one fixed tooltip. Older route
// requests keep the original English 603 fallback.
export function routeNoticeText(message: number) {
  if (message === 597 || message === 609) return native.strings[message]
  return ROUTE_FAILURE_TEXT
}

// Optional presentation data may come from a current-format checkpoint. Unlike
// native arithmetic, an untrusted packed destination must not wrap into a cell.
export function routeNoticeCell(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 65535
    ? value
    : undefined
}

export function requestFixedNotice(w: World, flags: number, message: number, cell?: number) {
  // 00499f40 modes 4 and 10 use the clicked cell before a packet is
  // submitted. They check existing history without consuming either bit.
  if ((flags === 0x8000 && message === 597) || (flags === 0x8000000 && message === 609)) {
    if (
      w.manaWorld.gameFlags & 2 ||
      w.land.landFlags & 0x6000008 ||
      (w.messages.tutorialHistory ?? 0) & flags
    )
      return
    const serial = (w.routeNotice?.serial ?? 0) + 1
    const point = routeNoticeCell(cell)
    w.routeNotice =
      message === 597
        ? { flags: 0x8000, message, serial, cell: point }
        : { flags: 0x8000000, message, serial, cell: point }
    return
  }
  // 0x499f40 mode 9: a single transient tooltip, not tutorial history.
  if (flags === 0x200000 && message === 603)
    w.routeNotice = {
      flags,
      message,
      serial: (w.routeNotice?.serial ?? 0) + 1,
      cell: routeNoticeCell(w.lastOrderCell),
    }
}
