/** The controls of the page on a game, for tests. */
import { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import type { Interface, Moment, Picture } from '../app/parts.ts'
import type { Game, Pointed } from '../bridge/game.ts'

/** What `at` says of the control panel. */
export const PANEL = 'panel'
/** Units of the map for one of the screen, and the middle of the world on it, for `project`. */
const [LARGE, MIDDLE_X, MIDDLE_Y] = [32, 370, 240]
/** The short way around the world. */
const short = (way: number) => (way << 16) >> 16

/** Our controls on a page of 640 x 480, with what is under the pointer: of the world, and of the interface. */
export function connect(
  game: Game,
  under: () => Omit<Pointed, 'screen'> = () => ({}),
  at: () => string | undefined = () => undefined,
  /** What its browser has kept from before. */
  kept: ReadonlyMap<string, string | null> = new Map()
) {
  const page = pretendPage()
  for (const [name, text] of kept) if (text !== null) localStorage.setItem(name, text)
  const camera = new CameraMan(game)
  const controls = createControls(
    game,
    {
      pick: under,
      through: (x: number, y: number) => ({ x, y }),
      // The land lies flat under the screen
      project: (x: number, y: number) => ({
        x: MIDDLE_X + short(x - camera.seen.x) / LARGE,
        y: MIDDLE_Y - short(y - camera.seen.y) / LARGE,
      }),
    } as unknown as Picture,
    {
      at,
      inPanel: (x: number, y: number) => (at() === PANEL ? { x, y } : undefined),
      ownRow: { takesKey: () => false },
      pressOwnRow: () => false,
      wheel: () => false,
      under: () => ({}),
      near: () => undefined,
      touch() {},
      movePage: () => false,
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
