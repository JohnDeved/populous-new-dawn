"""Lets the original draw a picture of any situation, and lists what it drew.

    python tests/original/picture.py .tools/game --out help.png --do "mission 1; intro; key f1; frames 3"
    python tests/original/picture.py .tools/game --all pictures
    python tests/original/picture.py .tools/game --all pictures --only box 'menu*'

`--all` takes the pictures listed in scenes.txt.

The program runs its own main loop in the emulator, with a pretend graphics card
(display.py), keyboard and mouse. Every step is a method of `Picture`:

    menu [N]              main menu, or menu page N
    mission N             start a mission, 79 is the tutorial. `intro` skips its tour and first boxes
    campaign N            start it as the star map does, in a new campaign
    size W H              picture size, before `mission`: 640 480 to 1600 1200
    frames N, turns N     let time pass: pictures of 25 ms, or game turns
    until NAME VALUE      let time pass until a value of the game is reached
    point X Y, pointer 0  move the mouse pointer, or hide it
    click X Y [right]     also `press NAME`, `release NAME`, `key NAME`, `key shift+1`
    look X Y [ANGLE]      place the camera. `key =` and `key -` change the view
    detail 16             coarse land, as on a slow computer
    goto KIND MODEL [N] [ANGLE] [TRIBE]   place the camera at a thing
    panel KIND MODEL [N] [TRIBE]          open its info panel
    cast SPELL [R A]      cast a spell at the middle of the picture, or R cells right and A away
    wait KIND MODEL       play until there is such a thing, for example an effect
    built MODEL STAGE     play until an own building is at this stage: 0 to 3, 4 is finished
    order KIND A B        give an order, as in tests/original/original.py
    create KIND MODEL [R A] [TRIBE] [COUNT]   put people or things there
    set NAME VALUE        change a value, such as game_state.tribes[0].mana
    bits NAME VALUE       switch bits on, such as level_flags 0x40000
    call NAME ...         call a function of the game

Next to the picture comes a .json with one line per thing drawn, in the order of
drawing, later ones on top:

    sprite     picture number of a sprite file with place and size
    text       a line of text with its font file
    window     nine pictures: corners stay, sides and middle repeat (`draw_window_frame`)
    area, outline   a rectangle in one colour
    triangles  models, land, sky. In the world only how many there are
    planet     a body of the star map

`by` is the function that wanted it. `layer` is missing for the interface, else it
is the world or the small map. Missing too: colour white, opacity 1, blend off.
`repeat` says how often a picture fits, `shape_only` that only its outline counts,
`clip` the left, top, right and bottom end of what may be seen, `palette` a colour
number, blend `shade` darkens what is below, `mix` is the glass of the menus. `turn` is
the angle of a turned picture, 2048 for all around. A triangle of a model over the
interface has its `tile` and `glow`, the light that is added to it.

A running mission also gives a .world.png: the same picture without the interface.

Behind them goes a .memory: what the game's memory held when this drawing began. Our own
drawing starts from it (tests/original/lists.ts), so a difference is never the game's. It is packed
with gzip: a line of JSON with the parts [address, length], then their contents.
"""
import argparse
import bisect
import gzip
import json
import math
import os
import re
import struct
from fnmatch import fnmatch
from functools import cache
from pathlib import Path

import numpy as np
from PIL import Image
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EDI, UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_FPCW

import host
from display import VERTEX, Display
from host import STACK, STACK_SIZE, WINDOWS, Original
from names import FUNCTION, FUNCTIONS, NAMES, address, offset, size

host.HEAP = 0x05000000  # low, because WebAssembly memory starts at 0

STARTS = sorted(FUNCTIONS)
# The main loop, from its first line to the wait for the next frame.
STARTUP, LOOP_READY, FRAME, FRAME_DRAWN, FRAME_END = 0x4A4450, 0x4A458C, 0x4A4594, 0x4A4792, 0x4A47CC
FRAME_DEADLINES = 0x98E7CC, 0x98E7E0
ABSENT = (
    0x4A3AC0,  # is the game running already?
    0x48B950,  # sound device
    0x413DB0, 0x413F90, 0x458B00,  # network lobby and services
    0x523170,  # opening movies
    0x526D20, 0x526D70,  # threads that read keyboard and mouse
)
DRAW = 0x522570  # draws one picture of a running mission
PROGRAM_DATA, PAGE = (0x580000, 0xD0D000), 0x1000
EVENTS, POINTER = 0xD05940, 0xD0597C  # what those threads fill
INFO_PANEL_DRAWN = 0x504BB6  # behind the call in draw_open_info_panel
# In draw_loading_picture: it knows the place of the logo and paints it without a drawing function, and it returns
LOADING_LOGO, LOADING_SHOWN = 0x522EBF, 0x52316A
SOFTWARE_DRAWING = 0x5DA078  # drawing into memory instead of Direct3D
SHIFTS = address('vertex_shift_x'), address('vertex_shift_y')
TURN = address('game_state') + offset('game_state', 'turn')
OBJECT_CLASSES = 'none person building creature vehicle scenery special effect shot plan helper spell debris'.split()
# Everything that is not the world: panel, messages, tooltips, pointer, info panels, encyclopaedia, menu.
INTERFACE = '''step_reward_flights draw_message_tabs draw_hud draw_tooltip draw_pointer_cursor draw_status_text
    draw_statistics render_some_text_5 render_some_text_4 mld_turn draw_countdown render_resync_text
    some_text_rendering_2 render_per_tribe_text draw_info_panel'''.split()
