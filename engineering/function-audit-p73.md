# Function audit P73

Evidence was collected against app tree `013f44646219ec77e48c571316060fea56bb007e`. That app tree is unchanged in the integration baseline `86a99e35a63ef4b649c2bc0165a519bdca0eb2cb`. Original PE SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. This is a coverage assessment, not an app change.

## 00522570: ordinary foreground mode dispatch (Partial)

The original whole-frame callers at `004a4c07` and `004a4d4d` route ground mode 0 through the terrain call at `005226ce` and globe mode 2 through the globe call at `00522730`, then converge at `00522738`.

The unchanged port's overview toggle, camera view transition, environment frame and Painter entry points were run together with real Three groups/traversal and a recording renderer. The camera host had fixed callbacks; the camera mode was not injected after startup. The visible branch was land-only for 18 submissions, globe-only for 25, then land-only for 20. The same distinct shared fixture group stayed visible, and the stub globe update counted 25 calls. This only assesses mutually exclusive foreground mode dispatch and return. It is not a GPU draw, interactive browser, original runtime, actual shared HUD/sky pass, or full frame ABI check.

## 0047f9b0, 0047f930, 0047fa30: isolated sinking-object rotation inputs (Partial)

The original special sinking-object path passes heading to `0047f9b0` at `00470aa3`, object field +6c tilt to `0047f930` at `00470abc`, and +6e roll to `0047fa30` at `00470ace`. The first is a heading/Y operation notwithstanding the imported function label; the second is X tilt and the third is signed Z roll. These are three distinct leaves of a larger matrix composition. Fixture setup directly stages the existing reason-2 retirement condition on an authored building; terrain is not modified and this is not a natural playthrough. Thereafter the real effect scheduler and animation supply the measured angle tags.

- **Heading (0047f9b0).** M10 Boat House #107 and M12 Boat House #12 at T12 provided headings 512 and 1536 with both other axes zero. The unchanged matrix and point-transform path agreed with the original fixed-point oracle for all 606 stage vertices in each case. Independent cardinal basis and asymmetric vector controls agreed. A noncardinal heading of 257 shows one-unit sine rounding differences.
- **Tilt (0047f930).** M1 Hut #1 at T12 was the identity control. At T13 and T14 it provided actual tilts 16 and 32 while heading and roll stayed zero; all 498 vertex positions matched at both angles. At +16 the Q14 unit Y and Z basis vectors map to (0,16364,803) and (0,-803,16364). Signed quarter-turn and noncardinal ±257 controls agreed with the X matrix. No arbitrary mixed-axis parity is inferred.
- **Roll (0047fa30).** M12 Boat House #12 at T13 and T14 provided actual roll 16 and 32 with tilt zero and exact cardinal heading 1536. Removing the cardinal heading from the left of the port matrix isolates the XY blocks [16364,-803;803,16364] and [16305,-1605;1605,16305], agreeing with the native roll block. Z scale remains 16384; off-axis residuals are at most two fixed-point units after isolation. Zero-heading controls at signed ±16 agreed in all nine elements. This does not establish exact pre-multiplication of an already rotated basis.

The original special path composes the axes in a different order than the observed combined port matrix. At T13 both Boat Houses gave 606/606 different mixed-axis transformed vertices against the particular static native product. The previously assessed renderer parents, not any one omitted rotation, own that caveat. None of these checks executed the original CPU path or verified a native ABI, live browser, or raster result.

## 00527a30: English result-panel glyph extents (Partial)

The original statistics label path at `0042b98e` selects font vtable `00591698`; `00516d30` preserves it when `005da078` is nonzero. The label measurement call at `0042b9ba` reaches `00527b10` through the label-width routine, and the vtable's +8 slot is `00527a30`. The analogous height projection is `00527b40`. The leaf reads relocated descriptors at (code−32)*8+4/+6, not the on-disk PSFB structure directly. Default native renderer selection is not established.

The stock imported F00T3 data matched width and height in all 224 source descriptors (source `f00t3-0.dat` SHA-256 `148658bb22b8a42f892719d0f0b814ccb9cfcb260f8e6f1ea60475bec90b9af0`). The application's exported result screen rendered the real English Fights Won row to CPU static markup. The ten widths were 8,4,12,10,10,9,8,16,14,10 for total 101, all with height 19. The matched +1 glyph-index control differed. Seven existing component tests passed. This assesses metrics on the stated source branch and the production component path, not a played result, DOM/GPU raster, original execution, global font ABI, other renderer branches, or other languages.
