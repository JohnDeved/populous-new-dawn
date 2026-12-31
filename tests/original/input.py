"""Plays the same keys, mouse buttons, drags and clicks in the original and in the browser's engine.

python tests/original/input.py GAME_FOLDER [--mission 1] [--ticks 300] [--seed 1] [--opening]
                      [--more help=30,menu=20] [--page new] [--show]

Build first with engine/build.py wasm; needs node 24. The original runs its own main loop, with a
pretend graphics card (picture.py). Only the land and what stands on it are not drawn, so this judge
says what is under the pointer, the same to both. After every tick all data that our C code knows
must agree: the state of the game, tool and selection, control panel, tooltips, messages, camera,
reward flights and the encyclopaedia. tests/original/input.ts is the other half.

--opening begins with the tour at the start of the mission, while the input is locked. Otherwise the
tour is skipped. --more changes how often the player does something, see KINDS for the names and the
usual numbers. --page new gives our side the keys and clicks as events of a browser, through app/controls,
--page original the same with the original's meaning of W, A, S, D, Q and E. --show prints what the player does.
"""
import argparse
import bisect
import json
import random
import re
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

import host
from host import Halt
from names import CODE, NAMES, RECORDS, address, offset, place, size, value
from original import OBJECT_COUNT, OBJECT_SIZE, OBJECTS, STATE, STATE_SIZE, TURN_PLAYED
from picture import EVENTS, FUNCTION, KEYS, POINTER, Picture
from swap import filler

RAW = Path(__file__).parents[2] / 'engine/converted'
DATA = 0x580000, 0xD0D000
SEEN = STATE + offset('game_state', 'objects') + offset('object', 'render_flags')
OBJECTS_SIZE = OBJECT_COUNT * OBJECT_SIZE
LEFT, RIGHT, MIDDLE = 0xF0, 0xF1, 0xF2
SHIFT, CTRL, ALT = KEYS['shift'], KEYS['ctrl'], KEYS['alt']
PERSON, BUILDING, VEHICLE, SCENERY = 1, 2, 4, 5
# Bits of render_state_flags: there is ground under the pointer, and drawing the land clears the second
GROUND, LAND_CHANGED = 4, 0x80
GLOBE_BITS = GROUND, GROUND | LAND_CHANGED
FRAME = 25  # milliseconds
# Arguments for new objects. One can be the address of a local, which lies in the stack of the one or the other
ARGUMENTS, ARGUMENTS_SIZE, LOCAL = address('creation_args'), size('creation_args'), 0xC
THEIR_STACK, OUR_STACK = range(host.STACK, host.STACK + host.STACK_SIZE), range(1, 0x100000)  # engine/wasm.py
# Pointed cell, its target and ground_cell. In the world view the drawing looks for them again
CELLS = range(address('pointer_cell_x'), address('ground_cell') + 4)

# Keys with a meaning in a single game. Not here: save, load, quit, chat, cheats
USED = [KEYS[name] for name in '''insert home pageup 1 2 3 4 5 6 b g d n l space esc backspace \\ - = enter s z x c v .
    h f1 p up down left right delete pagedown'''.split()]

CLICKABLE = 4, 5, 9, 10, 11, 12  # kinds of rows in a menu; the others only show something
# Rows of menus that do not leave the level: Continue, Quit; No, Back. We have settings of our own in place
# of the options, see tests/page/settings.ts
SAFE_ROWS = {16: (1, 6, 7), 17: (2, 3), 18: (2, 3), 19: (2, 3)}

# Only the picture runs these. What only they name is not compared
PICTURE_ONLY = ('set_land_view', 'round_land_bounds', 'quad_land_bounds', 'reset_landscape_mesh_buffers', 'draw_land')
# Written by the original while it draws, or given to both. Nothing that decides reads them
LEFT_OUT = set("""cosmetic_random frames_last_second tribe_ptr spell_shots_moved menu_fade DAT_0089270f
    screen_coord_3_x screen_coord_3_y hovered_person hovered_model window_button entry_pointed entry_object
    entry_number pointed_status pointer_cell_x pointer_cell_y menu_pointer_on_row current_frame_buffer
    temp_pnts_related_array sprite_reference_scale texture_storage_dsky_2x landscape_flags_2
    DAT_00897681 DAT_0089768d DAT_00897691 DAT_00897695
    DAT_0089bba7 DAT_0089bbaf DAT_0089bbb3 DAT_0089bbb7 DAT_0089bbbb message_box_places
    sprite_enlargement tooltip_scroll tooltip_scroll_wait help_page help_contents help_clicked
    help_contents_changed help_scroll_end DAT_006513e0""".split())
