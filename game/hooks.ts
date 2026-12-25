import type { GameFunction, Kind, Rules } from './rules.ts'

/** One call of a game function, on its way in or out. */
export interface Call {
  /** The arguments: numbers and addresses. A `before` hook may change them. */
  args: number[]
  /** The answer. An `after` hook may change it. */
  result: number
  /** Set by a `before` hook: do not run the function, `result` is the answer. */
  skip: boolean
}

/**
 * What a mod does with a game function, as in HarmonyX:
 *
 * - `before` runs first (Prefix). It can change the arguments or skip the function.
 * - `after` runs last, also when the function was skipped (Postfix). It can change the answer.
 * - `replace` runs instead of the function and gets it as first argument. With several mods
 *   it gets the next mod's version, so all of them can take part.
 *
 * A higher `priority` runs earlier; mods with the same one run in the order they came.
 */
export interface Hook {
  before?: (call: Call) => void
  after?: (call: Call) => void
  replace?: (original: GameFunction, ...args: number[]) => number | void
  priority?: number
}

/** Told about an error in a mod. The game goes on as if that hook had done nothing. */
export type Complain = (error: unknown, functionName: string) => void

export class Hooks {
  private readonly rules: Rules
  private readonly complain: Complain
  private readonly active = new Map<string, Hook[]>()

  constructor(rules: Rules, complain: Complain) {
    this.rules = rules
    this.complain = complain
  }

  /** Add a hook to a game function. The result removes it again. */
  add(name: string, hook: Hook): () => void {
    this.change(name, [...(this.active.get(name) ?? []), hook])
    return () =>
      this.change(
        name,
        (this.active.get(name) ?? []).filter(other => other !== hook)
      )
  }

  private change(name: string, hooks: Hook[]): void {
    hooks.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    this.active.set(name, hooks)
    if (hooks.length) this.rules.occupy(name, this.combine(name, hooks))
    else this.rules.vacate(name)
  }

  private combine(name: string, hooks: Hook[]): GameFunction {
    const { parameters, result } = this.rules.description.functions[name]!
    const fit = (args: number[]) => parameters.map((kind, i) => narrow(kind, args[i] ?? 0))
    const original = this.rules.original(name)
    // The last mod's version calls the original, the one before calls the last, and so on
    const run = hooks.reduceRight<GameFunction>((inner, { replace }) => {
      if (!replace) return inner
      return (...args) => {
        let done: number | undefined
        const next: GameFunction = (...given) => (done = inner(...fit(given)) ?? 0)
        try {
          return narrow(result, replace(next, ...args) ?? 0)
        } catch (error) {
          this.complain(error, name)
          return done ?? inner(...args)
        }
      }
    }, original)
    const befores = hooks.flatMap(hook => hook.before ?? [])
    const afters = hooks.flatMap(hook => hook.after ?? [])
    if (!befores.length && !afters.length) return run

    const attempt = (action: (call: Call) => void, call: Call) => {
      try {
        action(call)
      } catch (error) {
        this.complain(error, name)
      }
    }
    return (...args) => {
      const call: Call = { args, result: 0, skip: false }
      for (const before of befores) attempt(before, call)
      if (!call.skip) call.result = run(...fit(call.args)) ?? 0
      for (const after of afters) attempt(after, call)
      return narrow(result, call.result)
    }
  }
}

/** The rules rely on small types being in range, as a compiler does. */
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
