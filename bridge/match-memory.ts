/**
 * What of the memory belongs to the player and his screen, and what to the match. A match goes back to a turn
 * that is certain, again and again. Then the screen stays as it is, and only the match goes back.
 */
import { isBeacon } from './beacon.ts'
import type { Game } from './game.ts'
import { LOST, PAUSED, WON } from './situation.ts'

/** The state, and in it the tribes. */
const [STATE, TRIBES, TRIBE] = [0x89d178, 0x89d178 + 80, 3173]
const [OBJECTS, OBJECT, SHORT_LIVED, END] = [0x432b0, 179, 1840, 2000]
/**
 * Class and model of objects that stand in the world of one player only: the light where he has clicked, a figure
 * in an info panel, and the dust and splashes that the engine makes while it draws. And what his team shows him.
 */
const [LIGHT, FIGURE, DUST, SPLASH] = [0x3d07, 0x030a, 0x3307, 0x4107]
const OWN_KINDS = new Set([LIGHT, FIGURE, DUST, SPLASH])
/** From, to in the record of an object: without its places in lists, and its number. */
const LOOKS = [
  [0x10, 0x20],
  [0x26, OBJECT],
] as const
const MESSAGES = [0x683b70, 0x684200] as const
/** From, to. tests/match-memory.test.ts tells when something is missing here. */
const SCREEN = [
  [0x59bbcc, 0x59bc14], // flight of the camera to a place
  [0x59cd3c, 0x59cd40], // speed of a tour
  [0x59d130, 0x59d138], // before the menu opened
  [0x5a2180, 0x5a2342], // open windows
  [0x5a9f20, 0x5aa114], // moving tiles of the land
  [0x5cae90, 0x5cae99], // tooltips of huts
  [0x5d4678, 0x5d4680], // special spell
  [0x5fe250, 0x5fe43c], // world view
  [0x684200, 0x68c6d0], // panels, buttons, tooltip
  [0x749e08, 0x749e0c], // page of the encyclopaedia
  [0x749e48, 0x749e4a], // spell and tool in hand before it opened
  [0x760d10, 0x761088], // land in view
  [0x87ca1c, 0x87ca20], // whether that is out of date
  [0x88f004, 0x88f0c0], // view
  [0x8922d8, 0x8922dc], // guard post that is being placed
  [0x895dd4, 0x895ec0], // building that is being placed, click
  [0x895fad, 0x897379], // info panels
  [0x897381, 0x8979d2], // pictures counted, blinking, the order that waits
  [0x899ed3, 0x899f8b], // whom a right click in the panel has shown last, of each kind
  [0x89b9a9, 0x89bc62], // message box, flights of the camera
  [0x89bc72, 0x89bc76], // second random number
  [0x89c669, 0x89c671], // flags of the interface and options
  [0x89c6b1, 0x89c6b9], // locked input
  [0x89c6c1, 0x89c6cf], // world view, size of the view
  [0x89c6d9, 0x89c6f4], // pointer tool, number of the view
  [0x89ce32, 0x89ce33], // colour behind the land
  [0x89ce34, 0x89ce37], // change of the view
  [0x89ce3f, 0x89ce71],
  [0x89ce7e, 0x89ce9c], // chosen spell, earthquake
  [0x89d160, 0x89d161],
  [0x89d163, 0x89d16e], // mood of the music, groups
  [0x89d171, 0x89d173],
  [0x984591, 0x984691], // keys that are down
  [0x985b48, 0x98c62c], // rewards on their way to the control panel
  [0x98e928, 0x98ea28], // keys that are held
  [0x98f74c, 0x98f74d],
  [0x9fcfe0, 0x9fcfff], // spells of the control panel
  [STATE + 0xc356e, STATE + 0xc3586], // places of the camera
  [STATE + 0xccd0e, STATE + 0xccd25], // portrait in the panel, camera that follows somebody
  [STATE + 0xcd6f0, STATE + 0xcd6f8], // where the camera looks at its places
] as const
/** The same in the record of his tribe. */
const OWN = [
  [0, 0x36], // camera
  [0x8b1, 0x911], // box around people, orders that are being given
  [0xc23, 0xc24], // which kinds of people he has chosen
] as const

/** Bits of `session_flags` that a turn decides. The others are the player's. */
export const RESULT = WON | LOST
const DECIDED = RESULT | PAUSED
/** The same of `level_flags_2`: an Armageddon is on. */
const ARMAGEDDON = 0x2500000
/**
 * Bits of `load_level_flags` that are the player's. What is under the pointer decides the order (0x20000): without it a
 * click on an enemy is a walk, see `choose_context_command`. A click there is for a tribe (0x10), and he drags the
 * size of an order (0x40000). The view shakes with the next picture (0x40), or did with the last one (0x20).
 */
