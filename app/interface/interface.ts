import { type Game, MENUS, PLAYING, STAR_MAP } from '../../game/game.ts'
import type { Places } from '../../game/places.ts'
import type { Pointed } from '../../game/input.ts'
import type { Files, Interface, Layout, Picture, Screen } from '../parts.ts'
import { CUT, Element, type View } from './element.ts'
import type { Item } from './items.ts'
import { isOpen, stepFade, underGameMenu } from './game-menu/game-menu.ts'
import { allLayouts, belongsTo, fromBackToFront } from './layouts.ts'
import { menuUnder } from './menus/menus.ts'
import { placeButtons } from './messages/box.ts'
import { nameAt, placeInRules } from './messages/messages.ts'
import { runTooltip } from './messages/tooltip.ts'
import { elementAt as panelAt, mapPlace } from './panel/panel.ts'
import { inOriginal, isDrawn } from './panel/reward.ts'
import { forgetOldFiles, readPicturesFrom } from './pictures.ts'
import { repeatCredits } from './result/credits.ts'
import { underStarMap } from './star-map/star-map.ts'
import { stepCursor } from './world/cursor.ts'
import { measurePanel, pointedEntry, stepPanels } from './world/info-panels.ts'
import { SystemPointer } from './world/system-pointer.ts'
import {
  forgetPages,
  isBookOpen,
  isInBook,
  pointedInBook,
  scrollBook,
  stepBook,
} from './encyclopaedia/encyclopaedia.ts'

/** `draw_mode` */
const ON_GROUND = 0
const NOTHING: Item[] = []

/**
 * Everything over the world: panel, messages, menus. After each tick every layout says what its
 * element shows. Only what has changed is painted again.
 */
