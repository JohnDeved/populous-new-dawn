/** The controls of the page on a game, for tests. */
import { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import type { Interface, Moment, Picture } from '../app/parts.ts'
import type { Game, Pointed } from '../bridge/game.ts'

/** What `at` says of the control panel. */
export const PANEL = 'panel'

/** Our controls on a page of 640 x 480, with what is under the pointer: of the world, and of the interface. */
export function connect(
  game: Game,
  under: () => Omit<Pointed, 'screen'> = () => ({}),
  at: () => string | undefined = () => undefined
) {
  const page = pretendPage()
  const camera = new CameraMan(game)
  const controls = createControls(
    game,
    { pick: under, through: (x: number, y: number) => ({ x, y }) } as unknown as Picture,
    {
      at,
      inPanel: (x: number, y: number) => (at() === PANEL ? { x, y } : undefined),
      ownRow: { takesKey: () => false },
      pressOwnRow: () => false,
      wheel: () => false,
      under: () => ({}),
    } as unknown as Interface,
    camera
  )
  controls.mission!()
  const draw = () =>
    controls.draw!({
      screen: { ratio: 1, scale: 1, seen: 1, width: 640, height: 480, panel: 100 },
    } as Moment)
  draw()
  camera.at(1, 1)
  return { page, camera, controls, draw }
}
