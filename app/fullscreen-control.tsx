'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  createFullscreenSession,
  placeFullscreenHost,
  fullscreenHostNeedsPlacement,
  type FullscreenState,
} from './fullscreen-session'
import { SelectorLabel } from './world-selector-text'
import styles from './fullscreen-control.module.css'

export function FullscreenControl() {
  const [control, setControl] = useState<{ host: HTMLDivElement; state: FullscreenState } | null>(
    null
  )
  const session = useRef<ReturnType<typeof createFullscreenSession> | null>(null)
  useEffect(() => {
    const node = document.createElement('div')
    node.dataset.fullscreenControl = ''
    node.className = styles.control
    placeFullscreenHost(document, node)
    const observer = new MutationObserver(records => {
      if (fullscreenHostNeedsPlacement(records, node)) placeFullscreenHost(document, node)
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    session.current = createFullscreenSession(document, globalThis.window, state =>
      setControl({ host: node, state })
    )
    return () => {
      observer.disconnect()
      session.current?.dispose()
      session.current = null
      node.remove()
    }
  }, [])
  if (!control) return null
  const { host, state } = control
  const label = state.active ? 'Exit fullscreen' : 'Fullscreen'
  return createPortal(
    <div>
      <button
        onKeyDown={event => {
          // Enter/Space activate this button, never gameplay shortcuts or held repeats.
          if (event.key === 'Enter' || event.key === ' ') {
            event.stopPropagation()
            if (event.repeat) event.preventDefault()
          }
        }}
        onKeyUp={event => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
        }}
        type="button"
        aria-label={label}
        aria-pressed={state.active}
        aria-describedby={state.error ? 'fullscreen-status' : undefined}
        aria-disabled={state.pending}
        title={state.available || state.active ? label : 'Fullscreen availability'}
        onClick={() => void session.current?.toggle()}
      >
        <span aria-hidden="true">{state.active ? '↙' : '⛶'}</span>
        <span className={styles.label}>{label}</span>
        <span className={styles.selectorLabel} aria-hidden="true">
          <SelectorLabel text={label} ready />
        </span>
      </button>
      {state.error && (
        <p id="fullscreen-status" role="status">
          {state.error}
        </p>
      )}
    </div>,
    host
  )
}
