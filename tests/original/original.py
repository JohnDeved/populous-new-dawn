"""One mission of the original game, stepped turn by turn."""
import hashlib
import struct

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ESP

from host import Original
from names import FUNCTION, address, offset, place, size, value

STATE = address('game_state')
STATE_SIZE = size('game_state')
RANDOM = STATE + offset('game_state', 'random')
TURN = STATE + offset('game_state', 'turn')
OBJECTS, OBJECT_COUNT = address('object_by_id'), 2000
OBJECT_SIZE = size('object')

TURNS_PER_SECOND, MISSION = 0x89D161, 0x89C6DD
COMMAND_BUFFER = 0x897997
FRAME, TURN_PLAYED = 0x897981, 0x89D163

HARDWARE = (
    0x42EF60,  # list video devices
    0x42F190,  # choose a video device
    0x4A3AC0,  # is the game running already?
    0x48B950,  # open the sound device
    0x413DB0,  # network lobby
    0x523170,  # opening movies
    0x458790,  # start the network
    0x5002E0,  # open the window
    0x458B00,  # network services
    0x429BA0,  # drawing surfaces
    0x4FCA00,  # mouse cursor
    0x4B6320,  # colours of a landscape, for the card
)


class Mission:
    def __init__(self, game, number, started=None, campaign=False):
        """`started` is called with the emulator when the program is ready to load a mission.
        `campaign`: begin a campaign and start the mission from the star map, not from the menu."""
        self.o = o = Original(game)
        o.call(o.entry, until=0x4A4450)
        for function in HARDWARE:
            o.skip(function)
        # The end of malloc_1. Small pieces lie in a bigger block of Windows
        o.cpu.hook_add(UC_HOOK_CODE, lambda cpu, *_: o.sizes.update(
            {cpu.reg_read(UC_X86_REG_EAX): o.u32(cpu.reg_read(UC_X86_REG_ESP) + 4)}), begin=0x526644, end=0x526644)
        o.skip(0x56D200, pop=4)    # Earthquake and Volcano switch the music here
        o.run(0x4A4450, 0x4A4586)  # the program's own startup, up to its main loop
        o.skip(FUNCTION['show_quick_defaults_row'])  # how fast is the processor?
        o.call(FUNCTION['set_up_menus'])  # a part of 458790
        if started:
            started(o)
        for name in ('frames_last_second', 'frame_rate_without_limit'):
            o.set_u32(address(name), 40)  # measured while the menu is open
        if campaign:
            for name in ('play_video', 'blank_screen'):
                o.skip(FUNCTION[name])
            o.call(FUNCTION['start_campaign'])
        self.start(number, campaign)

    def start(self, number, campaign=False):
        """Start a mission, also after another one."""
        o = self.o
        if campaign:
            o.call(FUNCTION['start_campaign_level'], number)
            o.call(FUNCTION['set_interface_state_2_3'], 2)
        else:
            o.set_u16(MISSION, number)
            o.call(FUNCTION['start_single_level'])
        # What its first picture does, before it draws (004a4960)
        o.call(FUNCTION['release_frame_limit'], 0xFF)
        o.call(FUNCTION['set_interface_state_3_1'])
        o.call(FUNCTION['load_landscape_colors'])
        o.call(FUNCTION['load_tiled_landscape'])
        o.call(FUNCTION['apply_view_preset'])
        o.call(FUNCTION['set_interface_state_3'], 3)
        o.call(FUNCTION['set_draw_mode'], o.u16(address('draw_mode')), 0)
        o.call(FUNCTION['queue_order_packet'])
        o.call(FUNCTION['clear_staged_packets'])

    def restart(self):
        """Restart Level in the menu over the game."""
        self.o.call(FUNCTION['open_pause_menu'])
        self.o.call(FUNCTION['restart_level'], 0)

    @property
    def turn(self): return self.o.u32(TURN)

    @property
    def random(self): return self.o.u32(RANDOM)

    def step(self, command=None):
        """Play one turn. A command is (kind, a, b); the game carries it out one turn later."""
        o, before = self.o, self.turn
        if command:
            kind, a, b = command
            o.write(COMMAND_BUFFER, struct.pack('<IIIBBB', 0, a & 0xFFFFFFFF, b & 0xFFFFFFFF, kind, 0, 0))
        o.milliseconds += 1000 // o.u8(TURNS_PER_SECOND) + 1
        self._begin_frame()
        o.call(0x43E3C0)           # queue each tribe's command
        o.call(0x4A5590)           # the main loop's turn step
        if self.turn != before + 1:
            raise RuntimeError(f'expected turn {before + 1}, got {self.turn}')
        o.call(0x4EE770)           # animations; people advance only in a frame with a turn

    def extra_frame(self):
        """A picture between two turns, as on a fast display."""
        self._begin_frame()
        self.o.call(0x4EE770)

    def _begin_frame(self):
        self.o.set_u32(FRAME, self.o.u32(FRAME) + 1)
        self.o.set_u8(TURN_PLAYED, 0)

    def state(self): return self.o.read(STATE, STATE_SIZE)

    def digest(self): return hashlib.sha256(self.state()).hexdigest()

    def objects(self):
        """Yield the record of each object on the map."""
        for at in struct.unpack(f'<{OBJECT_COUNT}I', self.o.read(OBJECTS, OBJECT_COUNT * 4)):
            if at and value('object', 'class', record := self.o.read(at, OBJECT_SIZE)):
                yield record


def first_difference(expected, actual):
    """Return (field, expected byte, actual byte) of the first difference between two states."""
    if expected == actual:
        return None
    at = next(i for i, (a, b) in enumerate(zip(expected, actual)) if a != b)
    return place('game_state', at, expected), expected[at], actual[at]
