import type { Game } from '../../bridge/game.ts'
import type { Pointed } from '../../bridge/input.ts'
import {
  inMission,
  isBookOpen,
  isMenuOpen,
  MENUS,
  NEAR_GROUND,
  OPTIONS,
  STAR_MAP,
  STAR_MAP_MENU,
  STATISTICS_OPEN,
} from '../../bridge/situation.ts'
import type { Files, Interface, Picture, Screen } from '../parts.ts'
import { cornerOf, HEIGHT, pageOf, sameScreen, WIDTH } from '../screen.ts'
import { artOf } from './art.ts'
import { CUT, Element, type View } from './element.ts'
import {
  forgetPages,
  isInBook,
  pointedInBook,
  scrollBook,
  stepBook,
} from './encyclopaedia/encyclopaedia.ts'
import { stepFade, underGameMenu } from './game-menu/game-menu.ts'
import { createOwnRow } from './game-menu/own-row.ts'
import type { Box, Item } from './items.ts'
import * as items from './items.ts'
import { allLayouts, belongsTo, fromBackToFront, groupOf } from './layouts.ts'
import { menuUnder, prepareWalls } from './menus/menus.ts'
import { isButton, scrollList, typedAt } from './menus/rows.ts'
import { isOnButton, placeButtons } from './messages/box.ts'
import { nameAt, placeInEngine } from './messages/messages.ts'
import { runTooltip } from './messages/tooltip.ts'
import { elementAt as panelAt, mapPlace, takesClick } from './panel/panel.ts'
import { inPanel } from './panel/place.ts'
import { inOriginal, isDrawn } from './panel/reward.ts'
import { edition, forgetOldFiles, readPicturesFrom } from './pictures.ts'
import { repeatCredits } from './result/credits.ts'
import { isOnStarMapButton, underStarMap } from './star-map/star-map.ts'
import { touchButtonAt } from './touch/touch.ts'
import { stepCursor } from './world/cursor.ts'
import { measurePanel, pointedEntry } from './world/info-panels.ts'
import { SystemPointer } from './world/system-pointer.ts'
import {
  keepSame,
  LargeCard,
  nearestPlace,
  placeOn,
  type Screens,
  screensOf,
  ScreenView,
} from './zoom.ts'

const NOTHING: Item[] = []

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
  'demo',
  'starMap',
])
/** Groups that are a page, see `pageOf`. */
const PAGES = new Set(['menu', 'gameMenu', 'encyclopaedia', 'statistics'])
const STAR_MAP_PAGE = 'starMap.menu'
const BOOK = 'encyclopaedia'

/** Part of the window above a name that is typed on the glass: one that is wide, or upright. */
const [TYPED_FLAT, TYPED_UPRIGHT] = [0.1, 0.4]

