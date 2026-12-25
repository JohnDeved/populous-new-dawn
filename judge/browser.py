"""Plays a mission twice, side by side: in the original, and with the rules as the browser runs them.

python judge/browser.py GAME_FOLDER [--mission 1] [--turns 200] [--seed N] [--seconds 50]
                        [--start single|campaign [--after MISSION]]

Build first with original/build.py wasm; needs node 24. The browser part starts from a copy
of the original's memory after the mission is loaded. With --start it knows nothing of the
original: it starts the program and the mission itself, from the packs of tools/pack.ts, by the
menu for single missions or by the star map of a new campaign. Then all texts and all globals
that the rules use must agree too. --after plays 50 turns of another mission first. Both get the same random orders if there is a seed, and must
agree after every turn. judge/play.ts is the other half.
"""
import argparse
import json
import re
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import host

host.HEAP = 0x05000000  # low, because WebAssembly memory starts at 0
from names import NAMES, address, size  # noqa: E402
from original import STATE, STATE_SIZE, Mission  # noqa: E402
from player import Player  # noqa: E402
from swap import difference, play  # noqa: E402

RAW = Path(__file__).parents[1] / 'original/raw'
GLOBALS, GLOBALS_END = 0x580000, 0xD0D000  # all data, with the tables at the end of the program's code

# Globals of the original that our rules do not set, because they belong to the picture and the interface
OUTSIDE = {
    'control panel': 'DAT_0059cd7c DAT_00684222 DAT_006842d8 DAT_00684508 DAT_0068c6c5 buttons highlighted_button '
                     'spell_order_dirty spell_panel_order',
    'info panels': 'DAT_0089768d DAT_00897691 DAT_00897695',
    'names of keys': 'DAT_008957b9 DAT_008957f9',
    'star map': 'fepointe_sprite_file_ext pls_entries_1 pls_num pls_tx_mem star_map_flags',
    'land tiles': 'anibl0_mem bl320_sprite_pointers',
    'screen': 'screen_pixel_bits',
    'a list of files, with what the original remembers of an open one':
        'data_point0_0_dat_sprite model_files shapes_resource sky_0_filename_template',
    'scratch memory': 'global_string_buffer'}


class Browser:
    """The rules in WebAssembly, with the same methods as Mission."""

    def __init__(self, o=None):
        """Start from the memory of the original as it is now, or like the program itself."""
        start = dict(state=STATE, size=STATE_SIZE)
        with tempfile.TemporaryDirectory() as folder:
            if o:
                start |= dict(parts=[], milliseconds=o.milliseconds)
                for at, end in ((GLOBALS, GLOBALS_END), (host.HEAP, o.heap_next)):
                    start['parts'].append(dict(address=at, file=f'{folder}/{at:x}'))
                    Path(start['parts'][-1]['file']).write_bytes(o.read(at, end - at))
            self.node = subprocess.Popen(['node', Path(__file__).with_name('play.ts')],
                                         stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            self._send(start)
            self.now = self._answer(STATE_SIZE)

    def _send(self, message):
        self.node.stdin.write(json.dumps(message).encode() + b'\n')
        self.node.stdin.flush()

    def _answer(self, expected):
        head = self.node.stdout.read(4)
        if len(head) < 4:
            raise RuntimeError('node stopped, see above')
        length, = struct.unpack('<I', head)
        if length != expected:
            raise RuntimeError(self.node.stdout.read(length).decode())
        return self.node.stdout.read(length)

    def step(self, order=None):
        self._send(order)
        self.now = self._answer(STATE_SIZE)

    def start(self, mission, how):
        self._send(dict(mission=mission, how=how))
        self.now = self._answer(STATE_SIZE)

    def read(self, at, size):
        self._send(dict(at=at, size=size))
        return self._answer(size)

    def state(self): return self.now

    def close(self):
        """Return what the rules asked the outside to show, and how long a turn took."""
        self._send('stop')
        length, = struct.unpack('<I', self.node.stdout.read(4))
        return json.loads(self.node.stdout.read(length))


def used_globals():
    """Yield name, address and size of the globals in the converted code, besides the state."""
    code = set(re.findall(r'\b\w+\b', ' '.join(p.read_text() for p in RAW.glob('*/*.c'))))
    named = {item['name']: (int(at, 16), item.get('type', 'u32')) for at, item in NAMES['globals'].items()
             if 'name' in item}
    unnamed = {name: (int(name[-8:], 16), f'{kind[0]}{bits}') for kind, bits, name in re.findall(
        r'^extern (int|uint)(\d+)_t (_?DAT_\w{8});', (RAW / 'original.h').read_text(), re.M)}
    for name, (at, kind) in sorted((unnamed | named).items()):
        if name in code and name != 'game_state':
            yield name, at, size(kind)


def different_globals(original, ours):
    """Names of the globals that differ, with the number of bytes. An address in the memory that
    the program asked for may be another one."""
    expected, actual = (o.read(GLOBALS, GLOBALS_END - GLOBALS) for o in (original, ours))
    outside = ' '.join(OUTSIDE.values()).split()
    for name, at, length in used_globals():
        a, b = (data[at - GLOBALS:][:length] for data in (expected, actual))
        if a == b or name in outside:
            continue
        words = [struct.unpack(f'<{length // 4}I', data[:length & ~3]) for data in (a, b)]
        left = [i for i, (x, y) in enumerate(zip(*words)) if x != y and not (x >= host.HEAP and y >= GLOBALS_END)]
        if left or a[length & ~3:] != b[length & ~3:]:
            yield f'{name} {len(left)}'
    if texts(original.read) != texts(ours.read):
        yield 'texts'


def texts(read):
    """The language file in memory, and where each text begins in it."""
    start, end = struct.unpack('<2I', read(address('text_memory'), 8))
    places = struct.unpack('<1318I', read(address('texts'), 4 * 1318))
    return read(start, (end - start) // 2), [place - start for place in places]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--turns', type=int, default=200)
    parser.add_argument('--seed', type=int)
    parser.add_argument('--seconds', type=int, default=50, help='stop playing after this time')
    parser.add_argument('--calls', action='store_true', help='count the calls that left the rules')
    parser.add_argument('--start', choices=('single', 'campaign'), help='let the browser part start by itself')
    parser.add_argument('--after', type=int, metavar='MISSION', help='with --start: play this one first')
    options = parser.parse_args()
    campaign = options.start == 'campaign'
    original = Mission(options.game, options.after or options.mission, campaign=campaign)
    if options.start:
        ours = Browser()
        ours.start(options.after or options.mission, options.start)
        if options.after:
            for game in (original, ours):
                for _ in range(50):
                    game.step()
            original.start(options.mission, campaign)
            ours.start(options.mission, options.start)
        if found := difference(original.state(), ours.state()):
            print(f'mission {options.mission} after loading: {found}')
            sys.exit(1)
        if found := [*different_globals(original.o, ours)]:
            print(f'mission {options.mission} after loading, bytes in globals: {", ".join(found)}')
            sys.exit(1)
    else:
        ours = Browser(original.o)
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
