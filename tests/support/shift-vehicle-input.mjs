import { loadSceneFixture } from './bloodlust-scene.mjs'

await loadSceneFixture()
const { pointerDown, pointerUp, updateDrag } = await import('../../app/scene-input-runtime.ts')
const { browserPosition } = await import('../../app/model.ts')

// Supply a stationary direct hit. The scene owns the gesture and dispatch.
export function shiftVehicleInput(world, v) {
  const feedback = []
  const scene = {
    world,
    renderer: { domElement: { setPointerCapture() {} } },
    dragActive: { value: false },
    selectionOverlay: { visible: false },
    globeMotion: { dragging: false },
    view: { angle: 0 },
    pickUnit: () => null,
    pick: () => browserPosition(v),
    pickWorldObject: () => v,
    picking: { pickPerson: () => null, pick: () => v.id },
    updateDrag: event => updateDrag(scene, event),
    onChange() {},
    onSound: cue => feedback.push(['sound', cue]),
    acknowledgePointer: id => feedback.push(['target', id]),
  }
  const event = { pointerId: 6, button: 0, shiftKey: true, clientX: 821, clientY: 362 }
  const down = (extra = {}) => pointerDown(scene, { ...event, buttons: 1, ...extra })
  const up = (extra = {}) => pointerUp(scene, { ...event, buttons: 0, ...extra })
  return { scene, feedback, down, up }
}
