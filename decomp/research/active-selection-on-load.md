# Active selection on successful Load

On 5682b8dbac7bdd7735699a54070079ea5b7f88d0, open Mission 2 from All
missions, dismiss the notices, select the Shaman portrait, press Shift+1
and save through Game settings. Load the checkpoint from the game menu,
then reload the page and use Load Game from the main menu. Both paths
restored active selection [54] and selection byte 128 in Chromium.
A terrain order could therefore replace the saved Shaman's movement
without the player selecting her again.

The two paths in [page.tsx](../../app/page.tsx) commit through
[loadCheckpoint](../../app/game-store.ts). Publish the exact restored world first.
The player action then calls resumeLoadedCheckpoint to unpause and
clear the active roster and two selection bits on that world. Leave the
saved envelope, passive read, failed load, previous group, numbered groups
and already issued orders alone. A group recall should still select 54.
Internal checkpoint normalization alone does not represent a player Load.

[00443260](../generated/00443260.c) branches on the read result at
004432f9. The successful reconstruction visits four tribe lists, clears
bit 7 at +14 and +7a (00443391 and 00443398) and then calls 0047a550.
A failed read skips those writes. The probe supplies the lists and read
result, covering all 256 byte values on both branches. It intercepts
the file, setup, order cleanup and UI calls. In particular 00435c40 can
remove orders for selected people. Original serialized selection and
order lifetimes, vehicle-only lists and a full native Load are unverified.
The browser's existing order continuation contract is retained.

```sh
node --test tests/checkpoint-active-selection.test.mjs
"$ORACLE_PYTHON" -B scripts/check-native-load-selection.py "$POPULOUS_EXE"
```
