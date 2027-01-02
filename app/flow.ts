/**
 * Which screen is on, from the title page to the credits. The engine decides it, as in the original:
 * `interface_state` is 2 in a mission, 7 in the menus, 10 on the star map and 12 in the credits.
 * `set_interface_state_2_3` asks for another one. This file runs the ticks of the screen that is
 * on, loads what the next one needs, and tells all parts when it begins.
 *
 * What belongs to a screen:
 *
 * - **Steps:** one function of the engine for each tick, such as `draw_fe` for the menus: see
 *   `SCREENS` in bridge/game.ts. It sets the screen up when `interface_state_3` is 1, reads the
 *   input with `deliver_input_events`, and leaves when it is 5.
 * - **Files:** `PACKS` below. They are in memory before the first tick.
 * - **Interface:** layouts in a group of the screen, see `SCREEN_OF` in app/interface/layouts.ts.
 *   `Interface.under` says what the pointer is on.
 * - **Three.js:** a layer in `ON_SCREEN` of app/picture/picture.ts.
 * - `Part.screen` tells the parts that a screen without a world begins, `Part.mission` a mission.
 */
import { Clock, SHOW_TURN, type Tick } from '../bridge/clock.ts'
import { demoEnds, endList, FIRST_DEMO, nextDemo, showsDemo } from '../bridge/demo.ts'
import { startCampaign } from '../bridge/campaign.ts'
import type { Game } from '../bridge/game.ts'
import { CREDITS, landOf, LEVELS, MENUS, PLAYING, STAR_MAP } from '../bridge/situation.ts'
import type { Controls, Files, Part } from './parts.ts'

/** Packs that the screens besides a mission need, by `interface_state`. */
const PACKS: Record<number, string[]> = {
  [MENUS]: ['menu'],
  [STAR_MAP]: ['menu', 'star map', 'levels'],
  [CREDITS]: ['menu'],
}
/** Stay in memory while a mission runs. The way back leads there. */
const ALWAYS = ['core', 'menu', 'star map', 'levels']
/** Loaded while the player reads the first menu. */
const SOON = ['star map', 'mission 1']
const TUTORIAL_MISSION = 79
/** Missions of mods have numbers from here on. */
const OWN_MISSIONS = 100
/** With this number a result leads back to the star map. */
const NO_MISSION = 54

/** How a mission is started, see `Game.start`. */
export type How = Parameters<Game['start']>[1]

export interface Flow {
  /** Something stands in memory, and all parts know it. */
  readonly ready: boolean
  /** Until then nothing moves and nothing new is drawn. */
  readonly loads: boolean
  /** Where the shown time is between two ticks and turns. */
  readonly clock: Pick<Clock, 'tickPart' | 'turnPart'>
  /** Once per picture: the ticks that are due. `time` in milliseconds. */
  run(time: number): void
  /** The start of the program. With the number of a menu that one, without the film and the title page. */
  title(menu?: number): Promise<void>
  play(mission: number, how?: How): Promise<void>
  /** A campaign that goes on with this mission, on the star map. All before it count as won. */
  campaign(mission: number): Promise<void>
  /** Restart Level, for the mission that runs. */
  restart(): Promise<void>
  /**
   * Something else takes the place of what is on, such as a saved game. `setUp` loads the files and
   * puts it into memory. Afterwards the screen `interface_state` goes on. If `interface_state_3` is
   * 1 it is set up first, a mission too: then only the state of the level has to stand in memory.
   */
  change(setUp: () => void | Promise<void>): Promise<void>
  /** The start of the program, if it has not been yet. For a `setUp` that needs one. */
  boot(): Promise<void>
  /**
   * After a change that has failed, for example without a network: the same once more. After an error
   * of the engine: see `rescue`.
   */
  retry(): void
}

interface Needs {
  game: Game
  files: Files
  /** All of them, `controls` too. */
  parts: readonly Part[]
  controls: Controls
  /** What goes around each tick. */
  camera: { before(): void; after(left: number): void }
  /** Something else begins now, in place of what is on. Not when the same is tried once more. */
  leaves?(): void
  /** Before the parts take a mission over. */
  prepare?(): void
  /** Mods: their files come before the start of the program, and they run after it. */
  around?: { files(): Promise<void>; run(): Promise<void> }
  /** Says why nothing goes on, and what a key does then. Nothing: all is well again. */
  fail(error?: unknown, key?: 'tries again'): void
  /** Says that the engine has broken. The answer is what a key does: something whole takes the place. */
  rescue(error: unknown): () => void
}