ENCYCLOPAEDIA, GAME_MENU = 0x45E730, 0x4581C0
FINE_LAND = 0x80000000  # bit of level_flags_2, the option "Landscape Detail"
LAND = 'draw_land', 'draw_sky'  # not needed to play turns
KEYS = {name: code for code, name in enumerate(
    'none esc 1 2 3 4 5 6 7 8 9 0 - = backspace tab q w e r t y u i o p [ ] enter ctrl a s d f g h j k l ; \' ` '
    'shift \\ z x c v b n m , . / rshift pad* alt space caps f1 f2 f3 f4 f5 f6 f7 f8 f9 f10'.split())}
KEYS |= dict(f11=0x57, f12=0x58, home=0xC7, up=0xC8, pageup=0xC9, left=0xCB, right=0xCD, end=0xCF, down=0xD0,
             pagedown=0xD1, insert=0xD2, delete=0xD3, mouse_left=0xF0, mouse_right=0xF1, mouse_middle=0xF2)


class Picture:
    def __init__(self, game, width=640, height=480, full_colour=True):
        self.o = o = Original(game)
        self.resolution, self.turning = (width, height), False
        self.display = Display(o)
        self.list = DrawList(o, self.display)
        o.cpu.reg_write(UC_X86_REG_FPCW, 0x27F)  # as Windows starts every program
        o.call(o.entry, until=STARTUP)
        for function in (*ABSENT, FUNCTION['init_network_settings'], FUNCTION['shutdown_network']):
            o.skip(function)
        o.skip(0x56D200, pop=4)  # music
        self.answer(0x5224F0, 300000, pop=4)  # measures the processor: a fast one
        self.answer(FUNCTION['play_video'], 0)
        for name in LAND:
            self.answer(FUNCTION[name], 0, when=lambda: self.turning)
        if full_colour:
            self._full_colour()
        o.write(EVENTS + 4, struct.pack('<6I', o.allocate(1280), 128, 0, 0, 0, 1))
        o.find_file = cache(o.find_file)
        # The program's C library opens a file only if Windows calls it a file on disk.
        WINDOWS['GetFileType'] = 1, lambda o, handle: handle in o.files
        o.run(STARTUP, LOOP_READY)
        o.run(LOOP_READY, FRAME)
        self.loop = o.cpu.context_save()

    def _full_colour(self):
        """Let the game's colour tables for 16-bit textures hold palette numbers (see display.py)."""
        def at_entry(cpu, *_): self.table = cpu.reg_read(UC_X86_REG_ECX)

        def simple_table(cpu, *_):
            palette, = struct.unpack('<I', self.o.read(cpu.reg_read(UC_X86_REG_ESP) + 4, 4))
            self.display.number_colours(self.o.read(palette, 1024), self.table)

        def sprite_tables(cpu, *_):
            palette, mixed = struct.unpack('<2I', self.o.read(cpu.reg_read(UC_X86_REG_ESP) + 4, 8))
            tables = struct.unpack('<3I', self.o.read(cpu.reg_read(UC_X86_REG_EAX), 12))
            mixed = [self.o.u8(mixed + 256 * (i | 15)) for i in range(256)]
            self.display.number_colours(self.o.read(palette, 1024), *tables, mixed=mixed)
        def sky(cpu, *_):
            source, rounded = struct.unpack('<2I', self.o.read(cpu.reg_read(UC_X86_REG_ESP) + 4, 8))
            if self.o.u32(source + 32) >= 24:
                self.display.keep_colours(source, rounded)

        def row(cpu, at, *_):
            """A row of the water or of a model's tile. Bytes with opacity get their colour from a table."""
            stack = cpu.reg_read(UC_X86_REG_ESP)
            back, source, out, layout, palette, count, *more = struct.unpack('<8I', self.o.read(stack, 32))
            data = np.frombuffer(self.o.read(source, count), np.uint8).astype(np.uint16)
            opacity, empty = np.where(data == more[0], 0, 15), True
            palette = self.o.read(palette, 1024)
            if at == FUNCTION['convert_al_texture_row']:
                opacity, data = data & 15, [self.o.u8(more[0] + 256 * (int(v) | 15)) if v & 15 else 0 for v in data]
                empty = max(palette[:3]) < 16  # else the clear parts have the colour 0 of the palette
            kind = '4444' if self.o.u32(layout + 0x18) else '565'
            self.display.write_numbers(out, kind, data, opacity, palette, empty)
            cpu.reg_write(UC_X86_REG_ESP, stack + 4)
            cpu.reg_write(UC_X86_REG_EIP, back)
        for at, hook in ((FUNCTION['copy_palette_2'], at_entry), (0x42FE6C, simple_table), (0x476906, sprite_tables),
                         (0x4306C4, sky), (FUNCTION['convert_texture_row'], row),
                         (FUNCTION['convert_al_texture_row'], row)):
            self.o.cpu.hook_add(UC_HOOK_CODE, hook, begin=at, end=at)

    def answer(self, function, value, pop=0, when=lambda: True):
        """Let a function return a value at once."""
        def hook(cpu, *_):
            if when():
                stack = cpu.reg_read(UC_X86_REG_ESP)
                cpu.reg_write(UC_X86_REG_EAX, value)
                cpu.reg_write(UC_X86_REG_ESP, stack + 4 + pop)
                cpu.reg_write(UC_X86_REG_EIP, self.o.u32(stack))
        self.o.cpu.hook_add(UC_HOOK_CODE, hook, begin=function, end=function)

    def do(self, steps):
        """Carry out steps such as 'mission 1; turns 40; key f1'. Each word is a method below."""
        for step in filter(None, map(str.strip, steps.split(';'))):
            word, *values = step.split()
            getattr(self, word)(*map(number_or_text, values))

    # Time --------------------------------------------------------------------
    def frame(self, milliseconds=25):
        """One pass of the program's own main loop."""
        o = self.o
        o.cpu.context_restore(self.loop)
        o.run(FRAME, FRAME_DRAWN)
        o.milliseconds = max(o.milliseconds + milliseconds, *map(o.u32, FRAME_DEADLINES))
        o.run(FRAME_DRAWN, FRAME_END)

    def frames(self, count=1):
        for _ in range(count):
            self.frame()

    def until(self, name, value, limit=2000):
        """Go on until a value of the game is reached."""
        at, kind = locate(name)
        for _ in range(limit):
            if int.from_bytes(self.o.read(at, size(kind)), 'little') == value:
                return
            self.frame()
        raise SystemExit(f'{name} never became {value}')

    def turns(self, count):
        """Play turns without drawing the land."""
        self.turning, last, frames = True, self.turn + count, 0
        while self.turn < last:
            self.frame(84)
            if (frames := frames + 1) > 3 * count + 60:
                raise SystemExit(f'the game stands still in turn {self.turn}, perhaps for a message box')
        self.turning = False

    @property
    def turn(self): return self.o.u32(TURN)

    # What the player does ----------------------------------------------------
    def event(self, key, down):
        o = self.o
        buffer, room, _, at, count = struct.unpack('<5I', o.read(EVENTS + 4, 20))
        x, y = struct.unpack('<2I', o.read(POINTER, 8))
        o.write(buffer + 10 * at, struct.pack('<BBBBHHH', 2 if key >= 0xF0 else 1, 0, key, down, x, y, 0))
        o.write(EVENTS + 16, struct.pack('<2I', (at + 1) % room, count + 1))

    def press(self, name): self.event(KEYS[str(name)], 1)
    def release(self, name): self.event(KEYS[str(name)], 0)

    def key(self, name, frames=1):
        """Press and release a key, or several held together, such as shift+1."""
        names = str(name).split('+')
        for one in names:
            self.press(one)
        self.frames(frames)
        for one in reversed(names):
            self.release(one)
        self.frames(1)

    def point(self, x, y): self.o.write(POINTER, struct.pack('<2I', x, y))
    def pointer(self, shown): self.display.pointer = shown

    def click(self, x, y, button='left'):
        self.point(x, y)
        self.frames(2)
        self.key('mouse_' + button, 2)

    # Places ------------------------------------------------------------------
    def menu(self, number=0):
        self.frames(2)
        self.o.call(FUNCTION['leave_startup_page'])
        if number:
            self.o.call(FUNCTION['open_menu'], number)
        self.frames(3)

    def size(self, width, height): self.resolution = width, height

    def mission(self, number):
        o = self.o
        self.frames(1)
        wanted = struct.pack('<3I', *self.resolution, 16)
        modes = o.read(address('screen_resolutions'), 12 * 48)
        if wanted not in (modes := [modes[at:at + 12] for at in range(0, len(modes), 12)]):
            raise SystemExit(f'the original has no size {self.resolution}, only up to 1600 x 1200')
        o.set_u8(address('screen_resolution_index'), modes.index(wanted))
        o.set_u16(address('level_number'), number)
        o.call(FUNCTION['start_tutorial_from_menu' if number == 79 else 'start_single_level'])
        self._enter()

    def campaign(self, number):
        self.frames(1)
        self.call('start_campaign')
        self.frames(3)
        self.call('start_campaign_level', number)
        self.call('set_interface_state_2_3', 2)
        self._enter()

    def demo(self, number):
        """A recorded game of the Rolling Demo, from its first turn on."""
        self.call('start_demo', 0)
        self.set('demo_number', number)
        self.call('play_demo')
        self._enter()

    def _enter(self):
        while self.o.u8(address('interface_state')) != 2 or self.o.u8(address('interface_state_3')) != 3:
            self.frame()

    def intro(self):
        """Skip the tour at the start of a mission and close its message boxes."""
        quiet, zooming, globe = 0, 0, 1
        while quiet < 30:
            self.turning = True
            # A box that opens while a slow computer still leaves the globe spoils the view.
            self.frame(25 if zooming or globe else 84)
            self.turning = False
            box, locked, zooming, globe = map(int.from_bytes, (self.o.read(address(name), 1) for name in (
                'message_box_state', 'input_lock_owners', 'world_view_step', 'draw_mode')))
            quiet = 0 if box or locked or zooming or globe else quiet + 1
            if box == 2 and not zooming:
                self.key('enter')
            elif locked & 0xC0 and not box:
                self.key('space')

    def detail(self, pixels):
        """Land with 16 or 32 pixels per cell. The game chooses 32 when it first starts on a fast computer."""
        flags = self.o.u32(address('level_flags_2')) & ~FINE_LAND
        self.o.set_u32(address('level_flags_2'), flags | (FINE_LAND if pixels == 32 else 0))
        self.call('alloc_landscape_related_array', 1)
        self.call('d3d_destroy_res')

    def look(self, x, y, angle=0):
        """Put the camera at a map place (0 to 65535), facing an angle (0 to 2047)."""
        self.o.write(place := self.o.allocate(4), struct.pack('<2H', x, y))
        self.call('request_camera_focus', place, angle, 1)
        # The game fits the drawn land to a new angle when it turns the camera itself
        self.bits('render_state_flags', 0x80)

    def objects(self, kind, model, tribe=None):
        """Addresses of all objects of a class and model."""
        wanted = OBJECT_CLASSES.index(kind), model
        for at in struct.unpack('<2000I', self.o.read(address('object_by_id'), 8000)):
            if at and (self.o.u8(at + 0x2A), self.o.u8(at + 0x2B)) == wanted and tribe in (None, self.o.u8(at + 0x2F)):
                yield at

    def _thing(self, kind, model, number, tribe):
        found = list(self.objects(kind, model, tribe if kind in ('person', 'building', 'vehicle') else None))
        if len(found) < number:
            raise SystemExit(f'there are only {len(found)} of {kind} {model}')
        return found[number - 1]

    def goto(self, kind, model, number=1, angle=0, tribe=0):
        """Look at an own person, building or vehicle, or at anything else, by its model and which one of them.
        It then stands at 370, 250 of a 640 x 480 picture."""
        self.look(*struct.unpack('<2H', self.o.read(self._thing(kind, model, number, tribe) + 0x3D, 4)), angle)

    def panel(self, kind, model, number=1, tribe=0):
        """Open the info panel of a thing."""
        self.call('open_held_info_panel', self._thing(kind, model, number, tribe), 1)

    def wait(self, kind, model, limit=300):
        """Play turns until there is such an object, for example the effect of a spell."""
        while not any(self.objects(kind, model)):
            if not (limit := limit - 1):
                raise SystemExit(f'no {kind} {model} came')
            self.turns(1)

    def built(self, model, stage, limit=8000):
        """Play until an own building is at a stage. In short steps, because a stage may last only one turn."""
        self.turning = True
        while not any(self.o.u8(at + offset('building', 'stage')) == stage for at in self.objects('building', model, 0)):
            if not (limit := limit - 1):
                raise SystemExit(f'no building {model} came to stage {stage}')
            self.frame()
        self.turning = False

    def _beside(self, right, away):
        """Map place some cells beside the middle of the picture."""
        x, y, angle = (self.o.u16(address('game_state') + offset('game_state', 'tribes') + offset('tribe', field))
                       for field in ('camera_x', 'camera_y', 'camera_angle'))
        cos, sin = (512 * f(angle * math.pi / 1024) for f in (math.cos, math.sin))
        return [int(v) & 0xFFFF for v in (x + right * cos + away * sin, y - right * sin + away * cos)]

    def cast(self, spell, right=0, away=0):
        """Cast a spell at the middle of the picture, or some cells beside it. The Shaman gets a shot for it."""
        (x, y), (camera_x, camera_y) = self._beside(right, away), self._beside(0, 0)
        self.o.set_u8(locate(f'game_state.profiles[0].spell_stock[{spell}]')[0], 1)
        self.order(0x51, spell << 27 | camera_y >> 8 << 8 | camera_x >> 8, y << 16 | x)

    def create(self, kind, model, right=0, away=0, tribe=0, count=1):
        """Put people or things of a tribe on the map, with the game's own function for it."""
        for i in range(count):
            x, y = self._beside(right + i % 5 * .4, away + i // 5 * .4)
            height = self.o.call(FUNCTION['calc_point_height'], x, y)
            self.o.write(place := self.o.allocate(8), struct.pack('<3H', x, y, height & 0xFFFF))
            self.call('create_object', OBJECT_CLASSES.index(kind), model, tribe, place)

    def order(self, kind, a=0, b=0):
        """Give an order through the game's own queue, as tests/original/original.py does."""
        self.o.write(address('temp_tribe_command_buffer'), struct.pack(
            '<IIIBBB', 0, a & 0xFFFFFFFF, b & 0xFFFFFFFF, kind, 0, 0))

    def call(self, name, *arguments):
        """Call a function of the game by its name in engine/names.json."""
        self.o.call(FUNCTION[name], *arguments)

    def set(self, path, value):
        """Change a value of the game, for example game_state.tribes[0].mana."""
        at, kind = locate(path)
        self.o.write(at, (value & (1 << 8 * size(kind)) - 1).to_bytes(size(kind), 'little'))

    def bits(self, name, value):
        self.o.set_u32(address(name), self.o.u32(address(name)) | value)

    # Result ------------------------------------------------------------------
    def save(self, path):
        path = Path(path)
        running = self.o.u8(address('interface_state')) == 2 and self.o.u8(address('interface_state_3')) == 3
        if running:
            copy(lambda: self.save_world(path.with_suffix('.world.png')))
        remember = lambda *_: path.with_suffix('.memory').write_bytes(self.memory())
        watch = self.o.cpu.hook_add(UC_HOOK_CODE, remember, begin=DRAW, end=DRAW) if running else remember()
        self.display.recording = True
        # The first picture of a screen begins with the loading picture, and soon covers it
        loads = self.o.u8(address('interface_state_3')) == 1
        items = self.list.record(self._load if loads else self.frame)
        self.display.recording = False
        if running:
            self.o.cpu.hook_del(watch)
        Image.fromarray(self.display.shown).save(path)
        path.with_suffix('.json').write_text(self.describe(items))

    def _load(self):
        self.o.cpu.context_restore(self.loop)
        self.o.run(FRAME, LOADING_SHOWN)

    def save_world(self, path):
        """The same picture without the interface, and with every land tile finished."""
        for function in (*map(FUNCTION.get, INTERFACE), ENCYCLOPAEDIA, GAME_MENU):
            self.answer(function, 0)
        self.o.cpu.ctl_flush_tb()
        self.o.set_u32(address('rebuild_all_near_tiles'), 1)
        self.display.pointer, self.display.recording = False, True
        self.frame()
        Image.fromarray(self.display.shown).save(path)

    def memory(self):
        """All pages with something in them, joined where they touch."""
        parts, contents = [], []
        for start, end in PROGRAM_DATA, (host.HEAP, self.o.heap_next):
            for at in range(start, end, PAGE):
                if any(content := self.o.read(at, PAGE)):
                    if parts and sum(parts[-1]) == at:
                        parts[-1][1] += PAGE
                    else:
                        parts.append([at, PAGE])
                    contents.append(content)
        head = json.dumps(dict(milliseconds=self.o.milliseconds, parts=parts))
        return gzip.compress(head.encode() + b'\n' + b''.join(contents), 4, mtime=0)

    def describe(self, items):
        o = self.o
        x, y = struct.unpack('<2I', o.read(POINTER, 8))
        sprite = o.u32(address('screen_sprite_mem'))
        head = dict(size=self.display.shown.shape[1::-1], turn=self.turn,
                    pointer=dict(x=x, y=y, **self.list.picture(sprite)) if sprite and self.display.pointer else None)
        lines = ',\n'.join(json.dumps(item) for item in items)
        return json.dumps(head)[:-1] + f', "draws": [\n{lines}\n]}}\n'


class DrawList:
    """Writes down what the game draws, in order, while a picture is taken."""

    # These only pass on what somebody else wants drawn.
    HELPERS = set('''draw_sprite draw_sprite_silhouette draw_sprite_scaled draw_glyph_d3d draw_glyph_silhouette_d3d
        draw_glyph_software draw_glyph_silhouette render_text_unicode draw_wide_line draw_line draw_vertical_line
        draw_rect_outline fill_rect fill_or_outline_rect draw_window_frame draw_button_frame draw_dialog_button_frame
        draw_panel_model draw_panel_model_pieces draw_panel_model_triangles draw_panel_textured_triangle
        draw_shadow_glyph fade_mask set_sprite_index_tbl sprite_transform_outer init_sprite_quad
        add_polygon_quad_sprite_5a add_polygon_quad_sprite_5a_2 add_polygon_quad_sprite_5a_3
        add_polygon_quad_sprite_5a_4 add_polygon_quad_sprite_5a_5 add_polygon_triangle_texture_80
        add_polygon_quad_texture_a0 draw_hfx_sprites'''.split())
    # Which function makes a texture says what is on it.
    TEXTURES = dict(landscape_texture_cache_init='land', load_model_tile_textures='model tile', init_minimap='minimap',
                    load_sky='sky', init_lightning='lightning', init_sprites='sprites', load_star_map_texture='planet',
                    load_sprites_pls='star map', load_panel_texture_internal='star map panel',
                    create_sprite_cache='star map text', d3d_alloc_res='water or insect')

    def __init__(self, o, display):
        self.o, self.display, self.files, self.made = o, display, {}, {}
        self.begins = {STARTUP}
        display.on_create = self._name_texture
        read = WINDOWS['ReadFile'][1]

        def read_file(o, handle, at, length, done, overlapped):
            file = o.files[handle]
            if file.at == 0 and file.data[:4] == b'PSFB' and length >= len(file.data):
                self.files[at] = file.name.replace('\\', '/').split('/')[-1].split('.')[0].lower(), len(file.data)
            return read(o, handle, at, length, done, overlapped)
        WINDOWS['ReadFile'] = 5, read_file

    def record(self, draw):
        """Run `draw` and return what it drew."""
        cpu, self.items, self.queued, self.whole, self.loading = self.o.cpu, [], {}, None, False
        self.layer = 'minimap' if self.o.u8(address('interface_state')) == 2 else 'interface'
        watch = {
            FUNCTION['draw_sky']: lambda *_: setattr(self, 'layer', 'world'),
            FUNCTION['step_reward_flights']: lambda *_: setattr(self, 'layer', 'interface'),
            FUNCTION['draw_info_panel']: lambda *_: setattr(self, 'layer', 'interface'),
            INFO_PANEL_DRAWN: lambda *_: setattr(self, 'layer', 'world'), LOADING_LOGO: self._loading,
            FUNCTION['render_text_unicode']: self._text, 0x5279C5: self._end,
            FUNCTION['draw_window_frame']: self._window, 0x4A24BC: self._end,
            FUNCTION['init_sprite_quad']: self._sprite, FUNCTION['submit_sprite_quad']: self._sprite_ready,
            FUNCTION['add_sprite_to_landscape_storage']: self._tile,
            FUNCTION['add_polygon_triangle_texture_80']: lambda *a: self._triangles(3, *a),
            FUNCTION['add_polygon_quad_texture_a0']: lambda *a: self._triangles(4, *a),
            # The menus are drawn without Direct3D, straight into the 8-bit picture.
            FUNCTION['set_sprite_index_tbl']: self._plain_sprite, 0x52C300: self._plain_sprite,
            FUNCTION['sprite_transform_outer']: self._plain_sprite, FUNCTION['fade_mask']: self._plain_sprite,
            FUNCTION['read_ghost0']: self._plain_sprite,
            0x527E50: self._plain_area, 0x527D90: self._plain_area,
            # The star map talks to Direct3D directly.
            FUNCTION['draw_planet']: self._planet, FUNCTION['d3d_draw_indexed_primitives']: self._star_panel,
            FUNCTION['draw_star_map_box']: self._star_box, 0x4295C0: self._star_sprite, 0x4296F0: self._star_sprite}

        def hook(cpu, at, *_):
            stack = self.o.read(cpu.reg_read(UC_X86_REG_ESP) + 4, 40)
            watch[at](at, cpu.reg_read(UC_X86_REG_ECX), stack)
        hooks = [cpu.hook_add(UC_HOOK_CODE, hook, begin=at, end=at) for at in watch]
        cpu.ctl_flush_tb()
        draw()
        for one in hooks:
            cpu.hook_del(one)
        cpu.ctl_flush_tb()
        usual = dict(colour='#ffffff', opacity=1, blend='off', layer='interface', texture=None)
        return [{k: v for k, v in item.items() if k not in ('key', 'waiting') and usual.get(k, ()) != v}
                for item in self.items if not item.get('waiting')]

    def picture(self, at):
        """File and picture number of a sprite in memory."""
        for start, (name, length) in reversed(self.files.items()):
            if 0 <= at - start < length:
                return dict(file=name, picture=(at - start - 8) // 8)
        return dict(file=f'{at:x}', picture=0)

    # Who asked ---------------------------------------------------------------
    def _callers(self):
        """The functions that led here, nearest first. Old return addresses still lie on the stack in between.
        A right one belongs to a chain of calls that begins in one of `begins`."""
        o, cpu = self.o, self.o.cpu
        inside = STARTS[bisect.bisect(STARTS, cpu.reg_read(UC_X86_REG_EIP)) - 1]
        stack = np.frombuffer(o.read(at := cpu.reg_read(UC_X86_REG_ESP), (STACK + STACK_SIZE - at) & ~3), np.uint32)
        code = stack[(stack >= STARTS[0]) & (stack < 0x590000)]
        chains, called = [], set(self.begins)  # functions that a chain has reached, None for all
        for caller, target in reversed([call for call in map(self._call, map(int, code)) if call]):
            if caller in called or None in called:
                called.add(target)
                chains.append((caller, target))
        for caller, target in reversed(chains):
            if target in (inside, None):
                inside = caller
                yield FUNCTIONS[inside].get('name') or f'{inside:x}'

    @cache
    def _call(self, back):
        """Caller and target of the call before a return address, if there is one."""
        code = self.o.read(back - 6, 6)
        caller = STARTS[bisect.bisect(STARTS, back) - 1]
        if code[1] == 0xE8:
            return caller, back + struct.unpack('<i', code[2:])[0] & 0xFFFFFFFF
        if any(code[i] == 0xFF and code[i + 1] >> 3 & 7 == 2 for i in (0, 2, 3, 4)):
            return caller, None  # through a pointer

    def _add(self, kind, **item):
        by = next((name for name in self._callers() if name not in self.HELPERS), '')
        self.items.append(dict(kind=kind, layer=self.layer, by=by, **item))
        return self.items[-1]

    def _name_texture(self, surface):
        name = next((self.TEXTURES[f] for f in self._callers() if f in self.TEXTURES), 'other')
        self.made[name] = self.made.get(name, -1) + 1
        surface.name = f'{name} {self.made[name]}'

    # What is drawn -----------------------------------------------------------
    def _loading(self, at, _, stack):
        """The screen is black, and all of this comes twice, once for each buffer."""
        self.items.clear()
        self.layer, self.loading = 'interface', True
        x, y = struct.unpack_from('<i', stack, 0x14)[0], self.o.cpu.reg_read(UC_X86_REG_EDI)
        self._add('sprite', x=x, y=y, width=130, height=161, file='loadlog2', picture=0, shape_only=True)['by'] = 'draw_loading_picture'

    def _text(self, at, _, stack):
        """The letters come one by one. Those outside a tooltip never come."""
        x, y = self._shifted(*struct.unpack_from('<2i', stack))
        self.whole = self._add('text', text='', x=x, y=y, font='', width=0, waiting=True)

    def _window(self, at, _, stack):
        area, pictures = struct.unpack_from('<2I', stack)
        left, top, right, bottom = struct.unpack('<4i', self.o.read(area, 16))
        x, y = self._shifted(left, top)
        self.whole = self._add('window', x=x, y=y, width=right - left, height=bottom - top, file='hfx0-0',
                               pictures=struct.unpack('<9H', self.o.read(pictures, 18)), waiting=True)

    def _end(self, *_): self.whole = None

    def _shifted(self, x, y):
        """Screen place: inside the view, places count from its corner. The menus have no view."""
        if self.o.u32(SOFTWARE_DRAWING):
            return x, y
        return [v + tidy(struct.unpack('<f', self.o.read(shift, 4))[0]) for v, shift in zip((x, y), SHIFTS)]

    def _put(self, x, y, width, height, picture, waiting=False, **more):
        whole = self.whole
        if not whole:
            return self._add('sprite', x=x, y=y, width=width, height=height, **picture, **more, waiting=waiting)
        if whole['kind'] == 'text':  # one of its letters
            if not whole['text']:
                whole['x'] = x
            whole['text'] += chr(picture['picture'] + 32)
            whole['width'] = x + width - whole['x']
            whole |= more | dict(height=height, font=picture['file'])
        whole['waiting'] &= waiting
        return whole

    def _sprite(self, at, command, stack):
        x, y, width, height, bank, number, flags, across, down = struct.unpack_from('<4fIIIff', stack)
        x, y = self._shifted(x, y)
        entries = self.o.u32(self.o.u32(bank + 8) + 12)
        more = {}
        if across > 0 and (across, down) != (1, 1):
            more['repeat'] = round(across, 3), round(down, 3)
        if self.o.u32(command + 0x20) & 0x10:
            more['shape_only'] = True
        if flags & 3:
            more['mirror'] = ' xyb'[flags & 3]
        x, y, width, height = map(tidy, (x, y, width, height))
        if self.o.u32(address('do_texture_clipping')):
            more['clip'] = [int(v) for v in struct.unpack('<4f', self.o.read(address('clipping_x'), 16))]
        self.queued[command] = self._put(x, y, width, height, self.picture(entries + 8 * (number & 0xFFFF)),
                                         waiting=True, **more)

    def _sprite_ready(self, at, command, _):
        item = self.queued.pop(command, None)
        if item and self.o.u32(command + 0x46) and self.o.u32(command + 0x4A):  # width and height after clipping
            colour, mode = self.o.u32(command + 0x4E), self.o.u32(command + 0xC)
            item['waiting'] = False
            item |= shade(colour) | dict(blend='on' if mode & 0x40 else 'table' if mode & 2 else 'off')
            turn, = struct.unpack('<f', self.o.read(command + 0x56, 4))
            if turn:  # the part of the picture that is not empty, and its place before it turns
                x, y, width, height = (struct.unpack('<f', self.o.read(command + at, 4))[0]
                                       for at in (0x24, 0x28, 0x46, 0x4A))
                item |= dict(x=tidy(x - width / 2), y=tidy(y - height / 2), width=tidy(width), height=tidy(height),
                             turn=round(turn * 1024 / math.pi))

    def _tile(self, at, _, stack):
        """The next triangle shows this tile of the models."""
        tiles = np.frombuffer(self.o.read(address('bl320_sprite_bank_2'), 1024), np.uint32)
        self.tile = next(map(int, np.flatnonzero(tiles == struct.unpack_from('<I', stack)[0])), None)

    def _triangles(self, corners, at, _, stack):
        *places, texture, mode = struct.unpack_from(f'<{corners + 2}I', stack)
        points = np.concatenate([np.frombuffer(self.o.read(place, 32), VERTEX) for place in places])
        surface = self.display.objects.get(self.o.u32(texture + 0x38)) if texture else None
        name = getattr(surface, 'name', None)
        x, y = points['x'], points['y']
        box = [tidy(v) for v in (x.min(), y.min(), x.max(), y.max())]
        look = dict(blend='on' if mode & 0x40 else 'table' if mode & 2 and texture else 'off')
        if len(set(points['colour'])) == 1:
            look |= shade(int(points['colour'][0]))
        key = name, mode, self.layer
        last = self.items[-1] if self.items else {}
        piece = name and name.startswith('model tile') and self.layer != 'world'  # a model over the interface
        if piece:
            look |= dict(tile=self.tile, glow=f"#{int(points['glow'][0]) & 0xFFFFFF:06x}")
        if last.get('key') == key and (texture or self.layer == 'world') and not piece:
            last['count'] += corners - 2
            last['box'] = [*map(min, last['box'][:2], box[:2]), *map(max, last['box'][2:], box[2:])]
            for detail in ('points', 'colour', 'opacity'):
                last.pop(detail, None)
        elif not texture and corners == 4 and len(set(x)) == len(set(y)) == 2 and self.layer != 'world':
            left, top = self._shifted(*box[:2])
            self._add('area', x=left, y=top, width=box[2] - box[0], height=box[3] - box[1], **look)
        else:
            self._add('triangles', texture=name, count=corners - 2, box=box, key=key, **look,
                      points=[[tidy(p[k]) for k in 'xyuv'] for p in points])

    def _plain_sprite(self, at, _, stack):
        x, y, sprite, a, b = struct.unpack_from('<2i3I', stack)
        width, height = struct.unpack('<2H', self.o.read(sprite + 4, 4))
        picture, more = self.picture(sprite), {}
        if picture['file'] == 'point0-0' and x == y == 0:
            return  # the pointer, prepared on its own surface
        if at == FUNCTION['sprite_transform_outer']:
            width, height = a, b
        elif at == FUNCTION['fade_mask']:
            more['blend'] = 'shade'
        elif at == FUNCTION['read_ghost0']:
            more['blend'] = 'mix'
        elif at == 0x52C300:
            more |= dict(shape_only=True) | (dict(colour=f'#{a & 0xFFFFFF:06x}') if self.loading else dict(palette=a & 255))
        self._put(x, y, width, height, picture, **more)

    def _plain_area(self, at, _, stack):
        area, colour = struct.unpack_from('<2I', stack)
        left, top, right, bottom = struct.unpack('<4i', self.o.read(area, 16))
        self._add('area' if at == 0x527E50 else 'outline', x=left, y=top, width=right - left, height=bottom - top,
                  palette=colour & 255)

    def _planet(self, at, _, stack):
        x, y, radius = struct.unpack_from('<4x3f', stack)
        surface = self.display.objects.get(self.display.states.get(1))
        self._add('planet', x=tidy(x), y=tidy(y), radius=tidy(radius), texture=getattr(surface, 'name', None))

    def _star_box(self, at, _, stack):
        x, y, columns, rows = struct.unpack_from('<4i', stack)
        self._add('area', x=x, y=y, width=16 * columns, height=16 * rows, colour='#e18100', opacity=130 / 255)

    def _star_panel(self, *_):
        x, y = (self.o.u32(address(f'plspanel_{side}')) for side in ('width', 'height'))
        # Its textures are black where the picture is empty (0047ee90), and nothing shows through (0047f2c0)
        width, height = struct.unpack('<2H', self.o.read(self.o.u32(address('pls_panel_sprites') + 12) + 4, 4))
        self._add('area', x=x, y=y, width=-(-width // 64) * 64, height=height, colour='#000000')  # in pieces of 64
        self._star_sprite(0x4295C0, address('pls_panel_sprites'), struct.pack('<3I', x, y, 0))

    def _star_sprite(self, at, this, stack):
        x, y, number = struct.unpack_from('<2iI', stack, 4 if at == 0x4296F0 else 0)
        if at == 0x4296F0:  # a letter
            this, number = struct.unpack_from('<I', stack)[0], number - 32
        if this == address('pls_panel_sprites'):
            sprite = self.o.u32(this + 12) + 8 * number
        else:
            sprite = self.o.u32(self.o.u32(this + 4) + 4 * number)
        self._put(x, y, *struct.unpack('<2H', self.o.read(sprite + 4, 4)), self.picture(sprite))


def locate(path):
    """Address and type of a value such as game_state.tribes[0].mana."""
    first, *rest = path.replace('[', '.').replace(']', '').split('.')
    at = address(first)
    kind = next(item['type'] for item in NAMES['globals'].values() if item.get('name') == first)
    for part in rest:
        if part.isdigit():
            kind = re.sub(r'\[\d+\]', '', kind, count=1)
            at += int(part) * size(kind)
        else:
            at += offset(kind, part)
            kind = next(field[1] for field in NAMES['structs'][kind]['fields'] if field[2] == part)
    return at, kind


def number_or_text(word):
    for kind in (lambda text: int(text, 0)), float:
        try:
            return kind(word)
        except ValueError:
            pass
    return word


def tidy(value):
    value = round(float(value), 3)
    return int(value) if value == int(value) else value


def shade(argb):
    return dict(colour=f'#{argb & 0xFFFFFF:06x}', opacity=round((argb >> 24) / 255, 3))


@cache
def scenes():
    lines = Path(__file__).with_name('scenes.txt').read_text().splitlines()
    rows = [[part.strip() for part in line.split('|')] for line in lines if line and line[0] != '#']
    return {name: (start, steps, text) for name, start, steps, text in rows}


def all_steps(name):
    start, steps, _ = scenes()[name]
    return f'{all_steps(start)}; {steps}' if start else steps


def copy(work):
    """Do something in a copy of this process, so that nothing here changes."""
    if os.fork():
        os.wait()
        return
    try:
        work()
    except (Exception, SystemExit) as error:
        print(f'failed: {error!r}', flush=True)
    os._exit(0)


def make_all(picture, folder, only):
    """Take every picture of the list. A scene goes on in a copy of the process that made its start, and a
    picture is taken in yet another copy, so the steps in the index give exactly the same picture."""
    table = scenes()
    wanted = set() if only else set(table)
    for pattern in only:
        if not (found := {name for name in table if fnmatch(name, pattern)}):
            raise SystemExit(f'no scene {pattern}')
        wanted |= found
    for name in list(wanted):
        while name := table[name][0]:
            wanted.add(name)

    def go_on(name, steps, text):
        picture.do(steps)
        if text:
            copy(lambda: picture.save(folder / f'{name}.png'))
        print(name, flush=True)
        branch(name)

    def branch(parent):
        for name, (start, steps, text) in table.items():
            if start == parent and name in wanted:
                copy(lambda: go_on(name, steps, text))
    branch('')


def write_index(folder):
    lines = ['# Pictures the original draws itself', '',
             'Made with `tests/original/picture.py`, which also explains the steps. Next to each `name.png` lies `name.json`,',
             'the list of what was drawn, `name.memory`, and for missions `name.world.png`, without the interface.',
             'Original artwork: do not commit these files.', '',
             '| Picture | Shows | Steps |', '| --- | --- | --- |']
    lines += [f'| {name} | {text} | `{all_steps(name)}` |' for name, (_, _, text) in scenes().items()
              if (folder / f'{name}.png').exists()]
    (folder / 'index.md').write_text('\n'.join(lines) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', help='folder with d3dpoptb.exe')
    parser.add_argument('--do', default='', metavar='STEPS')
    parser.add_argument('--out', type=Path, metavar='PNG')
    parser.add_argument('--size', type=int, nargs=2, default=(640, 480))
    parser.add_argument('--rounded', action='store_true', help='colours rounded to 16 bits, as on a card of 1998')
    parser.add_argument('--all', type=Path, metavar='FOLDER', help='take every picture of the list below')
    parser.add_argument('--only', nargs='*', default=(), metavar='NAME', help="with --all: only these, such as m1 'spell-*'")
    options = parser.parse_args()
    picture = Picture(options.game, *options.size, not options.rounded)
    if options.all:
        options.all.mkdir(parents=True, exist_ok=True)
        make_all(picture, options.all, options.only)
        write_index(options.all)
    if options.out:
        picture.do(options.do)
        picture.save(options.out)


if __name__ == '__main__':
    main()
