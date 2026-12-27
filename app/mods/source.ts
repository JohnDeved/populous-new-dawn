/** Reads a mod from where the player has it: a zip file, a folder or an address. */
import type { ModInfo } from '../parts.ts'
import { MAIN, readInfo } from './order.ts'

/** Files by their paths, from the folder with mod.json on. */
export type Files = Map<string, Uint8Array>
export interface Package {
  info: ModInfo
  files: Files
}
const INFO = 'mod.json'

const words = new TextDecoder()

export async function readAddress(address: string): Promise<Package> {
  const url = new URL(address, document.baseURI)
  if (url.pathname.endsWith('/')) url.pathname += INFO
  const [content, from] = await fetched(url.href)
  if (isZip(content)) return whole(await unzip(content))
  const info = read(content)
  const files: Files = new Map([[INFO, content]])
  const { main, files: others = main ? [] : [MAIN] } = info
  const wanted = new Set([...(main ? [main] : []), ...others])
  await Promise.all(
    [...wanted].map(async path => files.set(path, (await fetched(new URL(path, from).href))[0]))
  )
  return { info, files }
}
async function fetched(url: string): Promise<[Uint8Array<ArrayBuffer>, string]> {
  let answer: Response
  try {
    answer = await fetch(url)
  } catch (error) {
    // A browser does not say which of the two it is
    throw new Error(`${url} does not answer, or does not allow other pages to read it`, {
      cause: error,
    })
  }
  if (!answer.ok) throw new Error(`${url} could not be loaded: ${answer.status}`)
  return [new Uint8Array(await answer.arrayBuffer()), answer.url || url]
}

/** A zip file, or all files of a folder. */
export async function readFiles(given: readonly File[]): Promise<Package> {
  const [first] = given
  if (given.length === 1 && first) {
    const content = new Uint8Array(await first.arrayBuffer())
    if (isZip(content)) return whole(await unzip(content))
  }
  const files: Files = new Map()
  for (const file of given)
    files.set(file.webkitRelativePath || file.name, new Uint8Array(await file.arrayBuffer()))
  return whole(files)
}

/** Files that were dropped on the page, those in folders too. */
export async function dropped({ items }: DataTransfer): Promise<File[]> {
  // Before the first wait: the list is empty after the event
  const entries = [...items].flatMap(item => item.webkitGetAsEntry() ?? [])
  const found: File[] = []
  async function add(entry: FileSystemEntry): Promise<void> {
    if (entry.isFile) {
      const file = await new Promise<File>((done, failed) =>
        (entry as FileSystemFileEntry).file(done, failed)
      )
      Object.defineProperty(file, 'webkitRelativePath', { value: entry.fullPath.slice(1) })
      found.push(file)
      return
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    // It gives a hundred at a time
    for (let some; ;) {
      some = await new Promise<FileSystemEntry[]>((done, failed) =>
        reader.readEntries(done, failed)
      )
      if (!some.length) return
      for (const one of some) await add(one)
    }
  }
  for (const entry of entries) await add(entry)
  return found
}

const read = (content: Uint8Array): ModInfo => {
  let info: unknown
  try {
    info = JSON.parse(words.decode(content))
  } catch (error) {
    throw new Error(`${INFO} is not JSON: ${(error as Error).message}`, { cause: error })
  }
  return readInfo(info)
}

/** The mod may lie in a folder of the zip file. */
function whole(files: Files): Package {
  const [path] = [...files.keys()]
    .filter(name => name.split('/').at(-1) === INFO && !name.startsWith('__MACOSX'))
    .toSorted((a, b) => a.length - b.length)
  if (path === undefined) throw new Error(`This is no mod: it has no ${INFO}`)
  const folder = path.slice(0, -INFO.length)
  const own: Files = new Map()
  for (const [name, content] of files)
    if (name.startsWith(folder)) own.set(name.slice(folder.length), content)
  return { info: read(own.get(INFO)!), files: own }
}

const isZip = (content: Uint8Array) =>
  content[0] === 0x50 && content[1] === 0x4b && content[2] === 3 && content[3] === 4

/** The three marks of a zip file, and the two ways to pack a file that everybody uses. */
const [ENTRY, END] = [0x02014b50, 0x06054b50]
const [STORED, DEFLATED] = [0, 8]

/** The list of files stands at the end. Folders are in it too, and are left out. */
export async function unzip(content: Uint8Array<ArrayBuffer>): Promise<Files> {
  const data = new DataView(content.buffer, content.byteOffset, content.length)
  let end = content.length - 22
  while (end >= 0 && data.getUint32(end, true) !== END) end--
  if (end < 0) throw new Error('This zip file is damaged')
  const files: Files = new Map()
  let at = data.getUint32(end + 16, true)
  for (let left = data.getUint16(end + 10, true); left; left--) {
    if (data.getUint32(at, true) !== ENTRY) throw new Error('This zip file is damaged')
    const way = data.getUint16(at + 10, true)
    const packed = data.getUint32(at + 20, true)
    const [name, extra, note] = [28, 30, 32].map(place => data.getUint16(at + place, true)) as [
      number,
      number,
      number,
    ]
    const path = words.decode(content.subarray(at + 46, at + 46 + name)).replaceAll('\\', '/')
    // The lengths before the file itself can be others
    const from = data.getUint32(at + 42, true)
    const start = from + 30 + data.getUint16(from + 26, true) + data.getUint16(from + 28, true)
    at += 46 + name + extra + note
    if (path.endsWith('/')) continue
    if (way !== STORED && way !== DEFLATED)
      throw new Error(`${path} is packed in a way that this page does not know`)
    const part = content.slice(start, start + packed)
    files.set(path, way === STORED ? part : await inflate(part))
  }
  return files
}
const inflate = async (part: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(
    await new Response(
      new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    ).arrayBuffer()
  )
