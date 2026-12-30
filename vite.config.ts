import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  createReadStream,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { extname, join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin, transformWithOxc } from 'vite'
import { isPacked } from './bridge/built.ts'
import { loadingPicture } from './tools/loading-picture.ts'

/** Folders with what the page needs to play: the built engine and the packed files of the game. */
const NEEDED = { engine: 'engine/out/wasm', packs: 'packs' }
/** Folders outside the app that the page reads while we work on it. */
const FOLDERS = {
  ...NEEDED,
  game: '.tools/game',
  reference: '.tools/reference',
}
const UNWATCHED = ['.tools', 'dist', 'engine', 'packs', 'work']
const TYPES: Record<string, string> = { '.wasm': 'application/wasm', '.json': 'application/json' }

/** Each folder in here with a mod.json is a mod that comes with the page, see app/docs/mods.md. */
const MODS = 'mods'
const modFolders = () =>
  readdirSync(MODS).filter(folder => existsSync(join(MODS, folder, 'mod.json')))
/** The page cannot look into a folder, so it gets this list. */
const listOfMods = () =>
  JSON.stringify(
    Object.fromEntries(
      modFolders().map(folder => {
        const files = readdirSync(join(MODS, folder), {
          recursive: true,
          withFileTypes: true,
        }).flatMap(file =>
          file.isFile() ? [relative(join(MODS, folder), join(file.parentPath, file.name))] : []
        )
        const info = JSON.parse(readFileSync(join(MODS, folder, 'mod.json'), 'utf8'))
        return [folder, { info, files: files.map(file => file.replaceAll('\\', '/')) }]
      })
    )
  )

