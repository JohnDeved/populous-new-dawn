import type { ModInfo, Windows } from '../../parts.ts'

/** Asks whether the player wants a mod that comes from somewhere else. */
export async function askForMod(
  windows: Windows,
  info: ModInfo,
  from: string,
  hasCode: boolean
): Promise<boolean> {
  const [{ createElement }, { Ask }] = await Promise.all([
    windows.react(),
    windows.late(() => import('./page.tsx'))(),
  ])
  return new Promise(done => {
    const close = windows.add('new mod', () =>
      createElement(Ask, {
        info,
        from,
        hasCode,
        onAnswer(answer) {
          close()
          done(answer)
        },
      })
    )
  })
}
