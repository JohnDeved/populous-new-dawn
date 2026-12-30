/** Small pieces of the original that more than one part of the page needs. */

/** One in the original's texture coordinates. */
export const WHOLE = 0x1fffff

/** Heading of a way: 2048 for all around, clockwise from up. Cut like the original's (00586074). */
export function angleOf(x: number, y: number): number {
  const [across, down] = [Math.abs(x), Math.abs(y)]
  if (!across && !down) return 0
  const slope = Math.floor((256 * Math.min(across, down)) / Math.max(across, down)) / 256
  const small = Math.trunc((Math.atan(slope) * 1024) / Math.PI)
  const quarter = across < down ? small : 512 - small
  const half = y < 0 ? quarter : 1024 - quarter
  return x < 0 ? (2048 - half) & 2047 : half
}

/**
 * Visits what a picture of a file "PSFB" shows, row by row. A row is a list of signed lengths: so many
 * bytes follow, or so many places stay empty. 0 ends it. `from` is where the bytes of a run begin.
 */
export function eachRun(
  data: DataView,
  at: number,
  rows: number,
  visit: (row: number, x: number, length: number, from: number) => void
): void {
  for (let row = 0; row < rows; row++) {
    let x = 0
    for (let run; (run = data.getInt8(at++)); x += Math.abs(run)) {
      if (run < 0) continue
      visit(row, x, run, at)
      at += run
    }
  }
}
