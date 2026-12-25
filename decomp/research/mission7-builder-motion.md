# Mission 7 Chumara construction movement

[Issue #456](https://github.com/JohnDeved/populous-new-dawn/issues/456) asks why
a builder following a timber order can stop at the coast while the task keeps
waiting. The relevant unit is the person that owns command 6. A waypoint in
the browser alone cannot carry the physical recovery flags into the next turn.

## Evidence and boundaries

The supplied [manifest](../exports.json) identifies Ghidra 12.1.3 and D3D
SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
These observations use the retained exports. The field names below describe
the TypeScript mapping.

- [004d32b0](../generated/004d32b0.c) visits preparation, reaction, ground
  support and [physics](../generated/004e6d00.c) before dispatching state 10.
  [00432590](../generated/00432590.c) subtracts 3 from the command. Case 3
  therefore reaches [00495520](../generated/00495520.c), whose task 7
  dispatches [00496750](../generated/00496750.c).
- Phase 24 starts a 1,024-visit approach and consumes one visit even on
  entry. [004392a0](../generated/004392a0.c) initializes the goal on entry,
  then checks the saved coordinates on even visits. A missing target or a
  zero timer can take the worker to Lost. Ordinary movement must leave those
  decisions to the task.
- [004e9950](../generated/004e9950.c) can set the high retry bit.
  [004d42a0](../generated/004d42a0.c) consumes it during preparation and
  calls [004e9d80](../generated/004e9d80.c) with the stored point only if
  explicit facing (bit `0x80`) is clear. A blocked step alone supplies no
  permission to restart the task or extend its deadline.
- [00517f10](../generated/00517f10.c) checks the building related to the
  worker's target for an unfinished footprint. The live plan and building
  share an ID. Only the assigned unfinished building receives that link in
  the worker's physics query. Other queries retain their existing adapter.

[Independent probe results](https://github.com/JohnDeved/populous-new-dawn/pull/1779#issuecomment-8034954746)
cover movement, construction, timber fetch and search. The comparisons supply
construction subtasks and submissions, search and transfer consumers, and
route costs. They do not execute the full campaign or establish native timing.

## Two different observations

[The old fresh game](https://github.com/JohnDeved/populous-new-dawn/issues/456#issuecomment-8034205034)
on `d91c735e` with the historical Mission 7 Convert changes sent worker 1127
from site 1019 to Tree 146. At turn 5819 the endpoint was dry but the next
step was unsupported. The browser discarded its single waypoint at 5820.
[The terrain check](https://github.com/JohnDeved/populous-new-dawn/issues/456#issuecomment-8034968988)
found no continuous walkable path over the wrapped terrain mask to that tree.

The [current coastal test](../../tests/mission7-builder-coast.test.mjs)
takes a real Tower order and supplies the old geometry and detached task
fields. The first step steers, retains the goal, decrements the timer once
and draws no random value. The unreachable tree keeps all four logs. After 1,005 remaining
visits the worker returns toward the site and chooses local Tree 39. The
test also separates a flagged retry, explicit facing and an unlinked person
that still appears in the object registry.

In a fresh game on `37e0e1a0`, no sampled Fetch approach hit that historical
boundary. Workers 4 and 8 instead travelled to Tower 1023 on a shared route
with separate movement and task records. The Temple finished at 7618 and
the first two Preachers arrived at 8124, after the settlement check at 8000.

## Live path and checks

The builder branch in [world-turn](../../app/world-turn.ts) delegates to
[processBuilderWork](../../app/live-construction-runtime.ts). Only Mission 7
Yellow builders with an active order 6 for their assigned Yellow site use
[stepLiveBuilderPhysics](../../app/live-people.ts). The retained person owns
the cell link and the path reference when one exists. Preparation can change
state, so construction runs only if dispatch still sees state 10. The normal
compatibility step must then skip that person. A split current-format
checkpoint transfers its existing route once, preserving the queue, reference
count and random stream. No save layout changes.

- Run `node --test tests/builder-physics-owner.test.mjs tests/mission7-builder-coast.test.mjs`
  for ownership, dispatch, fresh-store continuation and the coastal boundary.
- Run `node scripts/check-mission7-settlement.mjs` for the unmodified economic
  checks and the 64-turn continuation from 8000.
- Use the [local harness](../../engineering/local-render-harness.md) with
  [mission7-builder-recovery.mjs](../../scripts/local-render/mission7-builder-recovery.mjs),
  `--mission 7 --timeout 1020000`. It saves during the first journey,
  reloads through the game menu and observes the retry and timber delivery.
  After the Tower it selects the normal 2× speed button and observes the
  Temple and the trained units through turn 8000.

These checks cover the current settlement and one supplied shoreline. They
leave other missions, the separate historical AI Convert producer, navigation
between islands and a new [victory run](https://github.com/JohnDeved/populous-new-dawn/issues/103)
outside the result.
