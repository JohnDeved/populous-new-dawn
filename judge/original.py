"""One mission of the original game, stepped turn by turn."""
import hashlib
import struct

from host import Original

STATE, STATE_END = 0x89D178, 0x96EAD0  # the game's own state block; its saves store it
RANDOM, TURN, TURNS_PER_SECOND = 0x89D178, 0x89D188, 0x89D161
OBJECT_TABLE, OBJECT_SLOTS = 0x890390, 0x800
COMMAND_BUFFER, MISSION = 0x897997, 0x89C6DD
FRAME, TURN_PLAYED = 0x897981, 0x89D163
WRITABLE, WRITABLE_END = 0x596000, 0xD0B9A0

# Parts of the program that only reach hardware or the network.
SKIPPED = {
    0x42EF60: 'list video devices', 0x42F190: 'choose video device', 0x4A3AC0: 'single instance check',
    0x48B950: 'open sound device', 0x413DB0: 'network lobby', 0x523170: 'opening movies',
    0x458790: 'start network', 0x5002E0: 'open window', 0x458B00: 'network services', 0x429BA0: 'drawing surfaces',
    0x4FCA00: 'mouse cursor',
}


class Mission:
    def __init__(self, game, number):
        self.o = o = Original(game)
        o.call(o.entry, until=0x4A4450)
        for address in SKIPPED:
            o.replace(address)
        o.replace(0x56D200, pop=4)  # Earthquake and Volcano switch the music here
        o.run(0x4A4450, 0x4A4586)  # the program's own startup, up to its main loop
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

    def state(self): return self.o.read(STATE, STATE_END - STATE)

    def digest(self): return hashlib.sha256(self.state()).hexdigest()

    def memory_digest(self):
        """Every byte the program can write, not only the saved state."""
        return hashlib.sha256(self.o.read(WRITABLE, WRITABLE_END - WRITABLE)).hexdigest()

    def objects(self):
        """(slot, class, model, state, owner, x, y, height, health) of each live object."""
        o = self.o
        for slot, at in enumerate(struct.unpack(f'<{OBJECT_SLOTS}I', o.read(OBJECT_TABLE, OBJECT_SLOTS * 4))):
            if at:
                b = o.read(at, 0xB3)
                if b[0x2A]:
                    x, y, h = struct.unpack_from('<HHh', b, 0x3D)
                    yield slot, b[0x2A], b[0x2B], b[0x2C], struct.unpack_from('<b', b, 0x2F)[0], x, y, h, struct.unpack_from('<h', b, 0x6E)[0]