export function createInterface(
  game: Game,
  files: Files,
  picture: Picture
): Interface & { layouts: Places<Layout> } {
  readPicturesFrom(files.read)
  const layouts = allLayouts(game.complain)
  game.answers.lay_out_message_box = () => placeButtons(game)
  game.answers.draw_credits_text = () => repeatCredits(game, screen)
  /** From back to front. */
  let elements = new Map<string, Element>()
  let names: readonly string[] = []
  let pointer: View['pointer']
  let drag: View['drag']
  const system = new SystemPointer()
  let screen: Screen | undefined
  /** The lists belong to an older tick or to another screen. */
  let old = true
  /** The rules have played a turn that is not shown yet. */
  let early = false
  let loads = false
  const inMission = () => game.globals.interface_state === PLAYING

  addEventListener('pointermove', ({ clientX, clientY }) => {
    if (!screen) return
    pointer = {
      x: (clientX * screen.ratio) / screen.scale,
      y: (clientY * screen.ratio) / screen.scale,
    }
  })
  document.documentElement.addEventListener('pointerleave', () => (pointer = undefined))
  game.answers.draw_info_panel = (...given) => {
    const [panel, object, , , , , measures] = given as [number, number, ...number[]]
    if (measures) measurePanel(game, panel, object)
  }

  // A reward flies from where it is drawn. If it is not, it begins on the round map
  game.hooks.add('reward_flight_start_point', {
    replace(original, place, reward) {
      const { x, y, height } = game.view('object', reward!)
      // In the world view a reward has no picture
      const drawn = game.globals.draw_mode === ON_GROUND && isDrawn(game, x, y)
      const at = drawn && screen ? picture.project(x, y, height) : undefined
      const seen =
        at && at.x > screen!.panel && at.x < screen!.width && at.y > 0 && at.y < screen!.height
      if (!seen) return original(place!, reward!)
      const start = inOriginal(screen!, at.x - CUT, at.y - CUT)
      game.rules.data.setInt16(place!, start.x, true)
      game.rules.data.setInt16(place! + 2, start.y, true)
      return 1
    },
    priority: -1,
  })

  function forget() {
    forgetPages()
    elements.clear()
    names = []
  }

  function show(on: Screen) {
    if (forgetOldFiles()) forget()
    if (names !== layouts.names()) {
      names = layouts.names()
      elements = new Map(
        fromBackToFront(names).map(name => [name, elements.get(name) ?? new Element(name)])
      )
    }
    // A screen has its palette only after its first tick
    const begins = !loads && game.begins
    const { interface_state } = game.globals
    for (const element of elements.values()) {
      const { name } = element
      if (begins || !belongsTo(name, interface_state, loads)) {
        element.show(NOTHING, early, on)
        continue
      }
      try {
        const items = layouts.get(name)!(game, on)
        element.show(items, early, on)
        if (name === 'pointer') system.show(items)
      } catch (error) {
        game.complain(error, name)
      }
    }
    const map = !loads && inMission() && mapPlace(game)
    if (map) picture.mapAt = map
    else delete picture.mapAt
    old = false
  }

  const under = (x: number, y: number) =>
    pointedEntry(game, ({ name }) => elements.get('infoPanels')?.anchor(name), x, y)

  const BOOK = 'encyclopaedia'
  const elementAt: typeof panelAt = (one, x, y) =>
    screen && isInBook(one, screen, x, y) ? BOOK : panelAt(one, x, y)
  /** What the open book makes of the pointer, unless something else lies over it. */
  function inBook(covered: string | undefined, x: number, y: number) {
    if (!isBookOpen(game)) return {}
    // The hand that drags its handle goes on over everything
    if (covered && covered !== BOOK && !game.globals.help_drag_y) return {}
    return pointedInBook(game, screen!, x, y)
  }

  const sameScreen = (now: Screen) =>
    screen?.scale === now.scale &&
    screen.width === now.width &&
    screen.height === now.height &&
    screen.panel === now.panel &&
    screen.ratio === now.ratio

  /** The colours can be others. */
  function begin() {
    forget()
    system.forget()
    old = true
    early = false
  }

  /** What an element of a screen without a world is told about the pointer. */
  function elsewhere(x: number, y: number): Partial<Pointed> {
    const { interface_state: on } = game.globals
    if (on === MENUS) return menuUnder(game, screen!, x, y)
    return on === STAR_MAP ? underStarMap(game, screen!, x, y) : {}
  }

  const made: Interface & { layouts: Places<Layout> } = {
    layouts,
    mission: begin,
    screen: begin,
    turn() {
      early = false
      for (const element of elements.values()) element.turn()
    },
    tick({ turn }) {
      early ||= turn
      // Not only once per picture: what glides needs its place in every tick
      if (screen) show(screen)
      if (!inMission()) return
      runTooltip(game)
      stepCursor(game)
      if (screen) stepBook(game, screen.panel)
      stepPanels(game)
      stepFade(game)
      if (!game.globals.middle_drag) drag = pointer
    },
    over(card, moment) {
      const changed = loads !== Boolean(moment.loads) || !sameScreen(moment.screen)
      ;({ loads = false } = moment)
      // The same one, as long as it is, or everything would be laid out anew
      if (changed || !screen) ({ screen } = moment)
      if (old || changed) show(screen)
      elements.get('pointer')!.hidden = system.draw(game, screen, pointer)
      const { project } = picture
      const view: View = { game, screen, moment, project, pointer, drag }
      for (const element of elements.values()) element.draw(view, card)
    },
    at(x, y) {
      if (!inMission()) return undefined
      if (isOpen(game)) return 'gameMenu'
      return (
        (screen && nameAt(game, screen, x, y)) ??
        elementAt(game, x, y) ??
        (under(x, y).explains === undefined ? undefined : 'infoPanels')
      )
    },
    under(x, y) {
      if (!screen) return {}
      if (!inMission()) return elsewhere(x, y)
      if (isOpen(game)) return underGameMenu(game, screen, x, y)
      const covered = nameAt(game, screen, x, y) ?? elementAt(game, x, y)
      return {
        ...(covered ? {} : under(x, y)),
        ...placeInRules(game, screen, x, y),
        ...inBook(covered, x, y),
      }
    },
    wheel(by) {
      if (!screen || !isBookOpen(game)) return false
      scrollBook(game, screen.panel, by)
      return true
    },
  }
  picture.over = (card, moment) => made.over(card, moment)
  return made
}
