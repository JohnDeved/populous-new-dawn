import type { Game } from '../../../bridge/game.ts'
import type { Part, Room, Settings, Windows } from '../../parts.ts'

interface Needs {
  game: Game
  windows: Windows
  room: Room
  settings: Pick<Settings, 'get'>
  tell(error: Error): void
}
/** A stand-in: no window at all. */
export const createMatchWindow = (_needs: Needs): Part => ({})
