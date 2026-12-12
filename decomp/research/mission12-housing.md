# Green moves two residents in Mission 12

The [page 60 audit](../../engineering/function-audit-p60.md) identified two
missed visits. On main before the change, Hut 131 still held both Braves
after turns 1018 and 1082, even though a smaller Hut had finished on 1014.
The scalable browser opening showed no entry orders or request bits.

## Original request

Run `python -B scripts/check-native-m12-housing.py D3DPopTB.exe` with
the configured native environment. The probe checks SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
It initializes the original object tables and supplies the tribe, clock,
building list, occupants, flags and order pool. There are no intercepted
calls inside the probe. The ordinary scheduler call at 0046179f is
established separately by the audit.

[004c6760](../generated/004c6760.c) visits Green when
`(turn + 3 + 3) & 63` is zero. With a completed recipient throughout
954 through 1082, only 954, 1018 and 1082 produce a request. With the
ordinary incomplete recipient at 954 there is no request. The first
live slot outside state 14 wins. For the unambiguous large-to-smaller
case 0043b180 attaches one order 8 targeting the recipient. The original
slot stays occupied at function return. Flags 2 gain bit 16 when the order
is attached. Flags 3 gain bit 1 even when the pool is full.

Four more supplied controls put a resident in a smaller Hut with 2400
upgrade work. A Brave allows the large donor to send its first resident
in either list order. With only a Warrior, the smaller Hut can act first
if it precedes the large Hut. The port defers that ambiguous case.

## Player route and regression checks

Run `node --experimental-strip-types --test tests/mission12-housing.test.mjs tests/mission12-training-capacity.test.mjs`.
With the local game server running, run
`node scripts/check-browser-m12-housing.mjs OUTPUT`. The latter opens
All missions, chooses Mission 12, dismisses opening messages and advances
the live world through tick with real-time updates suspended. Save and
load through the game menu at 1083. The check captures the scene twice
and writes the observations to runs.json. No followers or orders are injected.

| Visit | Classic | Scalable |
| --- | --- | --- |
| 1018 | 243 leaves 131 for 250 | 1030 leaves 131 for 1019 |
| 1082 | 276 receives the second order | 1060 receives the second order |
| By 1110 | Construction takes 243 to job 286 | Construction takes 1030 to job 1017 |
| 1196 | 276 enters 250 | 1060 enters 1019 |

The table shows browser game behavior. Each departure becomes visible
after the person pass on the next displayed turn. The first traveller
can be reassigned. The second completes entry and clears the request.

The scalable training regression also covers the resulting shared world.
Comparing main at 1e137fad with this change, Green starts Hut 1017 at
1098 instead of 1222. The first four Red Warrior IDs and times stay
fixed. The next pair completes at 1292 with IDs 1086 and 1087 instead
of 1084 and 1085. The final two students enter at 1760 and 2028 instead
of 1766 and 2036, then graduate at 1892 and 2160 instead of 1896 and
2168. The test checks all eight arrivals and graduates and replay equality
through 2200.

The original probe ends at order publication. Original travel, arrival,
later training times, contested building list order, full exchanges,
smaller donors and other tribes or missions remain unverified.
