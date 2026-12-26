import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Game } from '../../game/game.ts'
import type { Places } from '../../game/places.ts'
import type { Files, Interface, Layout, Moment, Picture, Screen } from '../parts.ts'
import { Element, type Stage, type View } from './element.tsx'
import { MENU_OPEN, type Pointed } from '../../game/input.ts'
import { IN_MISSION } from '../../game/situation.ts'
import type { Box, Spot } from './items.ts'
import { allLayouts, fromBackToFront } from './layouts.ts'
import { isOnButton, placeButtons } from './messages/box.ts'
import { nameAt, placeInRules } from './messages/messages.ts'
import { runTooltip } from './messages/tooltip.ts'
import { elementAt, mapPlace, takesClick } from './panel/panel.ts'
import { inPanel } from './panel/place.ts'
import { inOriginal, isDrawn } from './panel/reward.ts'
import { forgetOldFiles, readPicturesFrom } from './pictures.ts'
import { stepCursor } from './world/cursor.ts'
import { measurePanel, pointedEntry, stepPanels } from './world/info-panels.ts'
import { touchButtonAt } from './touch/touch.ts'
import { SystemPointer } from './world/system-pointer.ts'
import { pageOf } from '../screen.ts'
import { nearestPlace, placeOn, type Screens, screensOf, ScreenView } from './zoom.ts'

/** `draw_mode` */
const ON_GROUND = 0
/** `interface_state`: the menus before a game. */
const MENUS = 7

/** Groups of elements that are larger than the world on a small window, see `screenOf`. */
const ENLARGED = new Set([
  'infoPanels',
  'messageTabs',
  'panel',
  'tooltip',
  'reward',
  'resultLine',
  'touch',
  'status',
  'question',
  'countdown',
])
/** Groups that are a page of the menus, see `pageOf`. */
const PAGES = new Set(['menu', 'gameMenu'])

const larger = ({ x, y, width, height }: Box, by: number): Box => ({
  x: x * by,
  y: y * by,
  width: width * by,
  height: height * by,
})

/**
 * Everything over the world: panel, messages, menus. After each tick every layout says what its
 * element shows. Only what has changed is painted again.
 */
