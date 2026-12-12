# Shift-release a single passenger

## Input and command

This addresses [the no-selection control](../../engineering/function-audit-p109.md)
at `004ff1d0`. Use the D3D executable in `decomp/exports.json` (SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`).
Run `python3 scripts/check-native-shift-vehicle-release.py "$POPULOUS_EXE"`
with the native dependencies and Python 3.10 or later.

* The isolated default record at `005d658c` contains scan 240, action
  `0x75`, event 12 and modifiers 1. In 288 calls to `00489470` only modes
  0 and 12 with Shift alone on release pass. Six negative controls cover
  absent, retired, wrong-class, hostile and empty hits and a selected driver.
* For models 1–4 with two passengers, `004aab80` emits command `0x60` with
  the vehicle ID and argument **zero**, sets a five-visit acknowledgement
  and requests cue 106. Pass the resulting buffer to `0043e8e0`. The first
  passenger loses their saved vehicle even when the exit fails. Success
  launches only that person. The other passenger remains aboard.
* The existing unload checker supplies 96 additional original/TypeScript
  comparisons. It covers shared commands, order cleanup and launch flags.
  Inputs include the binding list, hit, people and vehicle. Audio, exit
  lookup and animation are supplied boundaries. There is no whole-game
  original replay or claim about the final landing.

The port handles the ordinary release with an empty selection. A stationary
press can already own a zero-area selection drag. Check the directly picked
model on release before committing that area. Keep actual drags, direct
person picks, selected-unit orders and the separate Hut press intact.
The panel retains its readiness gate and all-passenger behavior.

## Player checks

In All missions → Mission 22 dismiss the introduction, select the Shaman,
approach the Boat via (0,−45), (20,−45) and (27,−33), use two Blast casts
near Warrior 99 and board Boat 95. Cross to dry ground near (−25,−61),
worship the southern mana Head, charge Land Bridge and Swarm and reboard
Boat 95. Escape clears selection. Hold Shift and press then release the
primary button on the Boat. The Chromium replay controls camera focus and
simulation visits. It uses ordinary HUD and canvas clicks without supplying
passengers, orders or terrain.

On `091c456930eb8f5b8740ae888a19a2acc96ff6e2` a direct hit at (821,353)
left Shaman 89 aboard from turn 1036 through 1078. On the corrected route
she remains aboard on press, launches on release and is alive outside the
Boat 42 turns later. Exact turns vary with the opening.

At the **first** boarding point the original port witness in #1531 lost
the Shaman at +4 with zero HP on both input paths. The subsequent
[pier fix](boat-pier.md) in #1534 keeps her alive at water contact.
With no new support she reaches depth −256 and leaves the roster at +20.
The binding probe ends at launch. A separate original person dispatch
probe starts from the observed launch fields.

Run `node --test tests/boat-pier.test.mjs` to compare each of the 20
visits. This regression supplies the boarding setup and screen hit.
It sends Shift through the scene handlers and uses the panel's unload
command as the control. Only the Shift path saves and reloads at +12.
Both paths have one passenger here. With two passengers the panel
requests both exits and Shift requests just the first.

Run `node --test tests/shift-vehicle-release.test.mjs tests/shift-hut-release.test.mjs`.
The two-person Boat and Balloon checks use supplied coastal setups, actual
boarding and the scene handlers. They verify seat replacement, save/load
during launch, continuation, a blocked exit and unrelated gestures.
