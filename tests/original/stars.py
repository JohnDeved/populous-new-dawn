"""Plays the star map in the original and in the browser's engine, with the same keys and clicks.

python tests/original/stars.py GAME_FOLDER [--pictures 400] [--seed 1] [--won 1,2,3]

Build first with engine/build.py wasm; needs node 24. Both begin a campaign, with these missions
won before, and open the star map themselves. After every picture bodies, orbits, camera, panel, tooltip
and the open levels must agree, and our lists (app/interface/star-map) must hold what the original drew.
A mission that starts ends at once, won or lost, and the star map opens again. So it does when the player
leaves for the menus. tests/original/stars.ts is the other half.

Camera and bodies have fractions. The original leaves a part of the calculation with 24 bits to the
processor, so the last places differ. CLOSE says how much of a value.
"""
import argparse
import json
import random
import struct
import sys
from pathlib import Path

import input as player
from names import FORMATS, FUNCTION, RECORDS, address, offset, size
from picture import KEYS, POINTER, Picture

CLOSE = 1e-4
STAR_MAP, MISSION, LEFT = 10, 2, 5  # interface_state twice, interface_state_3
MENU_OPEN = 0x100  # star_map_flags
WON, LOST = 0x2000000, 0x4000000  # session_flags
# What holds one number. The last three are how the camera moves by itself
SINGLE = '''star_map_body star_map_next star_map_zoom star_map_flags star_map_tooltip star_map_body_count
    star_map_ring_count start_button_pointed interface_state interface_state_2 interface_state_3 level_number
    star_map_circling star_map_seconds'''.split()
BODY = 'ring ring_count radius angle speed x y z level'.split()
RING = 'parent body_count radius'.split()
SLIDE = 'place goal speed growth phase'.split()


class Reader:
    """Reads one of the two memories by name. `read` gives bytes of an address."""

    def __init__(self, read): self.read = read

    def numbers(self, at, kind):
        base, _, count = kind.partition('[')
        code = 'I' if base.endswith('*') else FORMATS[base]
        found = struct.unpack(f'<{count.rstrip("]") or 1}{code}', self.read(at, size(kind)))
        return found if count else found[0]

    def one(self, name): return self.numbers(address(name), KIND[name])

    def record(self, name, at, fields):
        kinds = {field[2]: field[1] for field in RECORDS[name]['fields']}
        return [self.numbers(at + offset(name, field), kinds[field]) for field in fields]

    def list(self, name, kind, count, fields, follow=None):
        """The records of a list, each with some fields of what it points to."""
        start, found = self.one(name), []
        for i in range(count):
            at = start + i * size(kind)
            found.append(self.record(kind, at, fields))
            if follow:
                found[-1] += self.record(follow[0], self.record(kind, at, ['node'])[0], follow[1])
        return found

    def star_map(self):
        now = {name: self.one(name) for name in SINGLE}
        if not now['star_map_body_count']:
            return now
        for name in ('star_map_eye', 'star_map_look'):
            now[name] = self.record('star_map_slide', address(name), SLIDE)
        now['bodies'] = self.list('star_map_bodies', 'star_map_body', now['star_map_body_count'], BODY,
                                  ('star_map_planet', ['across', 'radius', 'flags']))
        now['rings'] = self.list('star_map_rings', 'star_map_ring', now['star_map_ring_count'], RING,
                                 ('star_map_node', ['colour']))
        buttons = address('star_map_buttons')
        now['buttons'] = [self.record('star_map_button', buttons + i * size('star_map_button'), ['x', 'y', 'pointed'])
                          for i in range(self.one('star_map_button_count'))]
        now['levels'] = [self.numbers(address('campaign_record') + 0x60 + 0xA4 * i, 'u32') for i in range(25)]
        now['palette'] = self.read(self.one('pal0_mem'), 1024).hex()
        points = self.record('star_map_node', self.one('star_map_stars'), ['count', 'points'])
        now['stars'] = self.read(points[1], 12 * points[0]).hex()
        return now


KIND = {item['name']: item.get('type', 'u8') for item in player.NAMES['globals'].values() if item.get('name')}


def same(a, b):
    if isinstance(a, (list, tuple)):
        return len(a) == len(b) and all(map(same, a, b))
    if isinstance(a, float):
        return abs(a - b) <= CLOSE * max(1, abs(a))
    return a == b


def differences(theirs, ours):
    for name, value in theirs.items():
        if same(value, ours.get(name)):
            continue
        if isinstance(value, list):
            value, other = next((pair for pair in zip(value, ours[name]) if not same(*pair)), (value, ours[name]))
        else:
            other = ours.get(name)
        yield f'{name}: {str(value)[:200]} is {str(other)[:200]}'


class Browser(player.Browser):
    command = Path(__file__).with_name('stars.ts'),

    def tick(self, message): return json.loads(self.ask(message))
    def read(self, at, length): return self.ask(dict(at=at, size=length))


