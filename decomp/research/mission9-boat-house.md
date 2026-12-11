# Mission 9 Boat House production

Evidence targets `d3dpoptb.exe` SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
Ghidra 12.1.3 pseudocode is evidence, not recovered source.

Completed Boat House construction does not itself create a Boat. The completed
building dispatcher sends class 2, model 13, state 2 to `0x00406600`. A launch
requires a live eligible occupant, signed stock at `building+0xa4` at least
equal to the vehicle descriptor capacity, and a `0x10` cell in the current
rotated building shape. The raw executable gives model 1 a capacity of 600.
Applying the shipped constants changes it to 400.

The first such cell supplies the Boat's centered native X/Y coordinates and
terrain height. The producer allocates class 4, model 1 for the building's
tribe. For ordinary shore data its final heading is `shoreDirection << 8`; it
sets navigation flags `0x8004`, removes the chosen worker from the house, and
boards that worker. The remaining-occupant loop runs only when tribe field
`+0xc1f` is `1`; the mana probe maps that field to `playerType`, where type 1 is
computer and type 2 is human. A four-occupant comparison therefore ejects the
three remaining occupants for type 1, while type 2 retains them in their original
physical slots. The work accumulator resets to zero and the Boat House remains intact.

The non-recording isolated probe ran native `0x00406600` and descriptor reads,
while supplying shape enumeration, allocation, height, routing, boarding, and
other bounded leaves. With raw descriptors, cases with no occupant, an ineligible occupant, stock
599, 600, and 601 launched `false, false, false, true, true`. The positive cases
allocated class 4/model 1/same tribe at the supplied dock cell and preserved the
completed Boat House with stock zero. The bounded multi-occupant extension supplies
`0x00407490` slot/count removal semantics: type 1 finishes with zero occupants, while
type 2 removes only the boarded driver and retains three occupants in slots 1-3.

Reviewed exports: `00406600.c` (producer), `0040b6d0.c` (dock-mask setup), and
`00465580.c` (shore-heading helper). Existing Mission 5 evidence covers the
separate live boarding, sailing, landing, and checkpoint path.

Limits: the probe does not prove native allocation pools, motion/routing, the
selected cell of a particular player placement, or the external work increment
scheduler. The browser's one-Boat slice increments persistent building work
once per simulation turn while occupied. See the repeat and funding controls below.

## Bounded repeat-capability adapter repair

The live Boat House previously set a permanent `boatLaunched` latch and excluded
all later production visits. The original completed-building dispatcher repeatedly
calls `00406600`; its launch path resets `building+0xa4` and retains eligible human
occupants without a one-launch latch. Removing only the live latch condition lets
the existing recipe repeat. The historical saved field remains informational.

An authored Mission15 two-worker route launches the first Boat, moves it clear
with a public command, and keeps the second living worker inside. The old adapter
never produces again. The repaired adapter produces a second occupied Boat,
releases the second worker's order, and matches public checkpoint continuation.
Empty and explicitly supplied destroyed-workshop controls do not produce.

This does **not** establish native production pacing or resource economy:
`004a7860` supplies `+0xa4` through capped wood transfer, whereas the existing
browser recipe uses its occupied timer. Allocation limits, production departure
physics and exact native resource scheduling remain separate. No new funding,
timber increment, timer rule or launch-position behavior is introduced here.

## Workshop funding controls for #1233

From the repository root with the documented native environment, run
`python -B scripts/check-native-workshop-funding.py "$EXE"`. This also
executes the raw Boat House controls. The probe checks the executable above
and sibling `levels/constant.dat` SHA-256
`e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24`.
Applying `configure_native_constants` changes the descriptor words for
vehicles 1–4 from `600, 600, 1000, 1000` to `400, 600, 300, 1000`.
These words measure timber. The probe supplies the configuration step.

In the phase 5 controls, the eighth worker visit through `004da5b0` and
`00496750` reaches the transfer at `004a7860`. The worker loses timber
before the workshop receives it. At 299 stock, 100 carried leaves 399
and no launch. At 300, 399 and 400 stock the same load leaves 0, 99 and
100 carried respectively, and the next `00406600` visit launches. Building
models 15 and 16 cap transfers at 300 and 1000 respectively. Their launch
and worker scheduling paths remain untested here.

With one human-type occupant, an empty Boat House and a supplied entrance
chain, `00493f10` finds loose logs. Work reaches 80 and the worker leaves
support height 70 to fetch. With zero or three logs of 100, no launch occurs
in 700 paired visits. Four logs supply stock on visits 112, 228, 340 and
450. The fourth delivery reaches 400, clears stock and requests boarding
of that same worker. These visit numbers describe this fixture alone.

The tree controls start with an empty native cache and no entrance logs.
The probe loads the shipped `data/mwsearch.dat` and checks its SHA-256
alongside the two geometry files in the output. The original search
scheduler (`00493af0`), refresh (`004935c0`) and query (`00493910`)
locate a supplied model 1 tree away from the door. With 300 timber, three
loads reach the workshop and no boat launches through visit 700. With 400,
the worker picks up 100 on visits 126, 262, 398 and 534. The corresponding
deliveries occur on 138, 274, 410 and 546. Memory writes show the tree
debit before the cargo increase and the cargo debit before the stock increase.

Each visit calls the worker, producer and search scheduler in that supplied
order. The probe accepts the candidate cost at `00494d10`, supplies arrival
on the next visit and unlinks depleted scenery after a delete request.
The grid and objects are supplied. Natural travel, competing sources, elapsed
time, the campaign loop and save continuation remain open.

At both raw and configured thresholds, a cell without the dock tag retains
stock, preview and occupant. At a tagged cell, stock is already zero at
allocator entry. Failed allocation leaves the preview and worker intact.
Success requests preview deletion before boarding.

For the browser observation, run the local render harness with
`--mission 15 --scenario scripts/local-render/mission15-workshop.mjs`.
It opens All Missions, focuses the camera to find real picks and clicks
an authored Blue Brave and completed Boat House 120. At baseline
`e7d7e5dd`, Brave 80 boarded model 1 after 600 continuously staffed turns.
Observed cargo stayed zero, the worker had no tree assignment, and
construction logs stayed at five. This is a timed observation of the
browser's current behavior. It does not assert that every timber source
was unchanged, or that a full native mission followed this route.
