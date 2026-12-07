# P64: authored defense and scenery state

Port CPU witnesses use app tree `013f44646219ec77e48c571316060fea56bb007e`. Original call evidence comes from static executable data; these checks did not execute the original game.

## 0045ff30: opt-in Shaman defense fallback

The original tribe update calls this helper at `0046178b`. The DEFEND command opts into the lane, which checks the Shaman and active type-2 assignments, looks for an eligible owned tower and, on its fallback phases, can request movement toward a recovery endpoint. The original state-19 table byte has the required availability bit, with the reservation byte clear.

On authored Mission 4 at turn 5, Green Shaman #11 was idle and unassigned with defense flag `0x100` on, no local tower and target `0x38be`. The X distance was 1,792 packed units, outside the `0x400` threshold. The real port recovery helper could allocate slot 7 for those endpoints in a separate control; the unmodified run left the Shaman stationary through turn 240 and did not produce the fallback order. This does not equate any port slot with the original helper's return code or establish an exact original movement turn, path or tower-entry behavior.

## 004a5ef0: model-9 Stone Head initialization

The original initializer's model-9 jump-table entry at `004a61dc` selects `004a5fd0`, which sets flag `0x40000` at `004a5fdc`. Authored Mission 1 decoration slot 32, linked with trigger 30, begins with that flag in the port. The production animation predicate chooses the logical visit clock; clearing the bit on an isolated copy makes it false, and the Vault control has no Stone Head state. Over four half-turn steps the Stone Head frame was 0, 0, 4, 4, 8, including the initial observation. Only flag initialization is rated, not the remaining initializer writes, the linked heading, original cadence or rendering.

## 004f14b0: Vault transition dispatch

Original caller `0043cb7a` supplies immediate shape 152 and keys 154 to 153 for opening. The close caller at `0043ca3c` supplies shape 152 and keys 153 to 155. Both request duration 40. The ordinary Mission 3 Blue Shaman prayer command leads Vault #92 to request the same opening tuple at turn 933 and the closing tuple at turn 1061. The model was 153 with no active transition at turn 972. Without the command it stayed at 154 through turn 1173. The audit covers the dispatch tuple only, not the original morph descriptor, timing implementation, final close frame or pixels.
