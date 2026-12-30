"""Gives a mission random but sensible orders, so that it reaches far more of the engine."""
import random
import struct

from names import FUNCTION, address, offset, size, value
from original import OBJECTS, STATE

PERSON, BUILDING, VEHICLE, SCENERY, PLAN = 1, 2, 4, 5, 9
WILD, SHAMAN, ANGEL = 1, 7, 8
# Orders for people (command 0x57): kind and the class of object they go to
GO, BOARD = 3, 22
ORDERS = ((7, SCENERY), (8, BUILDING), (3, SCENERY), (0x13, BUILDING), (0x19, SCENERY), (0xB, SCENERY),
          (0x1C, PERSON), (6, PLAN), (9, BUILDING))
# Commands that leave the game, need a network game, or are covered above
SKIPPED = {0x14, 0x15, 0x17, 0x1B, 0x1C, 0x1D, 0x1E, 0x1F, 0x20, 0x23, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2D, 0x2E, 0x2F,
           0x30, 0x4A, 0x52, 0x5F, 0x71, 0x83, *range(0x37, 0x3F), *range(0x57, 0x5F)}


# terrain_category.kind
LAND, WATER, COAST = 1, 2, 0x3C
# Models of vehicles: two boats, two balloons, and one more boat
VEHICLES = (1, 2, 3, 4, 1)


class Player:
    def __init__(self, mission, seed=1, sails=False, tribe=0):
        """`sails`: he often sends people into vehicles and somewhere else."""
        self.mission, self.o, self.random, self.tribe = mission, mission.o, random.Random(seed), tribe
        self.sails, self.next, self.aboard = sails, None, 0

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
        if self.sails and (self.next or r.random() < 0.4):
            return self.sail()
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

    def sail(self):
        """Select somebody, and with the next command send him into a vehicle or, from there, to any place."""
        if self.next:
            order, self.next = self.next, None
            return order
        r = self.random
        passengers = [p for _, p in self.map.get(PERSON, []) if value('person', 'vehicle', p)]
        self.aboard += len(passengers)
        person, vehicle = self.pick(PERSON, own=True), self.pick(VEHICLE)
        if not person or not vehicle:
            return None
        own = [p for p in passengers if value('person', 'tribe', p) == self.tribe]
        if own and r.random() < 0.6:
            person = r.choice(own)
            to = nearest_ground(self.o, r, cell(person) if r.random() < 0.5 else r.randrange(65536), r.choice((LAND, WATER)))
            self.next = 0x57, GO, to or 0
        else:
            self.next = 0x57, BOARD | value('object', 'id', vehicle) << 16, cell(vehicle)
        return 0x48, 0, cell(person)

    def report(self):
        return f', {self.aboard} people met aboard' if self.sails else ''

    def arguments(self, code, person, building):
        r = self.random
        who, house, here = value('object', 'id', person), value('object', 'id', building), cell(person)
        model = value('object', 'model', person)
        if code in (0x2B, 0x43):
            # Without a building nobody. A person would be read like one, and memory that nobody has set
            return house if building is not person else 0, who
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


def nearest_ground(o, r, start, ground):
    """A cell with this ground, not far from another one. Or None."""
    cells, best = STATE + offset('game_state', 'cells'), (0x10000, None)
    for _ in range(500):
        x, y = r.randrange(128), r.randrange(128)
        category = o.u8(cells + size('cell') * (y * 128 + x) + offset('cell', 'category')) & 15
        if o.u8(address('terrain_categories') + size('terrain_category') * category) & ground:
            away = sum(min((a - b) % 256, (b - a) % 256) for a, b in ((2 * x, start & 0xFF), (2 * y, start >> 8)))
            best = min(best, (away, y << 9 | x << 1))
    return best[1]


def launch_vehicles(mission, count, seed):
    """Boats and balloons near the people of every tribe, who may all board them."""
    if not count:
        return
    # Without a seed too, two games must get the same ones
    o, r, place_at = mission.o, random.Random(seed or 1), mission.o.allocate(size('position'))
    for tribe in range(4):
        at = STATE + offset('game_state', 'tribes') + tribe * size('tribe') + offset('tribe', 'flags')
        o.set_u32(at, o.u32(at) | 0x20)
    people = [p for p in mission.objects() if value('object', 'class', p) == PERSON and value('object', 'tribe', p) >= 0]
    for i in range(count):
        model, owner = VEHICLES[i % len(VEHICLES)], r.choice(people)
        found = nearest_ground(o, r, cell(owner), LAND if model in (3, 4) else WATER | COAST)
        if found is not None:
            x, y = (found & 0xFF) + 1 << 8, (found >> 8) + 1 << 8
            height = o.call(FUNCTION['calc_point_height'], x, y) & 0xFFFF
            o.write(place_at, struct.pack('<HHH', x, y, height))
            o.call(FUNCTION['create_object'], VEHICLE, model, value('object', 'tribe', owner) & 0xFF, place_at)