class Pair:
    def __init__(self, game, won):
        self.picture = Picture(game)
        self.o = self.picture.o
        self.picture.menu()
        self.picture.answer(FUNCTION['measure_frame_rate'], 0)
        self.missions = []
        self.picture.call('start_campaign')
        for level in won:
            at = address('campaign_record') + 0x60 + 0xA4 * (level - 1)
            self.o.set_u32(at, self.o.u32(at) | 5)
        self.browser = Browser(self.o)
        self.theirs, self.ours = Reader(self.o.read), Reader(self.browser.read)
        self.pictures, self.pointer, self.bad = 0, (320, 240), []
        self.rows, self.pages = [], set()  # texts of the open menu, and all headings that were seen

    def tick(self, keys=()):
        """A picture in both. Keys are codes, and whether they go down."""
        o, drawn = self.o, []
        o.write(POINTER, struct.pack('<2I', *self.pointer))
        for code, down in keys:
            self.picture.event(code, down)
        now = o.milliseconds
        self.picture.display.recording = True
        drawn = self.picture.list.record(self.picture.frame)
        self.pictures += 1
        self.rows = [item for item in drawn if item['by'] == 'draw_menu_text']
        self.pages |= {self.rows[0]['text']} if self.rows else set()
        found = self.browser.tick(dict(milliseconds=now, keys=keys, pointer=dict(zip('xy', self.pointer)), draws=drawn))
        self.bad += [f'picture {self.pictures}: {line}' for line in
                     (*differences(self.theirs.star_map(), self.ours.star_map()), *found)]

    def both(self, name, *given):
        """Call a function of the game in both."""
        self.picture.call(name, *given)
        self.browser.tick(dict(call=[name, *given]))

    def set(self, name, value):
        self.o.set_u32(address(name), value)
        self.browser.tick(dict(set=[address(name), value]))

    def come_back(self, won):
        """The mission that has just started ends at once, and the star map opens again."""
        if self.theirs.one('interface_state_2') == MISSION:
            self.end_mission(won)
        else:
            self.missions.append('menus')
        # The way out of a mission, and through the menus, belongs to other judges
        self.set('interface_state', STAR_MAP | STAR_MAP << 8 | 1 << 16)

    def end_mission(self, won):
        level = self.theirs.one('level_number')
        flags = self.theirs.one('session_flags') & ~(WON | LOST)
        self.set('session_flags', flags | (WON if won else LOST))
        if won:
            at = address('campaign_record') + 0x60 + 0xA4 * (level - 1)
            self.o.set_u32(at, self.o.u32(at) | 1)
            self.browser.tick(dict(set=[at, self.o.u32(at)]))
        self.both('unlock_next_levels', 1)
        self.missions.append(f'{level}{"" if won else " lost"}')


def play(pair, pictures, chance):
    """A player who looks around, uses the menu, chooses worlds and starts them. Two of three missions are won."""
    left, right, button, enter, esc = (KEYS[name] for name in ('left', 'right', 'mouse_left', 'enter', 'esc'))
    while pair.pictures < pictures and len(pair.bad) < 12:
        keys, what = [], chance.random()
        if pair.theirs.one('star_map_flags') & MENU_OPEN and pair.rows:
            if what < .15:
                row = chance.choice(pair.rows)
                pair.pointer = row['x'] + row['width'] // 2, row['y'] + row['height'] // 2
            elif what < .3:
                keys = [(button, chance.randrange(2))]
            elif what < .32:
                keys = [(esc, 1)]
        elif what < .04:
            x, y = chance.choice(pair.theirs.star_map()['buttons'])[:2]
            pair.pointer = x + chance.randrange(1, 9), y + chance.randrange(1, 9)
        elif what < .05:
            pair.pointer = chance.randrange(640), chance.randrange(480)
        elif what < .055:
            pair.pointer = 590, 450
        elif what < .07:
            pair.tick()
            if pair.o.u8(address('interface_state_3')) != LEFT:
                keys = [(button, 1), (button, 0)][:chance.randrange(1, 3)]
        elif what < .085:
            keys = [(chance.choice((left, right)), 1)]
        elif what < .09:
            keys = [(enter, 1)]
        elif what < .11:
            keys = [(esc, 1)]
        if pair.o.u8(address('interface_state_3')) != LEFT:
            pair.tick(keys)
        if pair.o.u8(address('interface_state_3')) == LEFT:
            pair.come_back(chance.random() < .67)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--pictures', type=int, default=400)
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--won', default='', help='missions won before, such as 1,2,3')
    options = parser.parse_args()
    chance = random.Random(options.seed)
    pair = Pair(options.game, [int(n) for n in options.won.split(',') if n])
    for _ in range(3):
        pair.tick()
    play(pair, options.pictures, chance)
    pair.browser.node.stdin.close()
    print('Missions:', *pair.missions, sep=', ')
    print('Menu:', *sorted(pair.pages), sep=', ')
    print(f'{pair.pictures} pictures, {len(pair.bad)} differences', *pair.bad[:20], sep='\n  ')
    sys.exit(bool(pair.bad))


if __name__ == '__main__':
    main()
