"""Gives a mission random but sensible orders, so that it reaches far more of the rules."""
import random
import struct

from names import offset, value
from original import OBJECTS

PERSON, BUILDING, VEHICLE, SCENERY, PLAN = 1, 2, 4, 5, 9
WILD, SHAMAN, ANGEL = 1, 7, 8
# Orders for people (command 0x57): kind and the class of object they go to
ORDERS = ((7, SCENERY), (8, BUILDING), (3, SCENERY), (0x13, BUILDING), (0x19, SCENERY), (0xB, SCENERY),
          (0x1C, PERSON), (6, PLAN), (9, BUILDING))
# Commands that leave the game, need a network game, or are covered above
SKIPPED = {0x14, 0x15, 0x17, 0x1B, 0x1C, 0x1D, 0x1E, 0x1F, 0x20, 0x23, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2D, 0x2E, 0x2F,
           0x30, 0x4A, 0x52, 0x5F, 0x71, 0x83, *range(0x37, 0x3F), *range(0x57, 0x5F)}


class Player:
    def __init__(self, mission, seed=1, tribe=0):
        self.mission, self.o, self.random, self.tribe = mission, mission.o, random.Random(seed), tribe

    def look(self):
        """Read the map: address and record of every object, by class."""
        self.map = {}
        for record in self.mission.objects():
            at = self.o.u32(OBJECTS + 4 * value('object', 'id', record))
            self.map.setdefault(value('object', 'class', record), []).append((at, record))

    def pick(self, kind, own=False):
        pool = [o for o in self.map.get(kind, []) if not own or value('object', 'tribe', o[1]) == self.tribe]
        if kind == PERSON:
            pool = [o for o in pool if value('object', 'model', o[1]) not in (WILD, ANGEL)]
        return self.random.choice(pool)[1] if pool else None

    def command(self):
        """The next order, or None."""
        self.look()
        r = self.random
        person = self.pick(PERSON, own=True)
        if not person or r.random() < 0.2:
            return None
        building = self.pick(BUILDING, own=True) or person
        what = r.randrange(5)
        if what == 0:  # select people around a cell
            return 0x48, r.choice((0, 0, 1)), cell(person)
        if what in (1, 2):
            order, kind = r.choice(ORDERS)
            near = sorted((o[1] for o in self.map.get(kind, [])), key=lambda o: distance(o, person))[:12]
            if not near:
                return None
            target = r.choice(near)
            return 0x57, order | value('object', 'id', target) << 16, cell(target)
        if what == 3:  # place a building
            return 0x0E, r.choice((1, 1, 4, 5, 7, 8, 13, 15)) | r.randrange(4) << 8, cell(person) + r.choice((0, 0x808, 0x1000, 0x10)) & 0xFFFF
        code = r.randrange(0x2A, 0x86)
        return None if code in SKIPPED else (code, *self.arguments(code, person, building))

    def arguments(self, code, person, building):
        r = self.random
        who, house, here = value('object', 'id', person), value('object', 'id', building), cell(person)
        model = value('object', 'model', person)
        if code in (0x2B, 0x43):
            return house, who
        if code in (0x2A, 0x4E, 0x7B):
            return r.randrange(8), who
        if code in (0x40, 0x61, 0x67):
            return r.randrange(2), house
        if code == 0x60:
            vehicle = self.pick(VEHICLE)
            return value('object', 'id', vehicle) if vehicle else 0, 1
        if code in (0x4F, 0x50, 0x51, 0x84):  # cast a spell
            enemy = self.pick(PERSON) or person
            target = r.choice((person, enemy))
            return r.randrange(2, 21) << 27 | cell(target), point(target)
        if code in (0x53, 0x54, 0x55, 0x72, 0x7D):
            return model << 16 | r.randrange(6), here
        if code in (0x7F, 0x80, 0x81):
            return r.randrange(1, 5) << 16, here
        if code in (0x56, 0x74, 0x75):
            return r.randrange(2, 21), r.randrange(2)
        return r.randrange(2), cell(r.choice((person, building)))


def place(record): return value('object', 'x', record) & 0xFFFF, value('object', 'y', record) & 0xFFFF


def cell(record):
    x, y = place(record)
    return x >> 8 & 0xFE | y & 0xFE00


def point(record): return struct.unpack_from('<I', record, offset('object', 'x'))[0]


def distance(a, b): return sum(abs((p - q + 0x8000) % 0x10000 - 0x8000) for p, q in zip(place(a), place(b)))
