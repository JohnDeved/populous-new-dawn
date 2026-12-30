import { type Active, type Call, combine, type Hook } from './combine.ts'
import type { FunctionName, Functions } from './names.ts'
import type { GameFunction, Kind, Engine } from './engine.ts'
import type { Views } from './views.ts'

/**
 * A hook on a game function. `call.args` holds numbers and addresses. Where the original's
 * parameter has a name, `call.person` and the like give the same: a number, or the record
 * that the address points to.
 */
export type EngineHook<Name extends FunctionName> = Hook<
  number[],
  number,
  Functions[Name],
  number | void
>

/** Told about an error in a mod. The hook is switched off and the game goes on. */
export type Complain = (error: unknown, functionName: string) => void

type Named = Record<string, unknown>

export class Hooks {
  private readonly engine: Engine
  private readonly view: Views
  private readonly complain: Complain
  private readonly active = new Map<string, Active<number[], number, Named>[]>()
  private readonly calls = new Map<string, object>()
  /** Every function is the original one, for work of the engine behind the back of the player. */
  rest = false

  constructor(engine: Engine, view: Views, complain: Complain) {
    this.engine = engine
    this.view = view
    this.complain = complain
  }

  /** Add a hook to a game function. The result removes it again. */
  add<Name extends FunctionName>(
    name: Name,
    hook: EngineHook<Name>,
    complain = this.complain
  ): () => void {
    if (!this.engine.description.functions[name]) throw new Error(`The engine has no ${name}`)
    const active = {
      hook: hook as Hook<number[], number, Named>,
      off: false,
      complain: (error: unknown) => complain(error, name),
    }
    this.change(name, [...(this.active.get(name) ?? []), active])
    return () =>
      this.change(
        name,
        (this.active.get(name) ?? []).filter(other => other !== active)
      )
  }

  private change(name: string, active: Active<number[], number, Named>[]): void {
    this.active.set(name, active)
    if (!active.length) return this.engine.vacate(name)
    const { parameters, result } = this.engine.description.functions[name]!
    const prototype = this.call(name)
    const original = this.engine.original(name)
    const run = combine(original, active, {
      call: args => Object.assign(Object.create(prototype), { args, result: 0, skip: false }),
      args: args => parameters.map((kind, i) => narrow(kind, args[i] ?? 0)),
      result: value => narrow(result, value ?? 0),
    })
    this.engine.occupy(name, (...given) => (this.rest ? original : (run as GameFunction))(...given))
  }

  /** Reads and writes the arguments by name. */
  private call(name: string): object {
    let made = this.calls.get(name)
    if (made) return made
    this.calls.set(name, (made = {}))
    const { names = [] } = this.engine.description.functions[name]!
    const { view } = this
    for (const [i, [parameter, record]] of names.entries()) {
      if (!parameter) continue
      Object.defineProperty(made, parameter, {
        get(this: Call<number[], number>) {
          return record ? view(record, this.args[i]!) : this.args[i]
        },
        set(this: Call<number[], number>, value: number | { address: number }) {
          this.args[i] = typeof value === 'number' ? value : value.address
        },
      })
    }
    return made
  }
}

/** The engine relies on small types being in range, as a compiler does. */
function narrow(kind: Kind, value: number): number {
  switch (kind) {
    case 'i8':
      return (value << 24) >> 24
    case 'u8':
      return value & 0xff
    case 'i16':
      return (value << 16) >> 16
    case 'u16':
      return value & 0xffff
    default:
      return value
  }
}
