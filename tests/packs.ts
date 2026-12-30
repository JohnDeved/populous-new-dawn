import { createFiles, type PackedFiles } from '../app/files/files.ts'
import { readPack } from '../bridge/built.ts'

/** The game's files from packs/, as the page gets them. For Node. */
export const packedFiles = (): PackedFiles =>
  createFiles(async name => new Response(readPack(name)))
