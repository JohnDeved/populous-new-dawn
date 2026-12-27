/** Fetches a film and takes it apart, in a thread of its own. films.ts shows what comes. */
import { readSound, samplesOf } from './adpcm.ts'
import { type FilmPicture, Tqi } from './tqi.ts'

/** To the worker. The first one says which files to read, the others that a picture was taken. */
export type Order =
  | { files: string[] }
  /** The picture that is due now, and room for a new one. */
  | { due: number; old: FilmPicture['pixels'] | undefined }

/** From the worker, in the order of the film. */
export type Answer =
  | { picture: FilmPicture; number: number }
  /** Left and right side. */
  | { sound: Float32Array<ArrayBuffer>[] }
  | { pictures: number }
  /** All files are there. */
  | { loaded: true }
  | { problem: string }

/** So many pictures are ready before their time, about half a second. */
const AHEAD = 14
/** Bytes that wait to be taken apart, for a connection with breaks. */
const [STORE, HEAD] = [8e6, 8]

const tell = (answer: Answer, transfer: Transferable[] = []) =>
  self.postMessage(answer, { transfer })

let due = 0
const spare: FilmPicture['pixels'][] = []
/** Loading and reading wait for each other and for the page. */
const waiting: (() => void)[] = []
const until = async (ready: () => boolean) => {
  while (!ready()) await new Promise<void>(resolve => waiting.push(resolve))
}
const wake = () => {
  for (const go of waiting.splice(0)) go()
}

/** Pieces of the files as they come. Together they are the film. */
const store: Uint8Array[] = []
let stored = 0
let complete = false

async function load(files: string[]) {
  for (const file of files) {
    const { ok, body, status } = await fetch(file)
    if (!ok) throw new Error(`${file} could not be loaded: ${status}`)
    const reader = body!.getReader()
    for (;;) {
      await until(() => stored <= STORE)
      const { done, value } = await reader.read()
      if (done) break
      store.push(value)
      stored += value.length
      wake()
    }
  }
  complete = true
  tell({ loaded: true })
  wake()
}

/** The next bytes of the film, or nothing at its end. */
async function next(length: number): Promise<Uint8Array | undefined> {
  await until(() => complete || stored >= length)
  if (stored < length) return undefined
  stored -= length
  const first = store[0]!
  if (first.length > length) {
    store[0] = first.subarray(length)
    return first.subarray(0, length)
  }
  const whole = new Uint8Array(length)
  for (let at = 0; at < length;) {
    const piece = store[0]!.subarray(0, length - at)
    whole.set(piece, at)
    at += piece.length
    if (piece.length === store[0]!.length) store.shift()
    else store[0] = store[0]!.subarray(piece.length)
  }
  return whole
}

async function read() {
  const tqi = new Tqi()
  let number = 0
  for (;;) {
    const head = await next(HEAD)
    if (!head) break
    const kind = String.fromCharCode(...head.subarray(0, 4))
    const length = new DataView(head.buffer, head.byteOffset).getUint32(4, true) - HEAD
    const part = await next(length)
    if (!part) break
    wake()
    if (kind === 'SCDl') {
      const file = new DataView(part.buffer, part.byteOffset, length)
      const sound = [0, 1].map(() => new Float32Array(samplesOf(file)))
      readSound(file, sound, 0)
      tell(
        { sound },
        sound.map(({ buffer }) => buffer)
      )
    } else {
      const mine = number
      await until(() => mine <= due + AHEAD)
      // On a slow computer some are left out, so that the others come in time
      if (number >= due) {
        const picture = tqi.decode(part, spare.pop())
        tell({ picture, number }, [picture.pixels.buffer])
      }
      number++
    }
  }
  tell({ pictures: number })
}

const fail = (error: unknown) =>
  tell({ problem: error instanceof Error ? error.message : String(error) })

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if ('files' in data) {
    load(data.files).catch(fail)
    read().catch(fail)
    return
  }
  due = data.due
  if (data.old) spare.push(data.old)
  wake()
})
