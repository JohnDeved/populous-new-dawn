"""Lets the original draw a picture of any situation, and lists what it drew.

    python judge/picture.py .tools/game --out help.png --do "mission 1; intro; key f1; frames 3"
    python judge/picture.py .tools/game --all pictures
    python judge/picture.py .tools/game --all pictures --only box menu

The program runs its own main loop in the emulator, with a pretend graphics card
(display.py), keyboard and mouse. Every step is a method of `Picture`:

    menu [N]              main menu, or menu page N
    mission N             start a mission. `intro` skips its tour and first boxes
    size W H              picture size, before `mission`: 640 480 to 1600 1200
    frames N, turns N     let time pass: pictures of 25 ms, or game turns
    until NAME VALUE      let time pass until a value of the game is reached
    point X Y, pointer 0  move the mouse pointer, or hide it
    click X Y [right]     also `press NAME`, `release NAME`, `key NAME`, `key shift+1`
    look X Y [ANGLE]      place the camera. `key =` and `key -` change the view
    goto KIND MODEL [N]   place the camera at an own person, building or vehicle
    order KIND A B        give an order, as in judge/original.py
    set NAME VALUE        change a value, such as game_state.tribes[0].mana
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
number, blend `shade` darkens what is below.

Behind them goes a .memory: what the game's memory held when this drawing began. Our own
drawing starts from it (judge/lists.ts), so a difference is never the game's. It is packed
with gzip: a line of JSON with the parts [address, length], then their contents.
"""
import argparse
import bisect
import gzip
import json
import os
import re
import struct
from functools import cache
from pathlib import Path

import numpy as np
from PIL import Image
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_FPCW

import host
from display import VERTEX, Display
from host import STACK, STACK_SIZE, WINDOWS, Original
from names import FUNCTIONS, NAMES, address, offset, size

host.HEAP = 0x05000000  # low, because WebAssembly memory starts at 0

