/**
 * What the player has set. Anybody adds settings, the page of app/windows/settings shows them all, and
 * the browser keeps what is not the standard. See app/docs/settings.md.
 */
import type { Setting, Settings } from './parts.ts'

/** Where the browser keeps them: one object, by the names of the settings. */
const PLACE = 'settings'

type Value = number | string | boolean
type Kept = Record<string, unknown>

/** Who comes by the link of a match types it before he is asked anything else. */
const PLAYER = 'player name'

/** This browser has kept no choice yet. If it refuses to keep any we do not know, and nobody is asked each time. */
export function isNewPlayer(): boolean {
  try {
    const names = Object.keys(JSON.parse(localStorage.getItem(PLACE) ?? '{}') as Kept)
    return names.every(name => name === PLAYER)
  } catch {
    return false
  }
}

/** Whether a value from the store, or from somebody else, is one of this setting. */
export function fits({ choices, range, standard }: Setting, value: unknown): value is Value {
  if (choices) return choices.some(([one]) => one === value)
  if (range) {
    const { from, to, step } = range
    if (typeof value !== 'number' || !(value >= from && value <= to)) return false
    const steps = (value - from) / step
    return Math.abs(steps - Math.round(steps)) < 1e-6
  }
  return typeof value === typeof standard
}

export function createSettings(): Settings {
  /** In the order in which they came. Another list after each change, so that React sees it. */
  let all: readonly Setting[] = []
  const values = new Map<string, Value>()
  const listeners = new Set<(name: string) => void>()
  /** Only what the browser gives back, or what lasts until the page closes if it keeps nothing. */
  let kept: Kept = {}

  function read(): Kept {
    try {
      const found: unknown = JSON.parse(localStorage.getItem(PLACE) ?? '{}')
      if (found && typeof found === 'object' && !Array.isArray(found)) kept = { ...found }
    } catch {
      // Broken, or the browser refuses
    }
    return kept
  }
  /** Another tab may have changed something else since, so only this one is exchanged. */
  function keep(name: string, value: Value | undefined) {
    const now = read()
    if (now[name] === value) return
    if (value === undefined) delete now[name]
    else now[name] = value
    try {
      if (Object.keys(now).length) localStorage.setItem(PLACE, JSON.stringify(now))
      else localStorage.removeItem(PLACE)
    } catch {}
  }
  const tell = (name: string) => listeners.forEach(listener => listener(name))
  const find = (name: string) => all.findLast(setting => setting.name === name)
  read()

  return {
    get all() {
      return all
    },
    add(setting) {
      const { name, standard } = setting
      // What does not fit stays in the store: a newer version of the page may know it
      const value = fits(setting, kept[name]) ? (kept[name] as Value) : (standard as Value)
      values.set(name, value)
      all = [...all, setting]
      setting.set(value)
      tell(name)
      return () => {
        all = all.filter(one => one !== setting)
        tell(name)
      }
    },
    get: name => values.get(name),
    set(name, value) {
      const setting = find(name)
      if (setting && !fits(setting, value)) return
      values.set(name, value)
      // Of one that is not here, the store takes everything: who adds it looks whether it fits
      keep(name, setting && value === setting.standard ? undefined : value)
      setting?.set(value)
      tell(name)
    },
    on(change) {
      listeners.add(change)
      return () => void listeners.delete(change)
    },
  }
}
