"""Plays the Rolling Demo in the original and in ours, from the start of both programs, and compares every turn.

python tests/original/demo.py GAME_FOLDER [--list 1 5 2 6 3] [--turns N] [--end 100]
                     [--confirm FOLDER]

Each program reads the files of the demo itself. After every picture the whole state, all data that our C
code knows, the camera among them, and what lies over the world must agree, up to the last turn of every
demo and over the change to the next one. --list plays other demos, or fewer, in place of rdmn001.dat.
--turns ends each demo early. After it a key ends the demo. Then the menu must stand as in the original,
and so must a mission that is started from it, for --end pictures.

--confirm writes the first demo of the list as a recording with the sums of the original, demo-N.gz. Then
tests/original/replay.ts plays it in ours alone, in seconds.
"""
import argparse
import json
import os
import re
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

import host
import input as player
from browser import OUTSIDE
from names import NAMES, address, size
from original import STATE, STATE_SIZE, TURN, TURN_PLAYED
from picture import KEYS
from replay import SUM_EVERY, checksum, confirm

DATA = player.DATA
RUNS = 0x10  # demo_flags: a recorded game plays
PLAYING, MENUS, LEAVES = 2, 7, 5  # interface_state, interface_state_3
KEY = KEYS['x']
GLOBE = address('globe_tex_struct')
# More that only one of the two has. Names, or address and length
OTHERS = {
    'numbers of open files': ['demo_order_file', 'demo_camera_file'],
    'the first turn, for lists that end a demo early': ['rddata_mem_hdr_1'],
    'network': [(0x895819, 4)],
    'a clock that runs without a camera file, for nothing': [(address('demo_camera') + 0x1A, 2)],
    'the menus before': ['fecursor_sprite_counter', 'menu_flags', 'menu_idle_since', 'exit_requested'],
    'sizes of the screen': ['screen_resolutions', (0x89D15C, 1), (0x89C6F3, 1)],
    'pictures and the card': [
        'data/hspr0-0.dat_sprite', 'DATA/VELE-0.ANI_sprite', 'DATA/VSPR-0.INF_sprite', 'bl320_sprite_bank_1',
        'bl320_sprite_bank_2', 'landscape_texture_minimap_full', 'landscape_texture_minimap_rect', 'surface_mem_offset',
        'surface_mem_index', 'surface_mem_height', 'ui_struct', (0x895DAB, 1), (0xD0A870, 8),
        (GLOBE + 4, 12), (GLOBE + 0x24, 0x28), (GLOBE + 0xF8, 0x18)],
    'places of the message tabs on the screen': [(0x683B78, 24)]}


def folder_with(game, demos, turns, to):
    """The game's folder with another list of demos. A demo ends with the last record of its orders."""
    for one in game.iterdir():
        if one.name.lower() != 'rddata':
            (to / one.name).symlink_to(one.resolve())
    (to / 'rddata').mkdir()
    for one in (game / 'rddata').iterdir():
        content = one.read_bytes()
        if turns and one.name.endswith('gp.dat'):
            content = shortened(content, turns)
        (to / 'rddata' / one.name).write_bytes(content)
    if demos:
        rows = [f'MONTYPE_GAME\t\t{number}\t\t0\r\n' for number in demos] + ['MONTYPE_RESTART\t\t0\t\t0\r\n']
        (to / 'rddata/rdmn001.dat').write_text(''.join(rows), newline='')
    return to


def shortened(orders, turns):
    first, = struct.unpack('<i', orders[-8:-4])
    at = 0
    while (turn := struct.unpack_from('<i', orders, at)[0]) != -1 and turn < first + turns:
        at += 8 + struct.unpack_from('<h', orders, at + 4)[0]
    return orders[:at] + struct.pack('<ihBBihBB', first + turns, 0, 0, 0, -1, 0, 0, 0) + orders[-8:]


