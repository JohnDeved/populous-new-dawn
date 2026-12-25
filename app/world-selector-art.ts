import manifest from './original-world-selector.json' with { type: 'json' }
import art from '../public/original/world-selector/native/runtime.json' with { type: 'json' }

export function selectorWorld(mission: number) {
  const world = manifest.worlds.find(record => record.mission === mission)
  if (!world) throw new RangeError(`Unknown selector mission: ${mission}`)
  return world
}

export function selectorArt(mission: number) {
  const world = selectorWorld(mission)
  return art.banks[world.palette as keyof typeof art.banks]
}

export function selectorTitle(mission: number) {
  return {
    ...selectorWorld(mission).title,
    src: art.titles[String(mission) as keyof typeof art.titles],
  }
}

export function selectorTooltip(mission: number, id: '978' | '979' | '980') {
  return { ...manifest.tooltip.strings[id], file: selectorArt(mission).tooltips[id] }
}
