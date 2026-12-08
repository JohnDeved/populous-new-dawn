# Fourteen bounded function assessments

These are assessments of existing behavior, not changes to gameplay. Original offsets refer to the D3DPopTB.exe with SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Native evidence below is static code or shipped data, not a run of the original executable. The port observations were made at historical app tree `4547a2ccdecae8b044c9dc67cccb872ffd57ec7e`. The publication base is `f20b42f088380fbdf179ac1249248ddf506f6c8d`, with app tree `b146cf008e9f74acd228d4a0bfb4e6abcd5d7d30`; no post-Spy gameplay rerun is asserted. Controlled inputs, supplied boundaries and negative controls are specified per row.

## 00443260 · Missing · Clear selection after a successful game load

GAMN0 success at 004432f1 leads through 00443391/98, clearing bit 7 at +14 and +7a before the group helper. On M2, save/read/load with supplied storage restored selected Shaman 54; a prior read without load left him unselected. The same public order returned true in both arms, but changed his order refs from [2] to [3] only after load. An incompatible version left the world unchanged. Browser persistence and native execution were not tested.

The original clears selection bits across rebuilt tribe lists before rebuilding the group. The port restores the selected Shaman instead. This is not a general save/load or movement assessment.

## 0046fc30 · Partial · Gate lightning submission on the unsigned start flag and retain segment endpoints

A controlled M1 Shaman cast produced eight real segments at T10. With fixed endpoints and supplied projection flags, the start flag at 0x80000000, one above, then at threshold gave 48/0/48 submitted vertices. The original checks the first endpoint before projecting the second.

Only the start-endpoint threshold and submitted endpoint coordinates agree. The port projects both ends eagerly. No credit for projection call count, beam width, RNG, buckets or pixels.

## 00474080 · Partial · Submit the centered Swarm child sprite

Original 00510e1e/e20 creates class 7/model 27; the center call at 0046ef50 precedes the five signed offset pairs in the 0046ef7e loop. A controlled M1 cast at T8 submitted 60 centered children; zeroing per-child jitter kept positions unchanged, hiding one child gave 59. A separate T10 check confirmed the center route.

Only the center submission is supported. Five original offset submissions have no equivalent in the tested route; original visible sprite count and rasterization are unknown.

## 0049a5f0 · Partial · Provide MWSEARCH table bytes to an authored search consumer

Startup at 004a5160 reaches 0049a614/619/623, requesting up to 0x2080 bytes at 008929cd. Reconstructing the table from the port matched the shipped bytes; a modified byte at offset 179 was rejected. In M3, type-2 visit 17 at T31 mapped raw members 115 and 147 to 192; nonmembers 182 and 172 remained unchanged.

All 8,320 bytes of the original table are represented and the M3 consumer uses the mapped rows. This is not file-loader, error-path or neighboring search-kernel credit.

## 0049beb0 · Partial · Provide the original loading mask to the loading screen

Descriptor 005a3b30 identifies data/loadlog2.dat; 00522e2c guards the pointer and 00522ec1–00522efd reads a 130×161 half-open interval. Decoding the port’s server-rendered PNG independently reproduced all 7,231 opaque white and 13,699 transparent pixels of the shipped mask. A single-pixel change at (83,109) and the neighboring 82×20 asset both failed comparison.

Only the loadlog2.dat mask data and transparency geometry are covered. File I/O, native drawing, GPU output and resource release are excluded.

## 0049cfe0 · Partial · Select a 24-update target for the active authored M3 flyby

The native caller gates mode 0x10 before reaching the selector with mask 1; priority bits 2/4/1 choose 14/20/24, otherwise 60. The authored M3 script contains DO1206 at word 977. At T16 both 60 and 30 supplied callbacks per second produced 24 active sky commits, six warmup frames and ending frame 18. T15 gave zero active commits (24 visits to generic composition are not flyby updates).

Only the admitted M3 target of 24 is supported. No native busy-wait, other rate flags, callback interval, or pre-admission pose credit.

## 004a8220 · Missing · Apply the linked Whirlwind debris phase after source-preserving collapse

Model 20 passes the source at 0050f902/909 to 00407860; 00407da5/da9 stores the backlink at +9f, consumed via 00502660. Ordinary native collapse supplies a null fifth argument. In controlled M2, hut 2 produced 60 ballistic fragments over T7/13/14 while the tornado was live; the first next pose matched independent free flight. The no-cast control produced neither damage nor fragments through T200.

Controlled Whirlwind destruction produces free-flight fragments, without the original source backlink and guarded phase. Ordinary collapse and native spiral visuals are excluded.

