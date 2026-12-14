import { HudSprite } from './hud'
import hud from './original-hud.json'
import { TURNS_PER_SECOND } from './world-rules.ts'

const zero = hud.rects['f00t3-16']

export function CampaignCountdown({
  turns,
  levelFlags,
}: {
  turns: number | null
  levelFlags: number
}) {
  if (turns === null || levelFlags & 0x20) return null

  // 004a5d70 anchors the string by one zero's width and half its height.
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
        top: zero.h >> 1,
        right: zero.w,
        zIndex: 2,
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'flex-start',
      }}
    >
      <span className="sr-only">{label}</span>
      {[...label].map((character, i) => (
        <HudSprite key={i} id={`f00t3-${character.charCodeAt(0) - 32}`} />
      ))}
    </div>
  )
}
