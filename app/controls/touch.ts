/**
 * Fingers. They end in the same clicks, keys and movements as mouse and keyboard, so the engine never
 * hears the difference. app/docs/controls.md, chapter 8, says what each gesture does.
 */
import type { Game } from '../../bridge/game.ts'
import {
  BOX_OPEN,
  BUILDING_IN_HAND,
  GLOBE,
  inMission,
  isCovered,
  isMenuOpen,
  LOCKED,
  LOST,
  SPELL_IN_HAND,
  WON,
} from '../../bridge/situation.ts'
import type { Interface, Picture } from '../parts.ts'
import type { CameraMan } from './camera.ts'
import { Hold } from './hold.ts'
import { isOnPage } from './page.ts'
import { Pinch } from './pinch.ts'
import { Typing } from './typing.ts'

/** The mouse and the keyboard, as far as fingers use them. Places are units. */
export interface Hands {
  /** Units per CSS pixel. */
  readonly unit: number
  /** What a finger is on. */
  placeOf(event: PointerEvent): Place
  /** Middle of the world on the screen, and its lower end. */
  readonly middle: Place
  readonly bottom: number
  /** The pointer goes there, and names of things stand at `label`. Without a place there is none. */
  point(at?: Place, label?: Place): void
  click(button: number, down: boolean): void
  /** The right button comes up where that means nothing. */
  drop(): void
  key(code: number, down: boolean): void
  /** A text is typed. */
  readonly types: boolean
  /** The camera stands still: a script has it, a message box or the menu is open. */
  readonly locked: boolean
  /** Carried out in the next tick, in order with the clicks. Not while `locked`, but `always`. */
  extra(act: () => void, always?: boolean): void
}

interface Place {
  x: number
  y: number
}
interface Finger extends Place {
  readonly id: number
  /** Where and when it went down, and whether it has moved since. */
  readonly start: Place
  readonly time: number
  moved: boolean
}

/** CSS pixels that a finger may move in a tap. */
const STILL = 10
/** Milliseconds: a finger that rests so long is the right button, and a tap of two is shorter. */
const [REST, TAP] = [350, 300]
/** CSS pixels around a button, and around a person, in which a finger still hits. */
const [ROOM, REACH] = [14, 22]
/** What is in hand stands so far above the finger once that has moved so far again, in CSS pixels. */
const [ABOVE, RISES] = [44, 40]
/** The name of what a finger rests on stands so far above it, in CSS pixels. */
const NAME = 70
/** Middle of a person above his feet, in units. */
const MIDDLE = 8

/** Buttons of the mouse. */
const [LEFT, RIGHT] = [0, 2]
/** Scan codes. */
const [ESC, CTRL, STATISTICS, SHIFT, ALT, SPACE] = [0x01, 0x1d, 0x1f, 0x2a, 0x38, 0x39]
/** Part of the window by which a button moves a page. */
const TURNS_PAGE = 0.6
/** `object.class` */
const PERSON = 1
/** Actions of the original: the middle button goes down at a place, and comes up. */
export const [DRAG_START, DRAG_END] = [0x99, 0x9a]
/** And what the key for the chat does. */
const CHAT = 0x5f
/** A row of the screen where that button moves the land. Further down it turns the view. */
export const MOVES = 100

/** Elements with buttons that take all people of a kind when a finger rests on them. */
const TAKES_ALL = new Set(['panel.classes', 'panel.people'])
/** Elements with buttons that put something in hand. The finger can go on to the land with it. */
const GIVES = new Set(['panel.spells', 'panel.buildings'])
/** Keys that a button of ours holds down for the next tap. */
const MODIFIERS: Record<string, number[]> = { 'touch.add': [CTRL], 'touch.guard': [CTRL, ALT] }

/**
 * What the fingers do now.
 *
 * - `waits`: on the land, and it can still be a tap, a drag or a rest
 * - `chooses`: on a button or a row, which counts when the finger comes up
 * - `aims`: moves what is in hand
 * - `left`, `right`: is this button of the mouse
 * - `looks`: one or two move the land
 * - `reads`: moves a page
 * - `done`: nothing more until all are up
 */
