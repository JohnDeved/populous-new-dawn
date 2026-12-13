// 0049d690 and 0049daf0 read button-down flags independently of the placement mode.
// Keep feedback on this mounted panel. Leaving the slot ends the press even
// if the pointer returns before release. Never capture the battlefield pointer.
export function bindHudPress(
  panel: HTMLDivElement | null,
  onHold?: (button: HTMLButtonElement | null) => void
) {
  if (!panel) return
  let held: HTMLButtonElement | undefined
  let pointer: number | undefined
  function clear(event?: PointerEvent) {
    if (event && event.pointerId !== pointer) return
    if (held) {
      held.removeEventListener('pointerleave', clear)
      delete held.dataset.held
      held = undefined
      pointer = undefined
      onHold?.(null)
    }
  }
  function press(event: PointerEvent) {
    if (!event.isPrimary || (event.button !== 0 && event.button !== 2)) return
    const button = event.target instanceof Element && event.target.closest('button')
    if (!button || button.disabled || button.ariaDisabled === 'true') return
    clear()
    held = button
    pointer = event.pointerId
    button.dataset.held = ''
    button.addEventListener('pointerleave', clear)
    onHold?.(button)
  }
  const blur = () => clear()
  // A campaign message can intercept the release in the shell's capture handler.
  const capture = { capture: true }
  panel.addEventListener('pointerdown', press)
  window.addEventListener('pointerup', clear, capture)
  window.addEventListener('pointercancel', clear, capture)
  panel.addEventListener('lostpointercapture', clear)
  window.addEventListener('blur', blur)
  return () => {
    clear()
    panel.removeEventListener('pointerdown', press)
    window.removeEventListener('pointerup', clear, capture)
    window.removeEventListener('pointercancel', clear, capture)
    panel.removeEventListener('lostpointercapture', clear)
    window.removeEventListener('blur', blur)
  }
}
