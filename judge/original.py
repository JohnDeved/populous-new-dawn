"""One mission of the original game, stepped turn by turn."""
import hashlib
import struct

from host import Original
from names import address, offset, place, size, value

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
)


class Mission:
    def __init__(self, game, number, started=None):
        """`started` is called with the emulator when the program is ready to load a mission."""
        self.o = o = Original(game)
        o.call(o.entry, until=0x4A4450)
        for function in HARDWARE:
            o.skip(function)
        o.skip(0x56D200, pop=4)    # Earthquake and Volcano switch the music here
        o.run(0x4A4450, 0x4A4586)  # the program's own startup, up to its main loop
        if started:
            started(o)
        o.set_u16(MISSION, number)
        o.call(0x410D00)           # start a single-player mission
        o.call(0x429C70)           # its models, sprites and palettes
        o.call(0x4BD230)           # water waves and land textures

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
