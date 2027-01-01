/**
 * How well each side holds its home, and what its Towers and Firewarriors are worth: counts from a match that is played
 * again. Each death is caught where the engine removes somebody, so nobody is missed who lived for less than a second.
 */
import type { Game } from '../../bridge/game.ts'
import type { Known } from './file.ts'
import type { Place } from './mind.ts'

/** Class of people, and models. */
const [PERSON, FIREWARRIOR, SHAMAN] = [1, 6, 7]
/** By `model`: the three huts, a Tower, and the schools. */
const [LARGEST_HUT, TOWER, SCHOOLS] = [3, 4, new Set([5, 6, 7, 8])]
/**
 * States of somebody who is removed: he is dead, or has listened to a Preacher and is another man now. In any other one
 * he comes out of a school.
 */
const [DEAD, LISTENS] = [3, 23]
export const KINDS = ['', '', 'Braves', 'Warriors', 'Preachers', 'Spies', 'Firewarriors', 'Shaman']

/** How often what has happened. */
export type Counts = Record<string, number>
/** Of one side. Where nothing else stands, its home is meant, and its own losses. */
export interface Tally {
  dead: number
  converted: number
  huts: number
  schools: number
  /** Enemies who died there. */
  killed: number
  /** Towers that were whole once, the seconds that they stood, and those with somebody in. */
  towers: number
  stood: number
  manned: number
  /** Firewarriors out of its school, whom they killed anywhere and how many of them out of a Tower, and how they died. */
  trained: number
  shot: Counts
  fromTowers: number
  diedOf: Counts
  /** Seconds of all Firewarriors on the ground, and those in a cell with another one. */
  ground: number
  crowded: number
}
const add = (all: Counts, what: string) => void (all[what] = (all[what] ?? 0) + 1)
const cellOf = ({ tribe, x, y }: Known) => `${tribe} ${x >> 9} ${y >> 9}`
const nameOf = (model: number) => KINDS[model] ?? 'others'

/** `isIn`: whether he is in the home of this seat. */
export function tally(
  game: Game,
  seats: number,
  isIn: (one: Place & { tribe: number }, seat: number) => boolean
) {
  const sides = Array.from({ length: seats }, (): Tally => ({
    dead: 0,
    converted: 0,
    huts: 0,
    schools: 0,
    killed: 0,
    towers: 0,
    stood: 0,
    manned: 0,
    trained: 0,
    shot: {},
    fromTowers: 0,
    diedOf: {},
    ground: 0,
    crowded: 0,
  }))
  const towers = new Set<number>()
  /** What hits somebody just now, and by what each one was hit last. */
  let blow: ((victim: number) => { by: string; shooter?: Known | undefined }) | undefined
  const hits = new Map<number, ReturnType<NonNullable<typeof blow>>>()
  const isInTower = (address: number) => !!game.engine.call('person_in_completed_tower', address)
  const { hooks } = game
  const over = () => void (blow = undefined)

  hooks.add('melee_damage', {
    before: ({ args: [one, other], person, person2 }) => {
      const names = [nameOf(person.model), nameOf(person2.model)] as const
      blow = victim => ({ by: victim === one ? names[1] : victim === other ? names[0] : 'others' })
    },
    after: over,
  })
  hooks.add('apply_firewarrior_hit', {
    before: ({ args: [shot] }) => {
      const shooter = game.object(game.engine.data.getUint16(shot! + 0x88, true))
      blow = () => ({ by: nameOf(FIREWARRIOR), shooter })
    },
    after: over,
  })
  hooks.add('damage_person', {
    before: ({ args: [victim], person }) =>
      void hits.set(person.id, blow?.(victim!) ?? { by: 'spells' }),
  })
  let converts = false
  hooks.add('step_conversion_victim', {
    before: () => void (converts = true),
    after: () => void (converts = false),
  })
  hooks.add('create_object', {
    before: ({ args: [kind, model, seat] }) => {
      if (kind === PERSON && model === FIREWARRIOR && !converts && sides[seat!])
        sides[seat!]!.trained++
    },
  })
  hooks.add('remove_person', {
    before: ({ person }) => {
      const { id, tribe, model, state, x, y } = person
      const own = sides[tribe]
      const hit = hits.get(id)
      hits.delete(id)
      const isConverted = state === LISTENS
      if (!own || model > SHAMAN || (state !== DEAD && !isConverted)) return
      const isThere = { tribe, x, y }
      if (isIn(isThere, tribe)) own[isConverted ? 'converted' : 'dead']++
      if (model === FIREWARRIOR) add(own.diedOf, isConverted ? 'a sermon' : (hit?.by ?? 'the land'))
      if (isConverted) return
      for (const [seat, side] of sides.entries())
        if (seat !== tribe && isIn(isThere, seat)) side.killed++
      const theirs = hit?.shooter && sides[hit.shooter.tribe]
      if (!theirs || theirs === own) return
      add(theirs.shot, nameOf(model))
      if (isInTower(hit.shooter!.address)) theirs.fromTowers++
    },
  })

  return {
    sides,
    /** Once in a second, with the whole houses. */
    look(people: Known[], houses: Known[]) {
      for (const { id, tribe, model, address } of houses) {
        const side = sides[tribe]
        if (model !== TOWER || !side) continue
        if (!towers.has(id)) side.towers++
        towers.add(id)
        side.stood++
        if (game.view('building', address).inside > 0) side.manned++
      }
      const cells = new Map<string, number>()
      const all = people.filter(({ model }) => model === FIREWARRIOR)
      const onGround = all.filter(({ address }) => !isInTower(address))
      for (const one of onGround) cells.set(cellOf(one), (cells.get(cellOf(one)) ?? 0) + 1)
      for (const one of onGround) {
        const side = sides[one.tribe]!
        side.ground++
        if (cells.get(cellOf(one))! > 1) side.crowded++
      }
    },
    /** Houses that were whole and have fallen or burn. */
    fell(houses: Known[]) {
      for (const { tribe, model } of houses) {
        if (model <= LARGEST_HUT) sides[tribe]!.huts++
        if (SCHOOLS.has(model)) sides[tribe]!.schools++
      }
    },
  }
}
