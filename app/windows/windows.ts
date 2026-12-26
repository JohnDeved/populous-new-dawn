/**
 * New windows over the game, made with React. What the original has is painted instead, see
 * app/interface. React is loaded with the first window.
 */
import type { Game } from '../../game/game.ts'
import type { Windows } from '../parts.ts'

export function createWindows(game: Game): Windows {
  let place: Promise<typeof import('./place.tsx')> | undefined
  const load = () =>
    (place ??= import('./place.tsx').then(made => {
      made.open(game)
      return made
    }))
  return {
    react: async () => {
      const { useGame, React } = await load()
      return { ...React, useGame }
    },
    add(name, Content) {
      let gone = false
      load().then(
        ({ put }) => gone || put(name, Content),
        error => game.complain(error, name)
      )
      return () => {
        gone = true
        void place?.then(({ remove }) => remove(name, Content))
      }
    },
  }
}
