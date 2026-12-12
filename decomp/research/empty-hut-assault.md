# Empty Hut footprint after an assault

On eafa610230ca7e5febb35071459699665ba3ed8a the turn loop updated the
building shake clock and proceeded to damage without the intervening
[00408ed0 visit](../generated/00408ed0.c) in [00403280](../generated/00403280.c).

## Player route

In All missions → Mission 2 close the opening notices, use 2× speed and
Shift-click Select brave in the followers tab. Assign group 1 with Shift+1.
Click Green Hut 3 (near 77, 113). When the first attackers arrive, recall
group 1 and click the Blue home area near (−109, −103). The Chromium check
uses camera focus and scene hit tests to locate mouse targets. A turn
observer reads the Hut counter, flags and nine footprint heads. No injected
people, orders, clock values or terrain changes.

The baseline registered the assault on turn 664 and the home click at 670.
At 684 and 828 all nine cell heads were empty and the building still had
flags 20, including assault bit 16. The first fixed run registered the assault
at 658 and the home click at 661. At 668 and 820 the flags were 4.

A separate deterministic simulation orders the eight outdoor Braves at
turn 300. The Hut still has a linked person at counter 200. It is empty
by counter 203, and the next visit at counter 204 must preserve bit 4
while dropping bit 16. This also runs from a checkpoint at counter 203.

## Original comparison and limits

```sh
node --test tests/hut-assault-sweep.test.mjs
"$ORACLE_PYTHON" -B scripts/check-native-hut-assault.py "$POPULOUS_EXE"
```

The D3D probe runs the original sweep and 004b9d50 over empty cell chains
for three Hut levels, three object families, four rotations and six counter
values. It compares footprint order, mask changes, the cosmetic seed at
0089bc72 and requests to the intercepted audio leaf 0048a050. The gameplay
seed at 0089d178 stays unchanged.

In the original, every fourth local visit with bit 16 set can request cue
52 if the shake bit is still set, before checking for attackers. An empty
footprint clears bit 16. In the browser, any linked object or unlinked
living outdoor follower on that footprint prevents the clear. Eligibility
of people in nonempty chains, other buildings and audible output are
outside this comparison.
