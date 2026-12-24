# Forced attack target mode

[Mission 4](mission4.md) can order the last seven Matak followers to attack
the Blue Shaman. The forced attack stays enabled, but the game should not
replace all seven orders every 16 turns while the target remains available.

## Tracking the last successful order

In the original, opcode 1221 in `0048cc60` enables bit `0x40` of the issuing
tribe's flags at `+0x941` and calls `0041ca10` followed by `0041cc20`.
Turning the mode off clears the enable bit. The target bit `0x80` records
the kind of order that was actually allocated.

| Blue Shaman | Order | Target bit | Write |
| --- | --- | --- | --- |
| Present | 28, person | Set | `0041ccad` |
| Absent | 3, point | Clear | `0041cce3` |

With no eligible follower or no free order, the previous target bit survives.
The mode belongs to the tribe. A checkpoint already preserves it.

The [turn loop](../../app/world-turn.ts) visits each campaign tribe's
[forced attack handler](../../app/campaign-command-runtime.ts). The original
periodic caller `0041cb40` can replace orders for two reasons.

- Every 16 turns it compares the remembered target bit to Shaman presence.
- Every 32 turns it can consume a pending request in bit `0x400`.

One visit can satisfy both conditions. Switching to a point on turn 16 must
preserve an earlier request until 32. The port's live movement adapter
initializes state 10 immediately for a point order. The original dispatcher
only attaches the order there. Keep the incoming request across this adapter
call so that the early initialization cannot create an extra retry.

## Repeat the comparison

Use the project's verified D3D executable, SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.

```sh
.tools/decomp/oracle/bin/python -B scripts/check-native-forced-attack-target.py "$POPULOUS_EXE"
node --test tests/forced-attack-target.test.mjs tests/mission4-opening.test.mjs tests/mission*-laststand.test.mjs
```

The [original probe](../../scripts/check-native-forced-attack-target.py)
supplies command words, linked people, tribe flags, pool contents and visit
turns. It observes calls without redirecting them. It checks both transitions,
the independent retry, simultaneous reasons, inactive and defeated tribes,
disabling the mode, an empty roster, a dead follower, a blocked state and a
full 800-slot pool. The order model, target, cursor and reference counts
distinguish keeping an order from replacing it with an equivalent one.

The [store regression](../../tests/forced-attack-target.test.mjs) supplies
11 kills by Blue against Green in Mission 4. The mission triggers the attack
on turn 62. A real retry is pending and replaces slots 1–7 with 8–14 on
turn 64. After saving on turn 79, both the original store and a fresh store
loading that checkpoint keep 8–14 at 80 and 96. Before the fix they used
15–21 and then 22–28. The other tests isolate dispatch and periodic visits
without intervening combat. The last-stand tests check the same target bit
in Missions 8, 16, 17, 18, 20, 22 and 23.

These controlled cases establish neither naturally earned thresholds nor
complete movement or combat. Per-order command flags and specialist target
selection are a [separate question](https://github.com/JohnDeved/populous-new-dawn/issues/1748).
The comparison covers one dispatcher case and the observed branches of its
helpers. It does not establish full function parity.
