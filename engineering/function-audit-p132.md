# Function audit P132: Flyby dispatch and globe markers

Source baseline: `b2ff30e6f84b5d06c7c8d4c4aeecd598465e1744`, app tree
`2e2766ba66fe232c2479d2874ae87754351ecd91`. The PE32 was read as data;
these are exact disassembly and production TypeScript CPU witnesses, not native
execution, browser screenshots, or new gameplay code.

| Address | Status | Bounded behavior |
| --- | --- | --- |
| `0044a1e0` | Partial | A first active visit retires kind 5/6 and increments the frame once. |
| `0044a050` | Missing | A supplied kind-6 ordinal does not dispatch the original dedicated dialog request. |
| `0041e4e0` | Missing | A real admitted Swarm does not submit its particles in globe overview. |
| `0041e460` | Missing | A regular fight admitted by the original class-10/model-8 initializer has no matching globe submission. |

## Flyby

* The callback at `0044a1e0` returns true. The active dispatch at
  `0044940c` / `00449423` increments the selected counter at `0044942d`
  and clears the active bit at `00449435`–`00449441`. On the pinned
  `stepFlyby` owner, an active frame 0 advanced to 1 and retired; an active
  frame 27 advanced to 28 and retired. A second visit kept each result stable.
  Inactive and sibling controls stayed unchanged; ordinary camera tracks
  advanced. This does not cover initialization, visuals, or modal ownership.
* The original opcode 1215 routes through `0048e770` / `0048e502` and
  `0048e561` to queue a kind-6 record through `00449240`. Its callback
  `0044a050` sign-extends the record value and calls `004af440`.
  The request writes the selected ID, type 0 and terminal native state 2;
  `004afb00` consumes the ID. The exact port `updateFlyby` and
  `stepFlyby` accepted a supplied kind-6 value of 102 without emitting
  that request. Empty, kind-5-only, kind-6-only, and paired cases were
  compared; kind 5 emitted a tooltip, making it a positive dispatch control.
  No authored 1215 trigger or browser dialog screenshot is claimed. Native
  dialog state 2 is not the port modal flag.

## Globe overview

* The original Swarm producer at `00510e1e` / `00510e20` makes
  class-7/model-27 children. The globe loop's `0041e207` call dispatches
  the kind-7 bucket leaf five times for an admitted child, restoring its
  parent coordinates after the offset loop. On the exact port, the stock
  Mission 1 world accepted a supplied Swarm cast. At turn 20 the active
  Swarm had 60 children; the actual overview reported the same 548 Canvas
  operations and seven atlas draws with and without that Swarm. A nearby
  spell trail added an eighth draw. The port's separate ground-view Swarm
  group is hidden in overview. This scope does not claim original offsets,
  counts, pixels, or a spontaneously authored cast.
* For ordinary allocation, the original class-10/model-8 fight producers at
  `0051de8a` / `0051e053` use the real class/model initializer.
  It reaches `0051860d`, which sets actor byte `+0x35` bit `0x10`.
  The alternate suppressed-init path is separate. This bit admits the
  actor at `0041dee7` into `0041e297` / `0041e2c1`, bypassing the
  ordinary fog branch and submitting bucket 9 for subsequent drawing.
  In the exact Mission 10 port world, the real join/process code allocated
  fight 140 from authored warrior 112 and supplied opponent 138. Removing
  only that fight left all 635 overview operations identical in the seen
  and unseen controls. This does not extend to other fight models,
  suppressed initialization, natural encounter incidence, or native pixels.
