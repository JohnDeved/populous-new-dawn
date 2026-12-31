/**
 * Keys for the buttons of the control panel: each spell, each building and the Shaman. A key does what the
 * button does, through the same function of the engine, and also while another page of the panel is open.
 */
import type { Game } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import type { Action, Bound } from '../parts.ts'

/** In the order of the panel, by cost. The last ones have no button before a mission or a reward brings them. */
const SPELLS = [2, 17, 5, 6, 19, 12, 3, 7, 4, 11, 15, 14, 10, 8, 13, 16, 9, 20, 21, 18]
const BUILDINGS = [1, 4, 5, 7, 6, 8, 13, 15, 17]
/** Keys that spells have from the start: Firestorm, Earthquake, Tornado and Magical Shield. */
const FIRST: Record<number, string> = { 8: '7', 14: '8', 4: '9', 19: '0' }
/** Places in the list of spells of the panel. */
const SLOTS = 22
/** `spell_button_state`: there is a shot. */
const READY = 3
const SHAMAN = 7

type Click = 'click_spell_button' | 'click_building_button' | 'click_follower_button'

export function panelKeys(game: Game): { name: string; run: Action; bound: Bound }[] {
  const { engine } = game
  /** The button itself is only there while its page is open. All that its function reads is what it is for. */
  const click = (what: Click, key: number) =>
    engine.borrow(game.sizeOf('button'), at => {
      engine.bytes.fill(0, at, at + game.sizeOf('button'))
      game.view('button', at).key = key
      engine.call(what, at)
    })
  /** A held mouse button would cast the spell, or place the building, when it comes up. */
  const isFree = () => !engine.bytes[engine.address('keys_held') + MOUSE.left]

  function takeSpell(spell: number) {
    if (!isFree() || engine.call('spell_button_state', spell) !== READY) return
    for (let slot = 0; slot < SLOTS; slot++)
      if (engine.call('spell_order', slot) === spell) return click('click_spell_button', slot)
  }
  function takeBuilding(model: number) {
    if (isFree() && engine.call('building_button_state', model))
      click('click_building_button', model)
  }
  /** A tooltip begins with the name, as in "Hut: select". */
  const nameIn = (text: number) => game.text(text).split(':')[0]!.trim()

  return [
    {
      name: 'shaman',
      run: (_, down) => void (down && isFree() && click('click_follower_button', SHAMAN)),
      bound: { label: 'Select Shaman', key: '', withShift: true },
    },
    ...SPELLS.map(spell => ({
      name: `spell ${spell}`,
      run: (_: Game, down: boolean) => void (down && takeSpell(spell)),
      bound: {
        get label() {
          return nameIn(game.list('spell_table', 'spell_type')[spell]!.tooltip_text)
        },
        key: FIRST[spell] ?? '',
        group: 'Keys for spells',
        withShift: true,
      },
    })),
    ...BUILDINGS.map(model => ({
      name: `building ${model}`,
      run: (_: Game, down: boolean) => void (down && takeBuilding(model)),
      bound: {
        get label() {
          return nameIn(game.list('building_types', 'building_type')[model]!.button_tooltip)
        },
        key: '',
        group: 'Keys for buildings',
        withShift: true,
      },
    })),
  ]
}
