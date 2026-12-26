/** How a film of the original gets into the packs. */

/** Hosts take files up to 25 MB, and we keep some distance. */
const LARGEST = 16e6

/** Its parts: a name of four letters and a length that counts them too. */
function* parts(film: Buffer): Generator<[name: string, part: Buffer]> {
  for (let at = 0; at < film.length;) {
    const length = film.readUInt32LE(at + 4)
    yield [film.toString('latin1', at, at + 4), film.subarray(at, at + length)]
    at += length
  }
}

/**
 * Leaves out what the original never plays and cuts the rest into files. A film has the sound of up to
 * four languages, in turns behind each picture. English is the first one. The original also takes
 * only one part of sound for each picture, so the last echoes behind the last picture are not heard.
 */
export function cutFilm(film: Buffer): Buffer[] {
  const kept: Buffer[] = []
  let before = ''
  for (const [name, part] of parts(film)) {
    if (name === 'pIQT' || (name === 'SCDl' && before !== name)) kept.push(part)
    before = name
  }
  const files: Buffer[] = []
  for (let at = 0, whole = Buffer.concat(kept); at < whole.length; at += LARGEST) {
    files.push(whole.subarray(at, at + LARGEST))
  }
  return files
}