function localFiles(): Plugin {
  return {
    name: 'local files',
    configureServer(server) {
      server.middlewares.use('/mods/index.json', (_, response) => {
        response.setHeader('Content-Type', 'application/json').end(listOfMods())
      })
      for (const [path, folder] of Object.entries(FOLDERS)) {
        // The names in the game's folder mix upper and lower case
        let names: Map<string, string> | undefined
        server.middlewares.use(`/${path}/`, (request, response, next) => {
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

const readStart = (name: string) =>
  readFileSync(join(import.meta.dirname, 'app/start', name), 'utf8')
/**
 * The page carries all that it shows before other files come: its style, its first script and the loading
 * picture. The check builds it without the packs, and so without the picture.
 */
function firstView(): Plugin {
  const [style, script, loader] = [
    '<link rel="stylesheet" href="/app/start/start.css" />',
    '<script src="/app/start/start.ts"></script>',
    '<div id="loader">',
  ]
  return {
    name: 'first view',
    transformIndexHtml: {
      // Before Vite looks for files that the page names
      order: 'pre',
      async handler(page) {
        const picture = isPacked() && (await loadingPicture()).toString('base64')
        // Browsers too old for the game have to read it
        const { code } = await transformWithOxc(readStart('start.ts'), 'start.ts', {
          target: 'es2017',
        })
        const parts = {
          [style]: `<style>${readStart('start.css')}</style>`,
          [script]: `<script>${code}</script>`,
          [loader]: picture
            ? `${loader}<img src="data:image/png;base64,${picture}" alt="" />`
            : loader,
        }
        for (const [place, content] of Object.entries(parts)) {
          if (!page.includes(place)) throw new Error(`index.html has no ${place}`)
          page = page.replace(place, () => content)
        }
        return page
      },
    },
  }
}

/** Files that the page needs from the beginning, and that would have the same name in every release. */
const SAME = ['engine/engine.wasm', 'engine/engine.json', 'packs/index.json']
/**
 * `vite build --mode game` puts engine, packs and mods into the build, so that it can be played. For a minute some
 * servers still have the last release. So what a page needs of its own one holds its content in the name, and
 * release.json says what belongs together. tools/keep.ts keeps these files for old pages.
 */
function gameFiles(): Plugin {
  const names: Record<string, string> = {}
  return {
    name: 'game files',
    apply: (_, { command, mode }) => command === 'build' && mode === 'game',
    config() {
      for (const name of SAME) {
        const [folder, file] = name.split('/') as [keyof typeof NEEDED, string]
        const hash = createHash('sha256').update(readFileSync(join(NEEDED[folder], file)))
        names[name] = name.replace('.', `.${hash.digest('hex').slice(0, 12)}.`)
      }
      return { define: { 'import.meta.env.VITE_NAMES': JSON.stringify(names) } }
    },
    writeBundle({ dir }, bundle) {
      const files = Object.keys(bundle).filter(name => name.startsWith('assets/'))
      for (const [path, folder] of Object.entries(NEEDED)) {
        for (const file of readdirSync(folder)) {
          if (!statSync(join(folder, file)).isFile()) continue
          const name = `${path}/${file}`
          const own = names[name] ?? name
          cpSync(join(folder, file), join(dir!, own))
          if (own !== name || /\.(pack|film)$/.test(own)) files.push(own)
        }
      }
      const { VITE_VERSION: name, VITE_TIME: time } = process.env
      const release = { name, time: Number(time), files }
      writeFileSync(join(dir!, 'release.json'), JSON.stringify(release))
      for (const folder of modFolders())
        cpSync(join(MODS, folder), join(dir!, MODS, folder), { recursive: true })
      writeFileSync(join(dir!, MODS, 'index.json'), listOfMods())
    },
  }
}

/** Of Vite: what it calls for every import(). */
const HELPER = '\0vite/preload-helper.js'
/** All files of an import() come before it, see `bring` in app/late.ts. And a worker waits for its own. */
function programFiles(): Plugin {
  let isThere = false
  return {
    name: 'program files',
    apply: 'build',
    enforce: 'pre',
    config: () => ({
      build: {
        modulePreload: {
          polyfill: false,
          // Vite leaves the file itself out if it is alone
          resolveDependencies: (file, others, { hostType }) =>
            hostType === 'js' ? [...new Set([file, ...others])] : others,
        },
      },
    }),
    // `new URL('./worker.ts', import.meta.url)`: Vite knows this only inside of `new Worker()`
    transform(code, id) {
      const found = code.match(/new URL\(('.*worker)\.ts', import\.meta\.url\)/)
      if (!found || !id.includes('/app/')) return undefined
      const [place, file] = found
      return `import WORKER_FILE from ${file}.ts?worker&url'\n${code.replace(place, 'new URL(WORKER_FILE)')}`
    },
    load(id) {
      if (id !== HELPER) return undefined
      isThere = true
      const place = JSON.stringify(join(import.meta.dirname, 'app/late.ts'))
      return `export { bring as __vitePreload } from ${place}`
    },
    generateBundle() {
      if (!isThere) this.error(`Vite has no ${HELPER} any more, so import() can fail for good`)
    },
  }
}

// The performance display says which version it measures
const version = "git describe --always --dirty --exclude '*' || echo unknown"
process.env.VITE_VERSION ??= execSync(version, { encoding: 'utf8' }).trim()
// And an open page knows by its time whether another version is newer
process.env.VITE_TIME ??= execSync('git log -1 --format=%ct || echo 0', { encoding: 'utf8' }).trim()
// Players of a match need the same game, but not the same page, which changes many times a day
const sameGame = 'git rev-parse HEAD:engine HEAD:bridge HEAD:tools/files.json || echo unknown'
process.env.VITE_MATCH ??= execSync(sameGame, { encoding: 'utf8' }).replace(/(.{1,8}).*\n/g, '$1')

export default defineConfig({
  // The build runs from any folder of a host
  base: './',
  // Three.js is large, and all of it is needed at once
  build: { chunkSizeWarningLimit: 1500 },
  // Thousands of files that are no part of the page
  server: {
    watch: { ignored: UNWATCHED.map(folder => join(import.meta.dirname, folder, '**')) },
  },
  plugins: [react(), localFiles(), firstView(), programFiles(), gameFiles()],
})
