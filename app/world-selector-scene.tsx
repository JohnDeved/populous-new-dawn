import { useEffect, useRef, useState, type RefObject } from 'react'
import { selectorWorlds } from './world-selector-data'
import { SelectorMotion, sceneStep } from './world-selector-motion'
import { SelectorRenderer } from './world-selector-renderer'
import styles from './world-selector.module.css'

export function WorldSelectorScene({
  mission,
  progressionMission,
  backdrop,
}: {
  mission: number
  progressionMission: number
  backdrop?: RefObject<HTMLCanvasElement | null>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneContainer = useRef<HTMLDivElement>(null)
  const retryControl = useRef<HTMLButtonElement>(null)
  const selection = useRef({ mission, progressionMission, backdrop })
  const [failed, setFailed] = useState(false)
  const [generation, setGeneration] = useState(0)
  useEffect(() => {
    selection.current = { mission, progressionMission, backdrop }
  }, [mission, progressionMission, backdrop])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let disposed = false,
      frame = 0,
      lastTime: number | undefined
    let renderer: SelectorRenderer | undefined
    let loaded = false,
      broken = false
    const motion = new SelectorMotion()
    // Retry and context restoration remove the failure controls. Move only
    // their current focus owner to a stable, non-launch destination first.
    if (retryControl.current?.contains(document.activeElement))
      sceneContainer.current?.focus({ preventScroll: true })
    setFailed(false)
    delete canvas.dataset.ready
    canvas.dataset.generation = String(generation)
    // Optional selector artwork must reach the existing retry UI, not hang forever.
    const loadTimer = setTimeout(fail, 10_000)
    function fail() {
      clearTimeout(loadTimer)
      if (disposed) return
      broken = true
      cancelAnimationFrame(frame)
      renderer?.dispose()
      setFailed(true)
      delete canvas!.dataset.ready
    }
    function draw(timestamp: number) {
      if (disposed || broken || !renderer) return
      try {
        const delta = lastTime === undefined ? 0 : (timestamp - lastTime) / 1000
        lastTime = timestamp
        const selected = selectorWorlds.find(
          body => body.mission === selection.current.mission
        )!.index
        const anchor = selectorWorlds.find(
          body => body.mission === selection.current.progressionMission
        )!.index
        const state = motion.advance(delta, selected, (positions, camera) =>
          renderer!.advanceSun(positions, camera, sceneStep)
        )
        renderer.render(state.positions, state.camera, state.elapsed, anchor)
        // Only while Browser controls are open, keep one native-sized still for
        // All missions. Copy inside the draw because WebGL discards its buffer
        // after presentation. The live scene unmounts when the list opens.
        const still = selection.current.backdrop?.current
        if (still && !still.width) {
          const context = still.getContext('2d')
          const sourceWidth = Math.min(canvas!.width, (canvas!.height * 4) / 3)
          if (context && sourceWidth > 0) {
            still.width = 640
            context.drawImage(
              canvas!,
              (canvas!.width - sourceWidth) / 2,
              0,
              sourceWidth,
              canvas!.height,
              0,
              0,
              still.width,
              still.height
            )
          }
        }
        canvas!.dataset.ready = 'true'
        canvas!.dataset.selectedBody = String(selected)
        canvas!.dataset.progressionBody = String(anchor)
        canvas!.dataset.elapsed = state.elapsed.toFixed(3)
        frame = requestAnimationFrame(draw)
      } catch {
        fail()
      }
    }
    function visibility() {
      cancelAnimationFrame(frame)
      lastTime = undefined
      if (!document.hidden && renderer && loaded && !broken) frame = requestAnimationFrame(draw)
    }
    function lost(event: Event) {
      event.preventDefault()
      fail()
    }
    function restored() {
      if (!disposed) setGeneration(value => value + 1)
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    document.addEventListener('visibilitychange', visibility)
    try {
      renderer = new SelectorRenderer(canvas)
      renderer
        .load()
        .then(() => {
          clearTimeout(loadTimer)
          loaded = true
          if (!disposed && !broken && !document.hidden) frame = requestAnimationFrame(draw)
        })
        .catch(fail)
    } catch {
      fail()
    }
    return () => {
      disposed = true
      clearTimeout(loadTimer)
      cancelAnimationFrame(frame)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      document.removeEventListener('visibilitychange', visibility)
      renderer?.dispose()
    }
  }, [generation])
  return (
    <div
      ref={sceneContainer}
      className={styles.scene}
      aria-label="Original star-system scene"
      tabIndex={-1}
    >
      <canvas
        ref={canvasRef}
        data-world-scene="true"
        aria-hidden="true"
        style={{ visibility: failed ? 'hidden' : 'visible' }}
      />
      {failed && (
        <div className={styles.sceneFailure} role="status">
          <p>Star-system image unavailable. Mission controls still work.</p>
          <button ref={retryControl} onClick={() => setGeneration(value => value + 1)}>
            Retry scene
          </button>
        </div>
      )}
    </div>
  )
}
