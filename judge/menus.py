"""Plays the menus before a game with random keys, clicks and drags, in the original and in ours.

python judge/menus.py .tools/game [--ticks 1500] [--seed 1] [--show]

Both begin with the title page at the start of the program. The original finds by itself what the
pointer is on, ours with its own layout (app/interface/menus). After every tick the open menu, all rows
with their values, the lists, the options, the text that is typed and what the menus ask for must agree.
When they leave for another screen, both go back to the main menu. Build first with original/build.py wasm.
"""
import argparse
import json
import random
import struct
import subprocess
import sys
from pathlib import Path

import host
from names import address, offset, size
from original import STATE
from picture import FUNCTION, KEYS, Picture

FIRST = 0x580000
FRAME = 25  # milliseconds
LEFT, RIGHT = 0xF0, 0xF1
MENUS, RUNNING = 7, 3  # interface_state, interface_state_3
HEADING, LINE, OPENS, BUTTON, LIST, VALUE, CHOICE, SWITCH, SLIDER = 2, 3, 4, 5, 6, 8, 10, 11, 13
NAMES = """menu menu_key_pressed slider_held interface_state interface_state_2 interface_state_3
    level_flags level_flags_2 load_level_flags level_number level_number_1b sound_on sound_volume music_mode
    music_volume gamma exit_requested startup_page_seen fecursor_sprite_counter list_caret_on menu_pointer_x
    menu_pointer_y player_tribe""".split()
SIZES = dict(level_number=2, level_number_1b=1, sound_on=1, sound_volume=1, music_mode=1, music_volume=1, gamma=2,
             exit_requested=1, interface_state=1, interface_state_2=1, interface_state_3=1, player_tribe=1)
POINTER_SHOWN = 0x40  # bit of menu_flags: Windows draws the arrow
CAMPAIGN = address('campaign_record'), 5016
# Rows that the hands leave alone: Rolling Demo, which demo.py compares, the service of the network, and options that ask
# Windows for the screen, the card and the music
OTHERS = {0: (6,), 4: (4,), 13: (9, 10, 12, 18, 19, 31)}
# Their values too: the size of the screen, how good the picture is, and the card
# Lists of saved games belong to app/saves
VALUES = {13: (12, 19, 20), 3: (1, 2), 14: (1,)}
TYPES = {KEYS[letter]: letter for letter in 'abcdefghijklmnopqrstuvwxyz0123456789'} | {KEYS['space']: ' '}


class Memory:
    """Reads the menus from the memory of either game."""
    def __init__(self, read): self.read = read

    def number(self, at, length=4, signed=False): return int.from_bytes(self.read(at, length), 'little', signed=signed)

    def words(self, at):
        text = ''
        while at and (code := self.number(at, 2)):
            text, at = text + chr(code), at + 2
        return text

    def rows(self, number):
        at = address('menus') + size('menu') * number
        first, count = self.number(at + offset('menu', 'rows')), self.number(at + offset('menu', 'row_count'))
        return [struct.unpack('<2I', self.read(first + 8 * row, 8)) for row in range(count)]

    def seen(self):
        """What must agree, by name."""
        found = {name: self.number(address(name), SIZES.get(name, 4)) for name in NAMES}
        found['menu_flags'] = self.number(address('menu_flags')) & ~POINTER_SHOWN
        found['game_flags'] = self.number(STATE + offset('game_state', 'game_flags'), 1)
        found['campaign'] = self.read(*CAMPAIGN)
        found['typed'] = self.words(self.number(address('typed_text')))
        found['menu over the star map'] = self.number(address('star_map_flags')) >> 8 & 1
        for number in range(22):
            # Menus 5 to 12 are for the network. The options read their values when they open
            if 5 <= number <= 12 or number == 13 != found['menu']:
                continue
            at = address('menus') + size('menu') * number
            found[f'menu {number}'] = [self.number(at + offset('menu', field), signed=True)
                                       for field in ('row_count', 'chosen', 'list', 'list_count')]
            for row, (kind, item) in enumerate(self.rows(number)):
                if row in VALUES.get(number, ()):
                    continue
                found[f'menu {number} row {row}'] = self.row(number, kind, item)
        return found

    def row(self, number, kind, at):
        field = lambda name: self.number(at + offset('menu_item', name), signed=True)
        flags = field('flags')
        if flags & 3 == 3:
            return flags
        if kind == LIST:
            count, entries, chosen, first = (
                self.number(at + offset('menu_list', name)) for name in ('count', 'entries', 'chosen', 'first'))
            entries = [entries + size('menu_entry') * i for i in range(count)]
            return flags, chosen, first, [
                (self.words(one), self.number(one + offset('menu_entry', 'value'))) for one in entries]
        if kind == LINE:
            return flags, self.words(self.number(at + offset('menu_line', 'words'))) if flags & 0x10 else ''
        if kind == HEADING:
            return flags, self.number(at + offset('menu_heading', 'text'))
        if kind == OPENS or kind == BUTTON:
            return flags, field('text')
        if kind == SWITCH:
            return flags, field('value'), field('texts')
        if kind == CHOICE:
            return flags, field('value'), field('choice')
        if kind == SLIDER:
            return flags, field('position')
        return flags


