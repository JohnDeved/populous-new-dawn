/**
 * Levels beside the campaign: the worlds and the maps of the expansion Undiscovered Worlds, and the levels of the demo.
 * The expansion is a program of its own, `d3dpoptbuw.exe`. Addresses here are of that one where they say so.
 */
import { showsDemo } from './demo.ts'
import type { Game } from './game.ts'
import type { ReadFile } from './library.ts'
import { LEVELS, MAIN_MENU, NETWORK } from './situation.ts'

/** Its worlds in their order, and after them its maps for several players. In its texts their titles are so too. */
const WORLDS = [60, 56, 63, 62, 57, 58, 78, 72, 74, 61, 59, 76]
const MAPS = [85, 86, 95, 96, 97, 99, 101, 102, 119, 124, 138, 139]
/** The missions of the demo, whose titles and messages the base game has, and its map for two players. */
const DEMO = [28, 29, 30]
const DEMO_MAP = 134
/** What the menu with the single levels offers, as in the expansion: all of it from the start, in any order. */
const OFFERED = [...WORLDS, ...DEMO]

/** The expansion's texts, and where the titles begin in there and the messages of its scripts. */
const TEXTS = 'language/lang00uw.dat'
const [TITLES, MESSAGES, MESSAGE_COUNT] = [2, 26, 18]
/**
 * Its scripts have these messages behind the 156 of the base game, in `script_message_texts`. We show them as texts
 * that praise the full game in the demo, from this number on. The base game never shows those.
 */
const [FIRST_MESSAGE, SHOWN_AS] = [156, 1265]

/** The campaign record has room for levels up to here, and the number for a level that it has nothing of. */
const [LAST_RECORD, NO_RECORD] = [29, 99]

/** Text "Single Level". The base game has it, but no row. */
const SINGLE_LEVEL = 312
/** Row that ours comes before, and that it is like: both open a menu. And how many bytes a row and what it tells have. */
const [BEFORE, LIKE, ROW, ITEM] = [2, 3, 8, 0x40]
/** Places in a `menu_button`: flags, y, its text, the menu that it opens. */
const [FLAGS, Y, TEXT, OPENS] = [0, 0x14, 0x24, 0x28]
/** The last row of the main menu is one further down, by one step. */
const [LAST_ROW, LAST_Y] = [10, 0xdaaa]
/** A mission of the campaign, for which the menu over the game has all its rows. */
const USUAL = 1

const two = (number: number) => String(number).padStart(2, '0')

/** Whether a level is offered beside the campaign. */
export const isOffered = (level: number): boolean => OFFERED.includes(level)

/** The expansion's texts and files take their place in a game. */
export class OtherLevels {
  private readonly game: Game
  private readonly readFile: ReadFile
  private texts: string[] = []
  private messages: number | undefined
  /** One of the offered levels was played last, and the menus have not come since. */
  plays = false

  constructor(game: Game, readFile: ReadFile) {
    this.game = game
    this.readFile = readFile
    game.hooks.add('level_title', {
      replace: (original, at, level, byNumber) => {
        const { engine } = game
        const numbers = engine.address('levels_numbers')
        const number = byNumber ? level! : engine.data.getInt16(numbers + 2 * level!, true)
        const title = this.title(number)
        if (title !== undefined) return engine.writeText(at!, title)
        original(at!, level!, byNumber!)
        // One of them has the title of mission 1
        const place = DEMO.indexOf(number)
        if (place >= 0) engine.writeText(at!, `Demo ${place + 1} : ${game.words(at!)}`)
      },
    })
    // The original would write behind the end of the record, and read there. What it would keep is in our saves anyway
    game.hooks.add('store_level_in_campaign', {
      replace: (original, level) => (level! > LAST_RECORD ? 0 : original(level!)),
    })
    game.hooks.add('restore_level_from_campaign', {
      replace: (original, level) => original(level! > LAST_RECORD ? NO_RECORD : level!),
    })
    // Behind its table the base game has other numbers, and none of them is a text that a mission shows
    game.hooks.add('set_message_text', {
      before: call => {
        const number = this.isWorld ? this.shown().indexOf(call.args[1]!) : -1
        if (number >= 0) call.args[1] = SHOWN_AS + number
      },
    })
  }

  private get isWorld(): boolean {
    return WORLDS.includes(this.game.globals.level_number)
  }

  /** The file that the engine means. 16 scripts of the expansion have the name of another one of the base game. */
  path(path: string): string {
    return this.isWorld ? path.replace(/^levels\/(?=cp(scr|atr))/, 'levluw/') : path
  }