FUNCTION = {item['name']: at for at, item in FUNCTIONS.items() if item.get('name')}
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
SOFTWARE_DRAWING = 0x5DA078  # drawing into memory instead of Direct3D
SHIFTS = address('vertex_shift_x'), address('vertex_shift_y')
TURN = address('game_state') + offset('game_state', 'turn')
OBJECT_CLASSES = 'none person building creature vehicle scenery'.split()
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
        for at, hook in (FUNCTION['copy_palette_2'], at_entry), (0x42FE6C, simple_table), (0x476906, sprite_tables):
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
        o.call(FUNCTION['start_single_level'])
        while o.u8(address('interface_state')) != 2 or o.u8(address('interface_state_3')) != 3:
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

    def look(self, x, y, angle=0):
        """Put the camera at a map place (0 to 65535), facing an angle (0 to 2047)."""
        self.o.write(place := self.o.allocate(4), struct.pack('<2H', x, y))
        self.call('request_camera_focus', place, angle, 1)

    def goto(self, kind, model, number=1, angle=0):
        """Look at an own person, building or vehicle, or at scenery, by its model and which one of them.
        It then stands at 370, 250 of a 640 x 480 picture."""
        wanted = OBJECT_CLASSES.index(kind), model
        for at in struct.unpack('<2000I', self.o.read(address('object_by_id'), 8000)):
            if at and (self.o.u8(at + 0x2A), self.o.u8(at + 0x2B)) == wanted and (
                    kind == 'scenery' or self.o.u8(at + 0x2F) == 0):
                number -= 1
                if not number:
                    return self.look(*struct.unpack('<2H', self.o.read(at + 0x3D, 4)), angle)
        raise SystemExit(f'there is no such {kind}')

    def order(self, kind, a=0, b=0):
        """Give an order through the game's own queue, as judge/original.py does."""
        self.o.write(address('temp_tribe_command_buffer'), struct.pack(
            '<IIIBBB', 0, a & 0xFFFFFFFF, b & 0xFFFFFFFF, kind, 0, 0))

    def call(self, name, *arguments):
        """Call a function of the game by its name in original/names.json."""
        self.o.call(FUNCTION[name], *arguments)

    def set(self, path, value):
        """Change a value of the game, for example game_state.tribes[0].mana."""
        at, kind = locate(path)
        self.o.write(at, (value & (1 << 8 * size(kind)) - 1).to_bytes(size(kind), 'little'))

    # Result ------------------------------------------------------------------
    def save(self, path):
        path = Path(path)
        running = self.o.u8(address('interface_state')) == 2
        remember = lambda *_: path.with_suffix('.memory').write_bytes(self.memory())
        watch = self.o.cpu.hook_add(UC_HOOK_CODE, remember, begin=DRAW, end=DRAW) if running else remember()
        self.display.recording = True
        items = self.list.record(self.frame)
        self.display.recording = False
        if running:
            self.o.cpu.hook_del(watch)
        Image.fromarray(self.display.shown).save(path)
        path.with_suffix('.json').write_text(self.describe(items))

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
        draw_shadow_glyph fade_mask set_sprite_index_tbl sprite_transform_outer init_sprite_quad
        add_polygon_quad_sprite_5a add_polygon_quad_sprite_5a_2 add_polygon_quad_sprite_5a_3
        add_polygon_quad_sprite_5a_4 add_polygon_quad_sprite_5a_5 add_polygon_triangle_texture_80
        add_polygon_quad_texture_a0'''.split())
    # Which function makes a texture says what is on it.
    TEXTURES = dict(landscape_texture_cache_init='land', load_model_tile_textures='model tile', init_minimap='minimap',
                    load_sky='sky', init_lightning='lightning', init_sprites='sprites', load_star_map_texture='planet',
                    load_sprites_pls='star map', load_panel_texture_internal='star map panel',
                    create_sprite_cache='star map text', d3d_alloc_res='water or insect')

    def __init__(self, o, display):
        self.o, self.display, self.files, self.made = o, display, {}, {}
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
        cpu, self.items, self.queued, self.whole = self.o.cpu, [], {}, None
        self.layer = 'minimap' if self.o.u8(address('interface_state')) == 2 else 'interface'
        watch = {
            FUNCTION['draw_sky']: lambda *_: setattr(self, 'layer', 'world'),
            FUNCTION['step_reward_flights']: lambda *_: setattr(self, 'layer', 'interface'),
            FUNCTION['render_text_unicode']: self._text, 0x5279C5: self._end,
            FUNCTION['draw_window_frame']: self._window, 0x4A24BC: self._end,
            FUNCTION['init_sprite_quad']: self._sprite, FUNCTION['submit_sprite_quad']: self._sprite_ready,
            FUNCTION['add_polygon_triangle_texture_80']: lambda *a: self._triangles(3, *a),
            FUNCTION['add_polygon_quad_texture_a0']: lambda *a: self._triangles(4, *a),
            # The menus are drawn without Direct3D, straight into the 8-bit picture.
            FUNCTION['set_sprite_index_tbl']: self._plain_sprite, 0x52C300: self._plain_sprite,
            FUNCTION['sprite_transform_outer']: self._plain_sprite, FUNCTION['fade_mask']: self._plain_sprite,
            0x527E50: self._plain_area, 0x527D90: self._plain_area,
            # The star map talks to Direct3D directly.
            FUNCTION['draw_planet']: self._planet, FUNCTION['d3d_draw_indexed_primitives']: self._star_panel,
            0x4295C0: self._star_sprite, 0x4296F0: self._star_sprite}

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
        """The functions that led here, nearest first."""
        o, cpu = self.o, self.o.cpu
        inside = STARTS[bisect.bisect(STARTS, cpu.reg_read(UC_X86_REG_EIP)) - 1]
        stack = o.read(at := cpu.reg_read(UC_X86_REG_ESP), (STACK + STACK_SIZE - at) & ~3)
        for value, in struct.iter_unpack('<I', stack):
            if not STARTS[0] <= value < 0x590000:
                continue
            code = o.read(value - 6, 6)
            if code[1] == 0xE8:
                if (value + struct.unpack('<i', code[2:])[0]) & 0xFFFFFFFF != inside:
                    continue
            elif not (code[0] == 0xFF or code[3] == 0xFF or code[4] == 0xFF):
                continue
            inside = STARTS[bisect.bisect(STARTS, value) - 1]
            yield FUNCTIONS[inside].get('name') or f'{inside:x}'

    def _add(self, kind, **item):
        by = next((name for name in self._callers() if name not in self.HELPERS), '')
        self.items.append(dict(kind=kind, layer=self.layer, by=by, **item))
        return self.items[-1]

    def _name_texture(self, surface):
        name = next((self.TEXTURES[f] for f in self._callers() if f in self.TEXTURES), 'other')
        self.made[name] = self.made.get(name, -1) + 1
        surface.name = f'{name} {self.made[name]}'

    # What is drawn -----------------------------------------------------------
    def _text(self, at, _, stack):
        x, y, text = struct.unpack_from('<2iI', stack)
        data = bytearray()
        while (character := self.o.read(text + len(data), 2)) != b'\0\0':
            data += character
        x, y = self._shifted(x, y)
        self.whole = self._add('text', text=data.decode('utf-16le'), x=x, y=y, font='', width=0, waiting=True)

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
            whole['width'] = max(whole['width'], x + width - whole['x'])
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

    def _triangles(self, corners, at, _, stack):
        *places, texture, mode = struct.unpack_from(f'<{corners + 2}I', stack)
        points = np.concatenate([np.frombuffer(self.o.read(place, 32), VERTEX) for place in places])
        surface = self.display.objects.get(self.o.u32(texture + 0x38)) if texture else None
        name = getattr(surface, 'name', None)
        x, y = points['x'], points['y']
        box = [tidy(v) for v in (x.min(), y.min(), x.max(), y.max())]
        look = dict(blend='on' if mode & 0x40 else 'off')
        if len(set(points['colour'])) == 1:
            look |= shade(int(points['colour'][0]))
        key = name, mode, self.layer
        last = self.items[-1] if self.items else {}
        if last.get('key') == key and (texture or self.layer == 'world'):
            last['count'] += corners - 2
            last['box'] = [*map(min, last['box'][:2], box[:2]), *map(max, last['box'][2:], box[2:])]
            for detail in ('points', 'colour', 'opacity'):
                last.pop(detail, None)
        elif not texture and corners == 4 and len(set(x)) == len(set(y)) == 2 and self.layer != 'world':
            self._add('area', x=box[0], y=box[1], width=box[2] - box[0], height=box[3] - box[1], **look)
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
        elif at == 0x52C300:
            more |= dict(shape_only=True, palette=a & 255)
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

    def _star_panel(self, *_):
        x, y = (self.o.u32(address(f'plspanel_{side}')) for side in ('width', 'height'))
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
    try:
        return int(word, 0)
    except ValueError:
        return word


def tidy(value):
    value = round(float(value), 3)
    return int(value) if value == int(value) else value


def shade(argb):
    return dict(colour=f'#{argb & 0xFFFFFF:06x}', opacity=round((argb >> 24) / 255, 3))


# name | starts from | steps | what it shows. Without the last it is only a start for others.
SCENES = """
title | | frames 4 | Title page with the legal text, before the main menu
menu | | menu |
main-menu | menu | point 320 212; frames 3 | Main menu, pointer on Load Game
new-game-question | menu | click 320 152; point 330 350; frames 3 | Question before the first game, pointer on Yes
load-empty | menu | menu 3; point 560 440; frames 3 | Load page without saved games
options-game | menu | menu 13; point 560 300; frames 3 | Options, page Game
options-sound | options-game | click 320 434; point 320 217; frames 3 | Options, page Sound, pointer on a slider
options-graphics | options-game | click 440 434; point 560 300; frames 3 | Options, page Graphics
level-list | menu | menu 15; point 200 255; frames 3 | List of single levels, pointer on a row
multiplayer | menu | menu 4; point 560 300; frames 3 | Multiplayer page without services
quit-question | menu | menu 1; point 320 204; frames 3 | Quit question, pointer on Yes
credits | menu | call set_interface_state_2_3 12; frames 100 | Credits, scrolling
star-map | menu | call start_campaign; frames 400; point 500 300; frames 2 | Star map of a new campaign, camera has arrived
star-map-tooltip | star-map | point 41 448; frames 30 | Star map, pointer on the first world, tooltip
star-map-menu | star-map | key esc; frames 25; point 320 180; frames 3 | Menu over the star map
star-map-launch | star-map | click 598 448; frames 28 | Start pressed, the camera flies to the world
star-map-won | menu | call start_campaign; frames 3; set campaign_record[96] 5; set campaign_record[260] 5; set campaign_record[424] 5; set campaign_record[588] 4; frames 5; key right; frames 400 | Star map, three worlds won, the fourth open
world-start | | mission 1; set tooltip_delay 2; frames 3 | First picture of mission 1: globe, panel, note about the flight
globe-morph | world-start | turns 5; key space; frames 2 | The globe has rolled out flat
globe-lands | globe-morph | frames 14 | The view tilts down to the ground
tab-falls | globe-lands | until message_count 1; frames 5 | A new message tab falls down the left edge
box-opens | tab-falls | until message_box_state 3; frames 1 | Message box grows out of its tab
box | box-opens | until message_box_state 2; frames 2 | Message box, button OK
box-button | box | point 232 148; frames 3 | Message box, pointer on OK
m1 | | mission 1; set tooltip_delay 2; intro; point 600 100; frames 3 | Mission 1 after its opening
tooltip-tree | m1 | point 480 340; frames 8 | Tree: tooltip and info panel with its wood
panel-hut | m1 | click 345 380 right; frames 8 | Hut: tooltip and info panel
panel-brave | m1 | click 420 214 right; frames 8 | Brave: tooltip and info panel
panel-shaman | m1 | click 387 214 right; frames 8 | Shaman: tooltip and info panel
tooltip-ground | m1 | point 300 240; frames 8 | Ground with a name: reincarnation site
hud-building-tooltip | m1 | key insert; point 16 230; frames 8 | Panel Buildings, pointer on Hut, tooltip
hud-building-held | hud-building-tooltip | press mouse_left; frames 2 | Hut button held down
build-preview | hud-building-tooltip | key mouse_left 2; point 140 330; frames 5 | Hut in hand over free ground
build-blocked | build-preview | point 180 300; frames 5 | Hut in hand over a place that does not allow it
build-plan | build-preview | key mouse_left 2; frames 2; key mouse_right 2; point 130 325; frames 10 | Placed plan with tooltip and info panel
build-site | build-plan | point 600 100; turns 428; goto building 1 1; frames 1; point 376 206; frames 6 | Building under construction with its info panel
spell-tooltip | m1 | point 48 455; frames 8 | Pointer on the Blast button, tooltip, spell range on the ground
spell-cursor | spell-tooltip | key mouse_left 2; point 300 300; frames 3 | Blast in hand
select-one | m1 | click 420 214; frames 4 | One brave selected, pointer still on him
order-cursor | select-one | point 480 270; frames 5 | Pointer for an order with the number of people
order-hut | select-one | point 345 380; frames 8 | Pointer on a hut with people selected
order-planned | order-cursor | press ctrl; frames 2; key mouse_left 2; point 300 300; frames 5 | A planned order: pointer counts it
select-box | m1 | point 250 290; frames 2; press mouse_left; frames 2; point 330 250; frames 2; point 480 190; frames 3 | Selection box while it is dragged
select-all | select-box | release mouse_left; frames 8 | People selected by the box
group-number | select-all | key shift+1; frames 3; key 1; call process_cmd 0xB7 0 0; frames 3 | Group 1 stored and picked. The small numbers over the people show only with a cheat key
worship | select-all | goto scenery 9 2; point 370 200; frames 4; key mouse_left 2; frames 5; turns 250; frames 3 | Stone Head at work: info panel, order pointer
reward | worship | turns 250; frames 2 | Reward of the Stone Head grows on the screen
reward-lands | reward | frames 16 | The reward flies to its button
panel-stone-head | m1 | goto scenery 9; point 370 200; frames 8 | Stone Head: tooltip and info panel
follow-shaman | m1 | click 47 130 right; frames 30 | Camera after a right click on the portrait
view-near | m1 | key =; frames 40 | View preset near
view-high | m1 | key -; frames 40 | View preset high
encyclopaedia | m1 | key f1; frames 3 | Encyclopaedia, start page
encyclopaedia-topic | encyclopaedia | click 175 128; frames 4; click 406 98; frames 4 | Encyclopaedia, a building page with its picture
encyclopaedia-scrolled | encyclopaedia-topic | point 613 193; frames 2; press mouse_left; frames 12 | Encyclopaedia, text scrolled, lower arrow held
help-pointer | m1 | click 69 119; point 345 380; frames 5 | Pointer that asks for help
statistics | m1 | key s; frames 3 | Statistics during a mission
paused | m1 | key p; frames 3 | Paused
game-menu | m1 | key esc; frames 30; point 320 180; frames 3 | Menu over the game
game-menu-options | game-menu | click 320 263; point 560 330; frames 3 | Options over the game
game-menu-save | game-menu | click 320 233; frames 5 | Save page
game-menu-restart | game-menu | click 320 293; frames 5 | Question before a restart
game-menu-quit | game-menu | click 320 323; frames 5 | Question before leaving the game
save-name | game-menu-save | click 200 173; frames 4; key a; key b; key c; frames 3 | Name of a saved game is typed
quick-save-question | m1 | key f9; frames 9 | Question before a quick save
quick-saved | quick-save-question | key y; frames 6 | Note after a quick save
won | m1 | set game_state.tribes[0].flags 0x40000; turns 40; until draw_mode 0; frames 50 | Mission won: the camera has arrived. The note at the bottom blinks
won-statistics | won | key space; frames 8 | Result with statistics
lost-statistics | m1 | set game_state.tribes[0].flags 0x20000; turns 60; key space; frames 8 | Result of a lost mission
m10 | | mission 10; set tooltip_delay 2; intro; point 600 100; frames 3 | Mission 10: tribe with several classes, warm sky, objective tab
tab-tooltip | m10 | point 115 466; frames 8 | Tooltip of a message tab
objective-box | m10 | click 115 466; until message_box_state 2; frames 2 | Objective, longer box with its buttons
box-save | m10 | set messages[0].flags 0x120011; until message_box_state 2; frames 2 | Box with OK, Save and Menu, as at the end of the tutorial
all-tabs | m10 | call add_message 1; call add_message 3; call add_message 4; call add_message 5; call add_message 6; call add_message 7; call add_message 8; call add_message 9; frames 120 | Every kind of message tab in one pile
hud-buildings | m10 | key insert; frames 3 | Panel Buildings with most buttons
hud-followers | m10 | key pageup; frames 3 | Panel Followers
hud-followers-tooltip | hud-followers | point 24 260; frames 8 | Panel Followers, tooltip of a cell
hud-spells-all | m10 | set game_state.profiles[0].spells -1; set game_state.profiles[0].spell_stock[3] 2; set game_state.profiles[0].spell_stock[4] 0x20; set game_state.profiles[0].spell_stock[5] 0x11; click 80 410 right; point 600 100; frames 3 | Every spell known, with shots and gifts, one paused
panel-temple | m10 | goto building 5; click 370 200 right; frames 12 | Temple: info panel
panel-firewarriors | m10 | goto building 8; click 370 200 right; frames 12 | Firewarrior training hut: info panel
panel-tower | m10 | goto building 4; click 370 200 right; frames 12 | Tower: info panel
panel-boat-hut | m10 | goto building 13; click 370 200 right; frames 12 | Boat hut: info panel
panel-boat | m10 | goto vehicle 1; click 372 245 right; frames 12 | Boat: info panel with free places
m15 | | mission 15; set tooltip_delay 2; intro; frames 2 | Mission 15: countdown, Vault, dark sky
followers-picked | m15 | key pageup; frames 3; point 24 262; frames 2; press shift; frames 2; key mouse_left 2; release shift; frames 3 | All idle braves picked in the panel Followers
order-train | followers-picked | goto building 7; point 340 235; frames 8 | Pointer on the Warrior training hut with people selected
training | order-train | key mouse_left 2; frames 3; point 200 400; turns 100; frames 3 | Hut that trains: its info panel opens by itself
world-view | m10 | key enter; frames 60 | World view of a settled world
fog | | mission 9; intro; point 600 100; frames 3 | Mission with fog of war: see the small map
three-enemies | | mission 16; intro; point 600 100; frames 3 | Three enemy tribes, desert
night | | mission 20; intro; point 600 100; frames 3 | Dark land
size-800 | | size 800 600; mission 10; intro; frames 3 | 800 x 600
size-1024 | | size 1024 768; mission 10; intro; frames 3 | 1024 x 768
size-1280 | | size 1280 1024; mission 10; intro; frames 3 | 1280 x 1024
size-1600 | | size 1600 1200; mission 10; intro; frames 3 | 1600 x 1200, the largest size of the original
size-1024-box | size-1024 | click 185 748; until message_box_state 2; frames 2 | Message box at 1024 x 768
"""


def scenes():
    rows = [[part.strip() for part in line.split('|')] for line in SCENES.strip().splitlines()]
    return {name: (start, steps, text) for name, start, steps, text in rows}


def all_steps(name):
    start, steps, _ = scenes()[name]
    return f'{all_steps(start)}; {steps}' if start else steps


def make_all(picture, folder, only):
    """Take every picture of the list. A scene goes on in a copy of the process that made its start, and a
    picture is taken in yet another copy, so the steps in the index give exactly the same picture."""
    table = scenes()
    wanted = {name for name in table if not only or any(name.startswith(start) for start in only)}
    for name in list(wanted):
        while name := table[name][0]:
            wanted.add(name)

    def copy(work):
        if os.fork():
            os.wait()
            return
        try:
            work()
        except (Exception, SystemExit) as error:
            print(f'failed: {error!r}', flush=True)
        os._exit(0)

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
             'Made with `judge/picture.py`, which also explains the steps. Next to each `name.png` lies `name.json`,',
             'the list of what was drawn. Original artwork: do not commit these files.', '',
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
    parser.add_argument('--only', nargs='*', default=(), metavar='NAME', help='with --all: only names that start so')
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
