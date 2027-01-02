/**
 * The game's engine: the original's code as WebAssembly, and its memory.
 *
 * Every global sits at the address it has in the original program. A function
 * is called through its slot, so that hooks.ts can put something in between.
 */
export type Kind = 'i32' | 'i8' | 'u8' | 'i16' | 'u16' | 'i64' | 'f32' | 'f64' | 'void' | '...'

/** engine.json, written by engine/wasm.py. */
export interface Description {
  functions: Record<
    string,
    {
      address: number
      parameters: Kind[]
      result: Kind
      outside?: boolean
      /** Names of the parameters and the records they point to, as far as they are known. */
      names?: [name: string | null, record: string | null][]
    }
  >
  /** Addresses of functions of the original that are not part of the engine. */
  others: Record<string, number>
  /** Name to address and type. */
  globals: Record<string, [number, string]>
  records: Record<string, { size: number; fields: [number, string, string][] }>
}

/** Answers a call that leaves the engine. Addresses and numbers go in, a number comes out. */
export type Answer = (...given: number[]) => number | void
export type GameFunction = (...given: number[]) => number

const PAGE = 65536
/** Memory the game asks for starts here, behind the original program and the objects of a crowd (MOVED in engine/wasm.py). */
export const HEAP = 0x1110000

export class Engine {
  readonly description: Description
  readonly memory: WebAssembly.Memory
  bytes!: Uint8Array
  data!: DataView
  private readonly exports: Record<string, WebAssembly.ExportValue>
  private readonly table: WebAssembly.Table
  private readonly addresses: Map<string, number>
  private end = HEAP

  /** `answer` gives the function that answers calls to a function outside the engine. */
  constructor(
    module: WebAssembly.Module,
    description: Description,
    answer: (name: string) => Answer
  ) {
    this.description = description
    const { globals, functions, others } = description
    this.addresses = new Map([
      ...Object.entries(others),
      ...Object.entries(functions).map(([name, { address }]) => [name, address] as const),
      ...Object.entries(globals).map(([name, [address]]) => [name, address] as const),
    ])
    this.memory = new WebAssembly.Memory({ initial: Math.ceil(HEAP / PAGE) + 1 })
    this.reserve(HEAP)
    const env: Record<string, WebAssembly.ImportValue> = { memory: this.memory }
    for (const { name, kind } of WebAssembly.Module.imports(module)) {
      if (kind === 'function') env[name] = answer(name)
    }
    this.exports = new WebAssembly.Instance(module, { env }).exports
    this.table = this.exports['__indirect_function_table'] as WebAssembly.Table
  }

  /** Make the memory reach up to an address. Its old views end, so ask for `bytes` and `data` again. */
  reserve(end: number): void {
    this.end = Math.max(this.end, end)
    const missing = Math.ceil(end / PAGE) - this.memory.buffer.byteLength / PAGE
    if (missing > 0) this.memory.grow(missing)
    this.bytes = new Uint8Array(this.memory.buffer)
    this.data = new DataView(this.memory.buffer)
  }

  /** Memory for the engine, for as long as the game runs. */
  allocate(size: number): number {
    const at = (this.end + 15) & ~15
    this.reserve(at + size)
    return at
  }

  /** Write a text with 16 bits per letter and the 0 behind it. The memory there must have room. */
  writeText(at: number, words: string): void {
    for (let i = 0; i <= words.length; i++)
      this.data.setUint16(at + 2 * i, words.charCodeAt(i) || 0, true)
  }

  /** `sum_words` of engine/converted/runtime.c, over so many words from an address that is a multiple of 4. */
  sumWords(at: number, count: number): number {
    return (this.exports['sum_words'] as GameFunction)(at, count)
  }

  /** Address of a global of the original, or of a function. */
  address(name: string): number {
    const found = this.addresses.get(name)
    if (found === undefined) throw new Error(`The original has no ${name}`)
    return found
  }

  /** Call a game function like the game does, hooks included. */
  call(name: string, ...given: number[]): number {
    return this.occupant(name)(...given)
  }

  /** What a call of this function runs now: the original, or a mod. */
  occupant(name: string): GameFunction {
    let last = this.occupants.get(name)
    const place = this.data.getUint32(last?.slot ?? this.slot(name), true)
    if (last?.place !== place) {
      last = { slot: this.slot(name), place, run: this.table.get(place) as GameFunction }
      this.occupants.set(name, last)
    }
    return last.run
  }
  /** What each slot had last. To look into the table takes longer than many a function. */
  private readonly occupants = new Map<string, { slot: number; place: number; run: GameFunction }>()

  /** The function that the game itself has in a slot. */
  original(name: string): GameFunction {
    return this.table.get(this.home(name)) as GameFunction
  }

  /** Put a function into a slot. It must have the types of the one it replaces. */
  occupy(name: string, content: GameFunction): void {
    const { parameters, result } = this.description.functions[name]!
    this.home(name)
    let place = this.places.get(name)
    if (place === undefined) this.places.set(name, (place = this.table.grow(1)))
    this.table.set(place, tableEntry(parameters, result, content))
    this.occupants.delete(name)
    this.data.setUint32(this.slot(name), place, true)
  }

  /** Give a slot back to the game's own function. */
  vacate(name: string): void {
    this.data.setUint32(this.slot(name), this.home(name), true)
  }

  /**
   * Run a part of the game. An error on the way, for example in a mod, would leave the
   * stack of the engine half used, so it is set back.
   */
  guarded<T>(action: () => T): T {
    const stack = this.exports['__stack_pointer'] as WebAssembly.Global
    const before = stack.value
    try {
      return action()
    } catch (error) {
      stack.value = before
      throw error
    }
  }

  /** Room in memory for what a function writes back. It is free again when `work` has ended. */
  borrow<T>(size: number, work: (at: number) => T): T {
    const stack = this.exports['__stack_pointer'] as WebAssembly.Global
    const before = stack.value
    stack.value = (before - size) & ~15
    try {
      return work(stack.value)
    } finally {
      stack.value = before
    }
  }

  private readonly places = new Map<string, number>()
  private readonly homes = new Map<string, number>()

  /** The number of the game's own function, read before anything else is in its slot. */
  private home(name: string): number {
    let home = this.homes.get(name)
    if (home === undefined) {
      this.homes.set(name, (home = this.data.getUint32(this.slot(name), true)))
    }
    return home
  }

  private readonly slots = new Map<string, number>()

  private slot(name: string): number {
    let slot = this.slots.get(name)
    if (slot === undefined) {
      const found = this.exports[`slot_${name}`] as WebAssembly.Global | undefined
      if (!found) throw new Error(`The engine has no function ${name}`)
      this.slots.set(name, (slot = found.value as number))
    }
    return slot
  }
}

const TYPES = { i64: 0x7e, f32: 0x7d, f64: 0x7c } as Partial<Record<Kind, number>>
const byte = (kind: Kind) => TYPES[kind] ?? 0x7f

/** A table holds only WebAssembly functions, so a tiny module passes the call on. */
function tableEntry(parameters: Kind[], result: Kind, content: GameFunction): Function {
  const results = result === 'void' ? [] : [byte(result)]
  const type = [1, 0x60, parameters.length, ...parameters.map(byte), results.length, ...results]
  // prettier-ignore
  const code = new Uint8Array([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    1, type.length, ...type,
    2, 7, 1, 1, 0x65, 1, 0x66, 0, 0, // import function 0 as e.f
    7, 5, 1, 1, 0x66, 0, 0, // export it as f
  ])
  const instance = new WebAssembly.Instance(new WebAssembly.Module(code), { e: { f: content } })
  return instance.exports.f as Function
}
