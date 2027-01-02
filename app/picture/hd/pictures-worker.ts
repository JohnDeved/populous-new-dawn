/** Paints the pictures of painted.ts in a thread of its own. */
import { paintPictures } from './painted.ts'

const pictures = paintPictures()
self.postMessage(pictures, { transfer: Object.values(pictures).map(one => one.buffer) })
