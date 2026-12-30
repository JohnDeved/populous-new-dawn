import { late } from '../../late.ts'
import type { Report, Windows } from '../../parts.ts'

/** Kept, so that the next report needs no line. */
const page = late(() => import('./page.tsx'))

/** Shows a report in our window. Over when it is seen, with what takes it away. `lost`: an error did. */
export async function showReport(
  windows: Windows,
  report: Report,
  beside: boolean,
  lost: () => void
): Promise<() => void> {
  const [{ createElement }, { ReportPage }] = await Promise.all([windows.react(), page()])
  const { promise, resolve } = Promise.withResolvers<void>()
  let wanted = true
  const onGone = () => void (wanted && lost())
  const remove = windows.add('report', () =>
    createElement(ReportPage, { report, beside, onShown: resolve, onGone })
  )
  await promise
  return () => {
    wanted = false
    remove()
  }
}