export function createInterface(
  game: Game,
  files: Files,
  root: HTMLElement,
  picture: Picture
): Interface & { layouts: Places<Layout> } {
  readPicturesFrom(files.read)
  const layouts = allLayouts(game.complain)
  game.answers.lay_out_message_box = () => placeButtons(game)
  const page = createRoot(root)
  const stage: Stage = new Map()
  let names: string[] = []
  let pointer: View['pointer']
  let drag: View['drag']
  const system = new SystemPointer()
  let screen: Screen | undefined
  /** The window as the last picture had it, and the screens that the elements get. */
  let whole: Screen
  let screens: Screens
  /** The menu that shows, if any, and how many rows of its page are above the window. */
  let menu: number | undefined
  let above: number | undefined
  const [largeView, boxView, pageView] = [new ScreenView(), new ScreenView(), new ScreenView()]
  /** The lists belong to an older tick or to another screen. */
  let old = true
  /** The rules have played a turn that is not shown yet. */
  let early = false
  /** The player uses his fingers, and there is no arrow. */
  let touched = false

  addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
    if (!screen || pointerType === 'touch') return
    touched = false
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

  function forget() {
    for (const element of stage.values()) element.show([])
  }

  // A reward flies from where it is drawn. If it is not, it begins on the round map
  game.hooks.add('reward_flight_start_point', {
    replace(original, place, reward) {
      const { x, y, height } = game.view('object', reward!)
      // In the world view a reward has no picture
      const drawn = game.globals.draw_mode === ON_GROUND && isDrawn(game, x, y)
      const at = drawn && screen ? picture.project(x, y, height) : undefined
      const seen = at && at.x > whole.panel && at.x < whole.width && at.y > 0 && at.y < whole.height
      if (!seen) return original(place!, reward!)
      const { large } = screens
      const from = placeOn(screens, large, at.x, at.y)
      const start = inOriginal(large, from.x, from.y)
      game.rules.data.setInt16(place!, start.x, true)
      game.rules.data.setInt16(place! + 2, start.y, true)
      return 1
    },
    priority: -1,
  })

  function screenFor(name: string): Screen {
    if (name === 'messageBox') return screens.box
    const group = name.split('.')[0]!
    if (ENLARGED.has(group)) return screens.large
    return PAGES.has(group) ? screens.page : screens.plain
  }

  /** Another menu begins at its top. Over the world there is no title, so in the middle. */
  function findPage(on: Screen) {
    const { globals } = game
    const inMission = globals.interface_state === IN_MISSION
    const isOpen = inMission ? globals.level_flags_1 & MENU_OPEN : globals.interface_state === MENUS
    const now = isOpen ? globals.menu : undefined
    if (now === menu) return
    menu = now
    above = now === undefined ? undefined : inMission ? pageOf(on).below / 2 : 0
  }

  function show(on: Screen) {
    findPage(on)
    screens = screensOf(game, on, above)
    if (forgetOldFiles()) forget()
    const wanted = layouts.names()
    if (wanted.length !== names.length || wanted.some((name, i) => name !== names[i])) {
      names = wanted
      const elements = fromBackToFront(names).map(name => (
        <Element key={name} name={name} stage={stage} />
      ))
      flushSync(() => page.render(elements))
    }
    for (const name of names) {
      try {
        const items = layouts.get(name)!(game, screenFor(name))
        stage.get(name)!.show(items, early)
        if (name === 'pointer') system.show(items)
      } catch (error) {
        game.complain(error, name)
      }
    }
    const map = mapPlace(game, screens.large)
    if (map) picture.mapAt = larger(map, on.zoom)
    else delete picture.mapAt
    old = false
  }

  function pointedOnPanels(x: number, y: number) {
    const at = placeOn(screens, screens.large, x, y)
    const placeOf = ({ name }: Spot) => stage.get('infoPanels')?.anchor(name)
    return pointedEntry(game, placeOf, at.x, at.y)
  }

  /** Name of what covers the world here. */
  function coverAt(x: number, y: number): string | undefined {
    if (!screen) return undefined
    const { large } = screens
    const at = placeOn(screens, large, x, y)
    return (
      nameAt(game, screens, x, y) ??
      touchButtonAt(game, large, at.x, at.y) ??
      elementAt(game, large, at.x, at.y)
    )
  }

  const under = (x: number, y: number): Partial<Pointed> =>
    screen
      ? {
          ...(coverAt(x, y) ? {} : pointedOnPanels(x, y)),
          ...placeInRules(game, screens, x, y),
        }
      : {}

  /** A click here does something, apart from the world. */
  function takesClickAt(x: number, y: number): boolean {
    const name = coverAt(x, y)
    if (!name) {
      const { entry, row, button, link } = under(x, y)
      return (entry ?? row ?? button ?? link) !== undefined
    }
    if (name === 'messageBox') {
      const at = placeOn(screens, screens.box, x, y)
      return isOnButton(game, screens.box, at.x, at.y)
    }
    const at = placeOn(screens, screens.large, x, y)
    return !name.startsWith('panel.') || takesClick(game, screens.large, at.x, at.y)
  }

  const sameScreen = (now: Screen) =>
    whole?.scale === now.scale &&
    whole.width === now.width &&
    whole.height === now.height &&
    whole.panel === now.panel &&
    whole.ratio === now.ratio &&
    whole.fingers === now.fingers &&
    whole.fold === now.fold

  return {
    layouts,
    mission() {
      // The colours can be others
      forget()
      system.forget()
      old = true
      early = false
    },
    turn() {
      early = false
      for (const element of stage.values()) element.turn()
    },
    tick({ turn }) {
      early ||= turn
      // Not only once per picture: what glides needs its place in every tick
      if (screen) show(whole)
      runTooltip(game)
      stepCursor(game)
      stepPanels(game)
      if (!game.globals.middle_drag) drag = pointer
    },
    draw(moment: Moment) {
      if (old || !sameScreen(moment.screen)) show(moment.screen)
      whole = moment.screen
      screen = screens.plain
      stage.get('pointer')!.hidden = system.draw(game, screen, pointer) || touched
      const { project, drawOver } = picture
      const view: View = { game, screen, moment, project, drawOver, pointer, drag }
      const { large, box, page: onto } = screens
      const [onLarge, onBox, onPage] = [
        largeView.of(view, large),
        boxView.of(view, box),
        pageView.of(view, onto),
      ]
      for (const [name, element] of stage) {
        const on = screenFor(name)
        element.draw(on === screen ? view : on === box ? onBox : on === onto ? onPage : onLarge)
      }
    },
    at: (x, y) =>
      coverAt(x, y) ??
      (screen && pointedOnPanels(x, y).explains !== undefined ? 'infoPanels' : undefined),
    under,
    inPanel(x, y, beyond) {
      if (!screen) return undefined
      const at = placeOn(screens, screens.large, x, y)
      return inPanel(screens.large, at.x, at.y, beyond)
    },
    near: (x, y, room) => nearestPlace(x, y, room, takesClickAt),
    movePage(way) {
      if (!screen || above === undefined) return false
      const { above: up, below, scale } = screens.page
      const most = up + below
      above = Math.min(Math.max(above + (way * screen.scale) / scale, 0), most)
      old = true
      return most > 0
    },
    touch(at) {
      touched = true
      pointer = at
    },
  }
}
