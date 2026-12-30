import { type Active, combine, type Hook } from './combine.ts'

// oxlint-disable-next-line typescript/no-explicit-any -- any function fits
type Any = (...given: any[]) => any

export type PlaceHook<T extends Any> = Hook<Parameters<T>, ReturnType<T>>

type Complain = (error: unknown, name: string) => void

interface Place<T extends Any> {
  /** The newest one counts. A mod that adds a name we have takes our place until it goes. */
  contents: { content: T; complain?: Complain | undefined }[]
  hooks: Active<Parameters<T>, ReturnType<T>>[]
  run: T
}

/**
 * Functions with names: layouts, keys, sounds. Our own parts add theirs here and mods hook or
 * replace them, with the same words as for the engine.
 */
export class Places<T extends Any> {
  /** Functions of the original, and ours that stand for them. Some draw on more than one screen. */
  readonly stands = new Map<string, string[]>()
  private readonly places = new Map<string, Place<T>>()
  private readonly complain: Complain
  private readonly copy: ((result: ReturnType<T>) => ReturnType<T>) | undefined

  /**
   * With `copy`, hooks get a copy of each result. For contents that give the same objects again,
   * since hooks may change what they get.
   */
  constructor(complain: Complain = console.error, copy?: (result: ReturnType<T>) => ReturnType<T>) {
    this.complain = complain
    this.copy = copy
  }

  /** `instead` names the functions of the original that this one is written for. `complain` is the mod's. */
  add(
    name: string,
    content: T,
    { instead = [], complain }: { instead?: string[]; complain?: Complain } = {}
  ): () => void {
    const place = this.place(name)
    const added = { content, complain }
    place.contents.push(added)
    for (const original of instead)
      this.stands.set(original, [...(this.stands.get(original) ?? []), name])
    this.renew(place)
    // A mod may take something back itself, and it goes once more with the mod
    return () => {
      place.contents = place.contents.filter(other => other !== added)
      this.renew(place)
    }
  }

  hook(name: string, hook: PlaceHook<T>, complain = this.complain): () => void {
    const place = this.place(name)
    const active = { hook, off: false, complain: (error: unknown) => complain(error, name) }
    place.hooks.push(active)
    this.renew(place)
    return () => {
      place.hooks = place.hooks.filter(other => other !== active)
      this.renew(place)
    }
  }

  /**
   * What this place has given is of no use, such as an item without a place. The content goes if it is
   * a mod's, or else the newest hook, and the mod hears why. False: all of it is ours.
   */
  fail(name: string, error: unknown): boolean {
    const place = this.places.get(name)
    if (!place) return false
    const content = place.contents.at(-1)
    if (content?.complain) {
      place.contents.pop()
      this.renew(place)
      content.complain(error, name)
      return true
    }
    const hook = place.hooks.findLast(({ off }) => !off)
    if (!hook) return false
    hook.off = true
    hook.complain(error)
    return true
  }

  /** The function as it is now, hooks included. */
  get(name: string): T | undefined {
    const place = this.places.get(name)
    return place?.contents.length ? place.run : undefined
  }

  /** Of all that have a content. Another list whenever something has changed. */
  names(): readonly string[] {
    return this.list
  }
  private list: readonly string[] = []

  private place(name: string): Place<T> {
    let place = this.places.get(name)
    if (!place) this.places.set(name, (place = { contents: [], hooks: [], run: undefined! }))
    return place
  }

  private renew(place: Place<T>): void {
    this.list = [...this.places].filter(([, one]) => one.contents.length).map(([name]) => name)
    const content = place.contents.at(-1)?.content
    if (!content) return
    const { copy } = this
    const copied = copy ? (...given: Parameters<T>) => copy(content(...given)) : content
    place.run = (
      place.hooks.length
        ? combine<Parameters<T>, ReturnType<T>, unknown>(copied, place.hooks, {
            call: args => ({ args, result: undefined!, skip: false }),
            args: args => args,
            result: result => result,
          })
        : content
    ) as T
  }
}
