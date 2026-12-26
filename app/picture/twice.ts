type Numbers = Float32Array | Int32Array | Uint16Array | Uint8Array

/** The same numbers with room for twice as many. */
export function twice<T extends Numbers>(old: T): T {
  const array = new (old.constructor as new (size: number) => T)(old.length * 2)
  array.set(old)
  return array
}
