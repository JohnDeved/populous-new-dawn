import { useRef, useState } from 'react'
import type { GameScene } from './scene'
import { clearanceProvider } from './scene-clearance-decorations'

export function ClearanceArtOption({ scene }: { scene: GameScene }) {
  const [notice, setNotice] = useState('')
  const seq = useRef(0)
  return (
    <fieldset>
      <legend>Clearance markers</legend>
      <p>
        Geometric markers are the default. Optionally select your locally generated hfx-base.png for
        this mission. Nothing is uploaded.
      </p>
      <label>
        Local marker atlas{' '}
        <input
          type="file"
          accept="image/png"
          onChange={async event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            const request = ++seq.current
            try {
              const accepted = await clearanceProvider(scene).select(file)
              if (request === seq.current)
                setNotice(
                  accepted
                    ? 'Local artwork applied.'
                    : 'Atlas not recognized. Previous artwork unchanged.'
                )
            } catch {
              if (request === seq.current)
                setNotice('Could not read the file. Previous artwork unchanged.')
            }
          }}
        />
      </label>
      <button
        type="button"
        onClick={() => {
          ++seq.current
          clearanceProvider(scene).reset()
          setNotice('Default markers restored.')
        }}
      >
        Use default markers
      </button>
      <span role="status">{notice}</span>
    </fieldset>
  )
}
