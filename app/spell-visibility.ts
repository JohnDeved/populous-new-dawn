import rules from './original-rules.json' with { type: 'json' }
import hud from './original-hud.json' with { type: 'json' }
import { missionData } from './mission-data.ts'
import { spellButton, spellOrder } from './spell-button.ts'
import { SPELLS } from './world-rules.ts'
import type { World } from './world-types.ts'

export type SpellHudVisibility = 'hidden' | 'undiscovered' | 'visible-disabled' | 'visible'

type SpellDescriptor = (typeof SPELLS)[number]
type VisibilityWorld = Pick<World, 'manaWorld' | 'manaTribes' | 'shots' | 'outcome'>
type SpellButtonInput = Parameters<typeof spellButton>[0]

const questionRect = (hud.rects as Record<string, { x: number; y: number; w: number; h: number }>)[
  '1056'
]

if (!questionRect) throw new Error('Original undiscovered spell sprite 1056 is unavailable')

// 0x42cbc0, called once during normal level initialization: collect every
// class-6/model-2 spell-reward source whose settings mode is 11.
export function undiscoveredSpellModels(world: Pick<World, 'outcome'>) {
  const models = new Set<number>()
  for (const object of missionData(world.outcome.level).level.objects)
    if (object.type === 6 && object.model === 2 && object.settings?.[0] === 11)
      models.add(object.settings[1])
  return models
}

// 0x49e650 -> 0x4c2ca0 gates charging, not the left-click selection callback.
export function spellHudCanCharge(world: VisibilityWorld, spell: SpellDescriptor) {
  return (
    !(world.manaWorld.gameFlags & 32) &&
    (rules.spellCharging[spell.model].mode !== 2 || !!(world.manaWorld.gameFlags & 256))
  )
}

export function spellHudPermanent(world: VisibilityWorld, spell: SpellDescriptor) {
  const tribe = world.manaWorld.playerTribe,
    owner = world.manaTribes[tribe]?.spellOwner ?? tribe
  return !!(world.manaWorld.spells[owner]?.available & (1 << spell.model))
}

// 0x4c3110 -> 0x4c31e0 ownership/discovery precedence. The left callback
// 0x49e5c0 selects an owned/stocked spell without the charging permission gate.
export function spellHudVisibility(
  world: VisibilityWorld,
  spell: SpellDescriptor,
  undiscovered?: ReadonlySet<number>
): SpellHudVisibility {
  const stock = world.shots[spell.id] & 15,
    permanent = spellHudPermanent(world, spell)
  if (!permanent && !stock)
    return (undiscovered ?? undiscoveredSpellModels(world)).has(spell.model)
      ? 'undiscovered'
      : 'hidden'

  return world.manaWorld.gameFlags & 32 ? 'visible-disabled' : 'visible'
}

export function spellHudRoster(world: VisibilityWorld) {
  const undiscovered = undiscoveredSpellModels(world)
  return SPELLS.map(spell => ({
    spell,
    visibility: spellHudVisibility(world, spell, undiscovered),
  })).filter(entry => entry.visibility !== 'hidden')
}

// 004c3200 and 004c2fe0 reserve slot zero for the special reward. Ordinary
// descriptors keep their mana-order positions even when 0049e800 hides the icon.
const regular = spellOrder.filter(model => rules.spellCharging[model].mode === 1)
const campaign = regular.filter(model => model !== 9)

export function spellHudSlots(world: VisibilityWorld) {
  const roster = spellHudRoster(world)
  const entries = new Map(roster.map(entry => [entry.spell.model, entry]))
  const special = roster.filter(entry => rules.spellCharging[entry.spell.model].mode === 2)
  // Use the wider layout when the browser grants Ghost Army. The original
  // campaign startup flag is unresolved. Keep grants and test-menu stock usable.
  const order = world.manaWorld.gameFlags & 8 || entries.has(9) ? regular : campaign
  return [special[0], ...order.map(model => entries.get(model)), ...special.slice(1)]
}

// 0x49daf0 state 4: permanent-border table, HFX1056 centered at the
// logical 31x43 spell-control size, with no stock markers or charge fill.
export function spellHudButton(visibility: SpellHudVisibility, input: SpellButtonInput) {
  if (visibility !== 'undiscovered') return spellButton(input)
  return {
    // The disabled slot still gets the +12 highlight from 004a1dd0.
    border: input.selected ? 830 : 821,
    frame: input.selected ? 'button-selected' : 'button',
    sprites: [
      {
        id: 1056,
        x: 15 - Math.trunc(questionRect.w / 2),
        y: 21 - Math.trunc(questionRect.h / 2),
      },
    ],
    fills: [],
  }
}
