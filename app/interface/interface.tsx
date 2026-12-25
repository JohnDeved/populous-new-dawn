import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Game } from '../../game/game.ts'
import type { Places } from '../../game/places.ts'
import type { Files, Interface, Layout, Moment, Picture, Screen } from '../parts.ts'
import { Element, type Stage, type View } from './element.tsx'
import { allLayouts, fromBackToFront } from './layouts.ts'
import { elementAt } from './panel/panel.ts'
import { forgetOldFiles, readPicturesFrom } from './pictures.ts'
import { stepCursor } from './world/cursor.ts'
import { measurePanel, pointedEntry, stepPanels } from './world/info-panels.ts'
import { SystemPointer } from './world/system-pointer.ts'

/**
 * Everything over the world: panel, messages, menus. After each tick every layout says what its
 * element shows. Only what has changed is painted again.
 */
export function createInterface(
  game: Game,
  files: Files,
  root: HTMLElement,
  project: Picture['project']
): Interface & { layouts: Places<Layout> } {
  readPicturesFrom(files.read)
  const layouts = allLayouts(game.complain)
  const page = createRoot(root)
  const stage: Stage = new Map()
  let names: string[] = []
  let pointer: View['pointer']
  let drag: View['drag']
  const system = new SystemPointer()
  let screen: Screen | undefined
  /** The lists belong to an older tick or to another screen. */
  let old = true
  /** The rules have played a turn that is not shown yet. */
  let early = false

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

  function forget() {
    for (const element of stage.values()) element.show([])
  }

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
        const items = layouts.get(name)!(game, on)
        stage.get(name)!.show(items, early)
        if (name === 'pointer') system.show(items)
      } catch (error) {
        game.complain(error, name)
      }
    }
    old = false
  }

  const under = (x: number, y: number) =>
    pointedEntry(game, ({ name }) => stage.get('infoPanels')?.anchor(name), x, y)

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
      if (screen) show(screen)
      stepCursor(game)
      stepPanels(game)
      if (!game.globals.middle_drag) drag = pointer
    },
    draw(moment: Moment) {
      if (old || !sameScreen(moment.screen)) show(moment.screen)
      ;({ screen } = moment)
      stage.get('pointer')!.hidden = system.draw(game, screen, pointer)
      const view: View = { game, screen, moment, project, pointer, drag }
      for (const element of stage.values()) element.draw(view)
    },
    at: (x, y) =>
      elementAt(game, x, y) ?? (under(x, y).explains === undefined ? undefined : 'infoPanels'),
    under: (x, y) => (elementAt(game, x, y) ? {} : under(x, y)),
    press: () => false,
  }
}
