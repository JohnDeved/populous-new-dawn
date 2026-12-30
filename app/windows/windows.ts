/**
 * New windows over the game, made with React. What the original has is painted instead, see
 * app/interface. React is loaded with the first window.
 */
import type { Game } from '../../bridge/game.ts'
import type { Art, Late, Windows } from '../parts.ts'

/** `click`: the sound of a button. */
export function createWindows(game: Game, art: Art, late: Late, click: () => void): Windows {
  const load = late(async () => {
    const place = await import('./place.tsx')
    place.open(game, art, click)
    return place
  })
  return {
    late,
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
        load().then(
          ({ remove }) => remove(name, Content),
          () => {}
        )
      }
    },
  }
}
