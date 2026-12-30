/**
 * The few functions of the C library and of the original's file code that the engine needs.
 *
 * The engine loads a mission itself. It only asks for whole files by name, so the
 * browser has to fetch the files of a mission before it starts one.
 */
import type { Answer, Engine } from './engine.ts'

/** Gives the content of a game file, for example `levels/levl2001.dat`, or nothing. */
export type ReadFile = (path: string) => Uint8Array | undefined
/** Keeps a file, such as `save/savgam01.hdr`, or forgets it. The content is a view of the memory. */
export type WriteFile = (path: string, content: Uint8Array | undefined) => void

const NO_FILE = 0xffffffff
/** Flag of a resource: a file of pictures. */
const SPRITES = 1
const SPACE = 8 // the kind of character that _iswctype is asked for

export function library(
  engine: () => Engine,
  readFile: ReadFile,
  writeFile: WriteFile
): Record<string, Answer> {
  const text = (at: number, wide = false) => {
    const { data } = engine()
    let result = ''
    for (let step = wide ? 2 : 1; ; at += step) {
      const code = wide ? data.getUint16(at, true) : data.getUint8(at)
      if (!code) return result
      result += String.fromCharCode(code)
    }
  }
  const store = (at: number, content: string, wide = false) => {
    const { data } = engine()
    if (wide) engine().writeText(at, content)
    else for (let i = 0; i <= content.length; i++) data.setUint8(at + i, content.charCodeAt(i) || 0)
    return content.length
  }
  /** What printf makes of a format and its arguments, which lie in memory one after the other. */
  const print = (format: number, given: number, wide: boolean) =>
    text(format, wide).replace(/%(0?)(\d*)l?([sdcu%])/g, (_, zero: string, width: string, kind) => {
      if (kind === '%') return '%'
      const value = engine().data.getInt32(given, true)
      given += 4
      const part =
        kind === 's'
          ? text(value, wide)
          : kind === 'c'
            ? String.fromCharCode(value & 0xffff)
            : String(kind === 'u' ? value >>> 0 : value)
      return part.padStart(Number(width), zero || ' ')
    })
  /** The original's paths start with a drive, or with the folder of the game or the CD. */
  const pathAt = (path: number) =>
    text(path)
      .toLowerCase()
      .replaceAll('\\', '/')
      .replace(/^[a-z]:\/+(pop3\.cd\/+|game\/+)?/, '')
      .replace(/^\/+/, '')
  const find = (path: number) => readFile(pathAt(path))
  /** A place in a list of files that belong together, such as the parts of all models. */
  const resource = (at: number) => {
    const { size, fields } = engine().description.records.sprite_container!
    const [memory, end, length, flags] = ['mem_start', 'obj3', 'obj_size', 'flag'].map(
      name => at + fields.find(field => field[2] === name)![0]
    ) as [number, number, number, number]
    const { data } = engine()
    return {
      path: text(at),
      next: at + size,
      memory: data.getUint32(memory, true),
      end: data.getUint32(end, true),
      length,
      sprites: Boolean(data.getUint16(flags, true) & SPRITES),
    }
  }
  function loadResource(at: number) {
    const { path, memory, end, length, sprites } = resource(at)
    // A name with a star is only a wish for memory
    const wanted = path.startsWith('*')
    const content = wanted ? undefined : find(at)
    if (!wanted && !content) return 0
    const size = content?.length ?? engine().data.getUint32(length, true)
    const place = allocate(size)
    const { data, bytes } = engine()
    if (content) bytes.set(content, place)
    if (sprites) {
      // The file has width, height and place in the file of each picture. The engine expects
      // the address of the pixels first
      for (let entry = place + 8, left = data.getUint32(place + 4, true); left; left--) {
        const [shape, pixels] = [data.getUint32(entry, true), data.getUint32(entry + 4, true)]
        data.setUint32(entry, place + pixels, true)
        data.setUint32(entry + 4, shape, true)
        entry += 8
      }
    }
    data.setUint32(memory, place, true)
    if (end) {
      data.setUint32(end, sprites ? place + 8 : place + size, true)
      data.setUint32(length, size, true)
    }
    return 1
  }
  function freeResource(at: number) {
    const { memory, end } = resource(at)
    const { data } = engine()
    release(data.getUint32(memory, true))
    data.setUint32(memory, 0, true)
    if (end) data.setUint32(end, 0, true)
  }
  function* resources(list: number) {
    for (; text(list)[0] !== '!'; list = resource(list).next) yield list
  }
  /** Memory that the engine has asked for, and what it has given back. */
  const used = new Map<number, number>()
  const free = new Map<number, number>()
  const allocate = (size: number) => {
    let at = [...free.keys()].find(place => free.get(place)! >= size)
    const room = at === undefined ? size : free.get(at)!
    if (at === undefined) at = engine().allocate(size)
    free.delete(at)
    used.set(at, room)
    return at
  }
  const release = (at: number) => {
    if (used.has(at)) free.set(at, used.get(at)!)
    used.delete(at)
  }
  const files = new Map<number, { content: Uint8Array; at: number }>()
  let handles = 0

  return {
    _sprintf: (to, format, given) => store(to!, print(format!, given!, false)),
    _swprintf: (to, format, given) => store(to!, print(format!, given!, true), true),
    printf_internal: (to, format, given) => store(to!, print(format!, given!, true), true),
    _wcscpy: (to, from) => (store(to!, text(from!, true), true), to!),
    _wcsncpy: (to, from, length) => (
      store(to!, text(from!, true).slice(0, length! - 1), true),
      to!
    ),
    _iswctype: (code, kind) => Number(kind === SPACE && /\s/.test(String.fromCharCode(code!))),
    _sscanf(from, format, given) {
      // Only %s, %d and %f occur, with a space or " = " in between
      const { data } = engine()
      const kinds = text(format!).match(/%l?[sdf]/g) ?? []
      const words = text(from!)
        .trim()
        .split(/[\s=]+/)
      let found = 0
      for (; found < kinds.length && words[found]; found++) {
        const to = data.getUint32(given! + 4 * found, true)
        if (kinds[found] === '%s') store(to, words[found]!)
        else if (Number.isNaN(Number.parseFloat(words[found]!))) break
        else if (kinds[found] === '%f') data.setFloat32(to, Number.parseFloat(words[found]!), true)
        else data.setInt32(to, Number.parseInt(words[found]!), true)
      }
      return found
    },

    // Paths. The second folder is where the CD is; here both are the same
    get_global_file_path: (to, folder, plain) =>
      void store(to!, plain! & 0xff ? '' : `\\${text(folder!)}`),
    memcpy_1: (to, folder, plain) => void store(to!, plain! & 0xff ? '' : text(folder!)),
    file_name_validation: (to, from) => void store(to!, text(from!)),

    // Files
    get_file_attrs: path => Number(find(path!) !== undefined),
    read_file_to_mem(path, to, most, length) {
      const content = find(path!)
      if (!content || content.length > most!) return NO_FILE
      engine().bytes.set(content, to)
      if (length) engine().data.setUint32(length, content.length, true)
      return 0
    },
    write_to_file: (path, from, length) => (
      writeFile(pathAt(path!), engine().bytes.subarray(from, from! + length!)),
      0
    ),
    copy_file(from, to) {
      const content = find(from!)
      if (!content) return NO_FILE
      writeFile(pathAt(to!), content)
      return 0
    },
    delete_file: path => (writeFile(pathAt(path!), undefined), 0),
    /** A `.ver` file has the version of the files beside it in its first number. */
    read_obj_hdr(path, version) {
      const content = find(path!)
      return Number(content?.length === 0x44 && content[0] === version)
    },
    load_resource: at => loadResource(at!),
    load_resource_list: list => {
      let loaded = 1
      for (const at of resources(list!)) loaded &= loadResource(at)
      return loaded
    },
    free_sprite_2: at => freeResource(at!),
    free_sprite_array: list => {
      for (const at of resources(list!)) freeResource(at)
    },
    malloc_1: size => (size ? allocate(size) : 0),
    free_1: at => release(at!),
    open_file(handle, path) {
      const content = find(path!)
      engine().data.setUint32(handle!, content ? ++handles : NO_FILE, true)
      if (!content) return NO_FILE
      files.set(handles, { content, at: 0 })
      return 0
    },
    read_file(handle, to, length, done) {
      const file = files.get(handle!)!
      const part = file.content.subarray(file.at, file.at + length!)
      engine().bytes.set(part, to)
      file.at += part.length
      if (done) engine().data.setUint32(done, part.length, true)
      return part.length === length ? 0 : NO_FILE
    },
    get_file_size: handle => files.get(handle!)!.content.length,
    close_handle: handle => (files.delete(handle!), 0),
  }
}
