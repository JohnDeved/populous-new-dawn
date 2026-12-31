"""Plays a mission twice, side by side: in the original, and with the engine as the browser runs them.

python tests/original/browser.py GAME_FOLDER [--mission 1] [--turns 200] [--seed N] [--seconds 50]
                        [--vehicles N] [--start single|campaign [--after MISSION | --again]]

Build first with engine/build.py wasm; needs node 24. The browser part starts from a copy
of the original's memory after the mission is loaded. With --start it knows nothing of the
original: it starts the program and the mission itself, from the packs of tools/pack.ts, by the
menu for single missions or by the star map of a new campaign. Then all globals that the engine
uses must agree too, with the texts, models, shapes and animations they point to. --after plays 50
turns of another mission first, --again 50 turns of the same one and then Restart Level. Both get
the same random orders if there is a seed, and must agree after every turn. --vehicles puts boats
and balloons on the map, and the player uses them. tests/original/play.ts is the
other half.
"""
import argparse
import bisect
import json
import re
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np

import host

host.HEAP = 0x05000000  # low, because WebAssembly memory starts at 0
from names import CODE, NAMES, address, size  # noqa: E402
from original import STATE, STATE_SIZE, Mission  # noqa: E402
from player import Player, launch_vehicles  # noqa: E402
from swap import difference, play  # noqa: E402

RAW = Path(__file__).parents[2] / 'engine/converted'
BUILT = Path(__file__).parents[2] / 'engine/out/wasm/engine.json'
GLOBALS, GLOBALS_END = 0x580000, 0xD0D000  # all data, with the tables at the end of the program's code

# Globals of the original that our engine does not set, because they belong to the picture and the interface
OUTSIDE = {
    'history of the encyclopaedia, a small piece of a bigger block in the original': 'help_history',
    'info panels': 'DAT_0089768d DAT_00897691 DAT_00897695',
    'names of keys': 'DAT_008957b9 DAT_008957f9',
    'star map, which stars.py compares':
        'fepointe_sprite_file_ext pls_panel_sprites pls_tx_mem star_map_bodies star_map_buttons star_map_button_count '
        'star_map_circle_missing star_map_cosines star_map_eye star_map_flags star_map_handlers star_map_look '
        'star_map_nodes star_map_node_count star_map_rings star_map_seconds star_map_sines star_map_stars star_map_time',
    'land tiles': 'tile_animations bl320_sprite_pointers',
    'screen': 'screen_pixel_bits',
    'a list of files, with what the original remembers of an open one':
        'data_point0_0_dat_sprite model_files shapes_resource sky_0_filename_template',
    'a small file that nothing reads': 'vspr_0_loaded vspr_related',
    'an address far behind the texts': 'text_memory_end',
    'scratch memory': 'big_temp_buffer global_string_buffer polypool_mem_end_2 polypool_mem_ptr_2'}


class Browser:
    """The engine in WebAssembly, with the same methods as Mission."""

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

    def call(self, name, *given, packs=()):
        """Call a function of the engine."""
        self._send(dict(call=name, given=given, packs=packs))
        return struct.unpack('<i', self._answer(4))[0]

    def file(self, path):
        """A file that the engine has written, or None."""
        self._send(dict(file=path))
        return self.node.stdout.read(struct.unpack('<I', self.node.stdout.read(4))[0]) or None

    def write(self, at, content):
        self._send(dict(at=at, content=list(content)))
        self._answer(0)

    def state(self): return self.now

    def close(self):
        """Return what the engine asked the outside to show, and how long a turn took."""
        self._send('stop')
        length, = struct.unpack('<I', self.node.stdout.read(4))
        return json.loads(self.node.stdout.read(length))


def used_globals():
    """Yield name, address and size of the globals in the converted code, besides the state."""
    code = set(re.findall(r'\b\w+\b', ' '.join(p.read_text() for p in CODE)))
    named = {item['name']: (int(at, 16), item.get('type', 'u32')) for at, item in NAMES['globals'].items()
             if 'name' in item}
    unnamed = {name: (int(name[-8:], 16), f'{kind[0]}{bits}') for kind, bits, name in re.findall(
        r'^extern (int|uint)(\d+)_t (_?DAT_\w{8});', (RAW / 'original.h').read_text(), re.M)}
    for name, (at, kind) in sorted((unnamed | named).items()):
        if name in code and name != 'game_state':
            yield name, at, size(kind)


