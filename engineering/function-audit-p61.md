# Function audit P61: input, Balloon rest and Rolling Demo

Exact main `db05298c8f2617d5a60d325cbe2b94e39c6d27d9`, app tree `013f44646219ec77e48c571316060fea56bb007e`. Original PE SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Original evidence is static. No application code was changed.

## 00488ad0: forward camera key replacement

The original interactive capture call at `00488390` passes the old and new key/modifier data to the selected leaf. The leaf unlinks the old scoped or global record if it exists and appends the replacement with the same action and callback. Native records at `005d5de8` and `005d5df4` encode extended Up and keypad Up for forward movement (action 1).

In the exact port, the Options menu has no camera binding editor. Call the actual scene key handler with ArrowUp, Numpad8, KeyK and an editable-target ArrowUp before and after the actual preference load and save. Both arrows remain accepted, while KeyK and the editable-target event are rejected. The version-1 preference contract stores rotation and flip but does not support a camera key override. An unknown property supplied in the controlled preference fixture is only a negative control, not a proposed native format. DOM input and storage were supplied in the CPU check; this is not mounted-browser or native execution, a default registration claim, or a claim that every binding is missing.

## 00466e90: occupied Balloon rest-entry animation refresh

The native centered, legal stop path in `004641d0` takes zero desired speed and craft speed at most 1, with its terrain and occupant checks and reserved-state bit clear. It enters model-3 rest state 2 and calls `00463450` through class-4 state initialization. The call at `00463450` visits nonzero records in the two occupied-slot positions and refreshes valid passengers' upper animation. The raw original selector maps state 14 with model 2 and cargo 0 to animation 32. The setter also clears passenger assignment bit `0x80`.

In a controlled exact Mission 22 copy, put a registered Blue Brave in the first seat of authored Balloon 1. Its centered cell passes the port's landing predicate. Supply state 14, seed animation 15 (object 48), and set assignment bit `0x80`. Run the actual vehicle pass with speed 1: the craft settles to zero, clears navigation bit `0x10000`, retains the live passenger, but neither changes its object nor clears the assignment bit. The speed-0 non-entry control preserves the navigation bit and the passenger state. Applying the real port animation setter with 32 on the same passenger changes the object to 64 and clears the bit. This is a staged controller comparison, not native execution on Mission 22's original raw terrain, natural flight, manual-stop input, mounted/browser observation, or all vehicle state transitions.

## 004b43f0: staged camera during the stock Rolling Demo

The original menu's Rolling Demo descriptor at `005d7cf4` reaches the stock replay opener through `004c5ae1`. The control-panel service calls `004b43f0` with flag `0x10`; active playback skips manual damping, and nonzero low staging bits allow the routine to commit the staged type-10 position, angle and signed height. This is the stock attract demo, not arbitrary player replays.

In the exact port, the Rolling Demo item explicitly has no action and is marked unavailable. Run its actual menu descriptor and click closure with supplied panel and focus: Rolling Demo leaves both unchanged, while Quit changes the panel and focus. This establishes that the stock entry cannot reach the staged camera behavior, not a claim about ordinary camera controls, recording, arbitrary playback, or mounted browser behavior.
