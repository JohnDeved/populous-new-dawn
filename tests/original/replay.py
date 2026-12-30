"""Plays a recorded game in the original, and beside it with our engine in WebAssembly.

python tests/original/replay.py GAME_FOLDER FILE [--ticks N] [--every 1] [--confirm FOLDER]

Build first with engine/build.py wasm; needs node 24. FILE is a recording, or the report of a player as it
is, see tests/README.md. tests/player/games.ts makes some without a page. The original starts the mission and runs its own main
loop, with a pretend graphics card (picture.py), and gets what the page gave to its engine, at the same
places. After every tick all data that our C code knows must agree, as in input.py; the first difference
is told as turn, object and field. The state must also have the sums that the page wrote down.
tests/original/replay.ts is the other half.

It takes about as long as the game did. --every 100 compares only after each so many ticks, and prints
how far it is. The first difference then lies somewhere in between.

--confirm writes a copy of the recording with the sums of the original in place of the page's, after every
eighth turn. The original never changes, so such a recording need not be played in it again: ours has to
reach its sums, and tests/original/replay.ts sees that in seconds. Sums of the page that a later repair of the engine
has made wrong are replaced too: the orders of the player are the recording, and both games must agree.
"""
import argparse
import base64
import gzip
import json
import struct
import sys
import time
import zipfile
from pathlib import Path

import numpy as np
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

import input
from host import Halt
from input import CLICKABLE, DATA, Pair, named, watched
from names import FUNCTIONS, address, offset, size
from original import OBJECT_COUNT, OBJECT_SIZE, STATE, STATE_SIZE
from picture import FRAME, FRAME_DEADLINES, FRAME_DRAWN, FRAME_END, FUNCTION, POINTER, Picture
from swap import filler

HERE = Path(__file__).parent
FIRST_STEP = 0x4A4AF2  # in draw_main: a new mission is loaded, and what belongs to a tick begins
CAMERA_MOVED = 0x43E25E  # behind the one call of step_camera_input
TURN_ENDS = 0x4A4B6F  # behind the one call of main_loop_outer
GLOBE = 2
MOUSE_MODE = 0x20  # bit of menu_flags
SLIDER = 13  # kind of row in a menu
OPTIONS = 0x3E0000  # bits of level_flags, GAME_OPTIONS in bridge/input.ts
SUM_EVERY = 8  # turns, for --confirm
LOADS = [2, 1]  # interface_state and interface_state_3 before the first picture of a mission
MIX = 0x9E3779B1
ATTACK = 0x1C  # the order "attack an object"
NEW_ROUTE = 0xB8654  # the route that is being built
REWARD = 6, 2  # class and model. The drawing notes there where it is on the screen (0046f080)
REWARD_PLACE = range(0x68, 0x6C)
# Addresses of what the original has loaded itself: pictures of tiles that move, of the globe and of the
# control panel, and room for letters. Ours has none
LOADED = *((address('tile_animations') + at, 4) for at in range(0, 500, 20)), (address('globe_tex_struct') + 0x24, 8), \
    (address('semaphore') + 0x54, 4), (address('screen_sprite_mem') + 0x54, 4), (address('font_temp_mem_ptr'), 4)
FREE = 0  # class of a free record, which keeps the rest until a new object clears it
SLOW = (2, 14), (4, 20), (1, 24)  # pictures per second by the bits of frame_limiters; the first one counts
# What the pointer is on. In the world view the original finds it itself as it draws, and also if it draws
# the land. Ours is told by the page, and so both get that before each tick
POINTED = ('target_cell', 4), ('pointer_cell_x', 0x2E), ('preview_cell', 4), ('render_state_flags', 4), \
    ('rebuild_all_near_tiles', 4)
# The drawing also takes random numbers of this kind
FROM_OURS = [(address(name), address(name) + length) for name, length in (('cosmetic_random', 4), *POINTED)]
# The original sets some of these when it draws a new mission for the first time
FIRST_PICTURE = 'spell_shots_moved', 'globe_tex_struct', 'landscape_texture_minimap', 'pal0_mem_2_size'
# These too, and they change later: textures of models, which tests/original/input.py compares, and names of files
CHANGED_BY_PICTURES = ('bl320_sprite_bank_1', 1024), ('bl320_sprite_bank_2', 1024), ('global_string_buffer', 270)
# These only draw. Without them the original plays several times as fast
DRAWS = '''draw_glyph_d3d draw_sprite draw_sprite_scaled draw_line draw_wide_line draw_vertical_line fill_rect
    draw_window_frame draw_button_frame'''.split()


