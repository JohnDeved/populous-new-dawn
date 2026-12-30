"""Compares the control panel, flying rewards and the end of a mission with the original, picture by picture.

python tests/original/sequence.py GAME_FOLDER [NAME ...]     the sequences of SEQUENCES below, or some of them

The original and our engine gets the same input in the same tick, as in input.py. After each tick
our lists (tests/original/lists.ts) must hold what the original drew in it; sequence.ts compares them. The words of a sequence are
those of picture.py: point, press, release, frames, call and set.
"""
import argparse
import json
import struct
import sys
from pathlib import Path

import input as player
from names import address
from original import OBJECT_SIZE
from picture import KEYS

LEFT = 5  # interface_state_3
# These change when the original loads the pictures of a land. Most hold places in memory
NEXT_LAND = 'sky_0_filename_template', 'tile_animations', 'bl320_sprite_pointers', 'global_string_buffer', \
    'rebuild_all_near_tiles'
# What a script does when its mission is decided. Then the line, the camera, the numbers, and the next screen
WINS, LOSES = (f'set game_state.tribes[0].flags {flag:#x}' for flag in (0x40000, 0x20000))
SPACE = 'press space; frames 2; release space'
END = f'frames 200; {SPACE}; frames 60; {SPACE}; until_left'

# Name: the mission and what comes before, then what happens while the pictures are compared
SEQUENCES = {
    'press': ('10; intro', '''point 80 455; frames 3; press mouse_left; frames 6; point 48 455; frames 3; release mouse_left;
        frames 2; point 17 105; frames 2; press mouse_left; frames 4; release mouse_left; frames 4; point 25 230; frames 2;
        press mouse_right; frames 3; release mouse_right; point 82 105; press mouse_left; frames 3; release mouse_left;
        frames 3; point 24 262; press mouse_left; frames 2; release mouse_left; frames 5'''),
    'charge': ('10; intro; set game_state.tribes[0].mana_pending 90000', 'frames 40'),
    'portrait': ('1; intro', 'point 47 130; frames 60; press mouse_left; frames 5; release mouse_left; frames 60'),
    'tribes': ('16; intro', '''point 87 118; frames 3; press mouse_left; frames 4; release mouse_left; frames 3;
        point 16 130; press mouse_left; frames 3; release mouse_left; frames 8; press mouse_left; frames 1; release mouse_left;
        frames 6'''),
    'blinking': ('''16; intro; set game_state.tribes[1].loss_timer 40; set game_state.tribes[0].base_housing 0;
        bits session_flags_2 1; set highlighted_button 39''', 'frames 60'),
    'spell reward': ('1; intro', 'reward 11 12; frames 45'),
    'building reward': ('1; intro', 'reward 2 5; frames 150'),
    'mana reward': ('1; intro', 'reward 6 0; frames 80'),
    'foreign mana': ('16; intro', 'call start_foreign_mana_flight 1 2; frames 60'),
    'mana of the dead': ('16; intro', 'call start_death_mana_flight 1 0; frames 60'),
    # The time goes on, in steps of a second
    'statistics': ('8; intro', 'press s; frames 2; release s; frames 90; press s; frames 2; release s; frames 5'),
    'victory': (f'1; intro; {WINS}', END),
    'defeat': (f'2; intro; {LOSES}', END),
    'victory in the campaign': (f'campaign 1; intro; {WINS}', END),
    'defeat in the campaign': (f'campaign 1; intro; {LOSES}', END),
    'victory in Armageddon': (f'10; intro; create effect 86 1 -1; turns 200; {WINS}', END),
    'end of the campaign': (f'campaign 25; intro; {WINS}', END),
}


class Lists:
    """Our engine, which also compare the lists of what was drawn in each tick."""

    def __init__(self, browser): self.browser, self.drawn, self.found = browser, [], []

    def tick(self, message):
        memory = self.browser.tick(message | dict(draws=self.drawn))
        out = self.browser.node.stdout
        self.found = json.loads(out.read(struct.unpack('<I', out.read(4))[0]))
        return memory


class Sequence(player.Pair):
    def __init__(self, game, start):
        super().__init__(game, start, opening=True)
        self.browser = self.lists = Lists(self.browser)
        frame, self.keys, self.calls, self.counted = self.picture.frame, [], [], 0
        self.good, self.bad = 0, []

        def recorded(milliseconds):
            self.lists.drawn = self.picture.list.record(lambda: frame(milliseconds))
        self.picture.frame = recorded

    def do(self, steps):
        for step in filter(None, map(str.strip, steps.split(';'))):
            word, *values = step.split()
            getattr(self, word)(*[int(v, 0) if v[0] in '-0123456789' else v for v in values])

    def point(self, x, y): self.pointer = x, y
    def press(self, name): self.keys.append((KEYS[name], 1))
    def release(self, name): self.keys.append((KEYS[name], 0))
    def call(self, name, *given): self.calls.append((name, *given))

    def reward(self, kind, model):
        """A reward leaves for the control panel. Nothing in the world waits for it."""
        record = bytearray(OBJECT_SIZE)
        record[0x7C], record[0x74] = kind, model
        self.o.write(self.scratch, bytes(record))
        self.call('start_reward_flight', self.scratch)

    @property
    def left(self): return self.o.u8(address('interface_state_3')) == LEFT

    def until_left(self):
        """The engine asks for another screen. It is among the data that must agree."""
        for _ in range(20):
            if self.left:
                return
            self.frames(1)
        self.bad.append('the mission goes on')

    def frames(self, count):
        for _ in range(count):
            other = self.tick(self.keys, self.calls)
            self.keys, self.calls = [], []
            if self.left:  # the original still shows this picture, with the view and the land of the next mission
                other = [line for line in other if not line.startswith(NEXT_LAND)]
                self.lists.found = []
            if other:
                self.bad.append(f'picture {self.ticks}: the engine differs: {other[:3]}')
            if self.lists.found:
                self.bad += [f'picture {self.ticks}: {line}' for line in self.lists.found]
            else:
                self.good += 1


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('names', nargs='*')
    options = parser.parse_args()
    wrong = 0
    for name in options.names or SEQUENCES:
        start, steps = SEQUENCES[name]
        one = Sequence(options.game, start)
        one.do(steps)
        wrong += bool(one.bad)
        print(f'{name}: {one.good} of {one.ticks} pictures are the same', *one.bad[:12], sep='\n  ', flush=True)
    sys.exit(bool(wrong))


if __name__ == '__main__':
    main()