# Of these records only the fields with a name are read again. The rest is for the drawing
NAMED_ONLY = """info_panels arrival_light reward_light arrival_picture reward_sparkles building_reward_flight
    spell_reward_flight""".split()
DRAWN = [('info_panel', 'width'), ('info_panel', 'height')]


def fields(kind):
    """Which bytes of a type belong to a field with a name, and are not set by the drawing."""
    if match := re.match(r'(.+?)\[(\d+)\](.*)$', kind):
        return np.tile(fields(match[1] + match[3]), int(match[2]))
    if kind not in RECORDS:
        return np.ones(size(kind), bool)
    mask = np.zeros(size(kind), bool)
    for start, field_kind, name, *_ in RECORDS[kind]['fields']:
        if (kind, name) not in DRAWN:
            mask[int(start, 16):int(start, 16) + size(field_kind)] = fields(field_kind)
    return mask


FIELD = r'^ +(?!extern|return)\w[\w:<>, *\[\]]*;'  # such as `  u16 pointer_x, pointer_y;`


def watched(land_view):
    """Which bytes of the original's data our code names, as a mask. `land_view`: both sides set the view of the land."""
    text = (RAW / 'original.h').read_text()
    code = {p: re.sub(r'//[^\n]*|/\*.*?\*/', '', p.read_text(), flags=re.S) for p in CODE if p.stem not in PICTURE_ONLY}
    # A field of a record can have the name of a global, such as `pointer_x`: where records/ declares it, and
    # where somebody uses it as `place->pointer_x`
    code = '\n'.join(re.sub(FIELD, '', text, flags=re.M) if p.parent.name == 'records' else text
                     for p, text in code.items())
    used = set(re.findall(r'\w+', re.sub(r'(->|\.)\s*[A-Za-z_]\w*', '', code)))
    known = {item['name']: int(at, 16) for at, item in NAMES['globals'].items() if item.get('name')}
    simple = dict(uint8_t=1, int8_t=1, char=1, uint16_t=2, int16_t=2, wchar_t=2)
    mask = np.zeros(DATA[1] - DATA[0], bool)
    for kind, star, name, counts in re.findall(r'^extern (\w+) (\**)(\w+)((?:\[\w*\])*);', text, re.M):
        if name not in used or name in LEFT_OUT:
            continue
        number = re.search(r'_00([4-9a-f][0-9a-f]{5})(?:_\d+)?$', name)
        at = known.get(name) or number and int(number[1], 16)
        if not at:
            continue
        length = 4 if star else simple.get(kind) or (size(kind[2:]) if kind.startswith('T_') else 4)
        for count in re.findall(r'\w+', counts):
            length *= int(count, 0)
        mask[at - DATA[0]:at - DATA[0] + length] = True
    for item in NAMES['globals'].items():
        if item[1].get('name') in NAMED_ONLY:
            at = int(item[0], 16) - DATA[0]
            mask[at:at + size(item[1]['type'])] = fields(item[1]['type'])
    globe = address('globe_tex_struct') - DATA[0]
    mask[globe + 0x24:globe + 0x2C] = False  # its picture
    # Places around a goal: the original copies two bytes of each from memory that it never set
    goals = 0x651370 - DATA[0]
    for i in range(8):
        mask[goals + 10 * i + 8:goals + 10 * i + 10] = False
    if land_view:
        for name, length in (('pointer_x', 2), ('pointer_y', 2), ('depth_offset', 4)):
            mask[address(name) - DATA[0]:address(name) - DATA[0] + length] = True
    return mask


def named(at, data):
    """A place in memory in words."""
    if 0 <= at - STATE < STATE_SIZE:
        return place('game_state', at - STATE, data[STATE - DATA[0]:])
    starts = sorted((int(a, 16), item) for a, item in NAMES['globals'].items())
    start, item = starts[bisect.bisect(starts, at, key=lambda one: one[0]) - 1]
    if item.get('name') and item.get('type'):
        try:
            if at - start < size(item['type']):
                return f'{item["name"]} {place(item["type"], at - start, data[start - DATA[0]:])}'.strip()
        except KeyError:
            pass
    return f'{at:x} ({item.get("name")} + {at - start:#x})'