def read(file):
    """The recording in a file, or in the report of a player."""
    if zipfile.is_zipfile(file):
        with zipfile.ZipFile(file) as report:
            packed = report.read('recording.gz')
    else:
        packed = Path(file).read_bytes()
    return json.loads(gzip.decompress(packed))


def copied(memory):
    """The parts of the memory in a recording that did not begin with the mission: address and content."""
    head, content = gzip.decompress(base64.b64decode(memory)).split(b'\n', 1)
    for start, length in json.loads(head)['parts']:
        yield start, content[:length]
        content = content[length:]


def checksum(state):
    """One number for the state, as in app/developer/recording.ts."""
    content = bytearray(state)
    for at in never_set(content):
        content[at] = 0
    flags = offset('game_state', 'objects') + offset('object', 'render_flags')
    for at in range(flags, flags + OBJECT_COUNT * OBJECT_SIZE, OBJECT_SIZE):
        content[at] &= 0xFE
    for at in reward_places(content):
        content[at] = 0
    words = np.frombuffer(content, np.uint32)
    factors = np.arange(len(words), dtype=np.uint32) * np.uint32(MIX) | np.uint32(1)
    return int((words * factors).sum(dtype=np.uint32))


def never_set(state):
    """Places that the original fills with what lies in its memory by chance, see swap.filler. In this program
    host.py sets those of ATTACK, but the page leaves them out of its sums."""
    tables = ('orders', 'order', 800, (8, 9)), ('routes', 'route', 401, (7, 11)), \
        ('failed_routes', 'failed_route', 8, (4, 5, 8, 9))
    for name, record, count, places in tables:
        start = offset('game_state', name)
        for at in range(start, start + count * size(record), size(record)):
            yield from (at + i for i in places if filler(at + i, state) or name == 'orders' and state[at] == ATTACK)
    yield from (NEW_ROUTE + 7, NEW_ROUTE + 11)


def reward_places(state):
    """Only the start of a reward's flight reads them, and that is in the recording."""
    start = offset('game_state', 'objects')
    objects = np.frombuffer(state, np.uint8, OBJECT_COUNT * OBJECT_SIZE, start).reshape(-1, OBJECT_SIZE)
    kind, model = (objects[:, offset('object', name)] for name in ('class', 'model'))
    return [start + int(i) * OBJECT_SIZE + at
            for i in np.flatnonzero(np.isin(kind, (REWARD[0], FREE)) & (model == REWARD[1])) for at in REWARD_PLACE]


class Browser(input.Browser):
    """tests/original/replay.ts. It begins with the memory that the original has now, or `alone` with its own."""

    def __init__(self, file, o, alone=False):
        self.command, self.alone = (HERE / 'replay.ts', '--memory', file), alone
        super().__init__(o)

    def tick(self, message=None, ranges=(DATA,)):
        """Play a tick. Keeps these parts of the memory after it, each from a first to a last address."""
        if self.alone:
            message = None
        answer = self.ask(dict(message or {}, ranges=ranges))
        if len(answer) != sum(end - start for start, end in ranges):
            raise RuntimeError(answer.decode())
        self.parts = []
        for start, end in ranges:
            self.parts.append((start, end, answer[:end - start]))
            answer = answer[end - start:]

    def read(self, at, length):
        start, _, content = next(part for part in self.parts if part[0] <= at < part[1])
        return content[at - start:at - start + length]

    @property
    def memory(self): return self.parts[0][2]


