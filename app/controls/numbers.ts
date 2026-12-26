import type { Part } from '../parts.ts'

/** The shown camera as text, with `&numbers` in the address. */
export function createNumbers(): Part {
  const text = document.createElement('pre')
  text.style.cssText =
    'position:fixed;top:0;right:0;margin:0;padding:4px;color:#fff;background:#000'
  document.body.append(text)
  return {
    draw({ camera: { shake, ...camera } }) {
      const lines = Object.entries(camera).map(([name, value]) => `${name} ${value.toFixed(2)}`)
      text.textContent = [...lines, `shake ${shake?.x ?? 0} ${shake?.y ?? 0}`].join('\n')
    },
  }
}
