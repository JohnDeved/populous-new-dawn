# Function audit P61: input, Balloon rest and Rolling Demo

Exact main `db05298c8f2617d5a60d325cbe2b94e39c6d27d9`, app tree `013f44646219ec77e48c571316060fea56bb007e`. Original PE SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Original evidence is static. No application code was changed.

## 00488ad0: forward camera key replacement (scope withdrawn)

The [follow-up to P61](https://github.com/JohnDeved/populous-new-dawn/issues/1442) rechecked the same original PE at exact main `66ae69d0b6034d89f09e92584a6d97c20474fb8f`. The generic capture call at `00488390` passes the old and new key/modifier data to `00488ad0`, which can replace a binding while retaining its action and callback. But the two stock forward records, Up (`005d5de8`, scan `c8`) and Numpad 8 (`005d5df4`, scan `48`), both use action 1. Its label-table entry at `005d66cc` is the exclusion value `0x4c`: `00488437` jumps directly to the next action at `00488794`, before enumerating or selecting its keys. The profile writer skips the same value at `00488ddc` and `00488e98`; the reader also skips it at `00489073` and `0048916b`, before removal or the leaf call at `00489189`. The named stock editor and profile path therefore do not support the original forward-rebinding claim.

The earlier port-only CPU control still stands for the inputs it tested. ArrowUp and Numpad8 were accepted both before and after the actual version-1 preference load/save; KeyK and an editable-target ArrowUp were rejected. Options has no binding capture and the preference format saves rotation and flip, not key overrides. The supplied DOM/storage and unknown-property control demonstrated no original file format, mounted browser interaction, or exhaustive default-key list.

The selected export remains in the inventory, but the unsupported Missing assessment is withdrawn. No substitute action is assessed here. The native mode-11 editor exists, but command `0xb1` has no stock default-key record and the stock Options list does not establish an ordinary entry. This static finding is not proof that no other entry exists. Any replacement scope needs a proven ordinary carrier and a visible native rebind, save, and reopen for that specific action.

## 00466e90: occupied Balloon rest-entry animation refresh

The native centered, legal stop path in `004641d0` takes zero desired speed and craft speed at most 1, with its terrain and occupant checks and reserved-state bit clear. It enters model-3 rest state 2 and calls `00463450` through class-4 state initialization. The call at `00463450` visits nonzero records in the two occupied-slot positions and refreshes valid passengers' upper animation. The raw original selector maps state 14 with model 2 and cargo 0 to animation 32. The setter also clears passenger assignment bit `0x80`.

In a controlled exact Mission 22 copy, put a registered Blue Brave in the first seat of authored Balloon 1. Its centered cell passes the port's landing predicate. Supply state 14, seed animation 15 (object 48), and set assignment bit `0x80`. Run the actual vehicle pass with speed 1: the craft settles to zero, clears navigation bit `0x10000`, retains the live passenger, but neither changes its object nor clears the assignment bit. The speed-0 non-entry control preserves the navigation bit and the passenger state. Applying the real port animation setter with 32 on the same passenger changes the object to 64 and clears the bit. This is a staged controller comparison, not native execution on Mission 22's original raw terrain, natural flight, manual-stop input, mounted/browser observation, or all vehicle state transitions.

## 004b43f0: staged camera during the stock Rolling Demo

The original menu's Rolling Demo descriptor at `005d7cf4` reaches the stock replay opener through `004c5ae1`. The control-panel service calls `004b43f0` with flag `0x10`; active playback skips manual damping, and nonzero low staging bits allow the routine to commit the staged type-10 position, angle and signed height. This is the stock attract demo, not arbitrary player replays.

In the exact port, the Rolling Demo item explicitly has no action and is marked unavailable. Run its actual menu descriptor and click closure with supplied panel and focus: Rolling Demo leaves both unchanged, while Quit changes the panel and focus. This establishes that the stock entry cannot reach the staged camera behavior, not a claim about ordinary camera controls, recording, arbitrary playback, or mounted browser behavior.
