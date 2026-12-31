/**
 * Keys for the buttons of the control panel: each spell, each building and the Shaman. A key does what the
 * button does, also while another page of the panel is open, but not if that page cannot be opened.
 */
import type { Game } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import { GLOBE, LAND_SHAPING, LOST, WON } from '../../bridge/situation.ts'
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
const BRAVE = 2
/** Ids of buttons: the pages Spells and Buildings, and the portrait, which are always there. */
const [SPELL_PAGE, BUILDING_PAGE, PORTRAIT] = [38, 39, 41]
/** The kind of building in which the Shaman cannot cast. */
const PRISON = 19
/** Sounds of the buttons. */
const [SPELL_CLICKS, BUILDING_CLICKS] = [0x73, 0x60]
/** Bit of `held_input_flags`: Shift is down. A button of a building does nothing then. */
const SHIFT = 0x400
/** The order that begins a row of guard posts and plans anew. */
const TAKES_BUILDING = 0x7a

export function panelKeys(game: Game): { name: string; run: Action; bound: Bound }[] {
  const { engine, globals } = game
  /**
   * The page of the panel can be opened, and its buttons do something. A mouse button that is down would cast the
   * spell, or place the building, when it comes up.
   */
  function isOpenTo(page: number): boolean {
    if (engine.bytes[engine.address('keys_held') + MOUSE.left]) return false
    if (globals.draw_mode === GLOBE || globals.session_flags & (WON | LOST)) return false
    return game.list('buttons', 'button').some(({ id, enabled }) => id === page && enabled !== 0)
  }

  /**
   * What `click_spell_button` and `click_building_button` do. They want a button, which is only there while its page
   * is open, and one made for them would be missing in a recording.
   */
  function takeSpell(spell: number) {
    const { shaman } = game.player
    if (!isOpenTo(SPELL_PAGE) || engine.call('spell_button_state', spell) !== READY) return
    const shapesLand = game.state.game_flags & LAND_SHAPING
    if (!shapesLand && shaman && engine.call('building_at_person', shaman, PRISON)) return
    for (let slot = 0; slot < SLOTS; slot++) {
      if (engine.call('spell_order', slot) !== spell) continue
      engine.call('choose_spell_button', spell)
      engine.call('enter_spell_placement')
      engine.call('play_sound', 0, SPELL_CLICKS, 1)
      return
    }
  }
  function takeBuilding(model: number) {
    if (!isOpenTo(BUILDING_PAGE) || globals.held_input_flags & SHIFT) return
    if (!engine.call('building_button_state', model)) return
    // Without Braves the script that protects the people of the player also keeps the page closed
    const braves = engine.data.getUint16(game.player.people_by_model + 2 * BRAVE, true)
    if (!braves && engine.call('player_people_protected')) return
    engine.call('choose_building_button', model)
    engine.call('enter_building_placement')
    game.order(TAKES_BUILDING)
    engine.call('play_sound', 0, BUILDING_CLICKS, 1)
  }
  /** A tooltip begins with the name, as in "Hut: select". */
  const nameIn = (text: number) => game.text(text).split(':')[0]!.trim()

  return [
    {
      name: 'shaman',
      run: (_, down) => void (down && game.pressButton(PORTRAIT)),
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
      },
    })),
  ]
}