const CLICK_AND_SHAKE = 0x60070
/** Bits of `tribe.flags2`: there is a place of the camera. */
const CAMERA_PLACES = 0x3c
/** Bits of `tribe.flags` for the click: only ghosts are chosen, and somebody chosen has or will board a boat or balloon. */
export const CHOSEN = 0x44

/** The part of the player. It is taken before the match goes back, and put again afterwards. */
export class Screen {
  private readonly parts: { at: number; readonly content: Uint8Array }[]
  private readonly game: Game
  private session = 0
  private options = 0
  private click = 0
  private places = 0
  private chosen = 0

  constructor(game: Game) {
    this.game = game
    const own = TRIBES + game.globals.player_tribe * TRIBE
    this.parts = [
      MESSAGES,
      ...SCREEN,
      ...OWN.map(([from, to]) => [own + from, own + to] as const),
    ].map(([from, to]) => ({ at: from, content: new Uint8Array(to - from) }))
  }

  take(): void {
    const { globals, player, engine } = this.game
    for (const { at, content } of this.parts)
      content.set(engine.bytes.subarray(at, at + content.length))
    this.session = globals.session_flags
    this.options = globals.level_flags_2
    this.click = globals.load_level_flags & CLICK_AND_SHAKE
    this.places = player.flags2 & CAMERA_PLACES
    this.chosen = player.flags & CHOSEN
  }

  /** Those of the turns that have just become certain. */
  takeMessages(): void {
    const { at, content } = this.parts[0]!
    content.set(this.game.engine.bytes.subarray(at, at + content.length))
  }

  /** Another state of the match is in memory, and `old` is the one that the player has seen. His own objects go with him. */
  bringAlong(old: Uint8Array): void {
    const { game } = this
    const { globals, engine } = game
    // By the numbers of before: a new object can have the number of an old one
    const panels = new Map(
      game
        .list('info_panels', 'info_panel')
        .filter(({ used }) => used)
        .map(panel => [panel.panel_object, panel])
    )
    const before = new DataView(old.buffer, old.byteOffset)
    for (let id = SHORT_LIVED; id < END; id++) {
      const at = OBJECTS + id * OBJECT
      const kind = before.getUint16(at + 0x2a, true)
      const shown = isBeacon(kind & 255, kind >> 8, old[at + 0x2d]!)
      if (!OWN_KINDS.has(kind) && !shown) continue
      const made = engine.borrow(8, place => {
        engine.bytes.set(old.subarray(at + 0x3d, at + 0x43), place)
        const seat = globals.player_tribe
        const one = engine.call('create_secondary_object', kind & 255, kind >> 8, seat, place)
        // Smoke goes to the roof of a building that has come there, and so into the list of another cell
        if (one) engine.call('move_object', one, place)
        return one
      })
      if (made)
        for (const [from, to] of LOOKS)
          engine.bytes.set(old.subarray(at + from, at + to), made + from)
      const panel = panels.get(id)
      if (!panel) continue
      if (made) panel.panel_object = game.view('object', made).id
      else {
        panel.used = 0
        globals.info_panel_count--
      }
    }
  }

  /** The part of this tribe is the player's now, as it was in the old one. For somebody who watches. */
  moveTo(seat: number): void {
    const { globals, player, engine } = this.game
    const way = (seat - globals.player_tribe) * TRIBE
    for (const part of this.parts.slice(-OWN.length)) {
      engine.bytes.copyWithin(part.at + way, part.at, part.at + part.content.length)
      part.at += way
    }
    const places = player.flags2 & CAMERA_PLACES
    globals.player_tribe = seat
    const next = this.game.player
    next.flags2 = (next.flags2 & ~CAMERA_PLACES) | places
  }

  put(): void {
    const { globals, engine } = this.game
    for (const { at, content } of this.parts) engine.bytes.set(content, at)
    const { player } = this.game
    globals.session_flags = (this.session & ~DECIDED) | (globals.session_flags & DECIDED)
    globals.level_flags_2 = (this.options & ~ARMAGEDDON) | (globals.level_flags_2 & ARMAGEDDON)
    globals.load_level_flags = (globals.load_level_flags & ~CLICK_AND_SHAKE) | this.click
    player.flags2 = (player.flags2 & ~CAMERA_PLACES) | this.places
    player.flags = (player.flags & ~CHOSEN) | this.chosen
  }
}
