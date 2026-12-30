/**
 * What a mod does with a function, as in HarmonyX. It works the same for the engine and for
 * everything of ours that has a name (places.ts).
 *
 * - `before` runs first (Prefix). It can change the arguments or skip the function.
 * - `after` runs last, also when the function was skipped (Postfix). It can change the answer.
 * - `replace` runs instead of the function and gets it as first argument. With several mods
 *   it gets the next mod's version, so all of them can take part.
 *
 * A higher `priority` runs earlier; mods with the same one run in the order they came.
 */
export interface Hook<Given extends unknown[], Result, Named = unknown, Replaced = Result> {
  before?: (call: Call<Given, Result> & Named) => void
  after?: (call: Call<Given, Result> & Named) => void
  replace?: (original: (...args: Given) => Result, ...args: Given) => Replaced
  priority?: number
}

/** One call on its way in or out. */
export interface Call<Given extends unknown[], Result> {
  args: Given
  /** An `after` hook may change it. Before the function has run it is not set. */
  result: Result
  /** Set by a `before` hook: do not run the function, `result` is the answer. */
  skip: boolean
}

/** A hook in use. After its first error it is `off`, and the game goes on without it. */
export interface Active<Given extends unknown[], Result, Named = unknown> {
  hook: Hook<Given, Result, Named>
  off: boolean
  complain: (error: unknown) => void
}

export interface Fit<Given extends unknown[], Result, Named> {
  /** Makes the record of a call. The engine gives its arguments names. */
  call: (args: Given) => Call<Given, Result> & Named
  args: (args: Given) => Given
  result: (result: Result) => Result
}

function fail(one: { off: boolean; complain: (error: unknown) => void }, error: unknown) {
  one.off = true
  one.complain(error)
}

/** One function out of the original and all hooks on it. */
export function combine<Given extends unknown[], Result, Named>(
  original: (...args: Given) => Result,
  active: Active<Given, Result, Named>[],
  fit: Fit<Given, Result, Named>
): (...args: Given) => Result {
  const sorted = active.toSorted((a, b) => (b.hook.priority ?? 0) - (a.hook.priority ?? 0))
  // The last mod's version calls the original, the one before calls the last, and so on
  const run = sorted.reduceRight<(...args: Given) => Result>((inner, one) => {
    const { replace } = one.hook
    if (!replace) return inner
    return (...args) => {
      if (one.off) return inner(...args)
      let done: { result: Result } | undefined
      try {
        const next = (...given: Given) => (done = { result: inner(...fit.args(given)) }).result
        return fit.result(replace(next, ...args))
      } catch (error) {
        fail(one, error)
        return done ? done.result : inner(...args)
      }
    }
  }, original)
  if (!sorted.some(({ hook }) => hook.before || hook.after)) return run
  return (...args) => {
    const call = fit.call(args)
    const all = (when: 'before' | 'after') => {
      for (const one of sorted) {
        if (one.off) continue
        try {
          one.hook[when]?.(call)
        } catch (error) {
          fail(one, error)
        }
      }
    }
    all('before')
    if (!call.skip) call.result = run(...fit.args(call.args))
    all('after')
    return fit.result(call.result)
  }
}
