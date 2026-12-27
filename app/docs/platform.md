# Platform: files, sound, saves, campaign, mods

How the game gets its data, plays sound, saves, moves through the campaign and loads mods. Addresses are functions of `d3dpoptb.exe`. `state+0x..` is an offset in `game_state` (0089d178).

Marks: **[T]** tested here with the running original (its real mixer `qmixer.dll` included) or with real files. **[R]** only read in the code. **[P]** a proposal.

## The short version

1. **48.4 MB of original files are enough for all missions, menus and the star map, without sound and films.** Compressed that is 24.4 MB, and the first mission needs only about 3 MB of it. Sound adds 74.5 MB in the original's form, or about 54 MB with lossless compression.
2. **The original's own level loader stays converted C.** Compiled to WebAssembly it loads a level in 20 to 80 ms from the original files. TypeScript only hands it the files.
3. **Sound:** the rules say "play cue 45 for object 812". TypeScript does the rest with the original's numbers, which are all below.
4. **A save is 67 KB.** The state block alone is not enough: four small places outside it are needed, or the game goes on differently.
5. **Campaign:** four short rules reproduce the original in all 182 tested cases.
6. **Mods:** a folder or zip with `mod.json`, one JavaScript file and replacement files. A mod that fails is switched off; the game goes on.

## 1. Files

### What is needed

`tools/files.json` names every needed file with its hash, by pack. Sizes in bytes. "Packed" is gzip, unless noted. Brotli would save only another 3 to 5 %, and browsers have no general way to unpack it themselves.

| Pack | Files | Raw | Packed | Loaded |
| --- | ---: | ---: | ---: | --- |
| first | 2 | 46,772 | 8,307 | before all others: the loading picture. `core` has the same two |
| core | 49 | 4,862,315 | 1,500,935 | at start |
| menu | 28 | 1,394,560 | 565,125 | at start |
| star map | 75 | 7,063,894 | 2,095,371 | when the menu stands |
| levels | 169 | 5,417,237 | 374,313 | with a mission |
| models 6 | 6 | 758,498 | 127,379 | with missions 3, 5, 16, 22. The others use bank 2, which is in `core` |
| land X, 21 packs | 11 each (g: 9) | 1.0 to 1.7 M | 0.4 to 1.24 M | with a mission |
| effects | 372 | 19.4 M | 17,208,095 | behind a running mission |
| ambience | 48 | 7.3 M | 6,493,887 | behind a running mission |
| ambience g, m, u | 6, 20, 32 | 0.5, 2.1, 8.2 M | 0.5, 1.9, 7.2 M | the same, only in missions 18, 5 and 23 |
| space | 17 | 4.4 M | 3,407,356 | the same: world view and star map |
| fights | 1 | 996,428 | 943,033 | behind a running mission |
| drums 0 to 9 | 1 each | 10,500,960 | 6.7 M as FLAC | one set per mission |
| drone 1 to 5 | 1 each | 3.2 to 5.1 M | is compressed already | one per mission |
| films | 3 | 79,260,944 | 69,552,024 without the sound of other languages, in 6 files | while they play |

All 25 missions were started and their file requests recorded [T]. Mission 79 (tutorial), menus, star map, Direct3D sky and sound files come from the level headers, the menu run and file names in the code.

**First start:** our code 0.34 MB, the rules 0.4 MB (both if the host compresses them), core 1.5 MB. **Mission 1:** another 1.1 MB, then its sounds. The menus will need 0.6 MB more.

- `core`: `start.bin` (tables of the program, see below), `hspr0-0`, `hfx0-0`, `point0-0`, 12 fonts `f00t*-0`, `vstart/vfra/vele-0.ani`, `vspr-0.inf`, `vconfig0`, `mwsearch`, `skylens`, `watdisp`, `alavaa`, `anibl0-0`, `smoke.txt`, `loadlog2`, `shapes`, `lang00`, `d3d/insect.png`, `constant.dat`, `levlspc2.dat`, `objectiv.dat`, models 2. Also `pal0-0`, `pal0-c` and the level files of mission 1: the original starts mission 1 once, unseen, before its main menu, and that has effects on the next one [T].
- `land X`: `al0`, `bigf0`, `bl320`, `cliff0`, `disp0`, `fade0`, `ghost0`, `pal0` and three `d3d/dsky0-X?.png`. Bank **g** (mission 18) has no sky PNG with `b` and uses `sky0-g.dat`.
- `levels`: per mission `levl2NNN.dat`, `.hdr` and `.ver`, `cpscr` and `cpatr` of its tribes.

Bank of each mission (header byte 96):

| Bank | Missions | Bank | Missions | Bank | Missions |
| --- | --- | --- | --- | --- | --- |
| c | 1, 6, 17 | s | 2 | p | 3, 10 |
| d | 4, 19 | m | 5 | 6 | 7, 11 |
| b | 8 | 5 | 9 | h | 12 |
| 1 | 13 | a | 14 | o | 15 |
| l | 16 | g | 18 | 9 | 20 |
| t | 21 | 4 | 22 | u | 23 |
| n | 24 | i | 25 | j | tutorial |

### What is not needed

- Programs and libraries, but for the icon of `d3dpoptb.exe`, which `tools/icons.ts` turns into those of the page and the app. `goggame.dll`, icons of the shop, PDFs, demo 4 of `rddata/`, which the list of demos leaves out.
- 15 landscape banks no mission uses, all `*.tab`, `bl160`, `baclr0`, `bsclr0`, `plscv0`, `plsbackg`, `backpic`, `moonbak`, `isl_back`, `wld_back`, `globebak`, `bgghost`, `sky0-X` except g, `font*`, fonts in `f01*`, `f02*`, `edit0`.
- Menu files for other alphabets (`*ee.spr`, `*ru.spr`, `font*j.fon`) and other languages. `lang01` to `lang11` are empty here.
- `soundd2low.sdt` (low quality) and `popfight.sf2` (only for a sound card with its own memory).
- Levels 80 to 133: 16 multiplayer maps, 3.1 MB raw. Good material for later.
- Object bank files other than 2 and 6.

### Formats

There is no general compression. Every table below was read from the real files, and all sprites, animations, models and texts were decoded to the end without a bad reference [T]. Meanings of tiles, layers and tables are in `original/docs/drawing.md` and `missions.md`; they are not repeated here. All numbers are little endian.

