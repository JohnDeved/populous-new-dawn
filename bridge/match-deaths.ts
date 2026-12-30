import type { Game, Mod } from './game.ts'
import type { Records } from './names.ts'

/** The objects, and the place of class and model in one of them. */
const [OBJECTS, OBJECT, SHORT_LIVED, KIND] = [0x89d178 + 0x432b0, 179, 1840, 0x2a]
/** Class of people, model of a Shaman, and her states in the water and after Lightning. */
const [PERSON, SHAMAN, DROWNS, STRUCK] = [1, 7, 2, 0x2c]
/** `substate` of somebody struck by Lightning that does nothing and shows nothing. */
const STANDS = 0x80
/** Bit of `flags2` of somebody whom nothing takes out of his state. Swamp leaves him alone. */
const STAYS = 0x100000
/** Bit of `flags4`. */
const GHOST = 0x800

/**
 * No Shaman dies in a guess: she may have saved herself with an order that is on its way. As long as a turn is
 * only `guessed`, she keeps a life of 1, floats, walks through Swamp, and stands still after Lightning. The certain
 * game differs then, so the match goes back, and her death shows. The sum of a turn does not have the substate,
 * so `struck` tells of Lightning.
 */
export function holdDeaths(game: Game, mod: Mod, guessed: () => boolean, struck: () => void): void {
  mod.hook('update_person_health', {
    before: ({ person }) => {
      const { model, state, life } = person
      if (model === SHAMAN && life < 1 && state !== DROWNS && guessed()) person.life = 1
    },
  })
  mod.hook('person_is_drowning', {
    after: call => {
      if (call.person.model === SHAMAN && guessed()) call.result = 0
    },
  })
  // Not those of the tribes: for a moment that can be a ghost
  const shamans = () => {
    const { data } = game.engine
    const all: Records['person'][] = []
    for (let at = OBJECTS + OBJECT; at < OBJECTS + SHORT_LIVED * OBJECT; at += OBJECT) {
      if (data.getUint16(at + KIND, true) !== (PERSON | (SHAMAN << 8))) continue
      const person = game.view('person', at)
      if (!(person.flags4 & GHOST)) all.push(person)
    }
    return all
  }
  mod.hook('step_swamp', {
    replace: (original, swamp) => {
      // It takes people every fourth turn
      const takes = !(game.view('object', swamp).counter & 3)
      const free = takes && guessed() ? shamans().filter(({ flags2 }) => !(flags2 & STAYS)) : []
      for (const one of free) one.flags2 |= STAYS
      original(swamp)
      for (const one of free) one.flags2 &= ~STAYS
    },
  })
  mod.hook('strike_lightning', {
    after: () => {
      if (!guessed()) return
      for (const person of shamans()) {
        if (person.state !== STRUCK || person.substate) continue
        person.substate = STANDS
        struck()
      }
    },
  })
}