class Browser:
    """The engine in WebAssembly, from the memory that the original has now."""
    page = None

    def __init__(self, o, **more):
        with tempfile.TemporaryDirectory() as folder:
            parts = []
            for start, end in (DATA, (host.HEAP, o.heap_next)):
                parts.append(dict(address=start, file=f'{folder}/{start:x}'))
                Path(parts[-1]['file']).write_bytes(o.read(start, end - start))
            self.node = subprocess.Popen(['node', *self.command],
                                         stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            self.tick(dict(parts=parts, data=DATA, page=self.page, **more))

    def tick(self, message):
        """Send what happens in a tick. Returns the memory after it."""
        answer = self.ask(message)
        if len(answer) != DATA[1] - DATA[0]:
            raise RuntimeError(answer.decode())
        return answer

    def ask(self, message):
        self.node.stdin.write(json.dumps(message).encode() + b'\n')
        self.node.stdin.flush()
        length, = struct.unpack('<I', self.node.stdout.read(4))
        return self.node.stdout.read(length)

    command = Path(__file__).with_name('input.ts'),


class Pair:
    """Both games, side by side."""
    browser_half = Browser
    sets_land_view = False  # the original does not draw the land

    def __init__(self, game, mission, opening=False):
        self.picture = Picture(game)
        self.picture.answer(FUNCTION['measure_frame_rate'], 0)
        start = mission if str(mission).startswith(('campaign', 'menu')) else f'mission {mission}'
        self.picture.do(start + ('' if opening else '; intro'))
        self.o = self.picture.o
        self.scratch = self.o.allocate(OBJECT_SIZE)  # a reward without an object behind it
        self.browser = self.browser_half(self.o)
        self.mask, self.known = watched(self.sets_land_view), set()
        self.pointer, self.under, self.ticks, self.in_globe = (320, 240), {}, 0, False
        point = FUNCTION['locate_pointer_in_cell']
        self.o.cpu.hook_add(UC_HOOK_CODE, self._ground_point, begin=point, end=point)
        moved = FUNCTION['move_mouse_pointer']
        self.o.cpu.hook_add(UC_HOOK_CODE, self._move_pointer, begin=moved, end=moved)
        shown = FUNCTION['apply_pointer_move_request']
        self.o.cpu.hook_add(UC_HOOK_CODE, self._keep, begin=shown, end=shown)
        flights = FUNCTION['step_reward_flights']
        self.o.cpu.hook_add(UC_HOOK_CODE, self._reward_flights, begin=flights, end=flights)
        self.o.cpu.ctl_flush_tb()  # the emulator has translated the function already

    def _reward_flights(self, cpu, *_):
        """It runs once before the control panel is drawn, and once after it. In between a spell that charges
        takes random numbers for its glitter, which are no rules. So the flights get what was there before."""
        at = address('cosmetic_random')
        if self.o.u8(cpu.reg_read(UC_X86_REG_ESP) + 4):
            self.glitter = self.o.read(at, 4)
        else:
            self.o.write(at, self.glitter)

    def _keep(self, *_):
        """Drawing marks the tooltip and message tabs as shown, moves the message box, and centres the
        title of a tooltip with spaces in its text. Keep all as it was."""
        for name, length in (('tooltip_shown', 4), ('tooltip_text', 4096), ('message_box_step', 1),
                             ('messages', 32 * size('message'))):
            self.before.setdefault(address(name) - DATA[0], self.o.read(address(name), length))

    def _move_pointer(self, cpu, *_):
        """After a click on the map the pointer goes to its middle, and a drag puts it where it is."""
        self.pointer = struct.unpack('<2i', self.o.read(cpu.reg_read(UC_X86_REG_ESP) + 4, 8))

    def _ground_point(self, cpu, *_):
        """The exact point under the pointer comes from the picture of the land, which is not drawn."""
        stack = cpu.reg_read(UC_X86_REG_ESP)
        ground = self.under.get('ground') or dict(x=0, y=0)
        self.o.write(self.o.u32(stack + 4), struct.pack('<2H', ground['x'], ground['y']))
        cpu.reg_write(UC_X86_REG_ESP, stack + 4)
        cpu.reg_write(UC_X86_REG_EIP, self.o.u32(stack))

    def objects(self, kind, tribe=None):
        """Records of all objects of a class."""
        table = struct.unpack(f'<{OBJECT_COUNT}I', self.o.read(OBJECTS, OBJECT_COUNT * 4))
        records = (self.o.read(at, OBJECT_SIZE) for at in table if at)
        return [r for r in records if value('object', 'class', r) == kind
                and tribe in (None, value('object', 'tribe', r))]

    def get(self, name): return self.o.u32(address(name))

    def point_at(self, point):
        """Tell the original what is under the pointer, as `Input.point` in bridge/input.ts does. The page may
        give fractions."""
        o, ground, entry = self.o, point.get('ground'), point.get('entry')
        o.write(POINTER, struct.pack('<2i', *(int(point['screen'][axis]) for axis in 'xy')))
        flags = address('render_state_flags')
        o.set_u32(flags, o.u32(flags) & ~GROUND | (GROUND if ground else 0))
        if ground:
            o.set_u8(address('pointer_cell_x'), int(ground['x']) >> 8)
            o.set_u8(address('pointer_cell_y'), int(ground['y']) >> 8)
        o.set_u16(address('hovered_person'), point.get('person', 0))
        o.set_u16(address('hovered_model'), point.get('thing', 0))
        o.set_u8(address('entry_pointed'), bool(entry))
        o.set_u16(address('entry_object'), entry['object'] if entry else 0)
        o.set_u16(address('entry_number'), entry['number'] if entry else 0)
        o.set_u16(address('pointed_status'), point.get('explains', 0))

    def tick(self, keys=(), calls=()):
        """One tick in both. `keys` are pairs of a scan code and 1 for a press, 0 for a release."""
        o, picture = self.o, self.picture
        x, y = self.pointer
        self.point_at(dict(screen=dict(x=x, y=y), **self.under))
        o.call(FUNCTION['resolve_pointer_target'])
        for code, down in keys:
            self.picture.event(code, down)
        rate = next((r for bit, r in ((2, 14), (4, 20), (1, 24)) if self.limiters & bit), 40)
        o.set_u32(address('frames_last_second'), round(1000 / (1000 // rate)))
        both = ((address('cosmetic_random'), 4), (address('help_scroll_end'), 4), (self.scratch, OBJECT_SIZE),
                (CELLS.start, len(CELLS)), (0x89BBA7, 72))  # last: the places in the message box
        message = dict(
            milliseconds=o.milliseconds, set=[(at, o.read(at, length).hex()) for at, length in both],
            calls=calls, keys=keys, point=dict(screen=dict(x=x, y=y), **self.under, **self.row()))
        button = struct.unpack('<h', o.read(address('window_button'), 2))[0]
        message['point']['button'] = button
        message['point']['stays'] = self.renewed()
        message['point']['panel'] = o.u8(address('info_panel_pointed')) == 2
        link = self.link()
        if link:
            message['point']['link'] = link
        for name, *given in calls:
            if name == 'write':
                o.set_u16(*given)
            else:
                o.call(FUNCTION[name], *given)
        picture.turning, self.before = True, {}
        picture.frame(FRAME)
        message['turn'] = bool(o.u8(TURN_PLAYED))
        theirs, ours = bytearray(o.read(DATA[0], DATA[1] - DATA[0])), self.browser.tick(message)
        for at, content in self.before.items():
            theirs[at:at + len(content)] = content
            if at == address('tooltip_text') - DATA[0]:
                o.write(address('tooltip_text'), content)  # else the next tick begins with the spaces
        self.ticks += 1
        return self.compare(theirs, ours)

    def item(self, number, row):
        """A row of a menu: its kind and the fields that matter here."""
        o, at = self.o, address('menus') + size('menu') * number
        kind, item = struct.unpack('<2I', o.read(o.u32(at + offset('menu', 'rows')) + 8 * row, 8))
        return dict(kind=kind, **{name: o.u32(item + offset('menu_item', name)) for name in (
            'flags', 'pointed', 'y')})

    def row(self):
        """The row of an open menu under the pointer, as the original has drawn it."""
        if not self.get('level_flags_1') >> 31:
            return {}
        number, others = self.get('menu'), []
        for row in range(self.o.u32(address('menus') + size('menu') * number + offset('menu', 'row_count'))):
            item = self.item(number, row)
            if item['kind'] not in CLICKABLE:
                others.append(row)
            if item['kind'] in CLICKABLE and not item['flags'] & 1 and item['pointed']:
                return dict(row=row)
        # The original does not say which heading the pointer is on. For the engine all are the same
        return dict(row=others[0]) if self.get('menu_pointer_on_row') else {}

    def help_buttons(self):
        """Left, top, width and height of the buttons of the encyclopaedia: Back, Forward, Home, Close, the
        ends of the scroll handle, and the handle."""
        first, = struct.unpack('<H', self.o.read(0x5A21CE, 2))
        return [struct.unpack('<4h', self.o.read(0x5A2348 + 17 * (first + i), 8)) for i in range(7)]

    @property
    def limiters(self): return self.o.u8(STATE + offset('game_state', 'frame_limiters'))

    def renewed(self):
        """The info panels under the pointer. The original has given them their full time in its last picture."""
        at, length = address('info_panels'), size('info_panel')
        records = [self.o.read(at + length * i, length) for i in range(32)]
        return [i for i, r in enumerate(records) if value('info_panel', 'used', r)
                and value('info_panel', 'phase', r) == 1
                and value('info_panel', 'frames_left', r) == value('info_panel', 'stay_frames', r)]

    def link(self):
        """The link of the encyclopaedia under the pointer, as the original has drawn it."""
        for name, contents in (('help_contents', True), ('help_page', False)):
            topic, left, top, right, bottom = struct.unpack(
                '<5i', self.o.read(address(name) + offset('help_text', 'link'), 20))
            if topic != -1 and left <= self.pointer[0] < right and top <= self.pointer[1] < bottom:
                return dict(topic=topic, contents=contents)
        return None

    @staticmethod
    def both_local(at, theirs, ours):
        """Whether both have the address of a local here."""
        place = (at - ARGUMENTS) % ARGUMENTS_SIZE & ~3
        start = at - DATA[0] - (at - ARGUMENTS) % ARGUMENTS_SIZE + place
        a, b = (struct.unpack_from('<I', memory, start)[0] for memory in (theirs, ours))
        return place == LOCAL and a in THEIR_STACK and b in OUR_STACK

    def compare(self, theirs, ours):
        """New differences, as text."""
        if theirs == ours:
            return []
        a, b = np.frombuffer(theirs, np.uint8), np.frombuffer(ours, np.uint8)
        state = theirs[STATE - DATA[0]:][:STATE_SIZE]
        found = []
        renewed = {address('info_panels') + size('info_panel') * i + offset('info_panel', 'frames_left')
                   for i in self.renewed()}
        in_globe, self.in_globe = self.in_globe, theirs[address('draw_mode') - DATA[0]] == 2
        in_globe |= self.in_globe
        for i in map(int, np.flatnonzero((a != b) & self.mask)):
            at = DATA[0] + i
            if at in self.known or 0 <= at - STATE < STATE_SIZE and filler(at - STATE, state):
                continue
            if (at - SEEN) % OBJECT_SIZE == 0 and 0 <= at - SEEN < OBJECTS_SIZE and a[i] ^ b[i] == 1:
                continue  # the drawing notes what it has drawn
            if at == address('render_state_flags') and int(a[i] ^ b[i]) in (LAND_CHANGED, *GLOBE_BITS * in_globe):
                continue
            if at in renewed:
                continue
            if in_globe and at in CELLS:
                continue
            if ARGUMENTS <= at < ARGUMENTS + 32 * ARGUMENTS_SIZE and self.both_local(at, theirs, ours):
                continue
            self.known.add(at)
            found.append(f'{named(at, theirs)}: {a[i]} -> {b[i]}')
        return found


class Hands:
    """A player with random but sensible hands. Each method yields the keys of one tick after the other."""

    def __init__(self, pair, seed):
        self.pair, self.random = pair, random.Random(seed)

    def move(self, dx, dy):
        x, y = self.pair.pointer
        self.pair.pointer = max(0, min(639, x + dx)), max(0, min(479, y + dy))

    def look_at(self, record, near=0):
        """Put the pointer on an object in the world, or on the ground near it."""
        r, pair = self.random, self.pair
        x, y = (value('object', axis, record) & 0xFFFF for axis in 'xy')
        kind, number = value('object', 'class', record), value('object', 'id', record)
        pair.pointer = r.randrange(140, 600), r.randrange(40, 440)
        under = dict(ground=dict(x=x + r.randint(-near, near) & 0xFFFF, y=y + r.randint(-near, near) & 0xFFFF))
        if not near:
            under['person' if kind == PERSON else 'thing'] = number
        pair.under = under
        return under

    def anything(self):
        r, pair = self.random, self.pair
        own = pair.objects(PERSON, 0)
        pools = own, own, pair.objects(PERSON), pair.objects(BUILDING), pair.objects(SCENERY), pair.objects(VEHICLE)
        pool = r.choice([p for p in pools if p])
        self.look_at(r.choice(pool), r.choice((0, 0, 0, 2500)))

    def held(self, modifier, keys):
        """Press keys while a modifier is down."""
        if modifier:
            yield [(modifier, 1)]
        yield from keys
        if modifier:
            yield [(modifier, 0)]

    def press(self, code, ticks=1):
        yield [(code, 1)]
        yield from [[]] * ticks
        yield [(code, 0)]

    def click(self):
        """Click on something in the world."""
        r = self.random
        self.anything()
        yield []
        yield from self.held(r.choice((0, 0, 0, SHIFT, CTRL, ALT)), self.press(r.choice((LEFT, LEFT, LEFT, RIGHT))))
        yield from [[]] * r.randrange(3)

    def rest(self):
        """Leave the pointer on something until its tooltip shows."""
        self.anything()
        yield from [[]] * self.random.choice((15, 50))

    def drag(self):
        """Draw a box around people."""
        r, pair = self.random, self.pair
        own = pair.objects(PERSON, 0)
        if not own:
            return
        under = self.look_at(r.choice(own), 1500)
        dx, dy = r.randrange(-400, 400), r.randrange(-400, 400)
        yield []
        modifier = r.choice((0, 0, CTRL))
        if modifier:
            yield [(modifier, 1)]
        yield [(LEFT, 1)]
        for _ in range(8):
            ground = under['ground']
            under = pair.under = dict(ground=dict(x=ground['x'] + dx & 0xFFFF, y=ground['y'] + dy & 0xFFFF))
            self.move(dx // 40, dy // 40)
            yield []
        yield [(LEFT, 0)]
        if modifier:
            yield [(modifier, 0)]

    def panel(self):
        """Click somewhere on the control panel, or hold it."""
        r = self.random
        self.pair.under = {}
        self.pair.pointer = r.randrange(100), r.choice((r.randrange(480), r.randrange(180, 480)))
        yield []
        yield from self.held(r.choice((0, 0, SHIFT, CTRL)),
                             self.press(r.choice((LEFT, LEFT, LEFT, RIGHT)), r.choice((1, 1, 3, 5, 6, 7, 9))))
        yield from [[]] * r.randrange(3)

    def tab(self):
        """Open a tab and use what is in it: a spell or building goes to the world."""
        r = self.random
        self.pair.under = {}
        self.pair.pointer = r.randrange(4, 96), r.randrange(88, 110)
        yield from self.press(LEFT)
        self.pair.pointer = r.randrange(4, 96), r.randrange(215, 470)
        yield []
        yield from self.press(LEFT)
        yield from self.click()

    def key(self):
        r = self.random
        if r.random() < .7:
            self.anything()
        yield from self.held(r.choice((0, 0, 0, SHIFT, CTRL)), self.press(r.choice(USED), r.choice((1, 1, 6))))

    def message(self):
        """Click on a message tab."""
        r, o = self.random, self.pair.o
        places = [struct.unpack('<i', o.read(address('messages') + i * size('message') + offset('message', 'y'), 4))[0]
                  for i in range(32)]
        self.pair.under = {}
        self.pair.pointer = r.randrange(100, 130), max(0, min(479, r.choice(places) * 480 // 65536 + r.randrange(24)))
        yield []
        yield from self.held(r.choice((0, 0, SHIFT)), self.press(r.choice((LEFT, RIGHT))))

    def box(self):
        """Answer the open message box."""
        r, o = self.random, self.pair.o
        yield from [[]] * 4
        places = struct.unpack('<12i', o.read(address('message_box_places'), 48))
        count = max(1, min(3, o.u8(address('message_box_buttons'))))
        button = r.randrange(count)
        if r.random() < .5:
            yield from self.press(KEYS['enter'])
        else:
            left, top, right, bottom = places[4 * button:][:4]
            self.pair.pointer = (left + right) // 2, (top + bottom) // 2
            yield from self.press(LEFT)
        yield from [[]] * 6

    def entry(self):
        """Click on an entry of an info panel."""
        r, pair = self.random, self.pair
        things = [t for kind in (PERSON, BUILDING, VEHICLE) for t in pair.objects(kind, 0)]
        if not things:
            return
        thing = r.choice(things)
        self.look_at(thing)
        kind = value('object', 'class', thing)
        numbers = dict([(BUILDING, (-1, 0, 1, 2)), (VEHICLE, (-2, 0, 1))]).get(kind, (0,))
        pair.under = dict(pair.under, explains=0x35F,
                          entry=dict(object=value('object', 'id', thing), number=r.choice(numbers)))
        yield []
        yield from self.press(r.choice((LEFT, RIGHT)))

    def middle(self):
        """Drag the camera with the middle button."""
        r, pair = self.random, self.pair
        self.anything()
        pair.pointer = r.randrange(200, 500), r.choice((200, 440))
        yield [(MIDDLE, 1)]
        for _ in range(6):
            self.move(r.randrange(-20, 20), r.randrange(-9, 9))
            yield []
        yield [(MIDDLE, 0)]
        yield from [[]] * 5

    def globe(self):
        """To the world view, turn it, go somewhere, and back."""
        r, pair = self.random, self.pair
        self.anything()
        yield from self.press(KEYS['enter'])
        yield from [[]] * 45
        pair.pointer = r.randrange(250, 450), r.randrange(150, 330)
        yield [(LEFT, 1)]
        for _ in range(6):
            self.move(r.randrange(-15, 15), r.randrange(-15, 15))
            yield []
        yield [(LEFT, 0)]
        yield from [[]] * 5
        if r.random() < .5:
            yield from self.press(RIGHT)
        else:
            yield from self.press(KEYS['enter'])
        yield from [[]] * 45

    def help(self):
        """Ask for help about something and read the encyclopaedia."""
        r, pair = self.random, self.pair
        pair.under, pair.pointer = {}, (r.randrange(64, 96), r.randrange(100, 125))
        if r.random() < .5:
            yield from self.press(KEYS['f1'])
        else:
            self.anything()
            yield [('call', 'click_help_button')]
            yield from self.press(LEFT)
        for _ in range(8):
            pair.under, pair.pointer = {}, (r.randrange(110, 630), r.randrange(20, 460))
            what = r.choice(('anywhere', 'contents', 'button', 'button', 'handle'))
            left, top, width, height = pair.help_buttons()[6 if what == 'handle' else r.choice((0, 0, 1, 2, 3, 4, 5))]
            if what == 'contents':
                pair.pointer = r.randrange(120, 300), r.randrange(50, 220)
            elif what != 'anywhere' and width:
                pair.pointer = left + width // 2, top + height // 2
            yield []
            yield []
            yield [(LEFT, 1)]
            for _ in range(r.choice((1, 4))):
                if what == 'handle':
                    self.move(0, r.randrange(-20, 40))
                yield []
            yield [(LEFT, 0)]
        yield from self.press(KEYS['f1'])
        yield from [[]] * 3

    def resume(self):
        """Close what holds the game up: the encyclopaedia, or a pause."""
        reading = self.pair.o.call(FUNCTION['window_is_open'], 2)
        self.pair.under = {}
        yield from self.press(KEYS['f1' if reading else 'p'])
        yield from [[]] * 8

    def escape(self):
        """Open or close the menu, sometimes with more in the same tick, which goes where Esc goes."""
        esc = KEYS['esc']
        self.pair.under, self.pair.pointer = {}, (630, 5)
        extra = self.random.choice(((), (SHIFT,), (LEFT,), (RIGHT, CTRL)))
        if self.random.random() < .5:
            yield from self.press(esc)
        else:
            yield [(esc, 1), (esc, 0)] + [(code, 1) for code in extra]
            yield [(code, 0) for code in extra]

    def script(self):
        """A script opens a tab and disables the others."""
        yield [('call', 'script_open_tab', self.random.randrange(3))]
        yield []

    def menu(self):
        """Use the menu over the game, by keys or mouse, without leaving the level."""
        r, pair = self.random, self.pair
        pair.under = {}
        if not pair.get('level_flags_1') >> 31:
            yield from self.escape()
        number = pair.get('menu')
        rows = [row for row in SAFE_ROWS.get(number, ()) if not pair.item(number, row)['flags'] & 3]
        if not rows or r.random() < .2:
            yield from self.escape()
        elif r.random() < .5:
            y = pair.item(number, r.choice(rows))['y'] * 480 >> 16
            pair.pointer = r.randrange(280, 440), y + r.randrange(4, 12)
            yield []
            yield []
            yield [(LEFT, 1)]
            for _ in range(r.randrange(3)):
                self.move(r.randrange(-30, 30), 0)
                yield []
            yield [(LEFT, 0)]
        else:
            for _ in range(r.randrange(4)):
                yield from self.press(KEYS[r.choice(('up', 'down', 'down'))])
            chosen = pair.o.u32(address('menus') + size('menu') * number + offset('menu', 'chosen'))
            if chosen in rows:
                yield from self.press(KEYS['enter'])
        yield from [[]] * 2

    def reward(self):
        """A reward or mana flies to the control panel."""
        r, pair = self.random, self.pair
        record = bytearray(OBJECT_SIZE)
        kind = r.choice((2, 11, 5))
        record[0x7C], record[0x74] = kind, r.randrange(1, 5)
        pair.o.write(pair.scratch, bytes(record))
        call = r.choice((('start_reward_flight', pair.scratch), ('start_reward_flight', pair.scratch),
                         ('start_death_mana_flight', 0, 1), ('start_death_mana_flight', 2, 0),
                         ('start_foreign_mana_flight', 1, 3)))
        yield [('call', *call)]
        yield from [[]] * r.choice((10, 90))
        if r.random() < .5:
            yield from self.press(KEYS['space'])
        yield from [[]] * r.choice((5, 130))


KINDS = dict(click=30, drag=10, panel=18, tab=12, key=22, rest=5, message=4, entry=6, middle=4, globe=2, help=3,
             reward=3, menu=2, script=1)


def habits(text):
    """What the player does more or less often than usual, such as help=30,menu=20."""
    found = {name: int(weight) for name, weight in (one.split('=') for one in text.split(','))}
    if unknown := found.keys() - KINDS.keys():
        raise ValueError(f'unknown: {unknown}')
    return found


def pieces(keys):
    """Our page never lets go of a key or button in the tick of its press."""
    ticks = [[]]
    for code, down in keys:
        if Browser.page and not down and (code, 1) in ticks[-1]:
            ticks.append([])
        ticks[-1].append((code, down))
    return ticks


def play(pair, hands, ticks, show, more):
    """Returns the differences of the first tick that has any."""
    kinds = KINDS | more
    names, weights = list(kinds), list(kinds.values())
    while pair.ticks < ticks:
        box = pair.o.u8(address('message_box_state')) in (2, 3)
        paused = pair.get('session_flags') & 2 and hands.random.random() < .3
        menu = pair.get('level_flags_1') >> 31
        what = 'menu' if menu else 'box' if box else 'resume' if paused else hands.random.choices(names, weights)[0]
        if show:
            print(f'  tick {pair.ticks}, turn {pair.picture.turn}: {what}', flush=True)
        steps, merged = getattr(hands, what)(), []
        while (step := next(steps, None)) is not None or merged:
            merged = merged + (step or [])
            # Quick hands do more in one tick. Not in the menu: the next step looks at what the last one did
            if step is not None and what != 'menu' and hands.random.random() < .15:
                continue
            step, merged = merged, []
            calls = [one[1:] for one in step if one[0] == 'call']
            if show and step:
                print('   ', step, pair.pointer, pair.under, flush=True)
            for keys in pieces([one for one in step if one[0] != 'call']):
                if found := pair.tick(keys, calls):
                    return found
                calls = ()
            if pair.ticks >= ticks:
                break
    return []


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--ticks', type=int, default=300)
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--opening', action='store_true')
    parser.add_argument('--more', type=habits, default={})
    parser.add_argument('--page', choices=('new', 'original'))
    parser.add_argument('--show', action='store_true')
    options = parser.parse_args()
    Browser.page = options.page
    pair = Pair(options.game, options.mission, options.opening)
    try:
        found = play(pair, Hands(pair, options.seed), options.ticks, options.show, options.more)
    except (Halt, RuntimeError) as error:
        found = [str(error)[:600]]
    result = f'tick {pair.ticks}, turn {pair.picture.turn}: {len(found)} bytes differ' if found else \
        f'the same for {pair.ticks} ticks, to turn {pair.picture.turn}'
    print(f'mission {options.mission} seed {options.seed}: {result}')
    print(*(f'  {line}' for line in found[:20]), sep='\n', end='\n' if found else '')
    sys.exit(bool(found))


if __name__ == '__main__':
    main()