type Doing =
  | 'nothing'
  | 'waits'
  | 'chooses'
  | 'aims'
  | 'left'
  | 'right'
  | 'looks'
  | 'reads'
  | 'done'

/** On the land a second finger joins the first one. */
const JOINS = new Set<Doing>(['waits', 'looks', 'aims', 'right'])

export interface Touch {
  /** The player uses his fingers or a pen like one, and not the mouse. */
  readonly used: boolean
  /** The page is one for fingers. It follows `used`, asked once per picture, when nothing is down. */
  readonly page: boolean
  /** Once per picture. True: the fingers move the camera, and nothing else does. */
  move(dt: number): boolean
  /** Before each tick. */
  tick(): void
  /** Whatever the fingers did is over. */
  forget(): void
  /** Another mission or screen begins. */
  mission(): void
}

const apart = (one: Place, two: Place) => Math.hypot(two.x - one.x, two.y - one.y)

export function createTouch(
  game: Game,
  picture: Picture,
  interfaces: Interface,
  camera: CameraMan,
  hands: Hands
): Touch {
  const { globals } = game
  const hold = new Hold(game, picture, camera)
  const pinch = new Pinch(game, camera, hands.extra)
  const typing = new Typing()
  /** The first finger, and a second one if both together do something. */
  let one: Finger | undefined
  let two: Finger | undefined
  let used = matchMedia('(pointer: coarse)').matches
  /**
   * The layout of the page, and what is down on it. A tap counts when it comes up, so until then every
   * button has to stay where the player has touched it.
   */
  let page = used
  const held = new Set<number>()
  /** What went down last is a pen. */
  let pen = false
  /**
   * The browser makes touches of pens, as phones and tablets do. A click only comes when the pen leaves
   * the glass there, so the pen has to be a finger.
   */
  let touches = false
  let doing: Doing = 'nothing'
  /** Name of the element on which the first finger went down. */
  let on: string | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Where the finger was that reads. */
  let line = 0
  /** The last place over the land to which a finger has moved what is in hand. */
  let aimed: Place | undefined
  /** The modifier that a finger holds down, or without one, that waits for the next tap. */
  let modifier: { name: string; finger?: number | undefined; time: number } | undefined

  /** A finger on the button of the menu, and until when that can be a tap. */
  let opens: { finger: number; timer: ReturnType<typeof setTimeout> } | undefined
  /** A finger on the button of the chat. */
  let talks: number | undefined

  const covered = () => isCovered(game)
  /** The engine waits for the space bar: a mission is won or lost. */
  const waitsForSpace = () =>
    inMission(game) && !isMenuOpen(game) && (globals.session_flags & (WON | LOST)) !== 0
  const holdsTool = () =>
    globals.pointer_tool === BUILDING_IN_HAND || globals.pointer_tool === SPELL_IN_HAND

  // Clicks and keys -------------------------------------------------------------------------------

  function holdModifier(down: boolean) {
    for (const code of modifier ? MODIFIERS[modifier.name]! : []) hands.key(code, down)
  }
  /** Together with Ctrl or Alt it would be another key. */
  function tapKey(code: number) {
    holdModifier(false)
    hands.key(code, true)
    hands.key(code, false)
    holdModifier(true)
  }
  function press(button: number) {
    hands.click(button, true)
    hands.click(button, false)
    if (button === LEFT && modifier && modifier.finger === undefined) release()
  }
  function holdDown(button: number) {
    doing = button === LEFT ? 'left' : 'right'
    hands.click(button, true)
  }

  function release() {
    holdModifier(false)
    modifier = undefined
  }

  /** A button of ours goes down. */
  function pressOwn(name: string, { id, time }: Finger) {
    if (name in MODIFIERS) {
      const again = modifier?.name === name
      release()
      if (again) return
      modifier = { name, finger: id, time }
      holdModifier(true)
    } else if (name === 'touch.menu') {
      // Up or not after a while says which of its keys it is
      opens = {
        finger: id,
        timer: setTimeout(() => {
          opens = undefined
          navigator.vibrate?.(10)
          tapKey(STATISTICS)
        }, REST),
      }
    } else if (name === 'touch.chat') talks = id
    else if (name === 'touch.turn') tapKey(SPACE)
    else if (name === 'touch.up') interfaces.movePage(-TURNS_PAGE * hands.bottom)
    else if (name === 'touch.down') interfaces.movePage(TURNS_PAGE * hands.bottom)
    else if (name === 'touch.away') {
      release()
      hands.point()
      press(RIGHT)
    }
  }

  // Places ----------------------------------------------------------------------------------------

  /** The nearest button or row, if a finger can mean one. */
  const buttonNear = ({ x, y }: Place) => interfaces.near(x, y, ROOM * hands.unit)

  /**
   * A finger is wider than a person. If it is on the land, the nearest one counts: one's own to
   * select, or an enemy once somebody is selected.
   */
  function personNear({ x, y }: Place): Place {
    const { person, thing } = picture.pick(x, y)
    if (person || thing) return { x, y }
    const own = !game.player.selected_count
    let best = { x, y }
    let least = REACH * hands.unit
    game.each(somebody => {
      if ((somebody.tribe === globals.player_tribe) !== own) return
      const at = picture.project(somebody.x, somebody.y, somebody.height)
      if (!at) return
      const place = { x: at.x, y: at.y - MIDDLE }
      const away = Math.hypot(place.x - x, place.y - y)
      if (away >= least || picture.pick(place.x, place.y).person !== somebody.id) return
      least = away
      best = place
    }, PERSON)
    return best
  }

  /** Where what is in hand belongs, so that the finger does not hide it. A tap means its own place. */
  function lifted({ x, y, start }: Finger): Place {
    const way = Math.hypot(x - start.x, y - start.y) / hands.unit - STILL
    return { x, y: y - Math.min(Math.max(way / RISES, 0), 1) * ABOVE * hands.unit }
  }

  // Gestures --------------------------------------------------------------------------------------

  function begin(finger: Finger) {
    on = interfaces.at(finger.x, finger.y)
    if (globals.message_box_state === BOX_OPEN || covered()) return choose(finger)
    if (globals.level_flags_1 & LOCKED) {
      // As the space bar: on with what the engine shows
      doing = 'done'
      return tapKey(SPACE)
    }
    const near = !on && buttonNear(finger)
    if (near) {
      const name = interfaces.at(near.x, near.y) ?? 'infoPanels'
      // Beside the control panel is land
      if (!name.startsWith('panel.')) on = name
    }
    if (on) return choose(finger)
    if (holdsTool()) return aim(finger)
    doing = 'waits'
    timer = setTimeout(rest, REST, finger)
  }

  function choose(finger: Finger) {
    doing = 'chooses'
    pointAtButton(finger)
    // An arrow moves a text for as long as it is held
    if (interfaces.under(finger.x, finger.y).button !== undefined) return holdDown(LEFT)
    if (!covered()) timer = setTimeout(rest, REST, finger)
  }
  function pointAtButton(finger: Finger): Place {
    const at = buttonNear(finger) ?? finger
    hands.point(at, above(finger))
    return at
  }
  const above = ({ x, y }: Place): Place => ({ x, y: y - NAME * hands.unit })

  /** A finger that rests is the right button. */
  function rest(finger: Finger) {
    navigator.vibrate?.(10)
    if (on && TAKES_ALL.has(on)) {
      doing = 'done'
      hands.key(SHIFT, true)
      press(LEFT)
      hands.key(SHIFT, false)
      return
    }
    if (!on && camera.isFar) return
    if (!on) hands.point(personNear(finger), above(finger))
    holdDown(RIGHT)
  }

  function aim(finger: Finger) {
    doing = 'aims'
    const at = lifted(finger)
    if (!interfaces.at(at.x, at.y)) aimed = at
    hands.point(at)
  }

  /** The fingers hold the land. The engine hears of the middle button, so flights end. */
  function look() {
    doing = 'looks'
    hands.point()
    hold.grab(one!, two, hands.bottom)
    if (one && two) pinch.begin(apart(one, two))
    if (globals.draw_mode === GLOBE) return
    hands.extra(() => game.action(DRAG_END))
    hands.extra(() => game.action(DRAG_START, hands.middle.x, MOVES))
  }

  const letGo = () => hands.extra(() => game.action(DRAG_END), true)

  /** The fingers no longer hold the land, whatever they do until they are up. */
  function stop() {
    doing = 'done'
    pinch.end()
    letGo()
  }

  function comes(finger: Finger) {
    const name = interfaces.at(finger.x, finger.y)
    if (name?.startsWith('touch.')) return pressOwn(name, finger)
    if (!one) {
      one = finger
      return begin(finger)
    }
    if (two) {
      // Three that tap show how fast the page is, see app/developer/performance.ts
      if (!one.moved && !two.moved) stop()
      return
    }
    const early = finger.time - one.time < TAP && !one.moved
    if (doing === 'aims' && !early) {
      if (globals.pointer_tool === BUILDING_IN_HAND) tapKey(SPACE)
    } else if (JOINS.has(doing) && !on) {
      clearTimeout(timer)
      if (doing === 'right') hands.drop()
      two = finger
      look()
    }
  }

  function moves(finger: Finger) {
    if (!finger.moved) return
    switch (doing) {
      case 'waits':
        clearTimeout(timer)
        if (globals.draw_mode !== GLOBE || camera.isFree) return look()
        // The left button turns the globe
        hands.point(finger.start)
        holdDown(LEFT)
        return hands.point(finger)
      case 'chooses':
        clearTimeout(timer)
        // Zero: only ask whether there is a page to move
        if (!interfaces.movePage(0)) return slides(finger)
        hands.point()
        doing = 'reads'
        line = finger.start.y
        return moves(finger)
      case 'reads':
        interfaces.movePage(line - finger.y)
        line = finger.y
        return
      case 'aims':
        return aim(finger)
      case 'left':
        return hands.point(finger)
      case 'right':
        if (on) return
        // It has rested, and now it draws a box
        hands.drop()
        hands.point(finger.start)
        holdDown(LEFT)
        return hands.point(finger)
    }
  }

  /** From a button to another place. */
  function slides(finger: Finger) {
    if (on === 'panel.map') {
      hands.point(finger.start)
      holdDown(LEFT)
      return hands.point(finger)
    }
    if (on && GIVES.has(on) && !interfaces.at(finger.x, finger.y)) {
      const button = buttonNear(finger.start)
      if (button) {
        hands.point(button)
        press(LEFT)
      }
      return aim(finger)
    }
    pointAtButton(finger)
  }

  /** The last of the fingers that count goes. `lost`: the system has taken it. */
  function ends(finger: Finger, lost: boolean) {
    clearTimeout(timer)
    const was = doing
    doing = 'nothing'
    if (was === 'left') {
      hands.click(LEFT, false)
      if (modifier && modifier.finger === undefined) release()
    } else if (was === 'right') hands.click(RIGHT, false)
    else if (was === 'looks') letGo()
    if (lost) return
    const isTap = was === 'waits' || (was === 'chooses' && covered())
    if (isTap && waitsForSpace()) return tapKey(SPACE)
    if (was === 'waits' && camera.isFar) {
      const { ground } = picture.pick(finger.x, finger.y)
      if (ground) camera.visit(ground)
    } else if (was === 'waits') {
      hands.point(personNear(finger))
      press(LEFT)
    } else if (was === 'chooses') {
      const at = pointAtButton(finger)
      // Beside a menu or a page a click can mean something, on the land behind the panel it must not
      if (covered() || interfaces.at(at.x, at.y) || interfaces.under(at.x, at.y).entry) press(LEFT)
    } else if (was === 'aims' && holdsTool()) {
      const at = lifted(finger)
      if (!interfaces.at(at.x, at.y)) return press(LEFT)
      // Back on the control panel: not this one
      hands.point(aimed)
      press(RIGHT)
    }
  }

  function goes(id: number, time: number, lost: boolean) {
    if (opens?.finger === id) {
      clearTimeout(opens.timer)
      opens = undefined
      if (lost) return
      release()
      return tapKey(ESC)
    }
    if (talks === id) {
      talks = undefined
      // At once and not with the next tick, or a phone does not show its keyboard
      if (!lost) game.action(CHAT)
      return
    }
    if (modifier?.finger === id) {
      // After a tap it waits for the next one, after a longer time it has done its work
      if (time - modifier.time < TAP) modifier.finger = undefined
      else release()
      return
    }
    if (!one || (one.id !== id && two?.id !== id)) return
    if (!two) {
      const last = one
      one = undefined
      return ends(last, lost)
    }
    const isTap = doing === 'looks' && !lost && !one.moved && !two.moved && time - two.time < TAP
    const middle = { x: (one.x + two.x) / 2, y: (one.y + two.y) / 2 }
    // They may have moved since the last picture
    pinch.move(apart(one, two))
    pinch.end()
    if (one.id === id) one = two
    two = undefined
    if (isTap) {
      letGo()
      doing = 'done'
      hands.point(middle)
      press(RIGHT)
    } else if (doing === 'looks') look()
  }

  const { placeOf } = hands
  addEventListener('pointerdown', event => {
    held.add(event.pointerId)
    pen = event.pointerType === 'pen'
    // A pen that has not hovered goes on as what was used last
    used = pen ? used || touches : event.pointerType === 'touch'
    if (!used || isOnPage(event)) return
    const start = placeOf(event)
    comes({ ...start, id: event.pointerId, start, time: event.timeStamp, moved: false })
  })
  addEventListener('pointermove', event => {
    if (event.pointerType === 'pen') {
      // It hovers
      if (!event.buttons) used = touches
    } else if (event.pointerType !== 'touch') used = false
    const finger = [one, two].find(known => known?.id === event.pointerId)
    if (!finger) return
    Object.assign(finger, placeOf(event))
    const { x, y, start } = finger
    finger.moved ||= Math.hypot(x - start.x, y - start.y) > STILL * hands.unit
    moves(finger)
  })
  addEventListener('pointerup', event => {
    goes(event.pointerId, event.timeStamp, false)
    if (used) typing.show(hands.types, true)
    held.delete(event.pointerId)
  })
  addEventListener('pointercancel', event => {
    goes(event.pointerId, event.timeStamp, true)
    held.delete(event.pointerId)
  })
  addEventListener('touchstart', () => (touches ||= pen))
  // No zoom, no selected text, and no second click from the mouse that browsers make up
  for (const name of ['touchstart', 'touchend', 'gesturestart'])
    addEventListener(
      name,
      event => used && !isOnPage(event) && event.cancelable && event.preventDefault(),
      {
        passive: false,
      }
    )

  return {
    get used() {
      return used
    },
    get page() {
      if (!held.size) page = used
      return page
    },

    move(dt) {
      if (doing !== 'looks' || !one) return false
      if (hands.locked) {
        stop()
        return false
      }
      if (two) pinch.move(apart(one, two))
      hold.move(dt, one, two)
      return true
    },

    tick() {
      typing.show(used && hands.types)
      if (!used) return
      pinch.tick()
      if (globals.pointer_tool === 0 && modifier && modifier.finger === undefined) release()
      if (doing !== 'nothing') return
      // On a page the row that was touched last stays the chosen one
      if (covered()) return
      // A building in hand stays where the finger has left it, else there is no pointer
      if (globals.pointer_tool === BUILDING_IN_HAND) hands.point((aimed ??= hands.middle))
      else {
        aimed = undefined
        hands.point()
      }
    },

    forget() {
      clearTimeout(timer)
      clearTimeout(opens?.timer)
      opens = talks = undefined
      one = two = undefined
      held.clear()
      pinch.end()
      doing = 'nothing'
      modifier = aimed = undefined
    },

    mission() {
      this.forget()
      pinch.forget()
    },
  }
}