/** A coordinate of the pointer on the engine's screen. */
const within = (way: number, size: number) => Math.min(Math.max(Math.floor(way), 0), size - 1)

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
export function createInterface(game: Game, files: Files, picture: Picture): Interface {
  readPicturesFrom(files.read)
  const ownRow = createOwnRow(game)
  const layouts = allLayouts(game.complain, ownRow)
  game.answers.lay_out_message_box = () => placeButtons(game)
  game.answers.draw_credits_text = () => repeatCredits(game, screen)
  /** From back to front. */
  let elements = new Map<string, Element>()
  let names: readonly string[] = []
  let pointer: View['pointer']
  /** Where it or a finger was last, also after it has left the page. */
  let last: View['pointer']
  let drag: View['drag']
  const system = new SystemPointer()
  let screen: Screen | undefined
  /** The window as the last picture had it, and the screens that the elements get. */
  let whole: Screen
  let screens: Screens
  /** The page that is open, if any, and how many of its rows are above the window. */
  let page: string | undefined
  let above: number | undefined
  /** A name is typed on the glass. */
  let types = false
  const [view, card] = [new ScreenView(), new LargeCard()]
  /** The lists belong to an older tick or to another screen. */
  let old = true
  /** The edition of the picture files that the elements were painted from. */
  let painted = edition
  /** The engine has read the input of the next tick already. */
  let heard = false
  /** The engine has played a turn that is not shown yet. */
  let early = false
  let loads = false
  /** The player uses his fingers, and there is no arrow. */
  let touched = false
  /** Somebody else has the pointer. */
  let guided = false

  function follow({ clientX, clientY, pointerType }: PointerEvent) {
    if (!screen || guided) return
    const { ratio, scale } = screen
    const at = picture.through(clientX, clientY, innerWidth, innerHeight)
    last = { x: (at.x * ratio) / scale, y: (at.y * ratio) / scale }
    // A pen can be used like a finger
    if (pointerType === 'touch' || (pointerType === 'pen' && screen.fingers)) return
    touched = false
    pointer = last
  }
  addEventListener('pointermove', follow)
  // A pen can touch the glass without a movement before
  addEventListener('pointerdown', follow)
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
      const drawn = game.globals.draw_mode === NEAR_GROUND && isDrawn(game, x, y)
      const at = drawn && screen ? picture.project(x, y, height) : undefined
      const seen = at && at.x > whole.panel && at.x < whole.width && at.y > 0 && at.y < whole.height
      if (!seen) return original(place!, reward!)
      const { large } = screens
      const from = placeOn(screens, large, at.x, at.y)
      const start = inOriginal(large, from.x - CUT, from.y - CUT)
      game.engine.data.setInt16(place!, start.x, true)
      game.engine.data.setInt16(place! + 2, start.y, true)
      return 1
    },
    priority: -1,
  })

  /**
   * What a mod has done to an element goes with its first error, and the element begins anew. So the
   * list with the error can say it again, but nobody else goes for that.
   */
  function fail(error: unknown, element: Element) {
    const { name } = element
    if (elements.get(name) !== element) return
    if (layouts.fail(name, error)) elements.set(name, new Element(name, fail))
    else game.complain(error, name)
  }

  function forget() {
    painted = edition
    forgetPages()
    elements.clear()
    names = []
  }

  function screenFor(name: string): Screen {
    if (name === 'messageBox') return screens.box
    if (name === STAR_MAP_PAGE) return screens.page
    const group = groupOf(name)
    if (ENLARGED.has(group)) return screens.large
    return PAGES.has(group) ? screens.page : screens.own
  }

  /** What is a page now. */
  function pageNow(): string | undefined {
    const { interface_state: on, star_map_flags, level_flags_1, menu } = game.globals
    const isMenu = inMission(game)
      ? isMenuOpen(game)
      : on === MENUS || (on === STAR_MAP && (star_map_flags & STAR_MAP_MENU) !== 0)
    // Our settings scroll by themselves
    if (isMenu) return menu === OPTIONS ? undefined : `menu ${menu}`
    if (isBookOpen(game)) return BOOK
    return inMission(game) && level_flags_1 & STATISTICS_OPEN ? 'statistics' : undefined
  }
  /**
   * Another page begins at its top. A menu over the world or the stars has no title, so in the
   * middle. A name that is typed moves to where the keyboard on the glass leaves room.
   */
  function findPage(on: Screen) {
    const now = pageNow()
    if (now !== page) {
      page = now
      const titled = game.globals.interface_state === MENUS
      const isMenu = now?.startsWith('menu')
      above = now === undefined ? undefined : isMenu && !titled ? pageOf(on).below / 2 : 0
    }
    const row = on.fingers ? typedAt(game) : undefined
    if ((row === undefined) !== types) return
    types = row !== undefined
    if (row === undefined) above &&= Math.min(above, pageOf(on).below)
    else {
      const its = pageOf(on)
      const room = on.width > on.height ? TYPED_FLAT : TYPED_UPRIGHT
      above = Math.max(cornerOf(its).top + row - (room * innerHeight * its.ratio) / its.scale, 0)
    }
  }

  function lay(element: Element) {
    const { name } = element
    const its = screenFor(name)
    const same = its.scale === screens.plain.scale
    const at = !last || same ? last : placeOn(screens, its, last.x, last.y)
    const list = layouts.get(name)!(game, its, at)
    if (!Array.isArray(list)) throw new Error('A layout has to give a list of items')
    element.show(list, early, its)
    if (name === 'pointer') system.show(list)
  }

  /** What hangs at the pointer, between two ticks. All else is only whole once its tick is. */
  function showInHand() {
    const element = elements.get('cursor')
    // With no tool in hand another one may still come with the rest of the tick
    if (!element || !game.globals.pointer_tool) return
    try {
      lay(element)
    } catch (error) {
      fail(error, element)
    }
  }

  function show(on: Screen) {
    if (!loads) findPage(on)
    const now = screensOf(game, on, above, types)
    if (pointer && on.full && !on.fingers && game.globals.interface_state === MENUS) {
      const lit: Screen = { ...now.large, full: 'lit' }
      const at = placeOn(now, lit, pointer.x, pointer.y)
      // Its words belong to the button while they show
      const shown = screens?.large.full === 'lit' ? lit : now.large
      if (touchButtonAt(game, shown, at.x, at.y)) now.large = lit
    }
    screens = keepSame(screens, now)
    forgetOldFiles()
    if (edition !== painted) forget()
    if (names !== layouts.names()) {
      names = layouts.names()
      elements = new Map(
        fromBackToFront(names).map(name => [name, elements.get(name) ?? new Element(name, fail)])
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
        lay(element)
      } catch (error) {
        fail(error, element)
      }
    }
    const map = !loads && inMission(game) && mapPlace(game, screens.large)
    if (map) picture.mapAt = larger(map, on.zoom)
    else delete picture.mapAt
    old = false
  }

  function pointedOnPanels(x: number, y: number) {
    const at = placeOn(screens, screens.large, x, y)
    return pointedEntry(game, ({ name }) => elements.get('infoPanels')?.anchor(name), at.x, at.y)
  }

  /** Name of what covers the world of a mission here. */
  function coverAt(x: number, y: number): string | undefined {
    const [on, at] = [placeOn(screens, screens.page, x, y), placeOn(screens, screens.large, x, y)]
    return (
      nameAt(game, screens, x, y) ??
      (isInBook(game, screens.page, on.x, on.y) ? BOOK : undefined) ??
      panelAt(game, screens.large, at.x, at.y)
    )
  }
  /** What the open book makes of the pointer, unless something else lies over it. */
  function inBook(covered: string | undefined, x: number, y: number) {
    if (!isBookOpen(game)) return {}
    // The hand that drags its handle goes on over everything
    if (covered && covered !== BOOK && !game.globals.help_drag_y) return {}
    const at = placeOn(screens, screens.page, x, y)
    return pointedInBook(game, screens.page, at.x, at.y)
  }

  function onOwnRow(x: number, y: number): boolean {
    const at = placeOn(screens, screens.page, x, y)
    const { left, top } = cornerOf(screens.page)
    return ownRow.holds(at.x - left, at.y - top)
  }

  /** A click here does something, apart from the world. */
  function takesClickAt(x: number, y: number): boolean {
    const { entry, row, button, link } = made.under(x, y)
    if (row !== undefined) return isButton(game, row)
    if ((entry ?? button ?? link) !== undefined) return true
    const { large, box } = screens
    const at = placeOn(screens, large, x, y)
    if (!inMission(game)) return isOnStarMapButton(game, large, at.x, at.y)
    if (isMenuOpen(game)) return onOwnRow(x, y)
    const name = coverAt(x, y)
    if (name === 'messageBox') {
      const there = placeOn(screens, box, x, y)
      return isOnButton(game, box, there.x, there.y)
    }
    if (!name || name === BOOK) return false
    return !name.startsWith('panel.') || takesClick(game, large, at.x, at.y)
  }

  /** The colours can be others. */
  function begin() {
    forgetOldFiles()
    forget()
    system.forget()
    old = true
    early = false
  }

  /** What an element of a screen without a world is told about the pointer. */
  function elsewhere(x: number, y: number): Partial<Pointed> {
    const { interface_state: on, star_map_flags } = game.globals
    const { large, page: menu } = screens
    if (on === MENUS) {
      const at = placeOn(screens, menu, x, y)
      const found = menuUnder(game, menu, at.x, at.y)
      if (menu.scale === screen!.scale && !menu.above) return found
      // The controls only know a menu that fits into the window
      const { left, top } = cornerOf(menu)
      return {
        ...found,
        screen: { x: within(at.x - left, WIDTH), y: within(at.y - top, HEIGHT) },
      }
    }
    if (on !== STAR_MAP) return {}
    const its = star_map_flags & STAR_MAP_MENU ? menu : large
    const at = placeOn(screens, its, x, y)
    return underStarMap(game, its, at.x, at.y)
  }

  const made: Interface = {
    layouts,
    items,
    art: artOf(game),
    ownRow,
    mission: begin,
    async screen() {
      begin()
      if (game.globals.interface_state === MENUS) await prepareWalls()
    },
    turn() {
      early = false
      for (const element of elements.values()) element.turn()
    },
    tick({ turn }) {
      early ||= turn
      // Not only once per picture: what glides needs its place in every tick
      if (screen) show(whole)
      if (!inMission(game)) return
      runTooltip(game)
      stepCursor(game)
      if (screen) stepBook(game, screens.page.panel)
      stepFade(game)
      if (!game.globals.middle_drag) drag = pointer
    },
    input: () => void (heard = true),
    over(given, moment) {
      const changed = loads !== Boolean(moment.loads) || !sameScreen(whole, moment.screen)
      ;({ loads = false } = moment)
      // The same one, as long as it is, or everything would be laid out anew
      if (changed) whole = moment.screen
      if (old || changed) show(whole)
      else if (heard) showInHand()
      heard = false
      screen = screens.plain
      const { own } = screens
      const at = pointer && placeOn(screens, own, pointer.x, pointer.y)
      elements.get('pointer')!.hidden = guided ? !pointer : system.draw(game, own, at) || touched
      const { project } = picture
      const all: View = { game, screen, moment, project, pointer, drag }
      for (const element of elements.values()) {
        const on = screenFor(element.name)
        if (on.scale === screen.scale) element.draw(all, given)
        else element.draw(view.of(all, on), card.on(given, on.scale / screen.scale))
      }
    },
    at(x, y) {
      if (!screen) return undefined
      const at = placeOn(screens, screens.large, x, y)
      const button = touchButtonAt(game, screens.large, at.x, at.y)
      if (button || !inMission(game)) return button
      if (isMenuOpen(game)) return 'gameMenu'
      return (
        coverAt(x, y) ?? (pointedOnPanels(x, y).explains === undefined ? undefined : 'infoPanels')
      )
    },
    under(x, y) {
      if (!screen) return {}
      if (!inMission(game)) return elsewhere(x, y)
      if (isMenuOpen(game)) {
        const at = placeOn(screens, screens.page, x, y)
        return underGameMenu(game, screens.page, at.x, at.y)
      }
      const covered = coverAt(x, y)
      return {
        ...(covered ? {} : pointedOnPanels(x, y)),
        ...placeInEngine(game, screens, x, y),
        ...inBook(covered, x, y),
      }
    },
    inPanel(x, y, beyond) {
      if (!screen || !inMission(game)) return undefined
      const at = placeOn(screens, screens.large, x, y)
      return inPanel(screens.large, at.x, at.y, beyond)
    },
    near: (x, y, room) => (screen ? nearestPlace(x, y, room, takesClickAt) : undefined),
    wheel(by, notches) {
      if (!screen) return false
      if (page?.startsWith('menu')) return scrollList(game, notches)
      if (!isBookOpen(game)) return false
      const { panel, scale } = screens.page
      scrollBook(game, panel, (by * screen.scale) / scale)
      return true
    },
    pressOwnRow(x, y) {
      // Nor does anything take a press under a window that is on its way
      if (ownRow.covered) return true
      if (!screen || !onOwnRow(x, y)) return false
      ownRow.act?.()
      return true
    },
    movePage(way) {
      if (!screen || above === undefined) return false
      const { above: up, below, scale, panel } = screens.page
      const wanted = above + (way * screen.scale) / scale
      above = Math.min(Math.max(wanted, 0), types ? HEIGHT : up + below)
      old = true
      if (page !== BOOK) return up + below > 0
      // Its text takes what is left
      scrollBook(game, panel, wanted - above)
      return true
    },
    touch(at) {
      touched = true
      pointer = at
    },
    guide(at) {
      guided = true
      pointer = last = at
    },
  }
  picture.over = (given, moment) => made.over(given, moment)
  return made
}
