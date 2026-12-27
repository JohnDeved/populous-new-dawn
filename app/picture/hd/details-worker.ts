/** Paints the small pictures of the ground in a thread of its own: it takes a moment. */
import { paintDetails } from './details.ts'

const bytes = paintDetails()
self.postMessage(bytes, { transfer: [bytes.buffer] })
