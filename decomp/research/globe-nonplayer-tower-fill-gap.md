# Non-player Tower fill on the globe

Reference port revision: `bab52a5a668a08a3db95ffa604e505275f1dc4b0`. The original executable identity is the SHA-256 in `decomp/exports.json`.

The original globe assembly calls `0041d730` through `0041ecc0` after the projection mode branches. For each active non-player tribe it walks the original building list and calls `0041efb0` on model 4. The leaf checks optional fog, projects a center and thirty-two adjacent pairs on a radius-`0x400` circle, and submits a triangle of the tribe palette for each visible wedge. If the center is visible, each wedge is submitted. The non-player branch has no selection gate.

A controlled port globe centers the production `GlobeRenderer.drawMarkers` at a complete authored Mission 2 Green Tower (ID 22, model 4, tribe 3 vs player 0, HP 260; the level does not enable fog). Its native coordinate (32043,31993) projects to (320,240) in the 640×480 view. The Canvas command tap records its icon and footprint quadrilateral, but no triangle centered at that point. Removing only the Tower from the list removes one sprite and one quad, and produces no triangle in either arm. No terrain field is changed. Existing globe, marker and world-globe tests continue to pass.

This establishes the missing non-player Tower triangle fan in this live caller, not a missing Tower marker, renderer parity, original process execution, or a browser screenshot. Existing spell-range outlines and building footprints are different drawing paths.
