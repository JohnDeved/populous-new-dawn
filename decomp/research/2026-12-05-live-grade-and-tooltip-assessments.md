# Two bounded reviews of existing code

Pinned remake main: `9f28464634eeeb2a24bc92e0a7b9155cb8e89695`; exact app tree `10b23e61544182e89aac4a92eb4014325f4c8259`. The two entries assess existing behavior. No app, original assets or browser harness changes.

## `004043f0`: terrain height for a builder's assigned grading strike

The original reads the signed plan height at +0x41. Only plan models 13 and 14 with vertex flag 0x80 override that height to zero. The normal builder task-8 path calls this leaf at `00497478` and passes its result to the terrain step at `004974a3`. The separate caller at `004b86be` that checks an entire plan is not covered.

The remake's real `processBuilderWork` to `stepBuildingLevel` path passed ten controlled phase-9 strikes with dock edge/non-edge and Hut controls and signed heights +9/-9. Model 14 was supplied explicitly. This verifies the height selected for an assigned strike, not how the worker reaches the phase, native world scheduling, Dock placement or the natural construction of the legacy model. The same test passed in an independent rerun.

## `0045ec10`: English tooltip line partition and continuation

The original tooltip controller calls the wrapping leaf at `0044a6a2`, `0044a732` and `0044aae2`. The leaf measures accumulated width, remembers the latest permitted break (including a following-character predicate), truncates a trailing delimiter when appropriate and skips leading ASCII spaces before returning the continuation. This entry is about line partitioning and resumption, not the already assessed parent's box layout and glyph submission.

The existing English desktop oracle hooks final window/texture/draw addresses, not this leaf. All 222 fixtures matched the remake through the live layout consumer's implementation, including 129 multiline cases. Scratch mutations that restricted breaks to spaces or retained resumed leading spaces each failed the corresponding two controls. The tracked wrapper test passed all three groups on the pinned sources and in an independent rerun. No inference about the pointer ABI, other languages, arbitrary buffer sizes or native handling of narrow/non-positive widths. No fresh original executable or browser execution.
