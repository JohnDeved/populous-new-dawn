import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import { createRoot } from 'react-dom/client'

/** Something the original drew, from the lists of judge/picture.py. */
interface Drawn {
  kind: string
  by: string
  layer?: string
  x?: number
  y?: number
  width?: number
  height?: number
  radius?: number
  box?: [number, number, number, number]
  points?: [x: number, y: number, ...rest: number[]][]
  [more: string]: unknown
}
interface Scene {
  name: string
  shows: string
}
interface Point {
  x: number
  y: number
}
type Box = [left: number, top: number, right: number, bottom: number]

const STYLE = `
  .scenes { position: fixed; inset: 0; display: grid; grid-template-columns: 260px auto 1fr; gap: 12px;
    background: #222; color: #ddd; font: 13px/1.4 system-ui; padding: 12px; user-select: text }
  .scenes > * { overflow: auto; min-height: 0 }
  .scenes a { display: block; color: inherit; text-decoration: none; padding: 2px 4px }
  .scenes a:hover, .scenes .chosen { background: #444 }
  .scenes small { color: #999 }
  .scenes label { margin-right: 12px }
  .scenes input:not([type]) { width: 100%; box-sizing: border-box }
  .stage { position: relative; overflow: hidden; background: #000; margin: 8px 0; cursor: crosshair }
  .stage > * { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; pointer-events: none }
  .stage .found { inset: auto; outline: 1px solid #f0f; box-sizing: border-box }
  .scenes pre { margin: 0 0 6px; white-space: pre-wrap; font-size: 12px }
`

const boxOf = ({ x, y, width = 0, height = 0, radius, box }: Drawn): Box | undefined => {
  if (box) return box
  if (x === undefined || y === undefined) return undefined
  return radius ? [x - radius, y - radius, x + radius, y + radius] : [x, y, x + width, y + height]
}
const inBox = (box: Box | undefined, { x, y }: Point) =>
  box !== undefined && x >= box[0] && x < box[2] && y >= box[1] && y < box[3]
/** Triangles that were joined have only a box round all of them. */
const isJoined = ({ kind, points }: Drawn) => kind === 'triangles' && !points
/** Other triangles count only where they are. */
const inPoints = ({ points }: Drawn, { x, y }: Point) => {
  const sides = points?.map(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]!
    return Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax))
  })
  return !sides?.includes(1) || !sides.includes(-1)
}

