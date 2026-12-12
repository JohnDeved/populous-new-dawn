# Updating positional sound while the sample plays

The [P53 audit](../../engineering/function-audit-p53.md) used a held Spy cue
to isolate 0048a900. A real sample from a different owner reproduces the
same stale position in the ordinary browser sound path.

## Player route

In Chromium at 1440×1000, open Mission 2 from All missions and dismiss
the opening notices. Switch to 2× and enable sound through Options.
Shift-click Select brave, attack Green Hut 3 and move the view 16 units
along X during the first owned strike sample. The automated replay uses
camera focus and hit tests to aim, observes the real WebAudio connections
and moves the view on the frame where playback starts. It does not insert
an event or extend the sample.

On e763744f905ff4f2b1530054f56ab1f638e49c0b Brave 1229 triggered cue 1,
serial 104, at turn 695. The playing source kept gain 0.992126 and pan
−0.035988 when the view moved from X 76.8828125 to 92.8828125. With
refresh enabled the same event kept the same initial settings and the
next frame gave gain 0.889764 and pan −0.044758. The 0.4593125-second
sample was still playing. This measures node values, not audible output.

## Evidence and limits

The supplied D3D executable has SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
[0048a900](../generated/0048a900.c) calls
[0048b100](../generated/0048b100.c) on a surviving positional voice and
submits an update to the device. Run
`python scripts/check-native-owned-voice.py "$POPULOUS_EXE"` in the
documented oracle environment. It supplies a playing voice, live owner,
listener and device. The device submission is intercepted. In 144 visits
the same handle reaches submission, the native pan changes with direction,
and the browser's gain curve matches at equivalent listener distances.

The browser continues using the scene viewpoint and projected horizontal
position for both initial playback and refresh. Native listener offset,
angular pan, special Shaman fallback, out-of-range retirement, priority and
hardware playback remain separate. The browser attenuates to zero at range.
This change covers ordinary owned event groups. Queued timber and ambient
voices retain separate controllers.

Run `node --test tests/owned-sound-position.test.mjs tests/owned-sound-retirement.test.mjs tests/queued-timber-sound.test.mjs`.
The position tests use real mixer and event logic with supplied device
nodes. They cover two surviving voices, owner and listener movement, map
wrap, completion, stop, disposal, slot removal, recycled IDs and unowned
playback. The timber fixture now provides the scene's empty owned-sound map.
