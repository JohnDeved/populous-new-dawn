import type { Places } from '../../../bridge/places.ts'
import type { Layout } from '../../parts.ts'
import { credits } from './credits.ts'
import { loading } from './loading.ts'
import { statistics } from './statistics.ts'

/** What comes after a mission, and the picture between two screens. */
export function result(layouts: Places<Layout>): void {
  layouts.add('statistics', statistics, { instead: ['draw_statistics'] })
  layouts.add('credits', credits, { instead: ['draw_credits_text'] })
  layouts.add('loading', loading, { instead: ['draw_loading_picture'] })
}
