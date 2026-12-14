import native from './original-tooltips.json' with { type: 'json' }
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
