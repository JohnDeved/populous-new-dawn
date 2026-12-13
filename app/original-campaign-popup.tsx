import { useEffect, useRef, useState, type CSSProperties } from 'react'
import art from './original-campaign-popup.json'
import {
  fitCampaignPopup,
  popupGlyph,
  popupPanelTile,
  popupButtonTiles,
  type PopupFont,
} from './campaign-popup-layout'
import styles from './original-campaign-popup.module.css'

function PopupText({ text, font }: { text: string; font: PopupFont }) {
  return (
    <span className={styles.line} aria-hidden="true">
      {[...text].map((character, index) => {
        const glyph = popupGlyph(character, font)
        return (
          <i
            key={index}
            data-popup-glyph
            className={styles.glyph}
            style={{
              width: glyph.w,
              height: glyph.h,
              backgroundImage: `url('/original/${font === 3 ? 'result-font' : 'hud'}.png')`,
              backgroundPosition: `-${glyph.x}px -${glyph.y}px`,
            }}
          />
        )
      })}
    </span>
  )
}

export function OriginalCampaignPopup({
  text,
  flags,
  onDismiss,
}: {
  text: string
  flags: number
  onDismiss: () => void
}) {
  const host = useRef<HTMLSpanElement>(null)
  const [viewport, setViewport] = useState({
    width: 544,
    height: 480,
    available: 480,
    screenWidth: 640,
    preferred: 1,
  })
  const [failed, setFailed] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const element = host.current
    if (!element) return
    const measure = () => {
      const box = element.getBoundingClientRect()
      setVisible(!!box.width && !!box.height)
      if (!box.width || !box.height) return
      setViewport({
        width: box.width,
        height: window.innerHeight,
        available: box.height,
        screenWidth: window.innerWidth,
        preferred:
          Number.parseFloat(getComputedStyle(element).getPropertyValue('--hud-scale')) || 1,
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!visible) return
    let active = true
    void Promise.all(
      [
        art.panelUrl,
        '/original/result-font.png',
        '/original/hud.png',
        ...Object.values(art.buttonUrls),
      ].map(async src => {
        const image = new Image()
        image.src = src
        await image.decode()
      })
    ).catch(() => {
      if (active) setFailed(true)
    })
    return () => {
      active = false
    }
  }, [visible])
  // 004314c0 selects OK + Delete for a removable, non-one-shot notification.
  const deletable = (flags & 0x100201) === 1
  const layout = fitCampaignPopup(
      text,
      // With the F8 readout stacked above the message, wrap at the full
      // screen width before fitting the panel into the short remaining strip.
      viewport.available < viewport.height ? viewport.screenWidth : viewport.width,
      viewport.height,
      viewport.screenWidth,
      viewport.preferred,
      deletable ? [art.labels['227'], art.labels['323']] : [art.labels['227']]
    ),
    scale = Math.min(
      layout.scale,
      viewport.available / layout.panelHeight,
      (viewport.width - 8) / layout.panelWidth
    ),
    left = Math.trunc((viewport.width - layout.panelWidth * scale) / 2),
    columns = layout.panelWidth / 16,
    rows = layout.panelHeight / 16
  return (
    <>
      <span ref={host} className={styles.viewport} aria-hidden="true" />
      <div
        role="region"
        className={styles.panel}
        data-native-campaign-panel
        data-font={layout.font}
        data-art-failed={failed || undefined}
        aria-label="Campaign message"
        style={
          {
            left: 'calc(var(--side) + ' + left + 'px)',
            '--popup-y': layout.y + 'px',
            width: layout.panelWidth,
            height: layout.panelHeight,
            transform: `translateZ(0) scale(${scale})`,
            '--popup-normal': `url('${art.buttonUrls.normal}')`,
            '--popup-hover': `url('${art.buttonUrls.hover}')`,
            '--popup-pressed': `url('${art.buttonUrls.pressed}')`,
          } as CSSProperties
        }
      >
        {visible && !failed && (
          <span className={styles.tiles} aria-hidden="true">
            {Array.from({ length: rows * columns }, (_, index) => {
              const column = index % columns,
                row = Math.floor(index / columns),
                tile = popupPanelTile(column, row, columns, rows),
                rect = art.rects[String(tile) as keyof typeof art.rects]
              return (
                <i
                  key={index}
                  style={{ left: column * 16, top: row * 16, backgroundPosition: `-${rect.x}px 0` }}
                />
              )
            })}
          </span>
        )}
        <p
          className={failed ? styles.fallback : styles.text}
          data-campaign-text
          aria-label={text}
          style={{
            left: layout.textX,
            top: layout.textY,
            width: failed ? layout.wrapWidth : layout.textWidth,
            lineHeight: `${layout.lineHeight}px`,
          }}
        >
          {failed ? (
            text
          ) : (
            <>
              <span className={styles.hidden}>{text}</span>
              {visible &&
                layout.lines.map((line, index) => (
                  <span
                    key={index}
                    className={styles.textLine}
                    style={{ height: layout.lineHeight }}
                  >
                    <PopupText text={line} font={layout.font} />
                  </span>
                ))}
            </>
          )}
        </p>
        {layout.buttons.map((button, index) => (
          <button
            key={button.label}
            type="button"
            data-popup-acknowledge={index === 0 || undefined}
            className={styles.ok}
            aria-label={
              deletable && index === 0 ? 'Acknowledge campaign message' : 'Dismiss campaign message'
            }
            aria-description={button.label}
            onClick={
              deletable && index === 0
                ? event => {
                    const details = event.currentTarget.closest('details')
                    if (!details?.open) return
                    details.open = false
                    details.querySelector('summary')?.focus({ preventScroll: true })
                  }
                : onDismiss
            }
            style={{ left: button.x, top: button.y, width: button.width, height: button.height }}
          >
            <span className={styles.buttonArt} aria-hidden="true">
              {visible &&
                !failed &&
                popupButtonTiles(button.width, button.height).map((tile, tileIndex) => (
                  <i
                    key={tileIndex}
                    style={{
                      left: tile.x,
                      top: tile.y,
                      width: tile.w,
                      height: tile.h,
                      backgroundPosition: `-${tile.sx}px -${tile.sy}px`,
                    }}
                  />
                ))}
            </span>
            <span className={styles.label} style={{ left: button.labelX, top: button.labelY }}>
              {failed ? button.label : <PopupText text={button.label} font={layout.font} />}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
