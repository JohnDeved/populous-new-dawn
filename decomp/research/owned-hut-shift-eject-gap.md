# Shift-primary ejection of one resident from an owned Hut

Reference port revision: `bab52a5a668a08a3db95ffa604e505275f1dc4b0`. The original executable identity is the SHA-256 in `decomp/exports.json`.

The original default Shift-primary press binding at `005d6460` dispatches action `0x74` via predicate `004ff150`. In ordinary mode the earlier compatible special predicate requires mode `0x0d`, so it does not preempt the action. The actual scene-pick branch `0046e250` supplies valid packed coordinates for a picked building. The predicate admits an eligible player-owned object at the building cell. The action subsequently dispatches tribe opcode `0x2b` to `00407490(hut,0)`, which clears the first nonempty occupant slot and decrements the count for a supported occupied Hut. This proof is for the default press and owned Hut, not the distinct release binding or all possible targets.

Two independent controlled port checks use actual simulation admissions and actual scene pointer handlers. In the exact Mission 2 reproduction at turn 430, the test supplies unlocked input, no selected units, and a controlled hit on Blue Hut 72 holding resident 1249. Resident 1249 remains inside and the six slots remain `[1249,0,0,0,0,0]` before, during, and after Shift-primary. A selection drag starts on press and clears on release. The other test controls a separate authored scene.

This establishes the missing ordinary owned-Hut input effect, not browser hit testing, original process execution, locked or alternative mode behavior, or a gap in generic resident exits.
