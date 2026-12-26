import { execSync } from 'node:child_process'
import { cpSync, createReadStream, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Folders with what the page needs to play: the built rules and the packed files of the game. */
const NEEDED = { '/rules/': 'original/out/wasm', '/packs/': 'packs' }
/** Folders outside the app that the page reads while we work on it. */
const FOLDERS = {
  ...NEEDED,
  '/game/': '.tools/game',
  '/reference/': '.tools/reference',
}
const UNWATCHED = ['.tools', 'dist', 'original', 'packs', 'work']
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

/** `vite build --mode game` puts rules and packs into the build, so that it can be played. */
function gameFiles(): Plugin {
  return {
    name: 'game files',
    apply: (_, { command, mode }) => command === 'build' && mode === 'game',
    writeBundle({ dir }) {
      for (const [path, folder] of Object.entries(NEEDED)) {
        for (const name of readdirSync(folder)) {
          const file = join(folder, name)
          if (statSync(file).isFile()) cpSync(file, join(dir!, path, name))
        }
      }
    },
  }
}

// The performance display says which version it measures
const version = "git describe --always --dirty --exclude '*' || echo unknown"
process.env.VITE_VERSION ??= execSync(version, { encoding: 'utf8' }).trim()

export default defineConfig({
  // The build runs from any folder of a host
  base: './',
  // Three.js is large, and all of it is needed at once
  build: { chunkSizeWarningLimit: 1500 },
  // Thousands of files that are no part of the page
  server: {
    watch: { ignored: UNWATCHED.map(folder => join(import.meta.dirname, folder, '**')) },
  },
  plugins: [react(), localFiles(), gameFiles()],
})
