# Occupied Hut timber search

The [earlier controlled witness](mature-hut-outside-stock-veto-gap.md)
used supplied occupancy and maturity. On 76a000d33885b40b44ac60e49d7cdbf3d7b2ee0c
the same branch is reachable with no assigned residents or clock edits.
Use All missions, Mission 1, close the introduction and opening messages
and let the village run at 2× speed. On turn 2560 resident 2171 leaves Blue
Hut 36 for tree 25 before any timber search is registered for the Hut.
This happened both in the browser and in a stock scalable world.

## Decision and handoff

The [maturity caller](../generated/004050c0.c) first refreshes a record
centered on the outside cell. With a valid record it calls, in order,

1. [00493560](../generated/00493560.c) with argument 1. Absent outside
   stock (flag 0x20 clear) sets building mask 0x1000 and returns.
2. [004935a0](../generated/004935a0.c) zeros the idle count.
3. [00493540](../generated/00493540.c) accepts a signed unchecked count
   below one. Only then can 00493910 query with both switches set. Status
   3 also sets the mask. Only success reaches the order allocator.

The existing shared cache expands a new record from flags 3. Route cost
checks need the resident of the Hut owning that record while the resident
is still indoors. The live caller now waits for those checks and excludes
entrance stock. On the scalable Mission 1 replay the three residents stay
inside on turn 2560. The next eligible query on turn 2688 sends 2171 to
tree 25. Replacement starts on turn 3040 and completes by 3250. Loading
from the pending search must preserve this sequence.

## Reproduce

```sh
node --test --test-concurrency=1 tests/hut-upgrade*.test.mjs tests/live-hut-upgrade-wood-deficit.test.mjs
"$ORACLE_PYTHON" -B scripts/check-native-hut-upgrade-timber.py "$POPULOUS_EXE"
"$ORACLE_PYTHON" -B scripts/check-native-hut-upgrade.py "$POPULOUS_EXE"
"$ORACLE_PYTHON" -B scripts/check-native-timber-search.py "$POPULOUS_EXE"
```

The first probe runs the caller and all three cache helpers on the reference
D3D executable recorded in the export inventory. Its 192 cases supply the
deficit, resident eligibility, assigned index and query result. The first
order allocation returns zero. The other probes separately exercise maturity
and the cache. Native linked orders 7, 8 and 6, full Windows mission timing
and a stale index in an exhausted pool remain outside the comparison. The
browser declines to dispatch on failed allocation and retains its existing
tree trip and loose-log handling after an accepted query.

## Neighbor stock on the first pass

On 9357435c the three-Hut opening in `tests/mission2-rebuilding.test.mjs`
stalled at population 26 through turn 51334. Residents of 1022 and 1021
repeatedly hauled the neighboring Hut's loose stock back and forth. The
existing search protected zero wood at completed buildings.

[00494490](../generated/00494490.c) adds the required cost and subtracts
work using two outputs of [0040b4f0](../generated/0040b4f0.c). For a finished
Hut with a successor those outputs are the successor's life and zero.
The cell's loose stock is compared against that difference only once.
The probe runs both functions with a single supplied map neighbor, four
orientations and a loose pile of 1, 299, 300 or 301 units. The first two
levels protect up to 300 inclusive. Level three protects none. The second
search pass can still use protected stock. The same Mission 2 test now
reaches 30 people and completes the Tower destruction and rebuild.

## Computer-controlled Huts

The new dispatch path is limited to the player's tribe. On ea2451f8,
applying the same change to the computer also shifted Mission 22 patrol
interception from Warrior 11 to Warrior 10. The historical Balloon replay
first diverged from 8bdfd1b1 at turn 2816 in Yellow Hut 66. Resident 128
stayed inside pending a search instead of leaving for tree 31. The first
observed random state difference was turn 2885. A fresh scalable Mission
22 opening uses resident 1054 in that slot. Keep the existing computer
dispatch until the linked orders and the original patrol timing are
verified together in [#1513](https://github.com/JohnDeved/populous-new-dawn/issues/1513).

The neighboring cost also needs that ownership boundary. At d79f34e6
the shared building lookup still protected computer upgrade stock.
The unchanged Mission 6 marker test completed the bridge on turn 7315
instead of 7323. Restricting the completed Hut cost to the player restored
the original browser trace. This protects the existing computer behavior
while its native equivalence remains unresolved. Run
`node --test tests/mission6-natural-marker-bridge.test.mjs`.
