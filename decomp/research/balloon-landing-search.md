# Which landing search does a Balloon use?

## Caller and results

For #1523, the previous vehicle-routing checker used the Boat helper for
every model while the browser chose a predicate by model. At 63f7fca7,
210 of the 1,024 seeded landing inputs disagreed. All 210 were models 3
and 4. Merely switching the original caller still left 80 discrepancies.

The [stopping controller](../generated/004641d0.c) calls 00466fc0 with
a step of 12. Its [dispatch](boat-completion-evidence/466fc0.objdump.txt)
tests bit 0 at 005a794d + 23 × model. The call at 00466fef goes to
00464ce0 for models 0–2. The call at 00466ff6 goes to 004651b0 for
models 3 and 4. In contrast, the two approach retries in
[004eadc0](../generated/004eadc0.c) call 00464ce0 directly.

- 00465262 and 004653c9 check the passenger byte at offset 0x9e. When
  zero, both the initial cell and alternatives require category mask 0x3d.
  The other vehicle, obstruction and flag 2 vetoes still apply.
- 004651ba clears the return byte. The initial test writes a different
  byte at 0046528a and skips the search on success. A valid input returns
  zero and copies the original point. Only an alternative sets the return
  byte to one. The stopping caller uses the output point regardless.
- The port keeps ordinary disembarkation separate. Empty craft above open
  water can fail the rest predicate even when the disembark test passes.
  No flight speed, spells, lifetime, seat ownership or save fields change.

## Reproduction

Use D3D SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`
and mwsearch.dat `0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0`.
Apple LLVM 21.0.0 supplied the bounded disassembly.

```sh
objdump -d --start-address=0x466fc0 --stop-address=0x467180 "$POPULOUS_EXE"
objdump -d --start-address=0x4651b0 --stop-address=0x465510 "$POPULOUS_EXE"
python3 scripts/check-native-vehicle-routing.py "$POPULOUS_EXE"
node --test tests/balloon-landing-search.test.mjs
```

The checker stops at callee entry for each model, then exercises the complete
searches. It retains all 8,192 previous inputs including every direct 00464ce0
comparison. It replays the same 1,024 landing cases through the model-specific
search and compares return value, position and shared state. Building access
is supplied for the separate path probe. Four more supplied visits start
at 00466fc0 and stop at 00466ffb before movement.

## Stock Mission 22

On 63f7fca7, open All missions → Mission 22, dismiss the notices and
select the Shaman. Focus Blast with Ctrl-right-click. Move via (0,−45),
(20,−45) and (27,−33). Cast twice near Warrior 99, then take Boat 95.
Sail to (−25,−61), worship the southern mana Head, charge Land Bridge
and Swarm, and return to the Boat. Sail to (−83,−59), wait for the
Shaman to finish disembarking and cast Land Bridge near (−83,−69).
Board Balloon 1, reselect the Shaman and click near (55,121).

The rendered diagnostic uses camera focus, hit tests and manual ordinary
simulation ticks between UI inputs. No actors, mana or movement orders are
injected. The Shaman boarded the Boat on turn 336 and the Balloon on 1400.
At 2493 the occupied Balloon had speed 1 at (16364,32061), terrain flags
16, category 0. It reached (16128,32000) and stopped on turn 2514 with
the Shaman aboard. This route already centered correctly before the fix.
It reaches the occupied caller. Empty-craft differences are supplied
controls, with no claim of an ordinary player-visible change or full
original controller replay. Waiting to charge Swarm first after the
opening messages reached the Balloon after its turn-5000 expiry.
