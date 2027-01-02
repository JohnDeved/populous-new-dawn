/** Paints its share of a whole new land in a thread of its own, see rows.ts. */
import { type Order, paintRows } from './rows.ts'

self.addEventListener('message', ({ data }: MessageEvent<Order>) => {
  paintRows(data, row => {
    const transfer = [row.land, row.colour, row.made, row.plants, row.mean].map(one => one.buffer)
    self.postMessage(row, { transfer })
  })
})
