import type { CSSProperties } from 'react'
import { messageIcon, type CampaignMessage } from './messages'
import styles from './campaign-message-tab.module.css'

// 0049f9c0 supplies the same three row-major HFX tables as Query.
// The 4px pieces repeat from each cell's origin, including partial last tiles.
const tile = (id: number) => `url('/original/query-control/hfx-${id}.png')`
const frame = [0, 4, 1, 6, 8, 7, 2, 5, 3].map(offset => (
  <i
    key={offset}
    style={
      {
        '--normal': tile(1005 + offset),
        '--hover': tile(996 + offset),
        '--active': tile(1014 + offset),
      } as CSSProperties
    }
  />
))

export function CampaignMessageTab({ message }: { message: CampaignMessage }) {
  // 0049fe10 selects the same icon in both states for types 1 and 3.
  // Keep the profile override for the paused Mana reminder.
  return (
    <span
      className={styles.tab}
      aria-hidden="true"
      data-opening={!!(message.flags & 2) || undefined}
      data-positioned={!!(message.flags & 0x20) || undefined}
      data-popup={!!(message.flags & 0x10) || undefined}
    >
      {frame}
      <img src={messageIcon(message)} alt="" />
    </span>
  )
}