async function loadScenes(): Promise<Scene[]> {
  const index = await (await fetch('reference/index.md')).text()
  return [...index.matchAll(/^\| (\S+) \| (.+?) \| `/gm)].map(([, name, shows]) => ({
    name: name!,
    shows: shows!,
  }))
}

/** The pictures of the original, with ours of the same memory beside them. */
function Scenes() {
  const [scenes, setScenes] = useState<Scene[]>([])
  const [wanted, setWanted] = useState('')
  const [name, setName] = useState(decodeURIComponent(location.hash.slice(1)) || 'm1')
  const [draws, setDraws] = useState<{ size: [number, number]; draws: Drawn[] }>()
  const [look, setLook] = useState('exact')
  const [world, setWorld] = useState(false)
  const [difference, setDifference] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [border, setBorder] = useState(320)
  const [pointer, setPointer] = useState({ x: -1, y: -1 })

  useEffect(() => void loadScenes().then(setScenes), [])
  useEffect(() => {
    const change = () => setName(decodeURIComponent(location.hash.slice(1)))
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    let old = false
    void fetch(`reference/${name}.json`)
      .then(file => (file.headers.get('content-type')?.includes('json') ? file.json() : undefined))
      .then(list => old || setDraws(list))
    return () => void (old = true)
  }, [name])

  const [width, height] = draws?.size ?? [640, 480]
  const under = useMemo(
    () =>
      (draws?.draws ?? [])
        .filter(item => inBox(boxOf(item), pointer) && inPoints(item, pointer))
        .toReversed()
        .toSorted((a, b) => Number(isJoined(a)) - Number(isJoined(b))),
    [draws, pointer]
  )
  const move = (event: PointerEvent<HTMLElement>) => {
    const { left, top } = event.currentTarget.getBoundingClientRect()
    const [x, y] = [(event.clientX - left) / zoom, (event.clientY - top) / zoom]
    setPointer({ x: Math.floor(x), y: Math.floor(y) })
    if (event.buttons) setBorder(x)
  }
  const chosen = scenes.find(scene => scene.name === name)

  return (
    <main className="scenes">
      <style>{STYLE}</style>
      <nav>
        <input
          placeholder="Search"
          value={wanted}
          onChange={event => setWanted(event.target.value)}
        />
        {scenes
          .filter(scene =>
            `${scene.name} ${scene.shows}`.toLowerCase().includes(wanted.toLowerCase())
          )
          .map(scene => (
            <a
              key={scene.name}
              href={`#${scene.name}`}
              className={scene.name === name ? 'chosen' : ''}
              ref={link => {
                if (scene.name === name) link?.scrollIntoView({ block: 'nearest' })
              }}
            >
              {scene.name} <small>{scene.shows}</small>
            </a>
          ))}
      </nav>
      <section>
        <label>
          <input type="checkbox" checked={world} onChange={() => setWorld(!world)} /> World only
        </label>
        <label>
          <input type="checkbox" checked={difference} onChange={() => setDifference(!difference)} />{' '}
          Difference x 4
        </label>
        <label>
          Size{' '}
          <select value={zoom} onChange={event => setZoom(Number(event.target.value))}>
            {[1, 1.5, 2, 3].map(size => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <label>
          Look <input type="text" value={look} onChange={event => setLook(event.target.value)} />
        </label>
        <div
          className="stage"
          style={{ width: width * zoom, height: height * zoom }}
          onPointerMove={move}
          onPointerDown={move}
        >
          <div style={{ filter: difference ? 'brightness(4)' : undefined, isolation: 'isolate' }}>
            {/* oxlint-disable-next-line react/iframe-missing-sandbox -- our own page */}
            <iframe
              key={`${name} ${look} ${world}`}
              title="ours"
              src={`./?scene=${name}&${look}${name.endsWith('-16') ? '&tile=16' : ''}`}
              style={{
                width,
                height,
                border: 0,
                transform: `scale(${zoom})`,
                transformOrigin: '0 0',
              }}
              onLoad={event => {
                const ours = event.currentTarget.contentDocument?.getElementById('interface')
                if (ours) ours.hidden = world
              }}
            />
            <img
              alt="the original's"
              src={`reference/${name}${world ? '.world' : ''}.png`}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                imageRendering: 'pixelated',
                mixBlendMode: difference ? 'difference' : undefined,
                clipPath: difference ? undefined : `inset(0 0 0 ${border * zoom}px)`,
              }}
            />
          </div>
          {under.slice(0, 1).map(item => {
            const [left, top, right, bottom] = boxOf(item)!.map(value => value * zoom) as Box
            return (
              <div
                key="found"
                className="found"
                style={{ left, top, width: right - left, height: bottom - top }}
              />
            )
          })}
        </div>
        <p>
          {name}: {chosen?.shows}
          <br />
          <small>Left ours, right the original. Hold a button to move the border.</small>
        </p>
      </section>
      <aside>
        <p>
          {pointer.x}, {pointer.y}: {under.length} things, the topmost first, then those that may be
          here
        </p>
        {under.slice(0, 40).map(({ kind, by, ...more }, i) => (
          <pre key={i}>
            <b>{kind}</b> by {by}
            {isJoined(under[i]!) && ', somewhere in this box'}
            {'\n'}
            {Object.entries(more)
              .map(([key, value]) => `${key} ${JSON.stringify(value)}`)
              .join('  ')}
          </pre>
        ))}
      </aside>
    </main>
  )
}

export function showScenes(): void {
  createRoot(document.body).render(<Scenes />)
}
