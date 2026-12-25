import type { Globals, RecordName, Records } from './names.ts'
import type { Rules } from './rules.ts'

/**
 * A record of the original in memory. Fields have the names of original/names.json. Numbers
 * are read and written in place. An array, a text or a record inside gives its address.
 */
export interface Views {
  <Name extends RecordName>(record: Name, address: number): Records[Name]
  (record: 'globals', address: 0): Globals
  (record: string, address: number): View
}
type View = { readonly address: number }

const NUMBERS: Record<string, [size: number, read: string, write: string]> = {
  u8: [1, 'getUint8', 'setUint8'],
  i8: [1, 'getInt8', 'setInt8'],
  u16: [2, 'getUint16', 'setUint16'],
  i16: [2, 'getInt16', 'setInt16'],
  u32: [4, 'getUint32', 'setUint32'],
  i32: [4, 'getInt32', 'setInt32'],
  f32: [4, 'getFloat32', 'setFloat32'],
}

type Access = Record<string, (at: number, ...rest: (number | boolean)[]) => number>

/** Makes views. Every kind of record gets one prototype, so views are cheap. */
export function views(rules: Rules): Views {
  const { records, globals } = rules.description
  const prototypes = new Map<string, object>()

  function prototype(record: string): object {
    const fields =
      record === 'globals'
        ? Object.entries(globals).map(([name, [at, type]]) => [at, type, name] as const)
        : records[record]?.fields
    if (!fields) throw new Error(`The original has no record ${record}`)
    const made = {}
    for (const [offset, type, name] of fields) {
      const number = type.includes('*') ? NUMBERS.u32 : NUMBERS[type]
      Object.defineProperty(
        made,
        name,
        number
          ? {
              get(this: View) {
                return (rules.data as unknown as Access)[number[1]]!(this.address + offset, true)
              },
              set(this: View, value: number) {
                ;(rules.data as unknown as Access)[number[2]]!(this.address + offset, value, true)
              },
            }
          : {
              get(this: View) {
                return this.address + offset
              },
            }
      )
    }
    prototypes.set(record, made)
    return made
  }

  return (record: string, address: number) => {
    const view = Object.create(prototypes.get(record) ?? prototype(record))
    Object.defineProperty(view, 'address', { value: address })
    return view
  }
}
