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