| File | Format |
| --- | --- |
| Sprites, fonts, `*.spr` (36 files) | `PSFB`, u32 count, count x {u16 width, u16 height, u32 offset from the file start}. Per row signed bytes: 0 ends the row, -n skips n pixels, n copies the next n bytes. No data for width or height 0 |
| `vstart` 4, `vfra` 8, `vele` 10 bytes per record | 792, 3961, 16076 records. The sprite number in `vele` is a multiple of 6 |
| `objs` 54, `facs` 60, `pnts` 6, `morph` 368 bytes per record | bank 2: 158, 11435, 9980, 25. Face and point numbers count from 1 |
| `pal0`, `plspl0`, `fepal` | 256 x {r, g, b, 0} |
| `al0`, `ghost0`, `disp0`, `watdisp`, `feghost` | 65,536 bytes |
| `bigf0` 294,912; `bl320` 262,144; `cliff0` 8,192; `fade0`, `plsft0`, `fefade` 16,384 | palette bytes, no header |
| `febackg` | 640 x 480 palette bytes |
| `plstxNNN` | 512 x 512, stored as four 256 x 256 blocks |
| `lang00.dat` | UTF-16, texts end in 0, 1,318 texts. Entry 0 is `shift` |
| `plsdata.dat` | text, byte i: plain = NOT (byte XOR 1 << ((i - 3) & 7)) |
| `levl2NNN.hdr` 616, `.dat` 192,137, `cpatr` 144, `cpscr` 12,552 | see `missions.md` |
| `*.tgq` | films, see [below](#films) |

**Sound bank `.sdt`** [T]: u32 count, count x u32 offset. Sample numbers start at **1**: number n is the offset at byte 4 x n. At the offset:

| Byte | Meaning |
| --- | --- |
| 0 | u32 header size, 40 |
| 4 | u32 data size |
| 8 | 16 characters, name |
| 24 | u16 rate |
| 26 | u8 bits, always 16 |
| 27 | u8 flags: 1 stereo, 2 PCM, 4 or 0x20 MPEG layer II, 0x10 compressed (low bank only), 0x80 silence of that length, no data follows |
| 28 | unused |
| 32, 36 | i32 loop start, i32 loop end, both in **bytes of decoded sound**. 0, 0 = the whole sample |

- Looped samples play from the beginning to the loop end, then jump to the loop start [T]. Only four effects have a loop: 3 `fire` 24058 to 70386, 85 `warloop` 54922 to 315666, 393 `Shield` 15490 to 76546, 440 `tweets` 17210 to 91250. For Web Audio divide by 2 (mono, 16 bit) and by the rate.
- `soundd2.sdt`: 495 samples, 443 mono, 52 stereo, 793 seconds. All 22,050 Hz but `blastexp2` and `blastexp3` (108, 109), which have 44,100.
- `popdrumN22.sdt`: part 1 is always silence, then `a`, `b`, and `c` except in set 2. A part is 3.84 s, 7.68 s in set 2. In sets 4 and 8 the order in the file is c, b, a. Use the position, not the name.
- `popdrones22.sdt`: 5 x MPEG-2 layer II, 112 kbit/s, joint stereo, 22,050 Hz; 230, 321, 284, 307 and 361 s.

### How the level gets loaded

`start_campaign_level` 004858f0 and all it needs are in `original/raw`. Built with 35 small entries for functions called through pointers, they loaded missions 5, 12 and 20 in Node in 21, 19 and 83 ms [T]. The result was compared with the original's memory: equal but for the light value of the cells (`darkness`, a drawing matter: `update_cell_shading` was not connected), part of Blue's camera, and about 25 bytes. So the rules load their level themselves, and no second level reader is written.

Files are opened in this order: `.hdr`, `cpatr`, `cpscr` (only for new numbers), `pal0-X` (only to see whether the bank exists), `.dat`, `.ver`. The rules need these imports and nothing else for files: `open_file`, `read_file`, `close_handle`, `read_file_to_mem`, `get_file_attrs`, `get_global_file_path`, `file_name_validation`, `memcpy_1`, `_sprintf`. They must answer **at once**. So all files of a mission are in memory before the call.

**The start tables** are not in a file of the game: the rules read about 0.4 MB from the program's own data sections (costs, people, buildings, curves, buttons, texts). `tools/pack.ts` cuts them out of `d3dpoptb.exe` without any of its code and puts them into `core` as `start.bin`. Later, with clean C++, they become named arrays.

**The start of the program** is converted too: `init_all` (004a4f70) and what it calls. `game/boot.ts` and `game/README.md` describe it. State, texts and globals after it, and after loading any mission, are those of the original [T].

### Delivery

1. **The original's files are not in the repository,** because it is public. The build downloads the installer with `judge/get_game.py`.
2. **One script, `tools/pack.ts`:** checks each file against its hash in `tools/files.json`, writes the packs of the table above and `index.json` into `packs/`. It is the only importer. `pnpm run dev` runs it, and `vite build --mode game` puts packs and rules into the build. Nothing is converted. `soundd2.sdt` and `popdrones22.sdt` come apart, because hosts such as Cloudflare Pages take files up to 25 MiB: each sample is a file of its own, `sound/effects/46` or `sound/drones/1`, with its 40 bytes of header. The cue table of the program says which samples are ambience, and `files.load('sounds 5')` fetches those that mission 5 can need. FLAC would save another 40 % of effects and drums, but needs an encoder.
3. **A pack** is the files one after another, gzipped as a whole. `index.json` says for each pack its file name, with a hash of the content such as `land-c.90ffc629a557.pack` (not `.gz`: some hosts unpack that themselves), and `path: [start, length]` for each game file in it. Such a file never changes, so browsers may keep it for good. It also lists the packs of each mission, of each demo, and the sounds of each land.
4. **In the browser** `app/files/files.ts` fetches and unpacks packs and gives out views of them:

```ts
await files.load('core', 'mission 5')
files.read('data/pal0-c.dat')                              // Uint8Array, at once
```

   Everything, the C loaders included, reads through `files.read`. Paths are lower case, as in the game folder. That is also where mods replace files.
5. **Order** (`app/flow.ts`): program, `core` and `menu`, then the logo film and the title page. While the player reads the first menu the star map and mission 1 come. When the camera flies into a planet the mission there begins to load, so the flight hides most of it. Otherwise the original's loading picture shows. Sounds come behind a running mission.
   - `files.load` is for what the player waits for. `files.later` gives way to it, and to a film that still loads: such packs come in their order, four at once. If somebody then waits for one, it goes on at once (`app/files/line.ts`).
   - Each file of a pack is there as soon as it has come, not only when the pack is complete. So the first effects are heard long before the 17 MB are there.
   - **At first** `index.html` itself shows "Loading..." and a line that moves. Then comes the original's loading picture, from the small pack `first`, over the line. The original shows only black there, but it had its files on the disk. A later wait of more than 1.5 seconds gets the line too (`app/notes.ts`).
   - The logo film is left out if the line has been slower than the film needs, 480 KB in a second.
6. **Letting go** (`Files.keep`): when a mission begins, land, models and sounds of all others leave the memory. 50 to 60 MB stay. What somebody still waits for, such as the drone of the music, comes all the same and goes the next time. Whoever goes back gets them from the browser's cache.
7. **When files do not come,** the page says why. `line.ts` tries again by itself, twice as long after each time up to 3 seconds, and a pack goes on where it ended. A line that gives nothing for 12 seconds counts as broken. After 30 seconds without a line, whoever waits hears of it. After a failed change of the screen a key or a click tries again, and so does the page every 10 seconds, or when the browser says that the line is back. What nobody waits for tries on without an end. If the program itself does not come, a few lines in `index.html` load the page again. A saved game that cannot be loaded leaves on what was on: during a mission the line at the edge of the screen says so, elsewhere the page's message.
8. **Films:** cut into files of at most 16 MB and played while they load, see below.

### Films

| Film | Plays | Pictures | Seconds |
| --- | --- | ---: | ---: |
| `blogo` | at the start of the program | 188 | 7.5 |
| `p3intro1` | after "New Game", before the star map | 3,201 | 128 |
| `outro` | after winning mission 24 | 2,094 | 84 |
| `pop3mask` | after losing a campaign mission, before the star map (`unlock_next_levels`) | 300 | 12 |
| `trailer` | the row "Coming Soon", for another game | 2,425 | 97 |

`p3intro2` and `p3intro3` are for other languages.

- **File:** parts with four letters, u32 length of all, content. `pIQT` a picture, `SCDl` sound, `SCHl` head of a sound track, `SCCl` their number, `SCEl` end. All little endian.
- **Picture** (0057ce50): u16 width, u16 height, u8 quality, 3 more bytes. Then one MPEG-1 picture of whole blocks in words of 32 bits: squares of 16 x 16 with four blocks of light, one of blue and one of red. The first number of a block counts on from the last one of its kind.
- **25 pictures a second,** 320 x 352, each pixel twice as wide as high: 640 x 352 in the middle of 640 x 480, black above and below. The last 56 pictures of the outro are 640 x 352 and black. The trailer is 320 x 240, and each line shows twice.
- **Colours** are a little darker than the usual ones for such data: 2 x light - 15, with light from 0 to 127. A graphics card that painted the film itself may have shown it brighter.
- **Sound** (0057d9f0): stereo, 22,050 Hz, 4 bits per sample, 896 and 868 samples in turns. The intro has four tracks for four languages in turns behind each picture. English is the first one. The original takes one part of sound for each picture and drops the rest, so the echo behind the last picture is never heard, 2 to 4 seconds. We leave out both when we pack.
- **In step** (0057a9a0): the sound begins 0.37 s after the first picture. A picture comes 25 to 50 ms before the begin of the part of sound with the same number, depending on the timer of Windows [T]. We take 40 ms, the time of one picture. A late picture is left out.
- **Loudness:** always full. The film does not ask for the options, not even for "sound off".
- **Before and after:** the music of the menu fades away while the film begins (`stop_music`), the program stands still, any key or mouse button that goes down ends the film. Then the program goes on where it was, and music starts again if the screen has some.

**Ours** is `app/interface/film/`: `tqi.ts` and `adpcm.ts` read the parts, `worker.ts` fetches and unpacks half a second ahead, `films.ts` shows them. No converted copy, so nothing is lost and no tool is needed. The sound is the clock. Without permission to play sound, before the first click, the film runs silent. If the sound comes late, it joins in. Any problem ends it: an error, a missing file, or 10 seconds without a new picture. `createFilms(...).play('outro')` answers when it is over and never fails; the main loop must wait while `playing` is true. Films also start by themselves when the rules call `play_video`.

**Tests:** `judge/films.py` lets the original's own decoder and ours do the same pictures and parts of sound: all bytes are equal. `judge/films-clock.py` lets the original's player run by a clock and measures pictures against sound, `judge/films-page.ts` does the same with ours in Chromium.

## 2. Sound

### Who decides what

| Part | Where |
| --- | --- |
| "Play cue C for object O with flags F", "stop cue C of object O" | converted C. 88 functions in `original/raw` call `play_sound` 0048a050, 8 call `stop_object_sound` 0048a770. Both stay **imports** and become events, `app/sound/desk.ts` listens |
| Answers of selected people (`selection_voices` 00489c40) | convert to C, it is a rule with 60 lines |
| Battle noise (`update_fight_sounds` 00489e50) | import; called at the start, once per fight and at the end of each turn |
| Mood of the music (`combat_mood` 0089d167) | converted C writes it: 0 quiet, 1 Blue marches to attack, 2 fight |
| Sounds of buttons, messages, camera places | the interface, through the same function |
| Sound of weak people (below) | the picture, because the original asks it while drawing |
| Voices, distance, stereo, ambience, music, Web Audio | TypeScript |

Two rules for a game that repeats exactly:

- **The sound uses its own random numbers.** In the original it takes them from `cosmetic_random`, which some idle poses also use. The judge runs without a sound device, and `play_sound` then returns before it draws. So our C must leave `cosmetic_random` alone too.
- **Sound never writes into the state.** The original does: `object.flags4 & 0x10` means "one of its sounds is playing", and 23 rule functions ask it before they start or stop a sound. With sound on, some of them then draw fewer random numbers for idle poses. So the original plays slightly differently with and without sound. **[P]** We leave the bit 0, as the judge does. The game is then the same with sound, without sound and in the judge.

With the bit always 0, the rules ask for a lasting sound again in **every** turn. So we apply the bit where the request arrives: these cues are dropped while their object has any voice, also one of another cue: 3, 4, 6, 0x4e, 0x4f, 0x51 to 0x53, 0xa3, 0xa4, 0xa9, 0xaa, 0xad, 0xaf, 0xb5, 0xbe to 0xc0, 0xcf. The voices are then those of the original, turn for turn (`judge/sound.py`).

Stops behind the bit never come, because the rules see 0. They are the guard post, which vanishes in the same moment and so ends its loop anyway, and `init_vehicle_state`: a boat sounds in state 3 only, a balloon in state 4. The sound looks at the state itself.

`play_sound` returns the voice. Our rules always get 0, and the sound knows what they would do with it. Some let it circle (`slide_voice` 0048a810), always for the same cues: 0x71, 0x72, 0x9e, 0xb4, 0xcb to 0xce, 0xd0, 0xd1, 0xde. And `step_firewarrior_shot` takes the object off the sound of a hit (0xb2 of an object of class 8), so that it does not end with the shot.

### Playing a cue

A cue is a row of table 005acf60: first sample, number of variants, animation frame to wait for, priority, volume, bank. The sample is `first + random(count)`. Cues with sample 0 are silent. Cues marked `fight_bank` take the number from `popfightnew.sdt`.

The table also has a pitch change in percent. **It has no effect:** the number is worked out and stored, but no start function reads it, and the mixer got no pitch setting in the recorded games. Do the same.

Flags of a request:

| Bit | Meaning |
| --- | --- |
| 1 | has no place |
| 2 | loop |
| 4 | layer of the ambience |
| 0x10 | belongs to a sprite: waits, starts again with each round of the animation, ends when the sprite changes |
| 0x40 | chain: when a sample ends, another variant of the cue follows without a gap, until stopped (Swarm, Tornado, fires, vehicles). The first one fades in over 5,120 bytes = 0.116 s |
| 0x800 | also while the game is paused. It has no effect: the request passes, but a voice that starts in the pause finds no sample (0048be50). So the clicks of the encyclopaedia are silent in the pause |

In this order the request is **dropped** (0048a050) when:

1. another window is in front; or the game is paused, the star map is not open and 0x800 is missing; or sound is off;
2. the world view is open or opening, and the request has an object, or is cue 0x1c, 0x50, 0xc2 or 0xc6;
3. it has a place and is too far (below), or `((0x9000000 - d2) / 0x900) * volume` is below 0x10000;
4. the cue is one of 0x74 to 0x86 (the Shaman's words), and this object has a voice with a cue above 0x73;
5. no voice is free and it is not important enough;
6. the **same cue started less than 250 ms ago**, wherever that was.

**Start:** a new voice waits. Once per frame (`update_voices` 0048a900) waiting voices start. If the cue names an animation frame (only cues 1, 2, 3, 4, 20, 190, 191), it waits until `object.frame` is that frame. If the object is gone by then, the voice is dropped.

**10 voices.** When all are in use, every voice gets a weight, and the smallest one is replaced if it is not greater than the weight of the new one:

```
w = priority << 8
if it has a place:  w >>= (127 - near) >> 4      // near: 0 to 127, below
w = (w << 10) >> copies                          // voices now playing this cue; twice that for loops and chains (0x42)
```

Among equal ones the oldest goes. Music is not one of the ten.

**End:** `stop_object_sound(cue, object)` ends the first voice that fits; with object 0 the first one with this cue. Loops and chains whose object is gone end the same way. Such an end fades out in a straight line over 5,120 bytes: 0.116 s for a mono sample [T], so 0.058 s in stereo. A sound that is only played once goes on at its last place when its object is gone.

A voice that leaves the hearing range, or makes room for another one, stops without a fade. A single sound stops at once. A loop plays its round to the end, a chain its sample, both as loud as they were. So for a moment there can be more than ten voices.

### Loudness and direction

Checked against all 189 placed voices of 250 turns of mission 5 with random orders: every number equal [T].

```
listener = camera position + (-4096) * (sin, cos)(camera angle)   // 4096 behind the camera point
d2       = dx*dx + dy*dy, the short way around the world
silent when d2 > 0x9000000                                        // 12288 units
near     = (((0x9000000 - d2) / 0x900) * 127) >> 16               // whole numbers, 0 to 127
angle    = (calc_angle(listener.x - object.x, object.y - listener.y) - camera angle - 0x200) & 0x7ff
pan      = angle < 0x400 ? angle >> 3 : (0x7ff - angle) >> 3      // 0 left, 64 middle, 127 right
```

**The loudness is not `volume x near`.** The game gives the mixer a distance of `(127 - near) * 16`, and the mixer makes this of it [T]:

```
gain = cue.volume * sound_volume / 127 / 127  *  min(1, 20.48 / (127 - near))
```

So everything with `near` above 106 (closer than about 4,880 units) has full loudness, then it falls quickly to 0.16 at the edge and is cut there. `original/docs/interface.md` names another formula; that value is only used for sounds without a place.

- Cue 0x19 ("yes") of the own Shaman is always heard. Beyond the range `near` is 31, so the gain is 0.21.
- Sounds without a place: gain `volume * sound_volume / 127 / 127`, in the middle. The original also works out a random side for gulls and trees, but never uses it [R]. Their loudness is random: `random(volume)`; also for cue 0x54.

**Stereo** [T]. The original's mixer imitates a wide room between two speakers. As measured:

| pan | -> left | -> right |
| --- | ---: | ---: |
| 0 to 23 | 1 | filter x 1, 0.83, 0.69, 0.52, 0.29, 0.16 (steps at 3, 7, 11, 15, 20) |
| 24, 28, 32, 36 | 1, .95, .95, .9 | .1, .2, .3, .4 |
| 41, 45, 49, 53 | .9, .85, .85, .8 | .5, .55, .6, .65 |
| 58 to 65 | .7 | .7 |
| 66, 70, 75, 79 | .65, .6, .55, .5 | .8, .85, .85, .9 |
| 83, 87, 92, 96 | .4, .3, .2, .1 | .9, .95, .95, 1 |
| 100 to 127 | filter x .15, .28, .46, .62, .75, .87, 1 (steps at 104, 108, 113, 117, 121, 125) | 1 |

From 24 to 31 and from 87 to 99 the far ear also gets a little through the filter, 0.03 next to the ends and then 0.01.

The filter is a short, inverted, slightly late copy on the far side. **Stereo effects** (the wind and sea layers) ignore their side and pass four fixed filters, unless they circle. **Music** is played as it is.

In Web Audio: per placed voice a source, one gain for each side, and a third gain into one of two **shared** `ConvolverNode`s for the far side. One `ChannelSplitter` with four convolvers serves all stereo effects but the circling one. The context runs at the rate of the filters. The convolvers must not normalize them.

**Moving voices:** position and side follow every frame. Set gains with `setTargetAtTime`, about 15 ms, against clicks.

**Circling sounds** (rewards, reincarnation, convert): the source moves around the listener, 60 of 2048 steps per frame. It starts at the right or at the left, by lot, and passes the front first. The mixer gets its place in whole numbers, `cos >> 15` to the right and `sin >> 15` ahead (0047fed0), so -2 to 2 each and 14 places in a round. The gain is 1 / distance: 1 near the sides and in front, 0.35 at the least. In front the ears hear it as in the table above. Behind the listener it is muffled: both ears then get it through the filters that stereo effects pass, `AROUND` in `mixer.ts` has the measured numbers [T]. The one stereo sample among them, the mana reward (cue 0x72, sample 168), passes no filter: left stays left, right stays right, and both have the gain min(1, 1 / distance) at all 14 places [T]. At the original's 20 frames per second while a reward flies that is one round in 1.7 s. The step comes with each picture of the original, not with ours.

**While drawing** a person with `flags3 & 0x1000` (life at a quarter or less) the original loops cue 0xcf, and stops the person's sound when he is drawn without it (004673b0). So only visible people do it. `app/picture/heard.ts` reports who is in view.

**After winning** the original asks for cue 0x30 (one shout, `Attk99_a` of the fight bank, no place) in half of all pictures, by lot, as long as `session_flags` 0x2000000 is set (0041c050) [R]. The 250 ms rule spaces the shouts. The converted `cheer_for_winner` asks for it in every tick.

**Battle noise,** cue 0x6c, without place, loop: per turn go through the list of fights; from the **seventh** on add `near / 4`; the sum, at most 127, is the loudness. 0 stops it.

### Ambience

`step_ambient_sounds` 00489770, once per frame, only with high sound quality. A fast processor gets that by default, and we are one.

Counted are the land triangles in the **nearer half** of the depth range of the picture: `all`, `sea`, `low` (ground up to 0x200), `high`. Landscape 16 is mission 18, 22 is mission 5, 30 is mission 23.

| Layer | Weight | Cue | landscape 30 | landscape 16 |
| --- | --- | ---: | ---: | ---: |
| 0 land | 256 * low / all | 0x1d | 0xc7 | |
| 1 shore | low + sea - abs(sea - low) | 0x1e | 0xc8 | |
| 2 heights | 256 * high / all | 0x1f | 0xc9 | |
| 3 space | 255 in the world view and on the star map, else 0 | 0x21 | | |
| 4 sea | 256 * sea / all | 0x20 | 0xca | 0xd5 |

- The three strongest layers with a weight above 0 are started if they do not play. Loudness of each playing layer every frame: `(weight * volume >> 8) & 255`, times the sound volume.
- A layer is a chain of random variants. Each new one overlaps the old one by 30,720 bytes (0.35 s stereo, 0.70 s mono) with a straight cross fade (the number recorded, the shape read in 005770f0). At loudness 0 the chain ends.
- By lot, each frame: gull 0x50 1 in 256, when all triangles are sea and the landscape is not 30; tree sound 0x1c (landscape 22: 0xc2, 30: 0xc6) 1 in 128, when trees within hearing range are drawn; 0x54 1 in 128 in the world view and on the star map.
- Cue 0xc3 loops while somebody with a Magical Shield (`flags3 & 0x8000`) is drawn within hearing range (0046ec80).
- The original draws these lots once per picture. Here it happens once per tick of the rules, so a fast screen does not have more birds.

`app/picture/heard.ts` counts them from the cells, without the graphics card, always for the original's view of 640 x 480. The shore's weight is a number of triangles and not a share, so a wider view would change it. "Nearer half": the original's buckets of depth, and only those before the middle of the first and the last one, less one.

### Music

- **Start** (0048b500): when a mission begins, when the menu opens, when the world view closes at once. In a mission drone 2 to 5 and one of ten drum sets, by lot. In the menu always drone 1, without drums. The star map has none.
- Drone and drums play **at the same time** from the first moment and are added. The drone loops and fades in over 153,600 bytes: 1.74 s in stereo (measured as 3.5 s with a mono sample).
- Drum parts follow each other without a gap. At each change (0048c230), by `combat_mood`:

```
after a fight part:   part 2 once, then part 1 once
mood 0:               part 1 (silence)
mood 1:               part 2
mood 2:               part 3; every fourth time part 4, if the set has four
```

- **Stop:** straight fade over the same 1.74 s. Every screen stops the music when it ends (00457a60, 004a4960), and that of the next one begins when the fade is over. `start_single_level` still asks for music while the menu ends: nothing starts then. Restart Level lets the music go on. Opening the world view with the animation pauses the music and lets it go on afterwards. **Pausing the game does not stop the music,** only the effects.
- Loudness `music_volume / 127`. Defaults: sound 127, music 55. All settings are globals that the options of the original change: `sound_on`, `sound_volume`, `music_mode` (0 off), `music_volume`, and bit 0x4000000 of `level_flags` for the sound quality: without it no layers of the ambience and no fades.
- **Browsers cannot decode the drones** (Chrome refuses layer II [T]). `app/sound/layer2.ts` does it, 200 lines. Its window is the one of the original's own decoder, in the tables of the program (`mpeg_window`). It differs from FFmpeg by at most 0.00004 [T]. The drone is decoded about two seconds ahead, one frame of 52 ms per picture, into three buffers that go round.
- **Where music plays:** in missions and in the menus. The star map has only its ambience (wind of space and single sounds), the title page the music of the menus, the statistics that of their mission, the credits nothing.
- There is **no speech** apart from short calls of the people and the Shaman, which are ordinary cues. Texts are never read aloud. The intro film has its own sound.
- Echo in Volcano, Earthquake and the world view went only to sound cards with EAX. It is a possible modern option, off by default.

### Web Audio

- **Two `AudioContext`s,** effects and music, both with 22,050 samples per second. All sounds but two have that rate, the filters of the room were measured at it, and pieces of music meet without a seam. Pausing one of the two is all the original's pause asks for: every voice and fade stands still, and the music goes on.
- **Sound is on by default.** Browsers play nothing before the first click or key and write a warning for each try, so everything is made with the first `pointerup`, `mousedown` or `keydown` (`first.ts`). Later ones wake a sound that the system has suspended. No "click to turn on sound" text.
- On `visibilitychange` suspend the context. The original also stands still when another window is in front.
- Free a voice when `stop` is called, not when the browser reports the end.
- **Loading:** `tools/pack.ts` makes a file of each sample and packs them by use: effects, fights, ambience, the world view, the ambience of three landscapes, and each drone and each set of drums. `load('sounds 5')` brings what mission 5 can play. Nobody waits for it: a sound that is not there yet is left out. A sample is decoded when it is first heard, and kept as long as its file stays the same.
- **A mod** hooks or replaces a cue by its number: `sound.cues.hook('45', { after: call => ... })`. The answer is the number of a sample, a file `sound/effects/N` with the original's header of 40 bytes. The mod can bring such a file with a new number.

| File in `app/sound/` | Holds |
| --- | --- |
| `voices.ts` | the rules of the voices |
| `desk.ts` | the events, the ambience, weak people |
| `music.ts` | which drone and which drums |
| `mixer.ts`, `room.ts` | voices in Web Audio, the filters |
| `band.ts`, `layer2.ts` | music in Web Audio, the decoder |
| `sound.ts`, `first.ts` | puts all together; waits for the first click |
| `cues.ts`, `samples.ts` | what a cue plays, the original's files |

**Tests:** `judge/sound.py` plays the same game in the original and in ours, by a random player's keys and clicks, and compares all voices after every picture: cue, object, sample, loudness, side, distance, the place of a circling voice, start and end, and the parts of the music.

## 3. Saves

### What the state block lacks

Test [T]: the original played missions 1, 5 and 14 for 200 to 300 turns with random orders and was then put back in different ways. The next 40 to 60 turns were compared byte by byte, in mission 5 with everything put back also 100.

| Put back | Result |
| --- | --- |
| whole memory of the program, but not its heap | the same |
| only `game_state` (0xd1964 bytes) | mission 5 stops: no turn is played |
| `game_state` and the four places below | the same |

| Place | Bytes | What |
| --- | ---: | --- |
| 0089031c to 0089038f | 116 | heads of the object lists. The original rebuilds them after loading, in another order |
| 00897981 | 4 | frame counter |
| 008979d3 | 6,024 | `tribe_commands`: orders that wait for the next turn |
| 0089bc72 | 4 | `cosmetic_random`, used by idle poses |

About 25 more places outside the state change during a game, 8 to 12 KB in all: path finding work space, marked cells, open messages, counters of the interface. In these three runs none of them was needed. In 300 turns with keys and views some are: the bounds of the land in view, for example, decide which objects get the mark of a drawn one.

### Our save

The rules save and load with the original's converted functions: `save_game`, `load_game`, and the rows of menus 3 and 14. They write and read the original's two files, `savgamNN.hdr` and `savgamNN.lMM`, in a folder that lies in memory (`app/saves/saves.ts`). `judge/saves.py` compares both files and the memory with the original, before, after saving and after loading.

**The original does not go on exactly where it was.** It leaves out or makes anew:

| What | The original | Here |
| --- | --- | --- |
| Order of the object lists | by number, highest first. So the random numbers of the rules differ soon | as it was |
| Mana | paid a second time if the saved turn divides by 4 | as it was |
| Messages, message box | gone | as they were |
| Orders that wait for the next turn, searches for paths, marked cells | gone or left from the game before | as they were |
| Info panels, building or spell in hand, chosen people | gone, or left from the game before | as they were |
| Rewards on their way to the control panel | stop | go on |
| Camera, camera places | saved | saved |
| View, world view | saved, and flies there | as it was |
| Pause, menu | as it is when loading | a pause of the player stays, the menu closes |
| Encyclopaedia, and the tool and spell in hand before it opened | open or closed as it is when loading | as they were, on the same page |
| Gifts from the campaign in the header of the mission | gone, so Restart Level takes them away | as they were |
| Options, sound, the pages behind Back in the encyclopaedia, note at the edge of the screen | as they are when loading | the same |

So after the state and the record come about 100 KB of other places, listed in `REST` of `game/save.ts`. Loading runs the original's `load_game` first, which fetches the files of the mission, and then puts these places back. The addresses in a save stay right: the browser keeps those of the original. Addresses of loaded files are not in a save, because they change from page to page. `judge/saves.ts` plays all missions in both ways, and finds every global that is missing.

- One save is one gzip file of 53 to 135 KB: a line of JSON (version, date, clock, list of parts), then the parts. The list of parts must be exactly ours, and gzip has a checksum. So a damaged save, one of another version, or a strange file is refused before anything is changed. A damaged one counts as an empty place; F8 then says "Quick Load: Failed" as in the original. Only the save made when the page is hidden is first kept unpacked, without a checksum, because the page may close at any moment. If it stays, the packed one takes its place.
- If the files of the saved mission cannot be fetched, the game that runs goes on, and the note is "Quick Load: Failed" too.
- They are kept in IndexedDB, base `stonehead`, one record for each place. If the browser keeps nothing, saves last as long as the page, and the note says "Quick Save: Failed". If the browser has closed the base, for example while the device slept, it is opened again.
- Places as in the original: 1 to 8 for saving, 9 the quick save (F9, F8, Save in a message box). **Places 10 and 11 are automatic saves:** every three minutes while the page is seen, when it is hidden or closed, and on the star map after a mission. The game does not notice them. The original wrote automatic saves to 9 and 10 every 64 turns, which the campaign switches off.
- An automatic save takes the place of the one that the game goes on from: every mission won there is won in this game too. If there is none, it takes an empty place or one without won missions. So a new campaign or a single mission does not cost another campaign. If that does not help either, it takes three more places, as if it were another tab. Only when all 8 automatic places hold campaigns with won missions, the one with the fewest goes, if this game has more. If there is no place at all, the player hears of it.
- **Several tabs** share the saves (`app/saves/store.ts`):
  - Each has a number, and three places for itself: 9 to 11, 12 to 14, 15 to 17, 18 to 20. A lock of the browser (`navigator.locks`) holds the number until the page closes, also while it sleeps. So no tab writes over a quick save or an automatic save of another one. A fifth tab cannot save by itself, and says so.
  - F8 brings back the quick save that this tab has made, or else the newest.
  - The player's places 1 to 8 belong to all. Every write looks in the same transaction whether the place still holds what this tab knows. If not, that stays, and the save goes to an empty place. Deleting does the same.
  - After each change a tab tells the others (`BroadcastChannel`), and they read again. So do pages that become visible. A list of saved games that is open shows it at once, unless a name is being typed.
  - Without locks, that is without https, a tab that finds something of another one in its places leaves them and takes others.
  - **A newer version** that an older page would not understand raises `FORM` in `store.ts`. Pages that are still open then save once more, let go of the base, and ask to be loaded again. Older ones cannot open it any more.
- The box of the original's list has room for its 9 places. If there are automatic saves or those of other tabs, empty places are left out, so all can be seen; with more than 9 saves the list scrolls. An automatic save is called "Auto Quick Save" (text 264), with the number of the mission where the game goes on and the time when it was made, also the day if that is not today. So have the quick saves of other tabs.
- The original's list shows only names. We know the date too, for the list with `?saves`.
- The original also collects the states of the current campaign as place 0, `savgam00.l00` to `.l29` and `.l99`, and a new campaign deletes them. Nothing ever reads them, so they are there only while the rules save or load. On the star map after a mission the level index is 99. The original writes that state only to place 0, so a save from there has just the record, and the map then proposes the first mission that is not won. Ours has the state too. The record of place 0 is written at each start of a mission, and nothing reads that either.
- Safari deletes the storage of a page not visited for seven days, unless it was added to the home screen. With the first save of the player the page asks for `navigator.storage.persist()`. `?saves` and `?missions` in the address show all saves, with buttons to keep them as files and to open such files.
- The Save button of a message box writes a file in the original that it never reads, `write_gam0_dat_ver`. Here it is a quick save. The tutorial cannot be saved, as in the original.
- Settings go into `localStorage` as one JSON object, see `settings.md`.

### When something breaks

| What | Then |
| --- | --- |
| An error in one part of the picture, the interface or the sound | the others go on. The console gets the first 10 errors of each part, so one that comes in every picture does not fill it (`app/careful.ts`) |
| The graphics card is lost | the game stands still, because nobody sees it. The picture tries to get the card back, after 1, 2, 4 seconds and so on up to 30; a key tries at once. After 2 seconds the game is saved, and the player hears why it waits |
| 60 pictures one after the other cannot be drawn | the same as a lost card |
| An error of the rules | what stands in memory may be broken, so it is not saved and does not go on. The window for a report opens. From there the player goes on with what this page has saved or loaded last, or to the menu |
| The rules cannot start a mission, or the card stays away for 30 seconds | the same window, with a button that tries it again |
| The start of the page | a button loads it again, and one saves a report with the error. Without a line a key does it |
| The browser is too old | `index.html` says so before anything else, in a script that every browser can read. It looks for the newest things that the game needs. Whoever needs a newer one adds it there |
| The page of the settings does not come, for example in a tab from before a new version | the player hears that loading the page again may help, and is back in the menu |

**Tests:** `node judge/tabs.ts` plays in several pages with one storage. `node judge/line.ts` has a slow line, one that breaks and comes back, and one that breaks before the program is there. `node judge/lost.ts` takes the card away.

### Reports of players

Every mission is recorded while it is played, and a row of the menu over a game, a button on the page Game of the settings or an error opens a window that makes a file of it. The player sends it by Discord. `game/README.md` says what we do with it.

| File | Holds |
| --- | --- |
| `app/developer/record.ts`, `recording.ts` | the recorder, and the form of a recording |
| `app/developer/report.ts` | when the window opens, and what is in the file |
| `app/developer/zip.ts`, `console.ts` | the zip file, the last lines of the console |
| `app/windows/report/`, `app/developer/plain.ts` | the window, and one with nothing but the browser if React does not come within 5 seconds or breaks |
| `game/copy.ts` | a copy of the mission in memory |

**In the zip:** `report.json` (kind, whether it can be seen, words, time, version, mission, turn, tick, settings that are not the standard, computer and browser, last lines of the console, the error), `recording.gz`, `picture.png`, `save.gz`. The save has no name, and addresses are cut out of the lines of the console.

- **The recording** begins with each mission, save and Restart Level, also in the campaign and the tutorial, but not in the Rolling Demo, recorded games and the speed test. It begins with a copy of the memory (974 KB, the parts of a save), so it does not matter what was before. Then comes what reaches the rules, tick by tick, and a checksum every 120 turns.
- **What it costs.** A copy of the memory after each turn takes 0.03 ms and a checksum 0.5 ms. All of it together is 0.03 to 0.07 ms per tick, 2 to 3 ms in a second. 400 moments at a time are packed, every ten seconds while the pointer moves. An hour takes 0.6 MB if the pointer rests and 2.3 MB if it moves in every tick. Nothing is written to the disk.
- **After two hours** a new recording begins, and the one before it stays until the next one is as long. So a report has the last two to four hours, in two files.
- **What changes the rules** besides the player stands in the recording as `changed`: settings with `rules: true`, and the cheats of the original.
- **The picture** is made before the menu opens, because the menu hides the control panel: the last one is drawn once more and kept until the menu closes. If the PNG is larger than 7 MB it is halved, because Discord takes 10 MB.
- **After an error** the recording ends with the tick that has failed. The memory goes back to the last whole turn, and picture and save are made of that. The ways on are the last save of this page and the menu.
- Our menu row, the window and what is typed there never reach the rules.

**Test:** `node judge/report.ts` plays, reports, takes the file and plays it again in Node, in the page, after loading a save, after two kinds of errors, and without React.

### Campaign record, 0x1398 bytes at 0089a3a9

| Offset | Content |
| --- | --- |
| 0x00 | Blue's spells and buildings, 56 bytes. New: spells 0x4 (Blast), buildings 0x12. Written, but never used, because the level header replaces them |
| 0x38 | name of the save |
| 0x58 + 164 x (mission - 1) | record of a mission, room for 30 |
| 0x1390 | flags: 0x100 single mission, 0x2000000 saved on the star map |
| 0x1394 / 0x1395 / 0x1396 | slot / version 0x6b / mission - 1 |

Record of a mission: +0 people killed by each tribe (8 bytes), **+8 flags**, +0xc the 48 attributes of three computer tribes, +0xa0 alliances. Flags: 1 won, 4 open, 0x200 << n bonus n reached. A mission can be chosen on the star map when 1 or 4 is set. The missing ones are not shown.

Only the flags matter for the progress. The converted C fills the record when a mission is won (`store_level_in_campaign`). The automatic save on the star map keeps it at once.

## 4. Campaign

### New campaign (004c3340)

Intro film - empty record, mission 1 open - star map. On the first "New game" the menu asks about the tutorial.

### Starting a mission

`start_campaign_level(mission)` (004858f0), all converted C:

1. forget win and loss, write mission - 1 into the record, load the header;
2. **the two gifts** [T]:

| Won | Gets | In missions |
| --- | --- | --- |
| 20 (Vault with the Angel) | Angel of Death, spell bit 0x2000 | 18, 19, 21 |
| 21 (Vault with the Volcano) | Volcano, bit 0x10000 | 16, 17, 20 |

3. load and set up the level. Spells of type 0 and 2 are taken away; **nothing else is carried over** from earlier missions.

The original loads the gift for every start of the mission from the star map. Restarting from the pause menu does not read the header again, so the gift stays [R]. The gift is only a known spell; it charges like any other.

This path, not the single mission start of the judge (00410d00), is what the game uses.

### Winning and losing

- `process_outcome` 00418e30 decides every 16 turns (rules in `missions.md`). It sets `session_flags` 0089c661: 0x2000000 won, 0x4000000 lost. **Event for the interface:** `outcome {won | lost, tribe}` when one of the bits appears.
- The game goes on running behind the result: camera flight, blinking line, then `Space` for the statistics and `Space` again for the star map.
- Leaving a mission through the menu counts as lost. Nothing is taken away, the mission stays open.
- Won missions can be played again. Winning them again changes nothing and points to the next open one.

### What opens next (`unlock_next_levels` 00412960)

The C in `original/raw/frontend` decides. These rules give the original's answer in all 182 cases of 60 random campaigns, won in any possible order and with repeats [T]. `game/campaign.json` holds the cases, and `node judge/campaign.ts` plays the whole way in the page, from New Game to the credits:

```
after winning n:
  1..15   select and open the first unwon one of n+1..16. If that is 16, open 16, 17, 18 and 19.
          If all are won, go on as for 16
  16..19  select the first unwon one of 16..19. If all are won, go on as for 20
  20..21  select the first unwon one, if its two moons are won (20: 16 and 17; 21: 18 and 19).
          Else go on as for 16. If both are won, go on as for 22
  22..24  select and open the first unwon one of n..25, or 25
always:   16 and 17 won open 20; 18 and 19 won open 21
24        play the outro film first
25        go to the credits instead
after a mission that was not won: select the first unwon mission of 1..25
```


### State of the star map

Only this: the campaign record, the selected body (`star_map_body` for the camera, `star_map_next` for the proposal) and "coming from the menu" or "coming from a mission". Bodies start at the angles in `plsdata.dat` each time. Left and right arrow go through the available missions **by number** and wrap around. The game is saved from the star map with flag 0x2000000 and comes back there.

Screens as one small table in TypeScript: `menu -> star map -> mission -> result -> star map ... -> credits -> menu`, in the numbers of the original (7, 10, 2, 12), because mods and the documents name them.

## 5. Mods

**[P]** The connection is there: hooks, events and `Places` in `game/`, and the type `Api` in `app/parts.ts`, whose names count more than the examples here. Not built yet is what this chapter describes: find, check, load, switch off.

### A mod

A folder, a zip file or a web address with:

```
mod.json
main.js        one JavaScript module, optional
files/         replaces or adds game files, same paths as in the game folder, optional
```

```json
{
  "id": "faster-boats",
  "name": "Faster boats",
  "version": "1.2.0",
  "game": "1",
  "needs": { "ship-tools": ">=2.0" },
  "after": ["big-maps"],
  "main": "main.js"
}
```

Only `id`, `name`, `version` and `game` are required. `game` is the main version of our connection; it changes only when mods break.

```js
export default function (api) {
  api.hook('step_moving_boat', {
    after({ boat }) { boat.speed *= 2 }
  })
  api.on('sound', e => { if (e.cue === 0x19) e.volume = 0 })
  api.file('sound/effects/46', chop)
}
```

- The function gets everything through `api`; nothing is global. What it adds, `api` remembers under the mod's id, so that all of it can be removed again.
- **One file.** A browser cannot load files next to a module that came from a zip. Authors with more files bundle them; we give an example project.
- `files/` alone makes a sound or graphics mod without any code. `files.read` asks the mods first, the last one wins. A new level is just `files/levels/levl2200.dat` and its companions.
- Our own interface registers with the same `api`, under the id `game`.

### Order

Mods sorted by id, then moved so that `needs` and `after` come earlier. Always the same order for the same mods. A missing need, a wrong version or a circle: the mod is not started, the list says why, the others are. Hooks on one function run in this order; `priority` (default 0, higher first) decides where that is not enough. Two mods that use `instead` on the same function: the later one wins and can call the earlier one, as in HarmonyX. The list shows a note.

### Does a hook still fit?

Function names stay when C becomes C++, addresses do not matter. So a hook is checked by **name and shape**: the build writes `functions.json` from `names.json` with name, parameters and result of each function. Our mod tool stores the shapes a mod uses in its `mod.json` (`"hooks": {"step_moving_boat": "vehicle*->void"}`).

- Shape equal: fine. Other shape or unknown name: this hook is not set, the list names it, the rest of the mod runs.
- Without `hooks` in the file only the name is checked.
- A renamed function keeps its old name as a second one in `names.json`. The `hint` field is already there for it.

Record fields work the same way: mods write `boat.speed`, never an offset.

### Errors

| What | What happens |
| --- | --- |
| Error while starting | everything the mod registered is removed, "Mod X could not start" |
| Error in a hook or event | caught. That hook is off from then on, the original function runs. After the third one the whole mod is off. One message on screen, details in the console with the mod's name |
| The rules themselves crash (WebAssembly trap) | the turn cannot be repaired. Load the last automatic copy, kept in memory every 60 seconds, and offer to go on without mods |
| Endless loop | a page cannot stop its own script. A mark is set before mods start and removed when the first turn has been played. If the mark is still there at the next start, the game starts **without mods** and says so. Shift while loading does the same |

A failed hook may have changed half of something. That cannot be undone; so it is switched off at the first error, not tried again.

### Switching on and off

A list in the developer menu at first: name, version, on or off, reason if it did not start, "add folder / zip / address", "remove". Changes take effect after a restart of the page, which is quick because all files are stored. Hot replacement only for developers: with `pnpm dev`, mods in the folder `mods/` are read from disk, and a change restarts the page into the last automatic save.

- **Local folder:** `showDirectoryPicker` in Chrome and Edge, which also remembers the folder. Elsewhere `<input type=file webkitdirectory>`, zip or drag and drop, copied into IndexedDB. Reading a zip needs about 60 lines and `DecompressionStream('deflate-raw')`, no library.
- **Address:** `https://.../mod.json`, the other files next to it, or a zip. The server must allow it (CORS); GitHub Pages does. Load the text and make the module from it, so a wrong file type does not matter. Ask the player before the first load, keep the copy, and check for a new version only when he asks.
- **Safety, said plainly:** a mod is a program with the same rights as our page. It can read and delete saves and use the network. The page has no accounts and no passwords; keep it that way, and keep the game on an address of its own. Ask "Do you trust the author?" when a mod with code is added. There is no real sandbox at the speed that hooks need.
- **Saves** list the mods. When one is missing or older, say so and let the player decide. `api.save` keeps up to 1 MB of a mod's own data in the save.
- The **judge** always runs without mods.

Not now: automatic updates, a mod store, settings pages for mods, code for several versions of the game in one file. BepInEx and Fabric need patches of machine code, their own class loaders and mappings. We need none of that, because every function already has a slot and a name.

**Size:** about 350 lines, 60 of them for zip. **Tests:** order and versions; a mod that throws in start, in a hook and in an event; a mod for a function that does not exist; removing a mod leaves no hook behind. One example mod in the repository uses a hook, an event, a sound and a panel.

## Not checked

- Safari and Firefox, anything on a tablet. Only Chrome was asked which sound formats it reads.
- Mixer behaviour with many voices at once: where the sum of ten loud voices is cut off.
- Boats, balloons, burning buildings, Swamp and Volcano as lasting sounds: read, not seen in the runs.
