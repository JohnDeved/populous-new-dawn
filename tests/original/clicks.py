"""Clicks, drags and keys one by one: what each makes of the tool in hand, the selection and the orders.

python tests/original/clicks.py GAME_FOLDER [--page original]

The original and our controls do the same, as in input.py: ours gets everything as events of a browser,
and after every tick all data must agree, orders that wait included. Prints the orders of each step.
"""
import argparse
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE

from input import ALT, BUILDING, CTRL, LEFT, PERSON, RIGHT, SCENERY, SHIFT, Browser, Pair
from names import NAMES, address, offset, size, value
from original import STATE
from picture import KEYS

QUEUE = next(int(at, 16) for at, item in NAMES['functions'].items() if item.get('name') == 'queue_order_packet')
BLOCKED = 0x200000  # bit of session_flags: the building does not fit there
PLAN = 9
BRAVE, SHAMAN = 2, 7
INSIDE = 0x800  # bit of flags2: rides or is in a building


class Steps:
    def __init__(self, pair):
        self.pair, self.orders, self.failed = pair, [], []
        pair.o.cpu.hook_add(UC_HOOK_CODE, self._order, begin=QUEUE, end=QUEUE)
        pair.o.cpu.ctl_flush_tb()

    def _order(self, *_):
        """The order of the player, as it goes into the queue once per turn."""
        packet = self.pair.o.read(address('temp_tribe_command_buffer'), size('order_packet'))
        number, first, second = (value('order_packet', name, packet) for name in ('command', 'arg1', 'arg2'))
        if number:
            self.orders.append(f'{number:#x} ({first:#x}, {second:#x})')

    def tick(self, keys=(), count=1):
        for _ in range(count):
            self.failed += self.pair.tick(list(keys))
            keys = ()

    def say(self, what):
        o = self.pair.o
        selected = o.u32(STATE + offset('game_state', 'tribes') + offset('tribe', 'selected_count'))
        tool = o.u8(address('pointer_tool'))
        print(f'{what:32} tool {tool:<3} selected {selected:<3} {"; ".join(self.orders)}')
        for line in self.failed:
            print('   differs:', line)
        self.orders.clear()
        bad, self.failed = bool(self.failed), []
        if bad:
            sys.exit(1)

    def aim(self, x, y, **under):
        self.pair.pointer, self.pair.under = (x, y), under

    def on(self, record, near=(0, 0)):
        """The pointer on an object, or on the ground beside it."""
        x, y = (value('object', axis, record) & 0xFFFF for axis in 'xy')
        kind, number = value('object', 'class', record), value('object', 'id', record)
        ground = dict(x=x + near[0] & 0xFFFF, y=y + near[1] & 0xFFFF)
        self.aim(400, 240, ground=ground, **({} if any(near) else {'person' if kind == PERSON else 'thing': number}))

    def press(self, what, code, *held, wait=6):
        self.tick()
        self.tick([(key, 1) for key in held])
        self.tick([(code, 1)])
        self.tick([(code, 0)])
        self.tick([(key, 0) for key in held], wait)
        self.say(what)

    def drag(self, what, record, *held):
        # Not along the way that the camera looks: that box would be a line
        self.on(record, (-2400, 0))
        self.tick()
        self.tick([*((key, 1) for key in held), (LEFT, 1)])
        for way in range(-1800, 2700, 600):
            self.on(record, (way, 0))
            self.tick()
        self.tick([(LEFT, 0), *((key, 0) for key in held)], 6)
        self.say(what)


def record_of(pair, number): return next(r for r in pair.objects(PERSON, 0) if value('object', 'id', r) == number)


def place_hut(steps, home):
    """Move the hut in hand over the ground until it fits."""
    for way in range(1, 15):
        for near in ((way, 0), (0, way), (-way, 0), (0, -way), (way, way), (-way, -way)):
            steps.on(home, tuple(1024 * one for one in near))
            steps.tick(count=2)
            if not steps.pair.get('session_flags') & BLOCKED:
                return
    raise SystemExit('No place for a hut')


