/**
 * The few functions of the C library and of the original's file code that the rules need.
 *
 * The rules load a mission themselves. They only ask for whole files by name, so the
 * browser has to fetch the files of a mission before it starts one.
 */
import type { Answer, Rules } from './rules.ts'

/** Gives the content of a game file, for example `levels/levl2001.dat`, or nothing. */
export type ReadFile = (path: string) => Uint8Array | undefined

const NO_FILE = 0xffffffff
const SPACE = 8 // the kind of character that _iswctype is asked for

export function library(rules: () => Rules, readFile: ReadFile): Record<string, Answer> {
  const text = (at: number, wide = false) => {
    const { data } = rules()
    let result = ''
    for (let step = wide ? 2 : 1; ; at += step) {
      const code = wide ? data.getUint16(at, true) : data.getUint8(at)
      if (!code) return result
      result += String.fromCharCode(code)
    }
  }
  const store = (at: number, content: string, wide = false) => {
    const { data } = rules()
    for (let i = 0; i <= content.length; i++) {
      const code = i < content.length ? content.charCodeAt(i) : 0
      if (wide) data.setUint16(at + 2 * i, code, true)
      else data.setUint8(at + i, code)
    }
    return content.length
  }
  /** What printf makes of a format and its arguments, which lie in memory one after the other. */
  const print = (format: number, given: number, wide: boolean) =>
    text(format, wide).replace(/%(0?)(\d*)l?([sdcu%])/g, (_, zero: string, width: string, kind) => {
      if (kind === '%') return '%'
      const value = rules().data.getInt32(given, true)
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
  const find = (path: number) =>
    readFile(
      text(path)
        .toLowerCase()
        .replaceAll('\\', '/')
        .replace(/^[a-z]:\/+(pop3\.cd\/+|game\/+)?/, '')
        .replace(/^\/+/, '')
    )
  /** The entries of a list of files that belong together, such as the parts of all models. */
  function* entries(list: number) {
    const { records } = rules().description
    const { size, fields } = records.sprite_container!
    const [memory, end, length, flags] = ['mem_start', 'obj3', 'obj_size', 'flag'].map(
      name => fields.find(field => field[2] === name)![0]
    ) as [number, number, number, number]
    for (; text(list)[0] !== '!'; list += size) {
      const { data } = rules()
      yield {
        path: list,
        memory: data.getUint32(list + memory, true),
        end: data.getUint32(list + end, true),
        length: list + length,
        flags: data.getUint16(list + flags, true),
      }
    }
  }
  /** Memory of each entry. The next file for it takes the same place if it fits. */
  const places = new Map<number, { at: number; size: number }>()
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
      // Only %s and %d occur, with a space or " = " in between
      const { data } = rules()
      const kinds = text(format!).match(/%l?[sd]/g) ?? []
      const words = text(from!)
        .trim()
        .split(/[\s=]+/)
      let found = 0
      for (; found < kinds.length && words[found]; found++) {
        const to = data.getUint32(given! + 4 * found, true)
        if (kinds[found] === '%s') store(to, words[found]!)
        else if (Number.isNaN(Number.parseInt(words[found]!))) break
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
      rules().bytes.set(content, to)
      if (length) rules().data.setUint32(length, content.length, true)
      return 0
    },
    /** A `.ver` file has the version of the files beside it in its first number. */
    read_obj_hdr(path, version) {
      const content = find(path!)
      return Number(content?.length === 0x44 && content[0] === version)
    },
    load_resource_list(list) {
      for (const { path, memory, end, length } of entries(list!)) {
        const content = find(path)
        if (!content) return 0
        let place = places.get(path)
        if (!place || place.size < content.length) {
          place = { at: rules().allocate(content.length), size: content.length }
          places.set(path, place)
        }
        rules().bytes.set(content, place.at)
        const { data } = rules()
        data.setUint32(memory, place.at, true)
        data.setUint32(length, content.length, true)
        if (end) data.setUint32(end, place.at + content.length, true)
      }
      return 1
    },
    free_sprite_array(list) {
      for (const { memory, end } of entries(list!)) {
        rules().data.setUint32(memory, 0, true)
        if (end) rules().data.setUint32(end, 0, true)
      }
    },
    open_file(handle, path) {
      const content = find(path!)
      rules().data.setUint32(handle!, content ? ++handles : NO_FILE, true)
      if (!content) return NO_FILE
      files.set(handles, { content, at: 0 })
      return 0
    },
    read_file(handle, to, length, done) {
      const file = files.get(handle!)!
      const part = file.content.subarray(file.at, file.at + length!)
      rules().bytes.set(part, to)
      file.at += part.length
      if (done) rules().data.setUint32(done, part.length, true)
      return part.length === length ? 0 : NO_FILE
    },
    close_handle: handle => (files.delete(handle!), 0),
  }
}