def different_memory(original, ours):
    """Names of the globals that differ, with the number of bytes. Memory that the program asked for
    lies elsewhere in ours, so an address there is followed, and what it points to is compared."""
    blocks, found, waiting = sorted(original.sizes), {}, []

    def follow(name, x, y):
        """Whether both addresses are the same place of the same block."""
        if not (host.HEAP <= x < original.heap_next and GLOBALS_END <= y < host.HEAP):
            return False
        i = bisect.bisect(blocks, x)
        block, before = blocks[i - 1], blocks[i - 2]
        if x == block and found.get(before) == y - (x - before):
            return True  # the end of the block before
        if block not in found:
            found[block] = y - (x - block)
            waiting.append((name, block))
        return found[block] == y - (x - block)

    def compare(name, a, b):
        left = done = 0
        for i in np.flatnonzero(np.frombuffer(a, np.uint8) != np.frombuffer(b, np.uint8)).tolist():
            if i < done:
                continue
            for at in range(min(i, len(a) - 4), max(i - 4, done - 1, -1), -1):  # records may be packed
                if follow(name, *(struct.unpack_from('<I', data, at)[0] for data in (a, b))):
                    done = at + 4
                    break
            else:
                left += 1
        if left:
            yield f'{name} {left}'

    outside = ' '.join(OUTSIDE.values()).split()
    places = json.loads(BUILT.read_text())['globals']
    for name, at, length in used_globals():
        if name in outside:
            continue
        both = original.read(at, length), ours.read(at, length)
        moved = places.get(name, [at])[0]
        if moved != at:  # a longer table of ours, see MOVED in engine/wasm.py
            both = both[0], ours.read(moved, length)
        if name == 'landing_places':  # two bytes of each come from memory that nothing has set, see swap.filler
            both = (np.frombuffer(one, np.uint8).reshape(-1, size('path_node'))[:, :8].tobytes() for one in both)
        yield from compare(name, *both)
    while waiting:
        name, block = waiting.pop()
        content = original.read(block, original.sizes[block])
        content = content[:-15] + content[-15:].rstrip(b'\0')  # it asks for whole 16 bytes
        try:
            theirs = ours.read(found[block], len(content))
        except RuntimeError:  # a wrong address
            yield f'what {name} points to lies outside the memory'
            continue
        yield from compare(f'what {name} points to', content, theirs)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--turns', type=int, default=200)
    parser.add_argument('--seed', type=int)
    parser.add_argument('--vehicles', type=int, default=0, metavar='N', help='add boats and balloons, not with --start')
    parser.add_argument('--seconds', type=int, default=50, help='stop playing after this time')
    parser.add_argument('--calls', action='store_true', help='count the calls that left the engine')
    parser.add_argument('--start', choices=('single', 'campaign'), help='let the browser part start by itself')
    parser.add_argument('--after', type=int, metavar='MISSION', help='with --start: play this one first')
    parser.add_argument('--again', action='store_true', help='with --start: restart the level after 50 turns')
    options = parser.parse_args()
    campaign = options.start == 'campaign'
    original = Mission(options.game, options.after or options.mission, campaign=campaign)
    if options.start:
        ours = Browser()
        ours.start(options.after or options.mission, options.start)
        if options.after or options.again:
            for game in (original, ours):
                for _ in range(50):
                    game.step()
            if options.again:
                original.restart()
                ours.start(options.mission, 'again')
            else:
                original.start(options.mission, campaign)
                ours.start(options.mission, options.start)
        if found := difference(original.state(), ours.state()):
            print(f'mission {options.mission} after loading: {found}')
            sys.exit(1)
        if found := [*different_memory(original.o, ours)]:
            print(f'mission {options.mission} after loading, different bytes: {", ".join(found)}')
            sys.exit(1)
    else:
        launch_vehicles(original, options.vehicles, options.seed)
        ours = Browser(original.o)
    player = Player(original, options.seed, options.vehicles > 0) if options.seed is not None else None
    orders, found = play(original, ours, player, options.turns, time.time() + options.seconds)
    seed = f' seed {options.seed}' if player else ''
    notes = {} if found and 'stop' in found else ours.close()
    speed = f', {notes["milliseconds"]:.2f} ms per turn' if notes else ''
    print(f'mission {options.mission}{seed}: {found or f"the same for {len(orders)} turns"}{speed}{player.report() if player else ""}', flush=True)
    if options.calls and notes:
        print(' ', ' '.join(f'{name} {count}' for name, count in notes['calls'].items()))
    sys.exit(bool(found))


if __name__ == '__main__':
    main()
