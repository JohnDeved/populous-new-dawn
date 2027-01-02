import { Game, type Program } from '../../bridge/game.ts'
import type { Match } from '../../bridge/match.ts'
import { Again } from '../../bridge/match-again.ts'
import type { MatchFile } from '../../bridge/match-file.ts'
import type { Files, Ghost } from '../parts.ts'
import { allowed } from './replay.ts'

/** Milliseconds for each picture. Where that is not enough, he comes some pictures later. */
const MOST = 12

/** What the player in this seat saw of a match, beside the match itself. Nothing: the records do not have it. */
export function ghostOf(
  program: Program,
  files: Pick<Files, 'read'>,
  { plan, turns, came = [], tracks = [] }: MatchFile,
  seat: number,
  match: () => Match | undefined
): Ghost | undefined {
  const track = tracks.find(one => one.seat === seat)
  const frames = { before: (turn: number) => match()!.frames!.before(turn) }
  if (!track || !match()) return undefined
  const game = new Game(program, { readFile: files.read })
  game.boot()
  const again = new Again(game, { ...plan, seat }, allowed(came), track.parts, turns, frames)
  return {
    game,
    show(since, turned) {
      const shown = match()
      return shown && again.show(shown.turn + since, turned, MOST)
    },
  }
}
