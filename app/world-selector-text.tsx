import { useEffect, useState, type RefObject } from 'react'
import { useMenuTooltip } from './menu-tooltip'
import { menuTooltipPosition } from './menu-tooltip-layout'
import art from '../public/original/world-selector/text/runtime.json'
import styles from './world-selector.module.css'

// All three selector palettes yield identical title and completion pixels.
// Keep the original text usable while any of these independent requests fail.
const menuArt = {
  normal: `${art.baseUrl}title-font-c.png`,
  highlight: `${art.baseUrl}highlight-font-c.png`,
  completed: '/original/world-selector/panel/1-6.png',
}

export function useSelectorArt() {
  const [ready, setReady] = useState({ normal: false, highlight: false, completed: false })
  useEffect(() => {
    const pending = new AbortController()
    for (const [key, url] of Object.entries(menuArt)) {
      const image = new Image()
      image.addEventListener('load', () => setReady(state => ({ ...state, [key]: true })), {
        once: true,
        signal: pending.signal,
      })
      image.src = url
    }
    return () => pending.abort()
  }, [])
  return ready
}

// The direct-access list and Browser controls have no original layout. Use
// the selector title sheet for their labels and keep real text on failure.
export function SelectorLabel({ text, ready }: { text: string; ready: boolean }) {
  const { widths, columns, cellHeight, cellWidth } = art.titleFont
  const indices = Array.from(text, letter => letter.charCodeAt(0) - 32)
  if (!ready || indices.some(index => !widths[index])) return <span>{text}</span>
  return (
    <span className={styles.letters} data-selector-label={text}>
      <span className={styles.visuallyHidden}>{text}</span>
      {indices.map((index, i) => (
        <i
          key={i}
          aria-hidden="true"
          style={{
            width: widths[index],
            height: cellHeight,
            backgroundPosition: `-${(index % columns) * cellWidth}px -${Math.floor(index / columns) * cellHeight}px`,
          }}
        />
      ))}
    </span>
  )
}

export function SelectorTitle({ mission }: { mission: number }) {
  const [failed, setFailed] = useState<number[]>([])
  const { title } = art.banks[String(mission) as keyof typeof art.banks]
  return (
    <h3 aria-label={title.text}>
      {failed.includes(mission) ? (
        title.text
      ) : (
        <img
          src={art.baseUrl + title.file}
          alt=""
          style={{
            width: `calc(var(--panel-width) * ${title.width} / 640)`,
            height: `calc(var(--panel-width) * ${title.height} / 640)`,
          }}
          onError={() =>
            setFailed(previous => (previous.includes(mission) ? previous : [...previous, mission]))
          }
        />
      )}
    </h3>
  )
}
export function SelectorTooltip({
  mission,
  container,
}: {
  mission: number
  container: RefObject<HTMLElement | null>
}) {
  const state = useMenuTooltip(container, 'data-selector-tooltip')
  const [failed, setFailed] = useState<string[]>([])
  if (!state || !container.current || !['978', '979', '980'].includes(state.value)) return null
  const record =
    art.banks[String(mission) as keyof typeof art.banks].tooltips[
      state.value as '978' | '979' | '980'
    ]
  if (failed.includes(record.file)) return null
  const bounds = container.current.getBoundingClientRect(),
    scale = Math.min(bounds.width / 640, bounds.height / 480)
  const frameLeft = (bounds.width - 640 * scale) / 2,
    frameTop = bounds.height - 480 * scale
  const mouseX = (state.x - bounds.left - frameLeft) / scale,
    mouseY = (state.y - bounds.top - frameTop) / scale
  const position = menuTooltipPosition(mouseX, mouseY, record.width, record.height)
  return (
    <img
      className={styles.nativeTooltip}
      data-native-tooltip={state.value}
      src={art.baseUrl + record.file}
      alt=""
      aria-hidden="true"
      style={{
        left: frameLeft + position.left * scale,
        top: frameTop + position.top * scale,
        width: record.width * scale,
        height: record.height * scale,
      }}
      onError={() => setFailed(previous => [...previous, record.file])}
    />
  )
}
