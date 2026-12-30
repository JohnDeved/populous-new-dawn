/**
 * New windows over the game, made with React. What the original has is painted instead, see
 * app/interface. React is loaded with the first window.
 */
import type { Game } from '../../bridge/game.ts'
import type { Art, Windows } from '../parts.ts'

/** `click`: the sound of a button. */
export function createWindows(game: Game, art: Art, click: () => void): Windows {
  let place: Promise<typeof import('./place.tsx')> | undefined
  const load = () =>
    (place ??= import('./place.tsx').then(
      made => {
        made.open(game, art, click)
        return made
      },
      (error: unknown) => {
        // The next one tries again
        place = undefined
        throw error
      }
    ))
  return {
    react: async () => {
      const { useGame, parts, React } = await load()
      return { ...React, useGame, parts }
    },
    add(name, Content, complain = game.complain) {
      let gone = false
      load().then(
        ({ put }) => gone || put(name, Content, complain),
        error => complain(error, name)
      )
      return () => {
        gone = true
        void place?.then(({ remove }) => remove(name, Content))
      }
    },
  }
}
