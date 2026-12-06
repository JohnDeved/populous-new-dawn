# Tutorial scripted HUD highlight: command 1142

Compared on remake commit `4e646912182d8c8153cc40fcb7b23338baf4bb3e`. Native executable SHA-256: `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.

Native [00491810](../generated/00491810.c) maps the authored selector 16 to record 41. ON stores the selected record, and OFF clears it to 255. [0044ac00](../generated/0044ac00.c) checks the selected record against active display entries and passes matching bounds to the highlight renderer. This audit confirms the original selection state and conditional draw path, not matching native screen pixels or styling.

The remake's Tutorial stage 5 was reached with level 79 and script 57, after the normal overview transition, at turn 189. The authored ON and OFF commands (script words 2658 and 2586, respectively) were executed through the [actual campaign command handler](../../app/campaign-command-runtime.ts) against that populated world. They caused no change in serialized world state, unlike a draw-mode control. The handler validates these operands but does not store a highlight; the [button](../../app/page.tsx) and [portrait renderer](../../app/scene-hud-runtime.ts) have no alternate script-controlled highlight path. The message and the ordinary Shaman selection still work.

The missing scope is this command's script-driven HUD record selection and clear, not the Tutorial, the portrait, or Shaman selection generally.