class Replay(Pair):
    """Both games, side by side."""

    def __init__(self, game, file):
        self.file = file
        self.recording = recording = read(file)
        self.picture = picture = Picture(game)
        self.o = o = picture.o
        picture.turning = not recording['land']  # do not draw the land
        picture.answer(FUNCTION['measure_frame_rate'], 0)
        # The recording says where the pointer is. A browser cannot move it, for example after a click on the map
        for name in ('move_mouse_pointer', *DRAWS):
            self._leave_out(FUNCTION[name])
        # It also says which info panels stay open. The original gives them their time again while it draws
        o.write(0x507792, b'\x90' * 4)
        self.moments = {moment['tick']: moment for moment in recording['moments']}
        self.turns = set(np.cumsum(recording['turns']) - 1)
        self.ticks, self.now, self.told, self.button, self.under = 0, {}, {}, 0, {}
        self.dropped = self.to_menu = self.panning = False
        self.end = None
        self._begin()
        self.mask, self.known, self.in_globe = watched(land_view=True), set(), False
        # When a menu was touched last, by the clock of the original. The page has another one
        for name, length in (*CHANGED_BY_PICTURES, ('menu_idle_since', 4)):
            self.mask[address(name) - DATA[0]:address(name) - DATA[0] + length] = False
        self.browser = Browser(file, o)
        # The original has done this before it loaded the mission. Ours will do it in the first tick
        o.set_u32(address('frame_counter'), recording['frames'] + 1)
        o.call(FUNCTION['step_animated_tiles'])
        for at, hook in {FUNCTION['next_input_event']: self._drop, FUNCTION['forget_input']: self._drop,
                         FUNCTION['locate_pointer_in_cell']: self._ground_point,
                         FUNCTION['apply_pointer_move_request']: self._keep,
                         FUNCTION['step_pointer_input']: self._start_drag,
                         FUNCTION['step_camera_input']: self._keep_camera, CAMERA_MOVED: self._move_camera,
                         FUNCTION['reward_flight_start_point']: self._start_flight,
                         FUNCTION['step_reward_flights']: self._reward_flights,
                         FUNCTION['main_loop_outer']: self._turn,
                         FIRST_STEP: self._stop, FUNCTION['deliver_input_events']: self._stop}.items():
            o.cpu.hook_add(UC_HOOK_CODE, hook, begin=at, end=at)
        o.cpu.ctl_flush_tb()

    def _leave_out(self, at):
        """Let a function return at once, in the program itself: that is faster than a hook."""
        code = self.o.read(at, FUNCTIONS[at]['size'])
        self.o.write(at, code[-1:] if code[-1] == 0xC3 else code[-3:])

    def _begin(self):
        """Start the mission, up to its first tick."""
        o, recording, picture = self.o, self.recording, self.picture
        picture.frames(1)
        for name in 'frames_last_second', 'frame_rate_without_limit':
            o.set_u32(address(name), 40)
        o.set_u32(address('frame_counter'), recording['frames'])  # the new objects remember it
        o.milliseconds = recording['milliseconds']
        memory = recording.get('memory')
        if recording['start'] == 'tutorial':
            o.call(FUNCTION['start_tutorial_from_menu'])
        elif recording['start'] == 'campaign' and not memory:
            o.call(FUNCTION['start_campaign'])
            o.write(address('campaign_record'), bytes.fromhex(recording['campaign']))
            o.call(FUNCTION['start_campaign_level'], recording['mission'])
            o.call(FUNCTION['set_interface_state_2_3'], 2)
        else:
            o.set_u16(address('level_number'), recording['mission'])
            o.call(FUNCTION['start_single_level'])
        states = [address(name) for name in ('interface_state', 'interface_state_3')]
        while [*map(o.u8, states)] != LOADS:
            picture.frame()
        o.set_u32(address('frame_counter'), recording['frames'] - 1)
        o.cpu.context_restore(picture.loop)
        o.run(FRAME, FIRST_STEP)
        if (screen := [o.u16(address(name)) for name in ('screen_width', 'screen_height')]) != [640, 480]:
            raise Halt(f'the original plays at {screen}')
        o.milliseconds = recording['milliseconds']
        if memory:
            loaded = [(at, o.read(at, length)) for at, length in LOADED]
            for start, content in copied(memory):
                o.write(start, content)
            for at, content in loaded:
                o.write(at, content)
        else:
            o.set_u32(STATE + offset('game_state', 'random'), recording['random'])
            o.set_u32(STATE + offset('game_state', 'level_clock'), recording['milliseconds'])
        if 'options' in recording:
            flags = address('level_flags')
            o.set_u32(flags, o.u32(flags) & ~OPTIONS | recording['options'])
        self.started = o.cpu.context_save()

    # What the page does --------------------------------------------------------
    def take(self, step):
        kind, *values = step
        o = self.o
        if kind == 'point':
            self.point_at(values[0])
        elif kind == 'button':
            self.button = values[0]
        elif kind == 'hurry':
            self.hurry_order()
        elif kind == 'call':
            o.call(FUNCTION[values[0]], *map(int, values[1:]))
        elif kind == 'bits':
            name, mask, bits = values
            o.set_u32(address(name), o.u32(address(name)) & ~mask | bits)
        elif kind in ('key', 'mouse') and not self.dropped:
            code, down = values
            x, y = struct.unpack('<2i', o.read(POINTER, 8))
            if kind == 'key':
                o.call(FUNCTION['menu_key' if self.to_menu else 'handle_key'], code, down, 0)
            elif self.to_menu:
                o.call(FUNCTION['menu_mouse_button'], code, down, x, y, 0)
            else:
                o.call(FUNCTION['handle_mouse_button'], code, down, x, y, 0)

    def hurry_order(self):
        """Improved gameplay, as hurryOrder in bridge/game.ts."""
        o = self.o
        number = o.u8(address('player_tribe'))
        tribe = STATE + offset('game_state', 'tribes') + number * size('tribe')
        order = address('temp_tribe_command_buffer') + number * size('order_packet')
        if not o.u8(tribe + offset('tribe', 'active')) or not o.u8(order + offset('order_packet', 'command')):
            return
        o.call(FUNCTION['process_tribe_cmd'], tribe, order)
        o.call(FUNCTION['clear_staged_packets'])
        selected = o.call(FUNCTION['count_selected_people'], tribe)
        o.set_u32(tribe + offset('tribe', 'selected_count'), selected)

    def point_at(self, point):
        super().point_at(point)
        o, self.under, link = self.o, point, point.get('link')
        o.set_u16(address('window_button'), point.get('button', -1))
        o.set_u8(address('info_panel_pointed'), 2 if point.get('panel') else 0)
        if point.get('onWorld'):
            o.set_u32(address('pointer_on_panel'), 0)
        for number in point.get('stays', ()):
            panel = address('info_panels') + size('info_panel') * number
            if o.u8(panel + offset('info_panel', 'phase')) == 1:
                stay = o.read(panel + offset('info_panel', 'stay_frames'), 2)
                o.write(panel + offset('info_panel', 'frames_left'), stay)
        for name, contents in ('help_page', False), ('help_contents', True):
            here = link and link['contents'] == contents
            text = address(name) + offset('help_text', 'link')
            o.set_u32(text, link['topic'] if here else -1)
            if here:
                o.write(text + 4, struct.pack('<4i', 0, 0, 0x7FFFFFFF, 0x7FFFFFFF))
        if self.menu_open:
            self.point_at_row(point.get('row'))
        o.call(FUNCTION['resolve_pointer_target'])

    def point_at_row(self, pointed):
        o, menu = self.o, address('menus') + size('menu') * self.get('menu')
        if not self.get('menu_flags') & MOUSE_MODE:
            pointed = None  # as bridge/input.ts
        o.set_u32(address('menu_pointer_on_row'), pointed is not None)
        for row in range(o.u32(menu + offset('menu', 'row_count'))):
            kind, item = struct.unpack('<2I', o.read(o.u32(menu + offset('menu', 'rows')) + 8 * row, 8))
            if kind in CLICKABLE:
                o.set_u32(item + offset('menu_item', 'pointed'), row == pointed)
            if kind == SLIDER:  # the page shows none, but the original has drawn it
                o.set_u32(item + offset('menu_item', 'pointed'), 0)
                o.set_u32(item + offset('menu_item', 'handle_pointed'), 0)

    @property
    def menu_open(self): return self.get('level_flags_1') >> 31

    def run(self, start, end):
        """The emulator does not stop at a place that it has run through before, so a hook does."""
        self.end = end
        self.o.run(start, end)
        self.end = None

    # Hooks -------------------------------------------------------------------------
    def _stop(self, cpu, at, *_):
        if at == self.end:
            cpu.emu_stop()

    def _drop(self, *_): self.dropped = True

    def _return(self, value, places=0):
        """Leave the function that begins now."""
        cpu = self.o.cpu
        stack = cpu.reg_read(UC_X86_REG_ESP)
        cpu.reg_write(UC_X86_REG_EAX, value & 0xFFFFFFFF)
        cpu.reg_write(UC_X86_REG_ESP, stack + 4)
        cpu.reg_write(UC_X86_REG_EIP, self.o.u32(stack))

    def _turn(self, *_):
        """The recording says which ticks have a turn, not the clock."""
        if self.ticks not in self.turns:
            return self._return(0)
        o = self.o
        o.milliseconds += 1000 // o.u8(address('turns_per_second')) + 1
        o.set_u32(address('ticks_1'), o.milliseconds - 1)

    def _start_drag(self, *_):
        self.o.write(address('camera_drag_x'), self.o.read(POINTER, 8))

    def camera(self):
        o = self.o
        tribe = STATE + offset('game_state', 'tribes') + o.u8(address('player_tribe')) * size('tribe')
        return tribe + offset('tribe', 'camera_x'), tribe + offset('tribe', 'camera_angle')

    def _keep_camera(self, *_):
        o, (place, angle) = self.o, self.camera()
        self.place = (*struct.unpack('<2H', o.read(place, 4)), o.u16(angle))
        self.globe = struct.unpack('<2i', o.read(address('globe_tex_struct') + offset('tex_struct_1', 'x'), 8))

    def _move_camera(self, cpu, *_):
        """The camera goes the way that the player's hands made, as in app/controls/camera.ts."""
        o, stack = self.o, cpu.reg_read(UC_X86_REG_ESP)
        if self.panning:
            self.panning = False
            return cpu.reg_write(UC_X86_REG_ESP, stack + 8)
        way = self.now.get('hands', (0, 0, 0))
        place, angle = self.camera()
        o.write(place, struct.pack('<2H', *(self.place[i] + way[i] & 0xFFFF for i in range(2))))
        o.set_u16(angle, self.place[2] + way[2] & 0x7FF)
        if o.u16(address('draw_mode')) != GLOBE:
            return
        now = struct.unpack('<2i', o.read(address('globe_tex_struct') + offset('tex_struct_1', 'x'), 8))
        pan = [self.globe[i] + way[i] - now[i] & 0xFFFFFFFF for i in range(2)]
        if any(pan):
            self.panning = True
            o.write(stack - 12, struct.pack('<3I', CAMERA_MOVED, *pan))
            cpu.reg_write(UC_X86_REG_ESP, stack - 12)
            cpu.reg_write(UC_X86_REG_EIP, FUNCTION['pan_globe'])

    def _start_flight(self, cpu, *_):
        if not self.flights:
            return
        x, y, seen = self.flights.pop(0)
        self.o.write(self.o.u32(cpu.reg_read(UC_X86_REG_ESP) + 4), struct.pack('<2h', x, y))
        self._return(seen)

    # Playing -----------------------------------------------------------------------
    def tick(self, whole=True):
        """One tick in both. `whole`: compare them after it. Returns what differs, as text."""
        o, picture, browser = self.o, self.picture, self.browser
        for at, end in FROM_OURS:
            o.write(at, browser.read(at, end - at))
        rate = next((rate for bit, rate in SLOW if self.limiters & bit), 40)
        o.set_u32(address('frames_last_second'), round(1000 / (1000 // rate)))
        browser.tick(ranges=(DATA,) if whole else FROM_OURS)
        rest = {when: [step for step in self.now.get(when, ()) if step[0] == 'point'] for when in ('before', 'during')}
        self.now = self.moments.get(self.ticks, rest)
        self.flights = [*self.now.get('flights', ())]
        if self.ticks:
            o.cpu.context_restore(picture.loop)
            self.run(FRAME, FIRST_STEP)
            self.started = o.cpu.context_save()
        self.told |= {step[1]: step[2:] for step in self.now.get('before', ()) if step[0] == 'set'}
        for name, values in self.told.items():
            o.write(address(name), struct.pack(f'<{len(values)}i', *values))
        if any(step[:2] == ['set', 'default_key_bindings'] for step in self.now.get('before', ())):
            o.call(FUNCTION['load_key_bindings'], 0)  # it asks lists that it has made from the table
        self.before = {}
        # The page did this before the tick, and new objects remember the picture
        frame = o.u32(address('frame_counter'))
        o.set_u32(address('frame_counter'), frame - 1)
        for step in self.now.get('before', ()):
            self.take(step)
        o.set_u32(address('frame_counter'), frame)
        self.dropped, self.to_menu = False, self.menu_open
        o.cpu.context_restore(self.started)
        self.run(FIRST_STEP, FUNCTION['deliver_input_events'])
        reading = o.cpu.context_save()
        self.deliver()
        o.cpu.context_restore(reading)
        self.run(FUNCTION['deliver_input_events'], FRAME_DRAWN)
        o.write(FRAME_DEADLINES[0], bytes(4))
        o.write(FRAME_DEADLINES[1], bytes(4))
        self.run(FRAME_DRAWN, FRAME_END)
        text = address('tooltip_text')
        if text - DATA[0] in self.before:  # else the next tick begins with the spaces
            o.write(text, self.before[text - DATA[0]])
        self.ticks += 1
        return self.differences() if whole else []

    def deliver(self):
        """The engine reads what the player did."""
        o = self.o
        locked = self.get('level_flags_1') & 0x10000000 or self.get('session_flags') & 4
        if self.button and not (self.dropped or self.to_menu or locked):
            o.set_u32(address('button_to_press'), self.button)
            o.call(FUNCTION['step_hud'])
        self.button = 0
        for step in self.now.get('during', ()):
            self.take(step)

    def start_differences(self):
        """How the state differs when each starts the mission itself."""
        theirs, ours = self.browser.memory, Browser(self.file, self.o, alone=True).memory
        changed = np.flatnonzero(np.frombuffer(theirs, np.uint8) != np.frombuffer(ours, np.uint8)) + DATA[0]
        return [f'{named(at, theirs)}: {theirs[at - DATA[0]]} -> {ours[at - DATA[0]]}'
                for at in map(int, changed) if STATE <= at < STATE + STATE_SIZE]

    def differences(self):
        """What differs now, as text."""
        theirs = bytearray(self.o.read(DATA[0], DATA[1] - DATA[0]))
        for at, content in self.before.items():
            theirs[at:at + len(content)] = content
        if self.recording['land'] or self.in_globe or theirs[address('draw_mode') - DATA[0]] == GLOBE:
            for at, end in FROM_OURS:
                theirs[at - DATA[0]:end - DATA[0]] = self.browser.read(at, end - at)
        for at in reward_places(theirs[STATE - DATA[0]:]):
            theirs[STATE - DATA[0] + at] = self.browser.memory[STATE - DATA[0] + at]
        for i in range(32):  # a message that is gone keeps its flags until a new one clears them
            message = address('messages') + i * size('message') - DATA[0]
            if theirs[message + offset('message', 'kind')] == 0:
                flags = slice(message + offset('message', 'flags'), message + offset('message', 'flags') + 4)
                theirs[flags] = self.browser.memory[flags]
        found = self.compare(theirs, self.browser.memory)
        if self.ticks == 1:
            found = [line for line in found if not line.startswith(FIRST_PICTURE)]
        return found

    def state(self): return self.o.read(STATE, STATE_SIZE)

    @property
    def turn(self): return self.picture.turn


def confirm(recording, file):
    """Write a recording that has the sums of the original."""
    file.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(recording | dict(confirmed=True), separators=(',', ':'), ensure_ascii=False)
    file.write_bytes(gzip.compress(text.encode(), mtime=0))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('file', type=Path)
    parser.add_argument('--ticks', type=int)
    parser.add_argument('--every', type=int, default=1)
    parser.add_argument('--confirm', type=Path, metavar='FOLDER')
    options = parser.parse_args()
    began = time.time()
    replay = Replay(options.game, options.file)
    recording = replay.recording
    sums, last = dict(recording['sums']), min(recording['ticks'], options.ticks or recording['ticks'])
    theirs, turns = [[0, checksum(replay.state())]], 0
    found = []
    if checksum(replay.state()) != sums[0]:
        found = ['the page began with another state', *replay.start_differences()]
    try:
        while replay.ticks < last and not found:
            whole = replay.ticks in (0, last - 1) or (replay.ticks + 1) % options.every == 0
            found = replay.tick(whole)
            turns += replay.ticks - 1 in replay.turns
            if replay.ticks == last or replay.ticks - 1 in replay.turns and turns % SUM_EVERY == 0:
                theirs.append([replay.ticks, checksum(replay.state())])
            if whole and options.every > 1:
                print(f'  tick {replay.ticks} of {last}, turn {replay.turn}, {time.time() - began:.0f} s', flush=True)
            if not found and not options.confirm and replay.ticks in sums and checksum(replay.state()) != sums[replay.ticks]:
                found = ['the page had another state here, but both games agree: something is missing in the recording']
    except (Halt, RuntimeError) as error:
        found = [str(error)[:600]]
    result = f'tick {replay.ticks}, turn {replay.turn}: {len(found)} bytes differ' if found else \
        f'the same for {replay.ticks} ticks, to turn {replay.turn}'
    print(f'{options.file.name}, mission {recording["mission"]}: {result}')
    print(*(f'  {line}' for line in found[:20]), sep='\n', end='\n' if found else '')
    if options.confirm and not found and last == recording['ticks']:
        confirm(recording | dict(sums=theirs), options.confirm / options.file.name)
    sys.exit(bool(found))


if __name__ == '__main__':
    main()
