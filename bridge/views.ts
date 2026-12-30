import type { Globals, RecordName, Records } from './names.ts'
import type { Engine } from './engine.ts'

/**
 * A record of the original in memory. Fields have the names of engine/names.json. Numbers
 * are read and written in place. An array, a text or a record inside gives its address.
 */
export interface Views {
  <Name extends RecordName>(record: Name, address: number): Records[Name]
  (record: 'globals', address: 0): Globals
  (record: string, address: number): View
}
type View = { readonly address: number }

/** How a number of each type is read and written. */
const NUMBERS: Record<string, [read: Read, write: Write]> = {
  u8: [(data, at) => data.getUint8(at), (data, at, value) => data.setUint8(at, value)],
  i8: [(data, at) => data.getInt8(at), (data, at, value) => data.setInt8(at, value)],
  u16: [(data, at) => data.getUint16(at, true), (data, at, v) => data.setUint16(at, v, true)],
  i16: [(data, at) => data.getInt16(at, true), (data, at, v) => data.setInt16(at, v, true)],
  u32: [(data, at) => data.getUint32(at, true), (data, at, v) => data.setUint32(at, v, true)],
  i32: [(data, at) => data.getInt32(at, true), (data, at, v) => data.setInt32(at, v, true)],
  f32: [(data, at) => data.getFloat32(at, true), (data, at, v) => data.setFloat32(at, v, true)],
}
type Read = (data: DataView, at: number) => number
type Write = (data: DataView, at: number, value: number) => void

/** Makes views. Every kind of record gets one class, so views are cheap. */
export function views(engine: Engine): Views {
  const { records, globals } = engine.description
  const kinds = new Map<string, new (address: number) => View>()

  function kindOf(record: string) {
    const fields =
      record === 'globals'
        ? Object.entries(globals).map(([name, [at, type]]) => [at, type, name] as const)
        : records[record]?.fields
    if (!fields) throw new Error(`The original has no record ${record}`)
    class Kind implements View {
      readonly address: number
      constructor(address: number) {
        this.address = address
      }
    }
    for (const [offset, type, name] of fields) {
      const number = NUMBERS[type.endsWith('*') ? 'u32' : type]
      const [read, write] = number ?? []
      Object.defineProperty(Kind.prototype, name, {
        get(this: View) {
          return read ? read(engine.data, this.address + offset) : this.address + offset
        },
        ...(write && {
          set(this: View, value: number) {
            write(engine.data, this.address + offset, value)
          },
        }),
      })
    }
    kinds.set(record, Kind)
    return Kind
  }

  const make = (record: string, address: number): View =>
    new (kinds.get(record) ?? kindOf(record))(address)
  return make as Views
}
