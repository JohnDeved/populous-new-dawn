import type { MatchFile } from './match-file.ts'
import { isMinute } from './match-minute.ts'

/** A match as the records of the server give it, see server/records.ts. Bytes are packed, and two letters each. */
export interface Kept {
  turns: number
  /** When the version of the players was released, in seconds. */
  time: number | null
  plan: string
  orders: string
  sums: string
  minutes?: { seat: number; seen: string }[]
  tracks?: { seat: number; track: string }[]
}

/** Bytes of an order with its turn and seat, and of a sum. */
const [RECORD, SUM] = [20, 8]

async function unpacked(letters: string): Promise<DataView> {
  const bytes = Uint8Array.from(letters.match(/../g) ?? [], two => parseInt(two, 16))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new DataView(await new Response(stream).arrayBuffer())
}
const parts = <Part>({ byteLength }: DataView, size: number, read: (at: number) => Part) =>
  Array.from({ length: Math.floor(byteLength / size) }, (_, i) => read(i * size))

export async function fileOfKept(kept: Kept): Promise<MatchFile> {
  const { version, out, ...plan } = JSON.parse(kept.plan) as MatchFile['plan'] &
    Pick<MatchFile, 'version' | 'out'>
  const [orders, sums] = await Promise.all([unpacked(kept.orders), unpacked(kept.sums)])
  const came = parts(orders, RECORD, at => [
    orders.getUint32(at, true),
    ...new Uint8Array(orders.buffer, at + 4, RECORD - 4),
  ])
  const minutes = (kept.minutes ?? []).flatMap(({ seat, seen }) => {
    const one: unknown = JSON.parse(seen)
    return isMinute(one) ? [{ ...one, seat }] : []
  })
  const tracks = Map.groupBy(kept.tracks ?? [], ({ seat }) => seat)
  return {
    version,
    plan,
    turns: kept.turns,
    result: undefined,
    out,
    orders: came.toSorted(([a], [b]) => a! - b!),
    sums: parts(sums, SUM, at => [sums.getUint32(at, true), sums.getUint32(at + 4, true)]),
    ...(minutes.length && { minutes }),
    ...(tracks.size && {
      came,
      tracks: [...tracks].map(([seat, all]) => ({ seat, parts: all.map(({ track }) => track) })),
    }),
  }
}