export function createFlow(needs: Needs): Flow {
  const { game, files, parts, controls, camera, leaves, prepare, around, fail, rescue } = needs
  const { globals, engine } = game
  let clock = new Clock()
  /** Time of the picture before. */
  let before = 0
  let ready = false
  let loads = false
  let booted = false
  /** Something has been on. Before that the title begins with the film. */
  let opened = false
  /** Counts the changes: only the newest one is carried out. */
  let changes = 0
  let busy = Promise.resolve()
  /** What a key does after an error, if nothing has begun since. */
  let failed: (() => void) | undefined
  /** We start a mission or the demo now, and its files are there. */
  let starts = false
  /** The engine wants to start one. It begins after the tick, once its files are there. */
  let wanted: (() => void) | undefined
  /** The state of another demo has come into memory. */
  let another = false
  /** The files of the first demo come because nobody has touched the menu, and they are there. */
  let [firstComes, firstThere] = [false, false]
  /** The files of the demo after this one are there. */
  let ahead = true

  const ask = (how: How, number: (given: number[]) => number) => ({
    replace(original: (...given: number[]) => number, ...given: number[]) {
      const mission = number(given)
      if (starts || mission === NO_MISSION) return original(...given)
      wanted = () => void play(mission, how)
      return 0
    },
    priority: -1,
  })
  game.hooks.add(
    'start_campaign_level',
    ask('campaign', given => given[0]!)
  )
  game.hooks.add(
    'start_single_level',
    ask('single', () => globals.level_number)
  )
  game.hooks.add(
    'start_tutorial',
    ask('tutorial', () => TUTORIAL_MISSION)
  )
  game.hooks.add('start_demo', {
    replace(original, item) {
      if (starts) original(item!)
      else if (item || firstThere) wanted = () => void demo()
      // By itself. The menu goes on and asks again in each tick, or later if they do not come
      else if (!firstComes) {
        firstComes = true
        files.later(`demo ${FIRST_DEMO}`).then(
          () => (firstThere = true),
          () => {
            firstComes = false
            globals.menu_idle_since = game.milliseconds
          }
        )
      }
      return 0
    },
    priority: -1,
  })
  game.hooks.add('load_demo_state', { after: () => void (another = true) })
  game.events.on('restart_level', () => void restart())
  // The camera is on its way into a planet: time enough for most of its files
  game.hooks.add('launch_level', {
    after() {
      const { star_map_bodies: bodies, star_map_body: chosen } = globals
      const { level } = game.view('star_map_body', bodies + chosen * game.sizeOf('star_map_body'))
      files.load(`mission ${level}`).catch(() => {})
    },
  })

  async function boot() {
    await files.load('core')
    if (booted) return
    await around?.files()
    game.boot()
    booted = true
    await around?.run()
  }

  /** All parts take over what stands in memory. */
  async function enter() {
    if (globals.interface_state === PLAYING) {
      if (game.begins) {
        await files.load(`mission ${globals.level_number}`)
        game.open()
      }
      const played = showsDemo(game)
        ? [globals.demo_number, nextDemo(game)].map(number => `demo ${number}`)
        : [`mission ${globals.level_number}`]
      prepare?.()
      await Promise.all(parts.map(part => part.mission?.()))
      // Not before: until then the picture can still be at work on the last landscape, for a look just chosen
      await files.keep(...ALWAYS, ...played, `sounds ${landOf(game)}`)
      // They may be among those that are gone
      firstComes = firstThere = false
      game.events.tell('mission')
    } else {
      await files.load('core', ...PACKS[globals.interface_state]!)
      await Promise.all(parts.map(part => part.screen?.()))
    }
    another = false
    // A crowd is shown a tick later, so that there are always some pictures between a turn and its places
    const late = game.isCrowd ? game.tickLength : 0
    clock = new Clock(Math.floor(1000 / globals.turns_per_second), late)
  }

  /**
   * `quiet`: all is in memory already, so the last picture stays until the parts have taken it over.
   * `again`: this has failed before.
   */
  function change(
    setUp: () => void | Promise<void>,
    { quiet = false, again = false } = {}
  ): Promise<void> {
    if (!again) leaves?.()
    const own = ++changes
    wanted = failed = undefined
    ready = false
    loads = !quiet
    fail()
    // One after the other, because the parts need time to take something over
    busy = busy.then(async () => {
      if (own !== changes) return
      await setUp()
      await enter()
      if (own !== changes) return
      ready = opened = true
      loads = false
    })
    // An older one does not matter any more
    busy = busy.catch(error => {
      if (own !== changes) return
      failed = () => void change(setUp, { again: true })
      ready = loads = false
      fail(error, 'tries again')
    })
    return busy
  }

  const title = (menu?: number) =>
    change(async () => {
      await boot()
      if (menu === LEVELS) await files.load('levels')
      engine.call('set_interface_state', MENUS, MENUS, 1, 0)
      globals.startup_page_seen = Number(menu !== undefined)
      if (menu !== undefined) {
        await files.load(...PACKS[MENUS]!)
        game.tick()
        engine.call('open_menu', menu)
      } else if (!opened) engine.call('play_opening_film')
      files.later(...SOON).catch(() => {})
    })

  const play = (mission: number, how: How = 'single') =>
    change(async () => {
      await boot()
      await files.load(`mission ${mission}`)
      starts = true
      try {
        game.start(mission, how)
      } finally {
        starts = false
      }
    })

  const campaign = (mission: number) =>
    change(async () => {
      await boot()
      await files.load(...PACKS[STAR_MAP]!)
      startCampaign(game, mission)
    })

  const demo = () =>
    change(async () => {
      await boot()
      await files.load(`demo ${FIRST_DEMO}`)
      starts = true
      try {
        game.demo()
      } finally {
        starts = false
      }
      loadNext()
    })

  /** The next demo comes while this one plays, so nothing has to wait for it. */
  function loadNext() {
    ahead = false
    const own = changes
    const done = () => (ahead ||= own === changes)
    files.later(`demo ${nextDemo(game)}`).then(done, () => {})
  }

  /** While no mission of the player runs there is nothing to restart. */
  const restart = () => {
    if (!ready || globals.interface_state !== PLAYING || showsDemo(game)) return busy
    // The original would look for a mission of a mod in the campaign. It starts anew instead
    const { level_number: number } = globals
    return number >= OWN_MISSIONS ? play(number) : change(() => game.restart())
  }

  /** An error of the engine: what stands in memory may be broken, so it does not go on. */
  function stop(error: unknown) {
    ready = loads = false
    failed = rescue(error)
  }

  function tick(due: Tick) {
    camera.before()
    const turn = controls.aim() ?? due.turn
    game.tick({ turn, controls: () => controls.deliver() })
    camera.after(clock.left)
    for (const part of parts) part.tick?.({ turn })
  }

  /** Plays the ticks that are due, and the next one if the controls cannot wait. */
  function step(time: number) {
    if (!ready) return
    game.turnParts = partsOf(game.tickLength / Math.max(time - before, 1))
    before = time
    let hasTick = false
    const hurries = () => controls.hurries === true
    for (const due of clock.advance(time, () => game.tickLength, hurries)) {
      const inMission = globals.interface_state === PLAYING
      if (!ahead && demoEnds(game)) {
        // They have not come in time, and may never do. So the menu comes
        endList(game)
        ahead = true
      }
      if (due === SHOW_TURN) {
        game.finishTurn()
        if (inMission) for (const part of parts) part.turn?.()
        continue
      }
      hasTick = true
      tick(inMission ? due : { turn: false })
      if (wanted) wanted()
      else if (globals.exit_requested) {
        // A page cannot close itself
        globals.exit_requested = 0
        void title()
      } else if (ready) {
        if (game.left && globals.interface_state === PLAYING) game.leave()
        if (game.begins) void change(() => {})
        else if (another) void change(loadNext, { quiet: true })
      }
      // Somebody can also have asked for something else on the way
      if (!ready) return
    }
    if (!hasTick) game.goOn()
    if (globals.interface_state === PLAYING) controls.hear?.()
  }

  return {
    get ready() {
      return ready
    },
    get loads() {
      return loads
    },
    get clock() {
      return clock
    },

    run(time) {
      try {
        step(time)
      } catch (error) {
        stop(error)
      }
    },

    title,
    play,
    campaign,
    restart,
    change,
    boot,
    retry() {
      failed?.()
    },
  }
}

/**
 * So many parts a turn of a crowd has, if so many pictures come in a tick. With three pictures or more the last part is
 * done before the next tick: there the list of all people is made, which takes as long as a part.
 */
export const partsOf = (pictures: number): number =>
  pictures <= 1 ? 1 : Math.max(Math.floor(pictures + 0.1), 2)
