# Original animation import and live order assessment

Runtime pinned to `31277b5e195ee2025c24f5935610390b045e140a`. These checks record bounded equivalence in the existing port, not runtime changes.

## 0042c320: imported frame count reaches the mode-2 clock

Native `0042c53e–0042c57b` reads each VSTART record's first-frame ID and its VFRA frame's count byte, writes the six-byte descriptor's count byte, and preserves repeated starts while sharing their count. A private data-only replay checked 792 starts, including 505 distinct first-frame IDs and 297 marked mirror starts. The 3,961 frame records index 16,076 elements; frame first-element indices are in bounds and all 792 count bytes match the checked-in import. The test publishes only a digest and comparisons, not the original banks.

For the actual M1 Blue Brave #13 with controlled mode-2 state and drawing object 48, seven real turns produce frames `0,1,2,3,4,5,0,1` including the starting frame. In a separate fresh control, changing only that count from 6 to 5 produces `0,1,2,3,4,0,1,2`. This isolates the imported count reaching the port clock. Native heap lifetime, native pixel output, and a naturally observed state transition are outside scope.

## 0043a4d0: ordinary sermon timer boundary

The native substate 3 branch increments the timer and enters substate 4 at 840. The [checked-in native result](../../references/verification/preacher-terminal-turning-live-2026-10-06/native-result-review.md) independently records the terminal visit at that boundary. In two fresh controlled port worlds, the real five-listener preaching callback advances the same visit counter from 15 to 16. Starting timer 838 becomes 839 and stays in substate 3; starting timer 839 becomes 840 and enters substate 4 and sets its phase-entry flag. Both retain the active order and five attached listeners. This isolates the timer gate, not a naturally played 840-turn sermon or the entire native handler.
