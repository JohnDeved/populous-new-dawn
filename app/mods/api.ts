/** What a mod gets. Whatever it adds is noted in its `Mod`, which takes it back with the mod. */
import type { Game, Mod } from '../../bridge/game.ts'
import type { Places } from '../../bridge/places.ts'
import type {
  Access,
  Api,
  Controls,
  Files,
  Interface,
  Keep,
  ModInfo,
  Picture,
  Setting,
  Settings,
  Sound,
  Windows,
} from '../parts.ts'
import { withPictures } from './bank.ts'
import { filesOf, guardRecord } from './level.ts'

export interface Needs {
  game: Game
  files: Files
  picture: Picture
  interfaces: Interface
  controls: Controls
  sound: Sound
  windows: Windows
  settings: Settings
  play(mission: number): void
}
interface Own {
  info: ModInfo
  mod: Mod
  /** Its files by their paths. */
  files: ReadonlyMap<string, Uint8Array>
  /** What it keeps with the game that runs. */
  saved: Keep
  /** A mission of its own, for the list. */
  mission(number: number, name: string): () => void
}

/** The page of the settings for mods. */
const PAGE = 'Mods'
/** `play_sound`: it has no place in the world. */
const EVERYWHERE = 1
/** Samples of mods have numbers from here on, the original's end at 495. */
let samples = 1000

// oxlint-disable-next-line typescript/no-explicit-any -- any function fits
type Any = (...given: any[]) => any

export function createApi(needs: Needs, own: Own): Api {
  const { game, files, picture, interfaces, controls, sound, windows, settings, play } = needs
  const { info, mod, saved } = own
  const { complain } = mod
  const keep = mod.keep.bind(mod)

  /** With its first error something of a mod is over, and what was there before comes back. */
  function once<T extends Any>(name: string, content: T, add: (content: T) => () => void): void {
    const back = keep(
      add(((...given) => {
        try {
          return content(...given)
        } catch (error) {
          back()
          complain(error, name)
          return undefined
        }
      }) as T)
    )
  }
  const access = <T extends Any>(places: Places<T> | undefined, nothing?: T): Access<T> => ({
    add: (name, content) =>
      places &&
      once(name, content, safe =>
        places.add(
          name,
          (nothing ? (...given) => safe(...given) ?? nothing(...given) : safe) as T,
          {
            complain,
          }
        )
      ),
    hook: (name, hook) => void (places && keep(places.hook(name, hook, complain))),
  })
  const setFile: Api['file'] = (path, content) => {
    let off = false
    const change = typeof content === 'function' ? content : () => content
    keep(
      files.set(path.toLowerCase(), before => {
        if (off) return before
        try {
          return change(before)
        } catch (error) {
          off = true
          complain(error, path)
          return before
        }
      })
    )
  }

  const { actions } = controls
  const nameOf = (name: string) => `${info.id} ${name}`
  return {
    info,
    game,
    hook(name, hook) {
      try {
        return mod.hook(name, hook)
      } catch (error) {
        // The game has no such function any more. The rest of the mod may still be of use
        complain(error, name)
        return () => {}
      }
    },
    on: mod.on.bind(mod),
    change(record, values) {
      const all = Object.keys(values) as (keyof typeof values)[]
      const before = Object.fromEntries(
        all.map(name => [name, record[name as keyof typeof record]])
      )
      Object.assign(record, values)
      keep(() => void Object.assign(record, before))
    },

    file: setFile,
    read: path => own.files.get(path),
    level(level) {
      for (const [path, content] of filesOf(level)) setFile(path, content)
      guardRecord(game).forEach(keep)
      keep(own.mission(level.number, level.name))
    },
    play,
    model(number, change) {
      const { globals } = game
      let loads = false
      mod.hook('load_model_bank_files', {
        before({ args: [bank] }) {
          loads = globals.current_obj_num !== bank
        },
        after() {
          const at = globals.models + number * game.sizeOf('model')
          if (!loads || at >= globals.obj_mem_end) return
          const record = game.view('model', at)
          const size = game.sizeOf('facs0_struct')
          change({
            record,
            points: new Int16Array(
              game.engine.memory.buffer,
              record.pnts0_ptr,
              3 * record.pnts_num
            ),
            faces: Array.from({ length: record.facs_num }, (_, i) =>
              game.view('facs0_struct', record.facs0_ptr + i * size)
            ),
          })
        },
      })
    },

    layout: access(interfaces.layouts, () => []),
    items: interfaces.items,
    pictures(file, pictures) {
      const isNew = Array.isArray(pictures)
      const folder = /^(fe|igm)/.test(file) ? 'data/fenew' : 'data'
      for (const ending of isNew ? ['dat'] : ['dat', 'spr'])
        setFile(`${folder}/${file}.${ending}`, before =>
          before || isNew
            ? withPictures(
                isNew ? undefined : before,
                { ...pictures },
                files.read('data/pal0-c.dat')!
              )
            : undefined
        )
    },

    action: {
      ...access(actions),
      key: (name, key) => void (actions && keep(actions.bind(name, key))),
    },

    cue: access(sound.cues),
    async sound(content) {
      if (!content) throw new Error('This mod has no such sound')
      const number = samples++
      setFile(`sound/effects/${number}`, await sound.sample(content))
      return number
    },
    hear: (cue, object = 0) => sound.play(cue, object, object ? 0 : EVERYWHERE),

    picture: {
      tile: (number, tile) => void keep(picture.own.tile(number, tile, complain)),
      layer: make => void keep(picture.own.layer(make, complain)),
      shade: (what, shade) => void keep(picture.own.shade(what, shade, complain)),
      read: picture.own.read,
    },

    windows: {
      react: windows.react,
      late: windows.late,
      add: (name, content) => keep(windows.add(nameOf(name), content, complain)),
    },
    settings: {
      add(setting) {
        const { page = PAGE, group = page === PAGE ? info.name : undefined, set } = setting
        const whole: Setting = { ...setting, page, name: nameOf(setting.name) }
        // The old name of `engine`. Mods that exist use it
        if ((setting as { rules?: boolean }).rules) whole.engine = true
        if (group) whole.group = group
        whole.set = value => {
          try {
            set(value)
          } catch (error) {
            complain(error, `setting ${setting.name}`)
          }
        }
        return keep(settings.add(whole))
      },
      get: name => settings.get(nameOf(name)),
      set: (name, value) => settings.set(nameOf(name), value),
      on(change) {
        const start = nameOf('')
        return keep(settings.on(name => name.startsWith(start) && change(name.slice(start.length))))
      },
      get all() {
        return settings.all
      },
    },

    kept: keptBy(info.id),
    saved,
    done: undo =>
      void keep(() => {
        try {
          undo()
        } catch (error) {
          game.complain(error, info.name)
        }
      }),
  }
}

/** An entry of the browser for each mod. */
function keptBy(id: string): Keep {
  const place = `mod ${id}`
  const read = (): Record<string, unknown> => {
    try {
      return { ...JSON.parse(localStorage.getItem(place) ?? '{}') }
    } catch {
      return {}
    }
  }
  return {
    get: name => read()[name],
    set(name, value) {
      localStorage.setItem(place, JSON.stringify({ ...read(), [name]: value }))
    },
  }
}