## 004fefa0 · Partial · Finish an ordinary drag selection on matching primary release

The ordinary release row at 005d6490 is action 0x71. In the second switch (004abc08/0e), index 19 reaches 004ac90a; mode 9 queues 0x6c then clears the mode. Index 25/action 0x77 is separate. At M22 T60, drag bounds (−41,−45) to (−17,−21) selected authored unit 89 only on matching release. Cold, wrong-pointer and masked controls stayed empty.

Ordinary release only. Supplied terrain bounds are not evidence of native hit testing, queue/ABI equivalence, mode 15, selection rendering or neighboring placement action 0x77.

## 004ff1d0 · Missing · Unload an occupied vehicle on Shift+primary release with no selection

Row 163 at 005d658c maps Shift (physical mask 3) and type-4 primary release. Native apparent friendly class 4 with occupants and first occupant unselected can dispatch action 0x75, command 0x60(vehicleID,0), marker type 5 and cue 0x6a. On M22, public boarding placed Blue Brave 122 in Boat 95. Plain/Shift release on occupied and Shift release on empty produced no relevant cue or marker; supplied model pick was never called without selection. The panel could unload the same occupied boat.

The port’s no-selection release does not pick or unload the occupied vehicle; panel unload is a positive control, not an equivalent binding. No native execution, landing, multi-seat or general unload claim.

## 004ff3f0 · Partial · Retain the inspected vehicle across a matching release and clear the owner off-target

Native row 005d65a4 dispatches action 0x73; class 4 passes 0047b322, 004aca5f clears held 0x80 only, and later target mismatch at 004ae09d clears retained inspection. On empty M22 Boat 95 at T60, cold and wrong-pointer releases were inert. Held off-pick and matching on-pick release retained inspection; a subsequent off-pick cleared the owner, not the panel record.

Tested on an authored empty Boat with supplied picks. The persistent panel record is distinct from inspected ownership. No hit detection, native flags, original execution or panel timing claim.

## 004ff460 · Partial · Deselect on an ordinary right-button release

Ordinary right-release and Escape have independent rows at 005d6574/80. The native predicate checks modes 12/16; draw-mode check 004acffb precedes command 0x1e at 004ad015. Authored M22 unit 89 at T60 changed from [89] to [] on a staged matching release. Input mask 64 and active Blast targeting preserved [89]; an empty selection stayed empty despite callback entry.

Ordinary unmasked release only. Escape, native mode 16, previous-group restoration, command routing and queue ABI are not credited.

## 005149f0 · Missing · Deform the terrain during ordinary Angel summoning

Native 005150c4–d3 gates model 69 creation at 005150e2; the state-56 route reaches 005149f0. At elapsed zero, radius 1/amplitude 64 becomes radius 2/amplitude 56. Applied to authored M14 terrain, the static rule predicts +56 on eight records around cell (49,12), not center or distant controls. A controlled Shaman 258 cast at (+91,−33) actually spawned Angel 339 at T107 and cues 217/219. All 169 sampled heights were unchanged from T101–130 in cast and no-cast arms.

The tested summons leaves terrain heights unchanged rather than applying the original model-69 ring phase. This excludes general Angel behavior, visual waves, timing and native runtime.

## 00516370 · Partial · Submit the occupied building-slot shadow at the base sprite offset (+1,+1)

The occupied-slot owner is 0050675d: 00506728 adds 0x49, 00506754/58 shifts both axes, then 00506778 submits the unshifted base via 005162e0. On M1, Hut 36 was empty at T112; public admission of Brave 13 produced an occupied slot at T156. The real panel code with supplied DOM/Canvas boundaries produced matching HFX75 16×23 shadow (5,2) and base (4,1); the other two slots remained empty. The flyby mask and selection were supplied.

Geometry and atlas identity only. No credit for tint pixels, clipping, native palette setup, other panel states, or browser picking.

## 00516b80 · Partial · Read both bitmap glyph dimensions on the gated English tooltip route

At English width >600, 0044a36e switches font banks; 0044a3b2→00516d30 with 005da078=0 selects 005da200 slot +8; 0044a59e→00527b40 obtains the second dimension. Raw loaded PSFB matched all 448 records. M1 Hut 36 tooltip T112 produced 153 checked source/destination dimensions using F00T4 at width 600 and F00T3 at 601/1000; wrong bank rejected all, with zero dialog draws. Locale 9–11 follows a different route.

Two-word glyph dimensions only on the alternate selector branch. Default backend, other locales, tooltip placement, text ABI and rendered pixels are outside scope.
