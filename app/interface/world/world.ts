import type { Places } from '../../../game/places.ts'
import type { Layout } from '../../parts.ts'
import { cursor, middleDrag, pointer } from './cursor.ts'
import { infoPanels } from './info-panels.ts'

/** Panels over things, the pointer and what hangs beside it. */
export function world(layouts: Places<Layout>): void {
  layouts.add('infoPanels', infoPanels, { instead: ['draw_info_panel'] })
  layouts.add('cursor', cursor, { instead: ['draw_pointer_cursor'] })
  layouts.add('cursor.middleDrag', middleDrag, { instead: ['draw_1'] })
  layouts.add('pointer', pointer, { instead: ['update_screen_2'] })
}
