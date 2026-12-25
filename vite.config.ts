import { createReadStream, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Folders outside the app that the page reads while we work on it. */
const FOLDERS = {
  '/rules/': 'original/out/wasm',
  '/game/': '.tools/game',
  '/reference/': '.tools/reference',
}
const TYPES: Record<string, string> = { '.wasm': 'application/wasm', '.json': 'application/json' }

function localFiles(): Plugin {
  return {
    name: 'local files',
    configureServer(server) {
      for (const [path, folder] of Object.entries(FOLDERS)) {
        // The names in the game's folder mix upper and lower case
        let names: Map<string, string> | undefined
        server.middlewares.use(path, (request, response, next) => {
          names ??= new Map(
            readdirSync(folder, { recursive: true, encoding: 'utf8' }).map(name => [
              name.toLowerCase(),
              name,
            ])
          )
          const wanted = decodeURIComponent(request.url!.split('?')[0]!).slice(1)
          const name = names.get(wanted.toLowerCase()) ?? wanted
          const file = join(folder, name)
          if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return next()
          response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
          createReadStream(file).pipe(response)
        })
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), localFiles()],
})
