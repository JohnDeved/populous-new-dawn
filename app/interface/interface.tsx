import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Game } from '../../game/game.ts'
import type { Places } from '../../game/places.ts'
import type { Files, Interface, Layout, Moment, Picture, Screen } from '../parts.ts'
import { Element, type Stage, type View } from './element.tsx'
import { allLayouts, fromBackToFront } from './layouts.ts'
import { placeButtons } from './messages/box.ts'
import { nameAt, placeInRules } from './messages/messages.ts'
import { runTooltip } from './messages/tooltip.ts'
import { elementAt, mapPlace } from './panel/panel.ts'
import { inOriginal, isDrawn } from './panel/reward.ts'
import { forgetOldFiles, readPicturesFrom } from './pictures.ts'

/** `draw_mode` */
const ON_GROUND = 0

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
  const pointer = { x: 0, y: 0 }
  let screen: Screen | undefined
  /** The lists belong to an older tick or to another screen. */
  let old = true
  /** The rules have played a turn that is not shown yet. */
  let early = false

  addEventListener('pointermove', ({ clientX, clientY }) => {
    if (!screen) return
    pointer.x = (clientX * screen.ratio) / screen.scale
    pointer.y = (clientY * screen.ratio) / screen.scale
  })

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
      const seen =
        at && at.x > screen!.panel && at.x < screen!.width && at.y > 0 && at.y < screen!.height
      if (!seen) return original(place!, reward!)
      const start = inOriginal(screen!, at.x, at.y)
      game.rules.data.setInt16(place!, start.x, true)
      game.rules.data.setInt16(place! + 2, start.y, true)
      return 1
    },
    priority: -1,
  })

  function show(on: Screen) {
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
        stage.get(name)!.show(layouts.get(name)!(game, on), early)
      } catch (error) {
        game.complain(error, name)
      }
    }
    const map = mapPlace(game)
    if (map) picture.mapAt = map
    else delete picture.mapAt
    old = false
  }

  const sameScreen = (now: Screen) =>
    screen?.scale === now.scale &&
    screen.width === now.width &&
    screen.height === now.height &&
    screen.panel === now.panel &&
    screen.ratio === now.ratio

  return {
    layouts,
    mission() {
      // The colours can be others
      forget()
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
      if (screen) show(screen)
      runTooltip(game)
    },
    draw(moment: Moment) {
      if (old || !sameScreen(moment.screen)) show(moment.screen)
      ;({ screen } = moment)
      const { project, drawOver } = picture
      const view: View = { game, screen, moment, project, drawOver, pointer }
      for (const element of stage.values()) element.draw(view)
    },
    at: (x, y) => (screen && nameAt(game, screen, x, y)) ?? elementAt(game, x, y),
    under: (x, y) => (screen ? placeInRules(game, screen, x, y) : {}),
  }
}
