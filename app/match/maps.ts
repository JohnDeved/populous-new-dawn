/** The maps for several players. A stand-in: two of them, without pictures. */
import type { Game } from '../../bridge/game.ts'
import type { Drawn, Files, NetworkMap } from '../parts.ts'

export const listMaps = (_game: Game): NetworkMap[] => [
  { map: 80, name: 'Hills Divide Us', players: 2 },
  { map: 133, name: 'Pressure Point', players: 4 },
]
export const drawMap = (
  _game: Game,
  _files: Pick<Files, 'read'>,
  _map: number
): Drawn | undefined => undefined
