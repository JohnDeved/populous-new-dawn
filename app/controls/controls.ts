import type { Game, Pointed } from '../../bridge/game.ts'
import { showsDemo } from '../../bridge/demo.ts'
import { MOUSE } from '../../bridge/input.ts'
import {
  DRAGS_BOX,
  GLOBE,
  HOLDS_ORDER,
  HOLDS_PERSON,
  inMission,
  isBookOpen,
  isCovered,
  isMenuOpen,
  LOCKED,
  MENUS,
  MOUSE_MODE,
  NETWORK,
  showsBox,
  showsOptions,
  STATISTICS_OPEN,
  TITLE_PAGE,
} from '../../bridge/situation.ts'
import { frameNow, inFrame } from '../frame.ts'
import { isInFront, onFront } from '../front.ts'
import { asksForFull, hideAdvice, isFull, mayFill, setFullKey, toggleFull } from '../full-screen.ts'
import { keyOfButton } from '../mouse-keys.ts'
import type { Controls, Interface, KeyPress, Moment, Picture } from '../parts.ts'
import { OwnActions } from './actions.ts'
import { carryOut, dropCast, holdsCast, isAtOnce } from './at-once.ts'
import type { CameraMan, Held } from './camera.ts'
import { ALLIES, CAMERA, GAME } from './groups.ts'
import { BACK, type Drag, FORWARD, LEFT, merge, NO_DRAG, RIGHT } from './hands.ts'
import { Hold } from './hold.ts'
import { HELD, HIGHER, Keys, MODIFIERS, NEARER } from './keys.ts'
import { createOwnKeys } from './own-keys.ts'
import { panelKeys } from './panel-keys.ts'
import { isOnPage } from './page.ts'
import { createPeopleKeys } from './people-keys.ts'
import { rowOf } from './second.ts'
import { createTouch, DRAG_END, DRAG_START, MOVES } from './touch.ts'

/** The game's own screen. Its last pixels scroll. */
const [WIDTH, HEIGHT] = [640, 480]
/** A place on the control panel without a button. A click there does nothing. */
const NOWHERE = { x: 1, y: HEIGHT - 2 }
/** Up to this part of the window the middle button of the original moves the land. Further down it turns the view. */
const MOVES_ABOVE = 13 / 16
/** Way in units before a press on the world from far away moves it. */
const DRAG_STARTS = 6
/** CSS pixels at the edge that scroll in a window, where the pointer does not stop at the last one. */
const EDGE = 6
/**
 * The wheel changes the view once it has turned this far, in CSS pixels: a third of a notch
 * of most mice. Events closer together than this, in milliseconds, are one turn of it or one
 * swipe, and that is one step.
 */
const [NOTCH, SWIPE] = [30, 100]
/**
 * A list moves by one entry with each notch. That is 100 pixels, less if the browser zooms, but one
 * event, and nothing else is so far in one. What comes in small steps has to go nearly as far.
 */
const [WHOLE_NOTCH, SMALL_NOTCH, COLLECTED] = [100, 50, 90]
/** CSS pixels in a line. Some browsers count the wheel in lines. */
const LINE = 33
/** Numbers of actions of the original (process_cmd), and of a camera command. */
const [INSPECT_END, HOME] = [0x73, 0x96]
const FLIES = 0x16
/** Code of the key. */
const ESC = 1
/** Bit of `selection_flags`. */
const SELECTED = 0x80
/** The browser's numbers of the mouse buttons. */
const [FIRST, MIDDLE, SECOND] = [0, 1, 2]
const BUTTONS = [MOUSE.left, MOUSE.middle, MOUSE.right]
/** Where the engine keeps what is down, one byte for each key and button. */
const HELD_BY_ENGINE = ['keys_held', 'keys_down'] as const
/** The name of the key for the full screen. */
const FULL = 'full screen'
/** Milliseconds between two taps of a key that belong together. */
const TWICE = 350
/** The shorter side of a phone is less than this, in CSS pixels. */
const PHONE = 600

/**
 * With improved gameplay a click counts where it began while the pointer stays within `DRAG_STARTS`, for so many
 * ticks: 300 ms. People walk on and the camera moves, and the original takes that for a box. So the
 * click is lost. Who holds the button for longer draws a box, also with the camera alone.
 */
const CLICK_LASTS = 12

/** Where a click was made, in units, and what was there. */
interface Spot {
  x: number
  y: number
  pointed: Pointed
  /** That is a part of the interface. */
  covered: boolean
}
/** Where the first button went down, and the ticks since then. */
interface Press extends Spot {
  ticks: number
}

/** A key of the browser that goes down, or a button that counts as one. */
type PressedKey = KeyPress &
  Pick<KeyboardEvent, 'target' | 'repeat' | 'timeStamp' | 'preventDefault'>

