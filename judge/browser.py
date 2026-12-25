"""Plays a mission twice, side by side: in the original, and with the rules as the browser runs them.

python judge/browser.py GAME_FOLDER [--mission 1] [--turns 200] [--seed N] [--seconds 50] [--load]

Build first with original/build.py wasm; needs node 24. The browser part starts from a copy
of the original's memory after the mission is loaded. With --load the copy is made before that,
and the browser part loads the mission from the game's files itself. Both get the same random
orders if there is a seed, and must agree after every turn. judge/play.ts is the other half.
"""
import argparse
import json
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import host

host.HEAP = 0x05000000  # low, because WebAssembly memory starts at 0
from original import STATE, STATE_SIZE, Mission  # noqa: E402
from player import Player  # noqa: E402
from swap import difference, play  # noqa: E402

GLOBALS, GLOBALS_END = 0x580000, 0xD0D000  # all data, with the tables at the end of the program's code


class Browser:
    """The rules in WebAssembly, with the same methods as Mission."""

    def __init__(self, o, game, mission=None):
        """Start from the memory of the original as it is now, and load a mission if there is a number."""
        with tempfile.TemporaryDirectory() as folder:
            parts = []
            for address, end in ((GLOBALS, GLOBALS_END), (host.HEAP, o.heap_next)):
                parts.append(dict(address=address, file=f'{folder}/{address:x}'))
                Path(parts[-1]['file']).write_bytes(o.read(address, end - address))
            start = dict(parts=parts, state=STATE, size=STATE_SIZE, milliseconds=o.milliseconds,
                         game=str(game.resolve()), mission=mission)
            self.node = subprocess.Popen(['node', Path(__file__).with_name('play.ts')],
                                         stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            self._send(start)
            self.now = self._answer()

    def _send(self, message):
        self.node.stdin.write(json.dumps(message).encode() + b'\n')
        self.node.stdin.flush()

    def _answer(self):
        head = self.node.stdout.read(4)
        if len(head) < 4:
            raise RuntimeError('node stopped, see above')
        length, = struct.unpack('<I', head)
        if length != STATE_SIZE:
            raise RuntimeError(self.node.stdout.read(length).decode())
        return self.node.stdout.read(length)

    def step(self, order=None):
        self._send(order)
        self.now = self._answer()

    def state(self): return self.now

    def close(self):
        """Return what the rules asked the outside to show, and how long a turn took."""
        self._send('stop')
        length, = struct.unpack('<I', self.node.stdout.read(4))
        return json.loads(self.node.stdout.read(length))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--turns', type=int, default=200)
    parser.add_argument('--seed', type=int)
    parser.add_argument('--seconds', type=int, default=50, help='stop playing after this time')
    parser.add_argument('--calls', action='store_true', help='count the calls that left the rules')
    parser.add_argument('--load', action='store_true', help='let the browser part load the mission')
    options = parser.parse_args()
    if options.load:
        browsers = []
        original = Mission(options.game, options.mission,
                           lambda o: browsers.append(Browser(o, options.game, options.mission)))
        ours = browsers[0]
        if found := difference(original.state(), ours.state()):
            print(f'mission {options.mission} after loading: {found}')
            sys.exit(1)
    else:
        original = Mission(options.game, options.mission)
        ours = Browser(original.o, options.game)
    player = Player(original, options.seed) if options.seed is not None else None
    orders, found = play(original, ours, player, options.turns, time.time() + options.seconds)
    seed = f' seed {options.seed}' if player else ''
    notes = {} if found and 'stop' in found else ours.close()
    speed = f', {notes["milliseconds"]:.2f} ms per turn' if notes else ''
    print(f'mission {options.mission}{seed}: {found or f"the same for {len(orders)} turns"}{speed}', flush=True)
    if options.calls and notes:
        print(' ', ' '.join(f'{name} {count}' for name, count in notes['calls'].items()))
    sys.exit(bool(found))


if __name__ == '__main__':
    main()
