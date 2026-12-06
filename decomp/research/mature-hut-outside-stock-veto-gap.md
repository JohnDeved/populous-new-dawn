# Mature Hut's outside-stock veto

Reference port revision: `24101472b7f0610bef083a5a3a0e77d1d1643758`. Original executable identity is the SHA-256 in `decomp/exports.json`.

The mature occupied-Hut fetch caller at `004050c0` first obtains a timber search record. With a valid record index it asks `00493560(index, 1)` at `0040546f` for outside availability (record flag `0x20`). False takes the branch at `00405479` to `004055c9`, which sets the building's `0x1000` mask and returns without assigning a job. New native search records start with flags 3, not outside-available. The separate unchecked-count and idle-reset helpers are not assessed here.

A controlled Mission 1 fixture uses the ordinary turn engine with authored Hut 36 and three Blue resident Braves. At counter 126 the next turn leaves Brave 13 inside. At counter 127 the next turn sends Brave 13 to tree 21, without attaching a cache or setting wood-unavailable. Three same-center cache controls also dispatch to tree 21, including the control whose outside-availability bit is absent. The path in `app/world-turn.ts` goes directly to `findBuildingWood` in `app/live-construction-runtime.ts` instead of consulting this veto. Independent replay reproduced both the threshold and cache arms on the pinned port.

The controlled fixtures support only the mature-Hut caller's missing outside-stock veto. They do not establish whole cache parity, an ordinary builder gap, or whether a specific natural playthrough would diverge. The existing original Hut upgrade probe stubs the allocator to return -1, so it does not prove this valid-record branch.