/** Something that the player did since the last tick. */
interface Event {
  at?: Spot
  /** The first button comes up again. */
  from?: Press | undefined
  /** Code of a key or a mouse button, and whether it goes down. */
  code?: number
  down?: boolean
  /** Of a key: `keys_held`, `keys_down` and `keys_up` after the event, or before it. */
  state?: [held: number, down: number, up: number]
  act(): unknown
  /** The engine drops what else comes in the tick. */
  last?: boolean
}

/** Mouse and keyboard. The engine decides what a key or a click means. */
export function createControls(
  game: Game,
  picture: Picture,
  interfaces: Interface,
  camera: CameraMan
): Controls {
  const { globals, engine } = game
  const keys = new Keys(game)
  const actions = new OwnActions(game.complain)
  const ownKeys = createOwnKeys(game, keys, actions)
  /** Actions of mods whose keys are down, by the place of the key. */
  const acting = new Map<string, string>()
  /** The pointer in units, and its way in a drag that the camera has not made yet. */
  const pointer = { x: 0, y: 0, wayX: 0, wayY: 0, inside: false }
  /** The browser has told where the pointer is. */
  let known = false
  /** Between two touches there is no pointer. */
  let none = false
  /** From our pointer to the one of the engine. It moves it, a browser cannot. */
  const shift = { x: 0, y: 0 }
  /**
   * The place where the menu over the game has found the pointer, and what of the interface was
   * there. For the world the pointer stays there, as in the original.
   */
  let still: { x: number; y: number; under?: Partial<Pointed> } = pointer
  /** What the engine knows of the pointer, in pixels of its screen. */
  let told = { x: 0, y: 0 }
  /** Units per CSS pixel, and the size of the window in units. */
  let unit = 1
  const size = { width: WIDTH, height: HEIGHT, panel: 0, seen: 1 }
  /** Mouse buttons that are down. */
  const buttons = new Set<number>()
  /** The first one is down since then. */
  let pressed: Press | undefined
  /** That press was something of ours, and the engine has not heard of it. */
  let isOwnPress = false
  /** Who was there when the first button came up last. */
  let clicked: number | undefined
  /** In this tick the engine finds what was there when it went down. */
  let asPressed = false
  /** The middle button is down. */
  let drags = false
  /** It does so wherever it went down, and the engine has not heard of the button: with the free zoom. */
  let isOurDrag = false
  /**
   * The way of the wheel, the time of its last event, whether it has made its step, and its way since
   * a list has moved.
   */
  const wheel = { way: 0, time: 0, done: false, small: 0 }
  /** Where the wheel has turned last, and the land that was there: it stays there. */
  let aimed: { x: number; y: number; held?: Held | undefined } = { x: -1, y: -1 }
  /** The mouse holds the whole world, since it went down there, and has moved it. */
  let globe: { x: number; y: number; moved: boolean } | undefined
  const hold = new Hold(game, picture, camera)
  /** The place of the key that zooms now. */
  let zooming: string | undefined
  let scrolls: Controls['edge'] = 'on'
  /** In order. */
  const waiting: Event[] = []
  /** Codes of what went down, and no tick has seen it down yet. */
  const fresh = new Set<number>()
  /** Something of the interface went down, and no picture has shown it yet. */
  let unseen = false
  /** What `obstacles` has said in the last tick. */
  let before = 0
  /** The button went down as a name was typed. Its release may begin another one. */
  let betweenNames = false

  const mod = game.mod()
  const states = [
    engine.address('keys_held'),
    engine.address('keys_down'),
    engine.address('keys_up'),
  ]
  /** While we ask for the movement: what the held keys have asked for. */
  let asked: number | undefined
  mod.hook('merge_camera_input', {
    before(call) {
      if (asked === undefined) return
      asked = merge(asked, call.args[1]!)
      call.skip = true
    },
  })
  // After a click on the map the pointer goes to its middle. A held button moves on from there
  mod.on('move_mouse_pointer', (x, y) => {
    if (!buttons.has(FIRST) || drags) return
    shift.x += x - told.x
    shift.y += y - told.y
  })

  const playing = () => inMission(game)
  /** The statistics close with any key and any click. */
  const isCalm = () => !(globals.level_flags_1 & STATISTICS_OPEN)
  const locked = () => !playing() || isMenuOpen(game) || Boolean(globals.level_flags_1 & LOCKED)

  /** The outermost pixels scroll. */
  function edges(): number {
    if (!pointer.inside || globals.camera_drag || shift.x || shift.y) return 0
    if (scrolls === 'off' || (scrolls === 'full' && !isFull())) return 0
    const { x, y } = pointer
    const wide = isFull() ? 1 : EDGE
    const { width, height } = frameNow()
    const [right, bottom] = [(width - wide) * unit, (height - wide) * unit]
    const sideways = x < wide * unit ? LEFT : x >= right ? RIGHT : 0
    return sideways | (y < wide * unit ? FORWARD : y >= bottom ? BACK : 0)
  }

  /** What the pointer is on, in units. */
  function placeOf(event: MouseEvent) {
    const at = inFrame(event)
    const { width, height } = frameNow()
    const { x, y } = picture.through(at.x, at.y, width, height)
    return { x: x * unit, y: y * unit }
  }

  /** The pointer on the game's own screen. */
  function onScreen(): Pointed['screen'] {
    if (!known && !playing()) return { x: WIDTH / 2, y: HEIGHT / 2 }
    let { x, y } = pointer
    // A held button on the map goes on beside it
    const holdsMap = (shift.x || shift.y) !== 0
    const onPanel = interfaces.inPanel(x, y, holdsMap)
    if (onPanel) ({ x, y } = onPanel)
    else {
      // From here on as if the world had its full size
      const { width, height, seen } = size
      const inWorld = interfaces.at(x, y) === undefined
      x /= seen
      y /= seen
      if (inWorld && (globals.draw_mode === GLOBE || !playing())) {
        // It stands in the middle, and its way counts. So do the menus
        x -= (width / seen - WIDTH) / 2
        y -= (height / seen - HEIGHT) / 2
      } else if (inWorld) {
        y *= (HEIGHT * seen) / height
      }
    }
    const edge = edges()
    return {
      x: along(x + shift.x, WIDTH - 1, edge & LEFT, edge & RIGHT),
      y: along(y + shift.y, HEIGHT - 1, edge & FORWARD, edge & BACK),
    }
  }
  function look(): Pointed {
    // On a page the row that was touched last stays the chosen one
    if (none) return { screen: isCovered(game) ? told : { x: WIDTH / 2, y: HEIGHT / 2 } }
    const { x, y } = pointer
    const under = known || playing() ? interfaces.under(x, y) : {}
    if (!isMenuOpen(game)) still = { x, y, under }
    return {
      // On the whole world nothing gets orders
      ...(playing() && !camera.isFar && picture.pick(still.x, still.y)),
      ...still.under,
      screen: onScreen(),
      ...under,
    }
  }

  function pushKey(code: number, down: boolean, typed?: string) {
    const held = Number(down)
    // Our settings lie over the options of the original, whose rows nobody sees
    const taken = () =>
      down && (interfaces.ownRow.takesKey(code) || (code !== ESC && showsOptions(game)))
    const act = () => taken() || game.key(code, down, typed)
    waiting.push({ code, down, state: [held, held, 1 - held], act })
  }
  /** What the original has no key for, so it does not look whether the input is locked. */
  function pushExtra(act: () => void, always = false) {
    waiting.push({ act: () => (!always && locked()) || act() })
  }

  /** Ours and those of mods. What has gone down always comes up. */
  const pushAction = (name: string, down = true) =>
    pushExtra(() => actions.get(name)?.(game, down), !down || actions.isAlways(name))

  /** A click happens where the pointer was, on the picture that the player saw. */
  function click(button: number, down: boolean, own?: 'takes down' | 'all around', held = 0) {
    const { x, y } = pointer
    if (down && button === FIRST && interfaces.pressOwnRow(x, y)) return void buttons.delete(button)
    const code = BUTTONS[button]!
    const at = { x, y, pointed: look(), covered: interfaces.at(x, y) !== undefined }
    const from = button === FIRST && !down ? pressed : undefined
    const act = () => {
      if (button === FIRST && down) {
        const mayBe = own !== undefined && !at.covered && isCalm() && !locked()
        isOwnPress = mayBe && (own === 'takes down' ? people.click() : people.allAround(clicked!))
      }
      if (button === FIRST && isOwnPress) return
      const isOnLand = !at.covered && !globals.pointer_on_panel && !globals.info_panel_pointed
      const mayBe = isOnLand && isCalm() && !locked() && !showsBox(game)
      const other = mayBe ? ownKeys.click(button, held, down) : undefined
      if (other) doNow(other)
      if (other === undefined) game.mouse(code, down)
      // It went down for the engine, and would stay down there
      else if (!down)
        for (const list of HELD_BY_ENGINE) engine.bytes[engine.address(list) + code] = 0
    }
    if (button === FIRST && !down) clicked = (from ? from.pointed : at.pointed).person
    waiting.push({ at, from, code, down, act })
    if (button === FIRST) pressed = down ? { ...at, ticks: 0 } : undefined
  }

  /** What the engine finds under the pointer in this tick. */
  function pointed(): Pointed {
    const event = waiting.find(({ at }) => at)
    const from = event ? event.from : pressed
    if (from) from.ticks++
    return foundAt(event?.at, from)
  }
  /** The same for a click, or where the pointer is now. */
  function foundAt(at: Spot | undefined, from: Press | undefined): Pointed {
    asPressed = from !== undefined && isClick(from, at ?? pointer)
    const now = from && asPressed ? from.pointed : (at?.pointed ?? look())
    told = now.screen
    return at && !at.covered && isAtOnce(game) ? { ...now, onWorld: true } : now
  }
  const isHeld = () => [HOLDS_ORDER, HOLDS_PERSON].includes(globals.pointer_tool)
  /** It went down for an order, or on a person, and is no box yet. */
  function isClick(from: Press, { x, y }: { x: number; y: number }): boolean {
    if (from.ticks > CLICK_LASTS || !isAtOnce(game) || !isHeld()) return false
    return Math.hypot(x - from.x, y - from.y) <= DRAG_STARTS * size.seen
  }

  /**
   * A click on the world that needs no tick of its own, however many the tick has had, and none at all if one
   * is ahead already. And a key that is only held. All others wait for what a tick does with them.
   */
  function isQuick({ at, code, down }: Event): boolean {
    if (code === undefined || at?.covered) return false
    if (at && code === MOUSE.middle) return false
    if (!at && (down ? !HELD.has(code) : fresh.has(code) && !MODIFIERS.has(code))) return false
    if (unseen || holdsCast(game) || !game.hears || !isAtOnce(game) || locked() || keys.types)
      return false
    return globals.draw_mode !== GLOBE && !isCovered(game)
  }
  /**
   * Only a tick finds out that the pointer has left the place of a press, and that this is a box. On a slow page the
   * button can come up before one has. So the engine looks here too, or the selected people get an order for the place
   * where the box ends.
   */
  function noticeBox() {
    if (asPressed || !isAtOnce(game) || !isHeld()) return
    engine.call('step_pointer_input')
    carryOut(game)
  }
  function pass(event: Event) {
    const { at, from, code, down } = event
    waiting.shift()
    if (from) noticeBox()
    if (down) fresh.add(code!)
    if (at) betweenNames = Boolean(down) && keys.types
    if (down && at?.covered) unseen = true
    event.act()
    carryOut(game)
  }

  /** With the free zoom the middle button turns the view, and tilts it. Or it does what it did in the original. */
  function startDrag() {
    drags = isOurDrag = true
    pointer.wayX = pointer.wayY = 0
    const moves = controls.wheelMoves && pointer.y <= size.height * MOVES_ABOVE
    pushExtra(() => game.action(DRAG_START, NOWHERE.x, moves ? MOVES : NOWHERE.y))
  }

  // The full screen

  /** What went down on its button, or on the title page of a phone. */
  let fills: { pointerId: number; onButton: boolean } | undefined
  const isOnFull = (event: PointerEvent) => {
    const { x, y } = placeOf(event)
    return !isOnPage(event) && interfaces.at(x, y) === 'touch.full'
  }
  /**
   * The first tap of a player on a phone only leaves the title page, and the bars of the browser take a
   * third of his window. So it fills the screen too.
   */
  const opensPhone = () =>
    touch.used &&
    Math.min(screen.width, screen.height) < PHONE &&
    globals.interface_state === MENUS &&
    globals.menu === TITLE_PAGE &&
    mayFill()

  const touch = createTouch(game, picture, interfaces, camera, {
    get unit() {
      return unit
    },
    placeOf,
    get middle() {
      return { x: (size.panel + size.width) / 2, y: size.height / 2 }
    },
    get bottom() {
      return size.height
    },
    point(at, label = at) {
      none = !at
      if (at) {
        ;({ x: pointer.x, y: pointer.y } = at)
        known = true
      }
      interfaces.touch(label)
    },
    click(button, down) {
      if (down) buttons.add(button)
      else buttons.delete(button)
      click(button, down)
      if (button === FIRST && !down) shift.x = shift.y = 0
    },
    drop() {
      buttons.delete(SECOND)
      pushExtra(() => game.action(INSPECT_END))
      // The release of the right button must not let the selected people go
      waiting.push({
        at: { x: -1, y: -1, pointed: { screen: NOWHERE }, covered: true },
        act: () => game.mouse(MOUSE.right, false),
      })
    },
    key: pushKey,
    get types() {
      // Between two names too, or the keyboard on the glass would go
      return keys.types || betweenNames
    },
    get locked() {
      return locked()
    },
    extra: pushExtra,
  })

  /** The window is no longer in front: the original drops everything (004a4450). */
  function forget() {
    keys.forget()
    ownKeys.forget()
    zooming = undefined
    camera.zoom?.hold(0)
    const stopped = [...acting.values()]
    acting.clear()
    touch.forget()
    buttons.clear()
    pressed = undefined
    globe = undefined
    drags = isOurDrag = false
    shift.x = shift.y = waiting.length = 0
    betweenNames = false
    waiting.push({
      act() {
        engine.call('cancel_pointer_tool')
        game.action(DRAG_END)
        engine.call('forget_input')
      },
      last: true,
    })
    for (const name of stopped) pushAction(name, false)
  }

  /** Movement that the keys ask for, as the engine will find it in the next tick. */
  function movement(): number {
    for (const event of waiting) exchange(event)
    asked = 0
    engine.call('run_held_key_bindings', 0, states[0]!, 0)
    const bits = asked
    asked = undefined
    for (let i = waiting.length; i > 0;) exchange(waiting[--i]!)
    return bits
  }
  function exchange(event: Event) {
    const { state } = event
    if (!state) return
    const { bytes } = engine
    for (let i = 0; i < state.length; i++) {
      const at = states[i]! + event.code!
      const now = bytes[at]!
      bytes[at] = state[i]!
      state[i] = now
    }
  }

  function fly({ x, y }: { x: number; y: number }) {
    const cell = ((x >> 8) & 0xfe) | (y & 0xfe00)
    engine.call('merge_camera_input', FLIES, cell, game.player.camera_angle)
  }
  /** Fly to the first selected person, or home. */
  function find() {
    for (let at = game.player.people; at;) {
      const person = game.view('person', at)
      if (person.selection_flags & SELECTED) return fly(person)
      at = person.next_in_list
    }
    game.action(HOME)
  }

  /** The numbered group whose key went down last, and when. */
  let tapped: { group: number; time: number } | undefined
  /** Two quick taps of its key fly to the group. The original does nothing more then. */
  function tapGroup(group: number | undefined, time: number) {
    const isAgain = group !== undefined && tapped?.group === group && time - tapped.time < TWICE
    tapped = group === undefined || isAgain ? undefined : { group, time }
    if (isAgain) pushExtra(() => people.visitGroup(group))
  }

  /** Conditions of the table of keys, by their address. */
  const conditions = new Map(
    Object.entries(engine.description?.functions ?? {}).map(([name, { address }]) => [
      address,
      name,
    ])
  )
  /** What the engine does with the key of an action of its own, for a second key. */
  function runRow(action: number) {
    // Then the keys belong to that
    if (showsBox(game)) return
    const rows = game.list('default_key_bindings', 'key_binding')
    const row = rows.find(one => one.key && one.action === action)
    const condition = conditions.get(row?.condition ?? 0)
    if (row && (!condition || engine.call(condition))) game.action(action)
  }

  const people = createPeopleKeys(game, fly)
  actions.add('find', (_, down) => void (down && find()))
  actions.bind('find', { label: 'Go to the selected', key: 'T', withShift: true, group: CAMERA })
  // For these two app/windows/match has what they do. The chat opens at once, or the next letters would be keys of the
  // game. The keys are those of version 1.5, but beside W, A, S and D the I is for statistics
  actions.bind('team chat', {
    label: 'Chat with your team',
    key: 'K',
    atOnce: true,
    group: ALLIES,
  })
  actions.bind('beacon', {
    label: 'Show your team a place',
    atOnce: true,
    get key() {
      return keys.originalKeys ? 'I' : 'O'
    },
    group: ALLIES,
  })
  // It works everywhere, so it is no action: see `asksForFull`
  actions.bind(FULL, { label: 'Full screen', key: 'F', withShift: true, group: GAME })
  setFullKey(event => ownKeys.press(event) === FULL)
  const [shaman, ...others] = panelKeys(game)
  for (const { name, run, bound } of [shaman!, ...people.keys, ...others]) {
    actions.add(name, run)
    actions.bind(name, bound)
  }

  // Before all others, because a film ends with any key. The engine does not hear of it
  addEventListener(
    'keydown',
    event => {
      if (isOnPage(event) || keys.types || !asksForFull(event)) return
      event.stopImmediatePropagation()
      event.preventDefault()
      if (event.repeat) return
      toggleFull()
      // With Ctrl it can be for the camera
      steer(event, { down: event.code })
    },
    true
  )
  addEventListener('keydown', press)
  addEventListener('keyup', release)
  function press(event: PressedKey) {
    const { code: place, key: typed, metaKey, repeat } = event
    // On a Mac no key comes up again while Command is held
    if (metaKey && typed !== 'Meta') {
      ownKeys.forget()
      return keys.forget().forEach(code => pushKey(code, false))
    }
    if (isOnPage(event)) return
    const isOurs = !keys.types && !showsDemo(game) && !keys.cheats
    const action = isOurs ? ownKeys.press(event) : undefined
    const mayZoom = camera.isFree && !keys.types && !locked() && isCalm()
    if (action === '' && isCalm() && !locked()) return event.preventDefault()
    if (action && (actions.isAlways(action) || (isCalm() && !locked()))) {
      event.preventDefault()
      if (repeat || acting.has(place)) return
      // A key file can have it beside the camera, and then the key does both
      if (keys.movesCamera(place, heldWith(event))) pressHeld(event)
      else steer(event, { down: place })
      const row = rowOf(action)
      if (row === undefined && actions.isAtOnce(action)) return actions.get(action)?.(game, true)
      if (row === undefined) {
        acting.set(place, action)
        return pushAction(action)
      }
      const zoom = mayZoom ? keys.zoomBy(row) : undefined
      if (zoom) return startZoom(place, zoom)
      tapGroup(heldWith(event) ? undefined : keys.groupOf(row), event.timeStamp)
      return pushExtra(() => runRow(row))
    }
    if (!repeat) {
      const held = heldWith(event)
      const code = keys.press(place, typed, held)
      const zoom = code !== undefined && mayZoom ? keys.zoomOf(code, held) : undefined
      if (zoom) startZoom(place, zoom)
      else if (code !== undefined) {
        pushKey(code, true, typed)
        if (!MODIFIERS.has(code) && !keys.types && !locked())
          tapGroup(held ? undefined : keys.groupOf(keys.actionOf(code, held)), event.timeStamp)
      }
      // It comes between two taps of a group, as any key does
      if (steer(event, { down: place }) && code === undefined && !locked())
        tapGroup(undefined, event.timeStamp)
    }
    if (keys.takes(event)) event.preventDefault()
  }
  function pressHeld(event: PressedKey) {
    const { code: place, key: typed } = event
    const code = keys.press(place, typed, heldWith(event))
    if (code !== undefined) pushKey(code, true, typed)
    steer(event, { down: place })
  }
  /** What the keys of the camera are for the engine now. Shift, Ctrl and Alt can make each one another. */
  function steer(event: KeyPress, key: Parameters<Keys['steer']>[1]) {
    const { down, up } = keys.steer(heldWith(event), key)
    for (const code of up) pushKey(code, false)
    for (const code of down) pushKey(code, true)
    return down.length + up.length > 0
  }
  function startZoom(place: string, zoom: 'nearer' | 'higher' | 'leap') {
    zooming = place
    if (zoom === 'leap') camera.leap()
    else camera.holdKey(zoom === 'higher' ? 1 : -1)
  }
  /** An action of ours, or one of the original, that is over at once. */
  function doNow(name: string) {
    const row = rowOf(name)
    if (row !== undefined) return runRow(row)
    for (const down of [true, false]) actions.get(name)?.(game, down)
  }
  function release(event: KeyPress & Pick<KeyboardEvent, 'preventDefault'>) {
    const action = acting.get(event.code)
    if (action && acting.delete(event.code)) pushAction(action, false)
    const later = ownKeys.letGo(event)
    if (later && isCalm() && !locked()) pushExtra(() => doNow(later))
    const hasSteered = steer(event, { up: event.code })
    const code = keys.release(event.code)
    if (event.code === zooming) {
      zooming = undefined
      return camera.holdKey(0)
    }
    if (code !== undefined) pushKey(code, false)
    else if (!hasSteered) return
    // Alt alone opens the browser's menu
    event.preventDefault()
  }
  // Ctrl+W closes the page, and both are keys of the game
  addEventListener('beforeunload', event => {
    if (keys.anyDown) event.preventDefault()
  })
  onFront(() => isInFront() || forget())
  addEventListener('contextmenu', event => event.preventDefault())

  function follow(event: PointerEvent) {
    if (event.pointerType === 'touch' || touch.used) return
    none = false
    const { x, y } = placeOf(event)
    if (drags) {
      pointer.wayX += x - pointer.x
      pointer.wayY += y - pointer.y
    }
    pointer.x = x
    pointer.y = y
    pointer.inside = known = true
    if (globe && Math.hypot(x - globe.x, y - globe.y) > DRAG_STARTS * size.seen) globe.moved = true
  }
  addEventListener('pointermove', follow)
  // A pen can touch the glass without a movement before
  addEventListener('pointerdown', follow)
  document.documentElement.addEventListener('pointerleave', () => (pointer.inside = false))
  // Outside of the window too the pointer is ours until the button comes up
  addEventListener('pointerdown', event => {
    const { target, pointerId, pointerType, button } = event
    if (target instanceof Element && pointerType !== 'touch') target.setPointerCapture(pointerId)
    const onButton = button === FIRST && isOnFull(event)
    if (!onButton) hideAdvice()
    fills = onButton || opensPhone() ? { pointerId, onButton } : undefined
  })
  addEventListener('pointerup', event => {
    if (event.pointerId !== fills?.pointerId) return
    if (!fills.onButton || isOnFull(event)) toggleFull()
    fills = undefined
  })
  // A second button makes no pointerdown while the first is held, but a mousedown
  addEventListener('mousedown', event => {
    const { button, target } = event
    const key = keyOfButton(event)
    if (key) {
      if (!playing()) return
      // The browser would go back a page
      event.preventDefault()
      if (isOnPage(event) || keys.types) return
      if (asksForFull(key)) {
        toggleFull()
        steer(key, { down: key.code })
      } else if (!isMenuOpen(game))
        press({ ...key, target, timeStamp: event.timeStamp, repeat: false, preventDefault() {} })
      return
    }
    // A pen like a finger makes clicks too
    if (!(button in BUTTONS) || isOnPage(event) || fills?.onButton || touch.used) return
    // Else the middle button scrolls the page
    if (button === MIDDLE) event.preventDefault()
    if (button !== MIDDLE && camera.isFar && !locked() && !interfaces.at(pointer.x, pointer.y)) {
      globe = { x: pointer.x, y: pointer.y, moved: false }
      hold.grab(pointer, pointer, size.height)
      return
    }
    buttons.add(button)
    // Unless a key file has something on it
    const isTaken = ownKeys.click(button, heldWith(event), true) !== undefined
    if (button === MIDDLE && camera.isFree && playing() && !isTaken) {
      if (!locked()) startDrag()
      return
    }
    const { altKey, ctrlKey, shiftKey, detail } = event
    const isPlain = !ctrlKey && !shiftKey && isAtOnce(game)
    const isDouble = controls.doubleClick && detail === 2 && !altKey && clicked !== undefined
    click(
      button,
      true,
      isPlain ? (altKey ? 'takes down' : isDouble ? 'all around' : undefined) : undefined,
      heldWith(event)
    )
    if (button === MIDDLE && playing()) {
      drags = true
      pointer.wayX = pointer.wayY = 0
    }
  })
  addEventListener('mouseup', event => {
    const { button } = event
    const key = keyOfButton(event)
    if (key) {
      if (playing()) event.preventDefault()
      return release({ ...key, preventDefault() {} })
    }
    // One that went down near the land comes up for the engine
    if (globe && button !== MIDDLE && !buttons.has(button)) {
      const { ground } = globe.moved ? {} : picture.pick(globe.x, globe.y)
      globe = undefined
      if (ground) camera.visit(ground)
      return
    }
    // The window may have lost it since. Alone it would be an order
    if (!buttons.delete(button)) return
    if (button === MIDDLE && isOurDrag) {
      drags = isOurDrag = false
      waiting.push({ act: () => game.action(DRAG_END) })
      return
    }
    click(button, false, undefined, heldWith(event))
    if (button === MIDDLE) {
      drags = false
    } else if (button === FIRST) {
      shift.x = shift.y = 0
    }
  })

  addEventListener('wheel', turnWheel, { passive: false })
  function turnWheel(event: WheelEvent) {
    const { deltaY, deltaMode, ctrlKey, timeStamp } = event
    // With Ctrl, and for a pinch on a trackpad, the browser zooms the page. With the free zoom we do
    if (ctrlKey && camera.isFree && !isOnPage(event)) event.preventDefault()
    else if (ctrlKey) return
    if (!deltaY || !isInFront()) return
    const way = deltaMode ? deltaY * LINE : deltaY
    const rested = timeStamp - wheel.time > SWIPE
    wheel.time = timeStamp
    if (interfaces.wheel(way * unit, notchesOf(way, rested)) || locked()) return
    // A pinch on a trackpad comes with Ctrl, and nobody does that by accident
    if (!controls.wheelZooms && !ctrlKey) return
    // The finger that holds the wheel down turns it by accident
    if (drags && (controls.wheelMoves || !camera.isFree)) return
    if (camera.isFree) return camera.turnWheel(way, ctrlKey, landUnder(rested))
    if (deltaY * wheel.way < 0 || (wheel.done && rested)) {
      wheel.way = 0
      wheel.done = false
    }
    wheel.way += way
    // Until the running change is half done nothing counts but the direction
    if (globals.view_change_left * 2 > globals.transition_pictures) wheel.way = Math.sign(deltaY)
    if (wheel.done || Math.abs(wheel.way) < NOTCH) return
    pushExtra(() => game.action(deltaY < 0 ? NEARER : HIGHER))
    wheel.done = true
  }

  /** The land under the pointer. While the wheel turns there it stays the same. */
  function landUnder(rested: boolean): Held | undefined {
    const { x, y } = pointer
    if (!known || interfaces.at(x, y)) return undefined
    if (rested || x !== aimed.x || y !== aimed.y) {
      const { ground } = picture.pick(x, y)
      aimed = { x, y }
      if (ground) {
        const height = engine.call('calc_point_height', ground.x, ground.y)
        aimed.held = { x, y, mapX: ground.x, mapY: ground.y, height }
      }
    }
    return aimed.held
  }

  function notchesOf(way: number, rested: boolean): number {
    const far = Math.abs(way)
    if (rested || way * wheel.small < 0) wheel.small = 0
    if (!rested && far < SMALL_NOTCH) {
      wheel.small += way
      if (Math.abs(wheel.small) < COLLECTED) return 0
    }
    wheel.small = 0
    return Math.sign(way) * Math.max(Math.round(far / WHOLE_NOTCH), 1)
  }

  /**
   * What keeps a click in a menu from what is under the pointer: 2 until the pointer has moved after
   * a key, 1 while a name is typed, which the click ends first.
   */
  function obstacles(): number {
    if (!(globals.menu_flags & MOUSE_MODE)) return 2
    return globals.typed_text && globals.menu_pointer_on_row ? 1 : 0
  }

  function begin() {
    keys.mission()
    touch.mission()
    camera.mission()
    dropCast(game)
    people.forget()
    isOwnPress = false
    clicked = tapped = undefined
    buttons.clear()
    pressed = undefined
    globe = undefined
    drags = isOurDrag = false
    shift.x = shift.y = waiting.length = 0
    betweenNames = false
  }

  const controls: Controls = {
    get originalKeys() {
      return keys.originalKeys
    },
    set originalKeys(wanted) {
      keys.originalKeys = wanted
    },
    get edge() {
      return scrolls
    },
    set edge(wanted) {
      scrolls = wanted
    },
    get originalCamera() {
      return camera.isOriginal
    },
    set originalCamera(wanted) {
      camera.isOriginal = wanted
    },
    dragSpeed: 1,
    moveSpeed: 1,
    turnSpeed: 1,
    turnsFaster: false,
    doubleClick: true,
    wheelZooms: true,
    wheelMoves: false,
    ownKeys,
    actions,
    get fingers() {
      return touch.page
    },
    get away() {
      // Others play on
      return !isInFront() && !(globals.session_flags & NETWORK)
    },

    mission: begin,
    screen: begin,

    move(dt) {
      picture.boxEnd = undefined
      if (known && !none && playing() && globals.pointer_tool === DRAGS_BOX && !camera.isFar) {
        // After the release it stays where that was
        const { x, y } = waiting.find(({ at }) => at)?.at ?? pointer
        picture.boxEnd = picture.pick(x, y).ground
      }
      if (touch.move(dt)) return
      const free = !locked()
      if (globe?.moved && free) {
        // The middle button may be down too, and would make all of this way at once later
        pointer.wayX = pointer.wayY = 0
        return hold.move(dt, pointer)
      }
      const bits = free ? merge(movement(), isBookOpen(game) ? 0 : edges()) : 0
      // The engine says in the next tick whether it is a drag, and which one
      const moves = free && (drags || pointer.wayX || pointer.wayY)
      const drag = moves ? globals.camera_drag : NO_DRAG
      // In units, which are smaller where more of the world is seen, as the pixels of the original
      const far = controls.dragSpeed
      camera.pace = controls.moveSpeed
      camera.spin = controls.turnSpeed * (controls.turnsFaster && keys.shift ? 2 : 1)
      camera.move(dt, bits, drag as Drag, pointer.wayX * far, pointer.wayY * far)
      if (drag || !drags) pointer.wayX = pointer.wayY = 0
    },

    land() {
      const { x, y } = pointer
      return known && !none && playing() && !interfaces.at(x, y)
        ? picture.pick(x, y).ground
        : undefined
    },

    aim() {
      touch.tick()
      const { due } = camera
      if (due) pushExtra(due)
      game.point(pointed())
    },

    get hurries() {
      // The release of a tap would come before anyone has seen the button down
      return waiting.length > 0 && !unseen && isAtOnce(game) && !holdsCast(game)
    },

    deliver() {
      let spot: Event['at']
      const now = obstacles()
      const fewer = now < before
      before = now
      // From a button of the control panel, or from others since the last tick
      carryOut(game)
      people.step()
      while (waiting.length && !holdsCast(game) && !people.isBusy) {
        const event = waiting[0]!
        const { at, code, down, last } = event
        // Of a flight too the engine only takes a note, and the next `aim` would wipe it out
        const flies = engine.bytes[engine.address('camera_command')]
        if ((!at || spot) && !flies && isQuick(event)) {
          if (at) game.aim(foundAt(at, event.from))
        } else {
          // A press lasts a tick at least, or the engine never sees it down
          if (!down && fresh.has(code!)) break
          // Nor does it end before it has reached what it was meant for
          if (at && !down && fewer) break
          // The engine looks at one place in a tick, and the next click has its own
          if (at && spot && (asPressed || at.x !== spot.x || at.y !== spot.y)) break
        }
        spot = at ?? spot
        pass(event)
        if (last) break
      }
      fresh.clear()
    },

    hear() {
      if (!waiting.length || !isQuick(waiting[0]!)) return
      game.hear(() => {
        for (let event; (event = waiting[0]) && isQuick(event);) {
          if (event.at) game.aim(foundAt(event.at, event.from))
          pass(event)
        }
      })
    },

    turn: () => camera.turn(),

    draw({ screen: { ratio, scale, width, height, panel, seen } }: Moment) {
      unit = ratio / scale
      size.width = width
      size.height = height
      size.panel = panel
      size.seen = seen
      unseen = false
    },
  }
  return controls
}

/** Shift, Ctrl and Alt as in `key_binding.modifiers`. */
const heldWith = ({ shiftKey, ctrlKey, altKey }: Omit<KeyPress, 'code' | 'key'>) =>
  Number(shiftKey) + 2 * Number(ctrlKey) + 4 * Number(altKey)

/** A coordinate of the pointer. On the edge the engine scrolls, so only a real one counts. */
const along = (way: number, last: number, low: number, high: number) =>
  low ? 0 : high ? last : Math.min(Math.max(Math.floor(way), 1), last - 1)