class Pair:
    """Both programs from their start."""
    def __init__(self, game):
        host.fixed(0, 0, '?DestroySession@MLDPlay@@QAEHXZ')  # the network, when the program ends
        self.picture = Picture(game)
        self.picture.answer(FUNCTION['measure_frame_rate'], 0)
        self.o = self.picture.o
        self.theirs = Memory(self.o.read)
        self.node = subprocess.Popen(['node', Path(__file__).with_name('menus.ts')],
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        self.pointer, self.ticks, self.calls = (320, 240), 0, []

    def tick(self, keys=()):
        """One picture. Returns what differs after it."""
        o = self.o
        for name, *given in self.calls:
            if name == 'stay':
                o.set_u8(address('exit_requested'), 0)
            else:
                o.call(FUNCTION[name], *given)
        self.picture.point(*self.pointer)
        for code, down in keys:
            self.picture.event(code, down)
        now = o.milliseconds
        self.picture.frame(FRAME)
        keys = [(code, down, TYPES.get(code, '')) for code, down in keys]
        message = dict(milliseconds=now, pointer=self.pointer, keys=keys, calls=self.calls)
        self.node.stdin.write(json.dumps(message).encode() + b'\n')
        self.node.stdin.flush()
        length, = struct.unpack('<I', self.node.stdout.read(4))
        content = self.node.stdout.read(length)
        if length < 0x100000:
            raise RuntimeError(content.decode())
        self.ours = Memory(lambda at, length: content[at - FIRST:at - FIRST + length])
        self.ticks += 1
        ours, theirs = self.ours.seen(), self.theirs.seen()
        found = [f'{name}: {value} -> {ours[name]}' for name, value in theirs.items() if value != ours[name]]
        # Another screen, or the end of the program: back to the menus
        self.calls.clear()
        if theirs['exit_requested']:
            self.calls.append(('stay',))
        if theirs['interface_state_3'] == 5:
            self.calls.append(('set_interface_state_2_3', MENUS))
        return found


class Hands:
    """A player with random hands. Each method yields the keys of one tick after the other."""
    def __init__(self, pair, seed): self.pair, self.random = pair, random.Random(seed)

    @property
    def menu(self): return self.pair.theirs.number(address('menu'))

    def press(self, code, ticks=1):
        yield [(code, 1)]
        yield from [[]] * ticks
        yield [(code, 0)]

    def place(self):
        """The pointer on a row, on an entry of a list, or anywhere."""
        r, memory, number = self.random, self.pair.theirs, self.menu
        if r.random() < .15:
            return r.randrange(640), r.randrange(480)
        rows = [(row, kind, at) for row, (kind, at) in enumerate(memory.rows(number))
                if kind in (OPENS, BUTTON, LIST, VALUE, CHOICE, SWITCH, SLIDER) and not memory.number(at) & 3
                and row not in OTHERS.get(number, ())]
        if not rows:
            return r.randrange(640), r.randrange(480)
        row, kind, at = r.choice(rows)
        if kind == LIST:
            return r.randrange(80, 562), r.randrange(155, 420)
        left, right, top, bottom = struct.unpack('<4h', memory.read(at + 4, 8))
        return r.randrange(left - 2, right + 3), r.randrange(top - 2, bottom + 3)

    def click(self):
        r = self.random
        self.pair.pointer = self.place()
        yield []
        yield []
        if self.on_other():
            return
        button = r.choice((LEFT, LEFT, LEFT, RIGHT))
        yield from self.press(button, r.choice((0, 1, 6)))
        if r.random() < .3:
            yield from self.press(button)

    def on_other(self):
        """The pointer has come to a row that is left alone."""
        x, y = self.pair.pointer
        for row in OTHERS.get(self.menu, ()):
            _, at = self.pair.theirs.rows(self.menu)[row]
            left, right, top, bottom = struct.unpack('<4h', self.pair.theirs.read(at + 4, 8))
            if left - 3 <= x <= right + 3 and top - 3 <= y <= bottom + 3:
                return True
        return False

    def drag(self):
        self.pair.pointer = self.place()
        yield []
        yield []
        if self.on_other():
            return
        yield [(LEFT, 1)]
        for _ in range(self.random.randrange(1, 9)):
            x, y = before = self.pair.pointer
            self.pair.pointer = max(0, min(639, x + self.random.randrange(-40, 41))), max(0, min(479, y + self.random.randrange(-3, 4)))
            if self.on_other():
                self.pair.pointer = before
            yield []
        yield [(LEFT, 0)]

    def keys(self):
        r = self.random
        for _ in range(r.randrange(1, 5)):
            key = KEYS[r.choice(('up', 'down', 'down', 'left', 'right', 'tab', 'enter', 'esc'))]
            memory, number = self.pair.theirs, self.menu
            at = address('menus') + size('menu') * number
            if key != KEYS['esc'] and key != KEYS['up'] and memory.number(at + offset('menu', 'chosen')) in OTHERS.get(number, ()):
                key = KEYS['down']
            yield from self.press(key, r.randrange(3))

    def scroll(self):
        """Holds an arrow of the list of single levels, and goes on with the keys: what they have chosen is out of view."""
        r = self.random
        if self.menu != 15:
            yield from self.levels()
            yield []
        if self.menu != 15:
            return
        self.pair.pointer = 549, r.choice((170, 402))
        yield []
        yield []
        yield from self.press(LEFT, r.randrange(1, 12))
        if self.pair.theirs.number(address('menus') + size('menu') * 15 + offset('menu', 'list'), signed=True) < 0:
            yield from self.press(KEYS['tab'])
        for key in r.choices(('up', 'down'), k=r.randrange(1, 6)):
            yield from self.press(KEYS[key])

    def levels(self):
        """The list of single levels, which no row opens."""
        if self.menu == 0 and self.pair.theirs.number(address('interface_state_3'), 1) == RUNNING:
            self.pair.calls.append(('open_menu', 15))
        yield []

    def rest(self): yield from [[]] * self.random.choice((1, 5, 30))


def play(pair, hands, ticks, show):
    """The differences of the first tick that has any."""
    while pair.ticks < ticks:
        what = hands.random.choices(('click', 'drag', 'keys', 'rest', 'levels', 'scroll'), (50, 10, 20, 3, 5, 15))[0]
        for keys in getattr(hands, what)():
            if show:
                print(f'  tick {pair.ticks}, menu {hands.menu}: {what} {keys} {pair.pointer}', flush=True)
            if found := pair.tick(keys):
                return found
    return []


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--ticks', type=int, default=1500)
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--show', action='store_true')
    options = parser.parse_args()
    pair = Pair(options.game)
    try:
        found = play(pair, Hands(pair, options.seed), options.ticks, options.show)
    except (host.Halt, RuntimeError) as error:
        found = [str(error)[:900]]
    print(f'seed {options.seed}: ' + (f'tick {pair.ticks}: {len(found)} differ' if found
                                      else f'the same for {pair.ticks} ticks'))
    print(*(f'  {line[:400]}' for line in found[:20]), sep='\n', end='\n' if found else '')
    sys.exit(bool(found))


if __name__ == '__main__':
    main()
