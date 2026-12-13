# Mission 21 first fault and airborne Volcano children

## Reproduction

Use All missions → Mission 21. Dismiss the opening message and leave the first fault unsealed. The game starts the controller at (29, −133) on turn 1952. The browser comparison uses a camera focus at turn 1800 to frame the eruption. No world edits, stock injection or simulated clock advances are needed.

On `32c1b963114f72045e6cbf18504ee53d6bc3a0c3`, local Chromium 153.0.8010.12 with ANGLE SwiftShader at 1440 × 1000 recorded 18 distinct smoke-free scenery fires at scales 160 and 320. The first appeared at turn 2068. All 378 repeat observations had the same horizontal coordinates for that record. Observation SHA-256 `e09bd590563cb6916423b1980871b56eb59ba807006d849ff4a31e2631015b9a`. The construction of those fires in the Volcano callback was the source of the gap.

## Original comparison

Use the repository native environment and the verified D3D executable, SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Run `scripts/check-native-volcano-flight.py` with that executable as its only argument. Node must be available. The program checks the original trigonometric table including the 512-entry overlap before comparing both models. See [the class initializer](../generated/004bab10.c), [the shot visitor](../generated/004bae30.c) and [the flight update](../generated/004bc660.c).

- The parent copies its position at 0050e365 and offsets it through 004e6a70. Its allocation requests at 0050e461 and 0050e47f use class 8, models 7 and 8. Only the successful model 8 return gets the extra 100 height at 0050e48b. The probe supplies this offset and the starting record.
- 004bab10 calls 004bc500. It selects state 7 and draw 29, starting at HFX1120 or HFX1248. Three draws from 0089d178 give speed 96–223, angle 0–2047 and vertical velocity 256–383. Launch requests sound 188. This affects subsequent game random draws.
- 004bae30 calls 004bc660. Each airborne update subtracts 32 from vertical velocity. It wraps horizontal components and compares signed height to the ground. Equality stays airborne. The four trail positions subtract a half horizontal velocity per step, truncated toward zero. Their initial vertical step is minus half the updated vertical velocity and each subsequent step falls another 16.
- Model 7 emits class 7 model 3, model 8 emits class 7 model 66. Both clear the airborne child countdown. Model 66 adds 0, 4, 8 and 12 to its frame counter. In [state 0x35](../generated/0050a750.c) the cleared counter means retirement on the next visit. The ordinary contact smoke keeps [its 16 visits](../generated/00509c10.c).
- Contact clamps the height and requests models 5, 3 or 66, 1, then 62 or 63. The [wave setup](../generated/0050b6f0.c) takes 3, 2, 5, 98, 140, 1, 1, including scatter. The child retires on the following visit.

The probe compares 32 runs across two models, eight seeds, successful allocation and allocation failure. It executes 686 visits, including the contact and release visits. Seed zero for model 7 at (65512, 5, 205) gives velocity (−19, 290, 95) in X, height, Y order. The first updated point is (65493, 100, 463). At constant ground height 200 the child lands on visit 18 and retires on visit 19.

The probe intercepts the cell list, class callbacks, drawing setup, sound, height, allocation, wave setup and deletion. It supplies flat ground and copies the requested coordinates into the prepared record. Original mission timing and allocation order, natural RNG state, resource limits and the full scene are outside this comparison.

## Browser coverage

Run `scripts/local-render/harness.mjs --mission 21 --scenario scripts/local-render/mission21-volcano-flight.mjs` with an isolated output directory, installed browser and a timeout sufficient for over 2160 real turns. The regression in `tests/volcano-flight.test.mjs` exercises flight, contact, retirement, signed rounding, seam wrapping, the smoke counter and current checkpoint continuation.

At `bfee49cd9c3016f1bb0da9656b153bad2945b32c`, public Save captured the first eruption at turn 2073. Public Load recovered the same flight snapshot. All 87 subsequent compared samples through turn 2160 matched, including the game random state. There were 21 flight records across the burst and 401 changes of horizontal position. Uninterrupted and loaded trace SHA-256 values were `1d960ef167fc5043bf8a6765384c9ba7b3da1aa5ccde0e446b4c9932c796288f` and `6fc86720ea53c0f38fafb7f7d70825ace521bae47af5c5e6bdcb036b58171166`. The two traces cover different intervals. A trial using the ordinary smoke countdown for airborne model 66 left an excessive column. The one-visit regression failed before that correction and passed afterward.

The browser uses the existing animation visits. The large flight draw reads four frames starting at HFX1248. The asset check `scripts/import-volcano-flight.py GAME_ROOT --check` authenticates the three source files through the original provenance manifest, verifies every previous atlas byte and frame record, and compares the additional row including padding. The sprite check does not establish final native pixel or palette equivalence.

The change covers child flight, the airborne trail requests, the existing spark and smoke adapters, and wave setup. Contact models 5 and 62/63, complete class scheduling, lighting, original mixer output, rock and lava effects and the parent shake remain separate. The browser assignment to the next turn follows its existing newest-first effect snapshot.