class Own(player.Browser):
    """Our program, from its own start. It also compares the lists of what was drawn."""

    def __init__(self, o):
        self.drawn, self.found = [], []
        self.frames = [(address('frame_counter'), o.read(address('frame_counter'), 4).hex())]
        self.node = subprocess.Popen(['node', *self.command], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        super().tick(dict(data=DATA))

    def tick(self, message):
        # Memory that the original has asked for lies elsewhere in ours
        given = [one for one in message['set'] if one[0] < DATA[1]] + self.frames
        self.frames = []
        memory = super().tick(message | dict(set=given, draws=self.drawn))
        out = self.node.stdout
        self.found = json.loads(out.read(struct.unpack('<I', out.read(4))[0]))
        return memory


class Demo(player.Pair):
    browser_half = Own
    sets_land_view = True

    def __init__(self, game):
        super().__init__(game, 'menu')
        kinds = {item['name']: item.get('type', 'u32') for item in NAMES['globals'].values() if 'name' in item}
        for one in (*' '.join(OUTSIDE.values()).split(), *(one for more in OTHERS.values() for one in more)):
            if one in kinds:
                one = address(one), size(kinds[one])
            elif isinstance(one, str):  # DAT_ and its address
                one = int(one[4:], 16), 4
            self.mask[one[0] - DATA[0]:one[0] - DATA[0] + one[1]] = False
        self.o.set_u32(address('frame_rate_without_limit'), 40)  # the original measures it
        self.recording, self.keeps, self.random = None, False, None
        frame = self.picture.frame

        def recorded(milliseconds):
            self.browser.drawn = self.picture.list.record(lambda: frame(milliseconds))
        self.picture.frame = recorded

    def tick(self, keys=(), calls=()):
        """The original takes the cosmetic random numbers of ours, for its drawing takes some too."""
        at = address('cosmetic_random')
        if self.random:
            self.o.write(at, self.random)
        before, clock = self.turn, self.o.milliseconds
        found = super().tick(keys, calls)
        if self.keeps:
            self.keep(before)
        if ('start_demo', 0) in calls:  # this first picture has only set all up
            self.recording = dict(start='single', random=0, frames=self.o.u32(address('frame_counter')),
                                  milliseconds=clock, land=False, ticks=0, turns=[], moments=[], sums=[])
            self.keeps, self.since, self.random = True, 0, bytes(4)
        return found

    def keep(self, before):
        """Write down the first demo, up to its last sum."""
        recording, turns = self.recording, self.recording['turns']
        if turns and not (self.runs and 0 <= self.turn - before <= 1):
            self.keeps = False
            del turns[len(turns) // SUM_EVERY * SUM_EVERY:]
            recording['ticks'] = sum(turns)
            return
        recording['demo'], recording['mission'] = self.demo, 0
        recording['ticks'] += 1
        self.since += 1
        if self.o.u8(TURN_PLAYED):
            turns.append(self.since)
            self.since = 0
            if len(turns) % SUM_EVERY == 0:
                recording['sums'].append([recording['ticks'], checksum(self.o.read(STATE, STATE_SIZE))])

    def number(self, name, length=1): return int.from_bytes(self.o.read(address(name), length), 'little')

    @property
    def demo(self): return self.number('demo_number', 2)

    @property
    def runs(self): return self.number('demo_flags', 2) & RUNS

    @property
    def turn(self): return self.o.u32(TURN)

    @property
    def phase(self): return self.number('interface_state_3')

    def compare(self, theirs, ours):
        """Memory that the program asked for lies elsewhere in ours."""
        at = address('cosmetic_random') - DATA[0]
        self.random = bytes(ours[at:at + 4])
        a, b = np.frombuffer(theirs, np.uint8), np.frombuffer(ours, np.uint8)
        for i in map(int, np.flatnonzero((a != b) & self.mask)):
            for at in range(max(i - 3, 0), i + 1):
                x, y = (struct.unpack_from('<I', data, at)[0] for data in (theirs, ours))
                if host.HEAP <= x < self.o.heap_next and DATA[1] <= y < host.HEAP:
                    self.known.update(range(DATA[0] + at, DATA[0] + at + 4))
        return super().compare(theirs, ours) + self.browser.found


def summary(found):
    """How often what differs, with the first one of each."""
    kinds = {}
    for line in found:
        kinds.setdefault(re.sub(r'\[?\b\d+\b\]?', '', line.split(':')[0]), []).append(line)
    return [f'{len(lines)} x {lines[0][:150]}' for lines in list(kinds.values())[:40]]


def play(pair, count, show):
    """`count` demos and the begin of the next one. The first picture that differs ends it."""
    for _ in range(3):
        pair.tick()
    pair.tick(calls=[('start_demo', 0)])
    pair.known.clear()  # what the mission has left that both programs load at their start
    begun, before, first = 0, None, 0
    while begun <= count or pair.turn < first + 5:
        yield pair.tick()
        turn = pair.turn
        if pair.runs and (before is None or not 0 <= turn - before <= 1):
            if begun:
                print(f'demo {number}: the same from turn {first} to {before}', flush=True)
            begun, first, number = begun + 1, turn, pair.demo
        before = turn if pair.runs else before
        if show and turn % 50 == 0:
            print(f'  demo {pair.demo}, turn {turn}, picture {pair.ticks}', flush=True)


def leave(pair, pictures):
    """A key goes down. Then the menu, and a mission."""
    yield pair.tick([(KEY, 1)])
    if pair.phase != LEAVES:
        yield ['the key has not ended the demo']
    known = set(pair.known)
    for _ in range(10):
        pair.tick()
    if pair.number('interface_state') != MENUS or pair.number('menu') or pair.number('turns_per_second') != 12:
        yield ['the main menu is not back']
    pair.tick(calls=[('write', address('level_number'), 1), ('start_single_level',)])
    pair.tick()  # the original loads the land in this one
    pair.known = known
    for _ in range(pictures):
        yield pair.tick()
    if pair.number('interface_state') != PLAYING:
        yield ['no mission runs']
    print(f'the menu and {pictures} pictures of mission 1 after it: the same', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--list', type=int, nargs='+')
    parser.add_argument('--turns', type=int)
    parser.add_argument('--end', type=int, default=100)
    parser.add_argument('--confirm', type=Path, metavar='FOLDER')
    parser.add_argument('--show', action='store_true')
    parser.add_argument('--go', action='store_true', help='go on after a difference')
    options = parser.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        game = folder_with(options.game, options.list, options.turns, Path(folder))
        os.environ['GAME'] = str(game)
        pair, wrong = Demo(game), False
        for part in (play(pair, len(options.list or range(5)), options.show), leave(pair, options.end)):
            for found in part:
                if found:
                    wrong = True
                    print(f'picture {pair.ticks}, demo {pair.demo}, turn {pair.turn}: {len(found)} differ',
                          *summary(found), sep='\n  ', flush=True)
                    if not options.go:
                        sys.exit(1)
        if options.confirm and not wrong:
            confirm(pair.recording, options.confirm / f'demo-{pair.recording["demo"]}.gz')
    sys.exit(wrong)


if __name__ == '__main__':
    main()