def play(steps):
    pair = steps.pair
    braves = [value('object', 'id', r) for r in pair.objects(PERSON, 0)
              if value('object', 'model', r) == BRAVE and not value('object', 'flags2', r) & INSIDE]
    shaman = next(value('object', 'id', r) for r in pair.objects(PERSON, 0) if value('object', 'model', r) == SHAMAN)
    brave = lambda i: record_of(pair, braves[i])
    her = lambda: record_of(pair, shaman)
    hut = pair.objects(BUILDING, 0)[0]
    tree = next(r for r in pair.objects(SCENERY) if value('object', 'model', r) < 7)

    steps.press('Insert, buildings', KEYS['insert'])
    steps.aim(26, 233)
    steps.press('hut button', LEFT)
    place_hut(steps, hut)
    steps.say('hut over free ground')
    steps.press('Space turns it', KEYS['space'])
    steps.press('place the hut', LEFT, wait=9)
    plan = pair.objects(PLAN, 0)
    steps.on(plan[-1])
    steps.press('Shift and right click on it', RIGHT, SHIFT, wait=9)
    steps.aim(26, 233)
    steps.press('hut button again', LEFT)
    steps.aim(400, 240)
    steps.press('right click puts it away', RIGHT)

    steps.on(brave(0))
    steps.press('click on a brave', LEFT)
    steps.on(brave(1))
    steps.press('Ctrl, click on another', LEFT, CTRL)
    steps.press('click on him again', LEFT)
    steps.on(brave(2))
    steps.press('Shift, click on a third', LEFT, SHIFT)
    steps.on(brave(0), (-3000, 1000))
    steps.press('click on the ground', LEFT)
    steps.on(hut)
    steps.press('click on an own hut', LEFT)
    steps.on(tree)
    steps.press('click on a tree', LEFT)
    steps.on(brave(0), (-2000, 1000))
    steps.press('Ctrl, click on the ground', LEFT, CTRL)
    steps.press('Ctrl and Alt, the same', LEFT, CTRL, ALT)
    steps.press('Shift 1, store the group', KEYS['1'], SHIFT)
    steps.press('right click lets go', RIGHT)
    steps.press('1, pick the group', KEYS['1'])
    steps.press('scatter', KEYS['d'])
    steps.press('G, guard the Shaman', KEYS['g'])
    steps.press('N, end guard', KEYS['n'])
    steps.press('Shift Esc lets go', KEYS['esc'], SHIFT)

    steps.drag('box', brave(3))
    steps.drag('box with Ctrl', brave(1), CTRL)
    steps.press('right click lets go', RIGHT)
    steps.on(brave(0), (-2500, 2500))
    steps.tick([(LEFT, 1)])
    steps.tick([(LEFT, 0)], 6)
    steps.say('press and release on the ground')

    steps.press('Home, spells', KEYS['home'])
    steps.aim(48, 455)
    steps.press('Blast button', LEFT)
    steps.on(her(), (1200, 0))
    steps.press('Blast near her', LEFT, wait=60)
    steps.aim(48, 455)
    steps.press('Blast button', LEFT)
    steps.on(her(), (-20000, 0))
    steps.press('Blast far away', LEFT)
    steps.aim(48, 455)
    steps.press('Blast button', LEFT)
    steps.aim(400, 240)
    steps.press('right click puts it away', RIGHT)

    steps.press('Page Up, followers', KEYS['pageup'])
    steps.aim(26, 250)
    steps.press('left click in the followers', LEFT)
    steps.press('right click there', RIGHT)
    steps.on(hut)
    steps.tick()
    steps.tick([(RIGHT, 1)], 20)
    steps.tick([(RIGHT, 0)], 6)
    steps.say('right button held on a hut')
    steps.press('B, Call To Arms', KEYS['b'])
    steps.press('statistics', KEYS['s'])
    steps.press('any key closes them', KEYS['h'])
    steps.press('Shift L, Stay Selected', KEYS['l'], SHIFT)
    steps.aim(50, 40)
    steps.press('click on the map', LEFT)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--page', choices=('new', 'original'), default='new')
    options = parser.parse_args()
    Browser.page = options.page
    pair = Pair(options.game, 1)
    play(Steps(pair))
    print(f'the same after each of {pair.ticks} ticks')


if __name__ == '__main__':
    main()
