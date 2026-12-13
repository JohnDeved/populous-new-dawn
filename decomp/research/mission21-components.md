# Mission 21 first-fault components

## Player route and baseline

Choose All missions → Mission 21. Dismiss the opening message and leave the first fault unsealed. The clock callback reports the completed turn, one greater than the VM visit. On `cb0c49aa42573f2c523625ced01b93b6cc3997ad`, variable 19 latched at completed turn 128 without any of the linked scenery. Variable 22 advanced at 1952 and 1984, with only the Volcano in the effect list. The [baseline trace and original comparison](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7662721513) record input and observation hashes. The added regression first failed with zero of 24 records.

## Original behavior

The bytecode in `cpscr040.dat` forces markers 91, 92 and 93. Their coarse cells identify class 6 model 6 triggers 362, 363 and 364. Read the one-based links in slot order. All 24 positions match the shipped Mission 21 data exactly, including two records in the same cell. The 9, 5 and 10 linked records are class 7 models 79, 75 and 85 respectively. They do not award spells.

The original probe `scripts/check-native-mission21.py` executes linked completion separately from its controlled cleanup comparison. For cleanup it supplies storage in the observed order, loads each record, runs model initialization at 00509c10, copies with 004ede10 and visits with 004ed700. After 44 more visits it supplies the cell chains and dispatches words 930–934 through 0048cc60 → 00490ba0 → 004f1ed0. Multiple records can share a cell. The 11 × 11 scan for (36, 126, 5) includes cells at both extremes in steps of two. The existing controls retain the wrong class, wrong model and one cell outside.

A call to 004ef180 alone does not establish immediate removal.

- Model 75 uses draw 40 at HFX1385. On the first visit 0050c260 decrements 16 to 15. Authored subtype zero hides at zero, with opportunities to restart from the cosmetic random stream. The cleanup clears its class.
- Model 85 uses draw 51 at HFX1574. The initializer at 0050c050 chooses the starting phase from the cosmetic stream modulo ten and multiplies by four. The cleanup clears its class.
- Model 79 uses draw 31 at HFX1369. Cleanup keeps class 7 and state 64, sets draw 40 at the same object and starts a countdown of 16. The state handler in 0050a750 resamples height and hides at phase zero or above 59. All nine records first call 004edcf0 on the sixteenth subsequent visit. In the browser the campaign command runs before that turn’s effect visits, so the first completed sample has 15 remaining.

The probe supplies flat height, storage, cell chains and visit order. It intercepts state callbacks, link and light maintenance, sound and the final 004edcf0 release. The cleanup comparison has no intervening presentation visits. No assertion about natural Windows scheduling, list allocation, mixing, native screenshots or exact cosmetic phase follows from these controls.

## Scope and checkpoints

The browser binds the first visual trio only. Later faults, other producers including model 66, the separate model 39 effect and exact native pixels remain open. The browser uses its existing presentation clock, existing HFX1385–1400 sequence and a dedicated texture generated from the verified original files by `scripts/import-fault-components.py`. Check the texture with `--check`. The original rules file remains byte-identical to the input pinned by the Tower and Temple importers. The animation and globe consumers share one additional descriptor, draw 51. The original probe checks its eight fields at 005a6af8 + 51 × 11.

The three marker links supply the expected sources for checkpoint validation. After cleanup only the nine model-79 records can remain, all with the same countdown. Active development saves without the required group are incompatible. A record from a later fault would escape this cleanup square even when its model and coordinates matched its own source. The tests reject that substitution and duplicate effect IDs without a stored write.