  /** Nothing for a level that the base game knows. The number of a map can also be a mission of a mod. */
  title(
    level: number,
    isMap = (this.game.globals.session_flags & NETWORK) !== 0
  ): string | undefined {
    if (isMap && level === DEMO_MAP) return 'Demo'
    const [world, map] = [WORLDS.indexOf(level), isMap ? MAPS.indexOf(level) : -1]
    if (world < 0 && map < 0) return undefined
    if (!this.texts.length) this.texts = this.read()
    if (world >= 0) return `${two(world + 1)} : ${this.texts[TITLES + world]}`
    // Before each new map the expansion has a *
    return this.texts[TITLES + WORLDS.length + map]!.replace('*', '')
  }

  private read(): string[] {
    const file = this.readFile(TEXTS)
    if (!file) throw new Error(`${TEXTS} is missing`)
    return new TextDecoder('utf-16le').decode(file).split('\0')
  }

  /** The numbers of texts that the engine takes for the messages of a world. */
  private shown(): number[] {
    const { engine } = this.game
    const table = engine.address('script_message_texts') + 2 * FIRST_MESSAGE
    return Array.from({ length: MESSAGE_COUNT }, (_, i) =>
      engine.data.getUint16(table + 2 * i, true)
    )
  }

  /** A level stands in memory: its messages have to be there, also those that a saved game shows. */
  begins(): void {
    this.plays = isOffered(this.game.globals.level_number) && !showsDemo(this.game)
    if (!this.isWorld) return
    const { engine, globals } = this.game
    if (!this.texts.length) this.texts = this.read()
    const messages = this.texts.slice(MESSAGES, MESSAGES + MESSAGE_COUNT)
    let at = (this.messages ??= engine.allocate(2 * (messages.join('').length + messages.length)))
    messages.forEach((words, i) => {
      engine.writeText(at, words)
      engine.data.setUint32(globals.texts + 4 * (SHOWN_AS + i), at, true)
      at += 2 * (words.length + 1)
    })
  }
}

/**
 * The menu of the expansion: the row Single Level, which opens the original's own list of levels. Only for who plays: the
 * judge compares the menus of the base game.
 */
export function offerLevels(game: Game): void {
  const { engine, globals, hooks, others } = game
  let rows = 0

  const main = () => game.list('menus', 'menu')[MAIN_MENU]!
  hooks.add('set_up_menus', {
    before() {
      const menu = main()
      if (menu.rows === rows) return
      // All of them, with the sign of the end
      let count = 1
      while (engine.data.getInt32(menu.rows + ROW * (count - 1), true) >= 0) count++
      rows = engine.allocate(ROW * (count + 1))
      const item = engine.allocate(ITEM)
      const like = engine.data.getUint32(menu.rows + ROW * LIKE + 4, true)
      engine.bytes.copyWithin(item, like, like + ITEM)
      engine.data.setUint32(item + FLAGS, 0, true)
      engine.data.setInt32(item + TEXT, SINGLE_LEVEL, true)
      engine.data.setInt32(item + OPENS, LEVELS, true)
      const [from, ours] = [menu.rows, rows + ROW * BEFORE]
      engine.bytes.copyWithin(rows, from, from + ROW * BEFORE)
      engine.bytes.copyWithin(ours, from + ROW * LIKE, from + ROW * (LIKE + 1))
      engine.data.setUint32(ours + 4, item, true)
      engine.bytes.copyWithin(ours + ROW, from + ROW * BEFORE, from + ROW * count)
      menu.rows = rows
    },
  })
  hooks.add('init_main_menu', {
    after: () =>
      void engine.data.setInt32(
        engine.data.getUint32(main().rows + ROW * LAST_ROW + 4, true) + Y,
        LAST_Y,
        true
      ),
  })

  hooks.add('find_levels', {
    replace() {
      globals.levels_found = OFFERED.length
      OFFERED.forEach((level, i) => {
        engine.data.setInt16(engine.address('levels_numbers') + 2 * i, level, true)
        engine.bytes[engine.address('levels_single') + i] = 1
      })
    },
  })
  // The base game chooses level 1, which is not among them. The expansion: what was chosen last
  let last = 0
  hooks.add('list_single_levels', {
    before: () => void (last = OFFERED.indexOf(globals.level_number)),
    after({ args: [list] }) {
      const menu = game.view('menu_list', list!)
      menu.chosen = Math.max(last < 0 ? menu.chosen : last, 0)
      const entry = menu.entries + menu.chosen * game.sizeOf('menu_entry')
      globals.level_number = game.view('menu_entry', entry).value
    },
  })

  // The expansion has all rows for its worlds: load, save, restart
  hooks.add('init_pause_menu', {
    replace(original) {
      const { level_number: level } = globals
      if (isOffered(level)) globals.level_number = USUAL
      original()
      globals.level_number = level
    },
  })
  // After a level it goes back to its list (0046e6be). After the credits or a demo the main menu comes as ever
  // No level begins when a game that was saved on the star map is loaded
  hooks.add('open_star_map', { before: () => void (others.plays = false) })
  hooks.add('open_front_menu', {
    after() {
      if (others.plays && globals.startup_page_seen) engine.call('open_menu', LEVELS)
      others.plays = false
    },
  })
}
