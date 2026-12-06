import { TURNS_PER_SECOND } from './world-rules.ts'

export function CampaignCountdown({ turns }: { turns: number | null }) {
  if (turns === null) return null

  // Native 004a5d70 truncates to whole seconds before splitting minutes and seconds.
  const seconds = Math.floor(turns / TURNS_PER_SECOND),
    minutes = Math.floor(seconds / 60),
    label = `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <div
      role="timer"
      data-campaign-countdown=""
      aria-label="Mission countdown"
      style={{
        position: 'absolute',
        top: 'calc(6px * var(--hud-scale))',
        right: 'calc(8px * var(--hud-scale))',
        zIndex: 2,
        pointerEvents: 'none',
        color: '#fff',
        textShadow: '1px 1px 2px #000',
        fontSize: 'calc(14px * var(--hud-scale))',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {label}
    </div>
  )
}
