/**
 * A key file of version 1.5 as 1.5 carries it out. Each key has a list, and a press goes to the first entry that fits
 * what is held and whose condition holds, and to no other. What acts when a key comes up is looked for in the same
 * way then. `HoldActions` move the camera besides, whatever else is on their keys.
 */
import { asLoaded, type Entry, type KeyFile, placeOf } from './key-file.ts'
import { hears } from './keys.ts'
import { placeOfLetter } from './layout.ts'

/** `ActionFlags`. */
export const [PRESS, LET_GO] = [1, 4]
const HELD = 2
/** `Flags`: only with cheats. In 1.5 so are loading and saving at once. Here they work when nothing else is there. */
const CHEAT = 2
const QUICK = [64, 66]
/** Key of the left, the right and the middle button. */
export const CLICKS = [256, 258, 257] as const

/** `ShiftFlags`: whatever is held. */
export const ANY_HELD = 0x40
/** What moves the camera, as the key that the engine has for it, and what has to be held: just that, or anything. */
export interface Hold {
  way: string
  flags: number
}
/** What moves the camera, as the key that the engine has for it. Some move and some turn while Ctrl is held. */
const HOLDS = new Map([
  [1, 'Numpad8'],
  [2, 'Numpad2'],
  [3, 'Delete'],
  [4, 'PageDown'],
  [5, 'ArrowLeft'],
  [6, 'ArrowRight'],
  [193, 'Numpad4'],
  [194, 'Numpad6'],
  [195, 'Numpad7'],
  [196, 'Numpad9'],
])

const isLetter = (place: string) => /^[A-Z]$/.test(place)
const isDigit = (place: string) => /^\d$/.test(place)
/** As the browser names the place of this key. */
const wholePlace = (place: string) =>
  isLetter(place) ? placeOfLetter(place) : isDigit(place) ? `Digit${place}` : place

export interface FirstFit {
  /**
   * The action that has this key now: the first entry that fits. `actionOf` gives our name for a number of 1.5, or
   * nothing for what is not here, and that is passed over.
   */
  find(key: number, held: number, event: number): string | undefined
  /** Whether the file has something else on this button than 1.5 at first. */
  isChanged(key: number): boolean
  /** Where the camera has a key, and which ones of the engine's it is there. An empty one: it had one at first. */
  readonly holds: ReadonlyMap<string, readonly Hold[]>
  /** It never gets its key: one before it always has it. */
  isDead(entry: Entry): boolean
}

export function firstFit(
  file: KeyFile,
  first: KeyFile,
  actionOf: (value: number) => string | undefined,
  condition: (action: string) => (() => boolean) | undefined
): FirstFit {
  const [lists, before] = [asLoaded(file), asLoaded(first)]
  const listOf = (key: number) => lists[`value${key}`] ?? []
  const fits = (one: Entry, held: number, event: number) =>
    (one.ActionFlags & (PRESS | LET_GO)) === event &&
    !(one.Flags & CHEAT) &&
    hears({ modifiers: one.ShiftFlags }, held)

  const isFirst = (entry: Entry) =>
    listOf(entry.KeyValue).some(one => JSON.stringify(one) === JSON.stringify(entry))

  /** Ways by place. */
  const waysOf = (from: KeyFile) => {
    const ways = new Map<string, Hold[]>()
    for (const one of from.ControlTable.HoldActions) {
      const [name, way] = [placeOf(one.KeyValue), HOLDS.get(one.Value)]
      const place = name && wholePlace(name)
      if (!place || !way) continue
      const here = ways.get(place) ?? []
      const hold = { way, flags: one.ShiftFlags & ANY_HELD ? ANY_HELD : one.ShiftFlags }
      if (!here.some(({ way: known, flags }) => known === way && flags === hold.flags))
        ways.set(place, [...here, hold])
    }
    return ways
  }
  const [holds, atFirst] = [waysOf(file), waysOf(first)]
  for (const [place, ways] of atFirst) {
    // Those that stay are the engine's own
    const now = holds.get(place) ?? []
    if (JSON.stringify(now) === JSON.stringify(ways)) holds.delete(place)
    else holds.set(place, [...now, { way: '', flags: ANY_HELD }])
  }

  return {
    find(key, held, event) {
      for (const one of listOf(key)) {
        if (!fits(one, held, event)) continue
        const action = actionOf(one.Value)
        if (action !== undefined && (condition(action)?.() ?? true)) return action
      }
      const quick = listOf(key).find(
        one => QUICK.includes(one.Value) && fits({ ...one, Flags: 0 }, held, event)
      )
      return quick && actionOf(quick.Value)
    },
    isChanged: key => JSON.stringify(listOf(key)) !== JSON.stringify(before[`value${key}`] ?? []),
    holds,
    isDead(entry) {
      if (entry.ActionFlags & HELD) {
        // With any other number it waits for what nobody can hold
        const isWaiting = !(entry.ShiftFlags & ANY_HELD) && entry.ShiftFlags > 7
        return placeOf(entry.KeyValue) === undefined || isWaiting
      }
      const list = listOf(entry.KeyValue)
      // An internal one is at its first place again
      if (!list.includes(entry) && !isFirst(entry)) return true
      const isQuick = QUICK.includes(entry.Value) && (entry.Flags & CHEAT) !== 0
      const ahead = isQuick ? list : list.slice(0, Math.max(0, list.indexOf(entry)))
      const mine = isQuick ? { ...entry, Flags: 0 } : entry
      const event = entry.ActionFlags & (PRESS | LET_GO)
      const isAlways = (one: Entry) => actionOf(one.Value) !== undefined && !one.Function
      return [0, 1, 2, 3, 4, 5, 6, 7]
        .filter(held => fits(mine, held, event))
        .every(held => ahead.some(one => one !== entry && fits(one, held, event) && isAlways(one)))
    },
  }
}
/** Whether this number moves the camera. */
export const isHold = (value: number): boolean => HOLDS.has(value)
