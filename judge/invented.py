"""Compares functions with the original in situations that no played mission reaches.

python judge/invented.py GAME_FOLDER boats|wood|counts|objects|triggers|guards [--mission 5] [--turns 60] [--seed 1] [--rounds 40]
                           [--seconds 60] [--order]

calls.py repeats calls from a game. Here the state itself is mixed up first: people sit in boats, routes
lead over water, searches for wood are half done, objects belong to other tribes. Then every function of
the topic gets arguments that fit, in the original and in ours. "covered" is the part of the original
function that ran. --order also compares which functions of the game each call reaches, in which order and with
what, sounds too, which leave no trace in memory. That takes several times as long. A new system adds a topic of its own at the end of this file, or in a file like
invented_objects.py.
"""
import argparse
import json
import random
import struct
import sys
import time
from functools import cache
from itertools import zip_longest
from pathlib import Path

from unicorn.x86_const import UC_X86_REG_ESP

from unicorn import UC_HOOK_CODE

import calls
import host
import invented_objects
from host import STOP
from names import FORMATS, FUNCTION, RECORDS, address, offset, size
from original import OBJECTS, STATE
from player import BUILDING, PERSON, SCENERY, VEHICLE, Player, launch_vehicles
from swap import load, patch, swap

A, B, C = calls.SCRATCH, calls.SCRATCH + 0x40, calls.SCRATCH + 0x80
UNUSED = {at + offset('route_point', 'unused') for at in (A, B)}  # build_person_route copies chance there


@cache
def field(record, name):
    """(place, format) of a number."""
    kind = next(f[1] for f in RECORDS[record]['fields'] if f[2] == name)
    return offset(record, name), FORMATS.get(kind.split('[')[0], 'I')


class Situation:
    def __init__(self, game, mission, turns, seed, vehicles):
        self.options = game, mission, turns, seed, vehicles
        self.mission = load(game, mission)
        self.o, self.random = self.mission.o, random.Random(seed)
        player = Player(self.mission, seed)
        for turn in range(turns):
            self.mission.step(player.command() if turn > 10 else None)
        launch_vehicles(self.mission, vehicles, seed)
        self.memory, self.calls = calls.Memory(self.o), {}
        self.run('recount_tribes')
        self.objects = {}
        for i in range(1, 1840):
            at = self.o.u32(OBJECTS + 4 * i)
            if self.get('object', 'class', at) and not self.get('object', 'flags2', at) & 1:
                self.objects.setdefault(self.get('object', 'class', at), []).append(at)
        self.start = self.memory.look()

    # Numbers in memory, by the names of names.json
    def get(self, record, name, at, index=0):
        place, form = field(record, name)
        return struct.unpack('<' + form, self.o.read(at + place + index * struct.calcsize(form), struct.calcsize(form)))[0]

    def set(self, record, name, at, value, index=0):
        place, form = field(record, name)
        value &= (1 << 8 * struct.calcsize(form)) - 1
        self.o.write(at + place + index * struct.calcsize(form), struct.pack('<' + form.upper(), value))

    def flip(self, record, name, at, bits): self.set(record, name, at, self.get(record, name, at) ^ bits)

    def row(self, table, record, number): return STATE + offset('game_state', table) + number * size(record)

    # Chance
    def one(self, items): return self.random.choice(items)
    def chance(self, n): return self.random.randrange(n) == 0
    def below(self, n): return self.random.randrange(n)

    def near(self, cell, most):
        x, y = (self.random.randint(-most, most) for _ in range(2))
        return cell + x & 0xFF | (cell >> 8) + y << 8 & 0xFF00

    def cell(self, at): return self.get('object', 'x', at) >> 8 | self.get('object', 'y', at) & 0xFF00

    def any_cell(self):
        """Near an object, or anywhere."""
        if self.chance(4):
            return self.below(0x10000)
        return self.near(self.cell(self.one([at for some in self.objects.values() for at in some])), self.one((0, 2, 6, 20)))

    def ident(self, at): return self.get('object', 'id', at)

    def point(self, at, cell):
        """Write a point somewhere in a half cell."""
        self.o.write(at, struct.pack('<HH', (cell & 0xFF) << 8 | self.below(256), cell & 0xFF00 | self.below(256)))
        return at

    # Calls
    def _push(self, arguments):
        cpu = self.o.cpu
        esp = cpu.reg_read(UC_X86_REG_ESP)
        cpu.reg_write(UC_X86_REG_ESP, esp - 0x40)
        self.o.write(esp - 0x40, struct.pack(f'<{len(arguments) + 1}I', STOP, *(a & 0xFFFFFFFF for a in arguments)))
        return esp

    def run(self, name, *arguments):
        """Call the original now."""
        esp = self._push(arguments)
        self.o.run(FUNCTIONS[name][0], STOP)
        self.o.cpu.reg_write(UC_X86_REG_ESP, esp)

    def call(self, name, *arguments):
        """Remember this call with everything it can see."""
        esp = self._push(arguments)
        self.calls.setdefault(name, []).append(calls.Call(self.o, self.memory))
        self.o.cpu.reg_write(UC_X86_REG_ESP, esp)

    def begin(self):
        self.memory.become(self.start)
        self.o.write(calls.SCRATCH, bytes(0x600))


FUNCTIONS = json.loads((calls.BUILD / 'functions.json').read_text())


def fill_vehicles(s):
    """People in half of all seats, some still on the jump."""
    for vehicle in s.objects[VEHICLE]:
        for seat in range(5):
            if s.chance(2):
                person = s.one(s.objects[PERSON])
                s.set('vehicle', 'seats', vehicle, s.ident(person), seat)
                s.set('person', 'vehicle', person, s.ident(vehicle))
                s.set('vehicle', 'passenger_count', vehicle, seat + 1)
                if s.chance(4):
                    s.flip('person', 'flags4', person, 0x2000000)


def make_routes(s):
    people = s.objects[PERSON]
    for _ in range(30):
        number = s.random.randint(1, 399)
        route, place = s.row('routes', 'route', number), s.cell(s.one(people))
        s.set('route', 'references', route, s.one((0, 1, 1, 2, 3)))
        s.set('route', 'flags', route, s.one((0, 0, 1, 1, 2, 3, 4, 5)))
        for end, cell in (('from', place), ('to', s.near(place, 9))):
            s.o.write(route + offset('route', end + '_x'), struct.pack('<HBB', cell, s.below(2), 0))
        count = s.one((0, 1, 1, 2, 3, 5, 23))
        s.set('route', 'point_count', route, count)
        for i in range(24):
            place = s.near(place, 6)
            set_point(s, route, i, place, s.below(2))
        for _ in range(3):
            person = s.one(people)
            s.set('person', 'route', person, number)
            s.set('person', 'route_step', person, s.below(count) if count else 0)


def set_point(s, route, i, cell, in_vehicle):
    s.o.write(route + offset('route', 'points') + 4 * i, struct.pack('<HBB', cell, in_vehicle, 0))


def mix_vehicles(s):
    s.begin()
    for tribe in range(4):
        if s.chance(2):
            s.flip('tribe', 'flags', s.row('tribes', 'tribe', tribe), 0x20)
    if s.chance(4):
        for _ in range(100):
            s.flip('cell', 'flags', s.row('cells', 'cell', s.below(16384)), s.one((8, 4, 0x80000, 0x1000000)))
    fill_vehicles(s)
    make_routes(s)
    for person in s.objects[PERSON]:
        if s.chance(3):
            s.flip('person', 'flags2', person, s.one((0x80000, 0x80000000, 0x8000000, 0x20000000, 0x2000000, 0x80, 0x1000)))
        if s.chance(3):
            s.flip('person', 'flags4', person, s.one((0x200, 8, 1, 0x8000000, 0x10000, 0x10000000)))
        if s.chance(3):
            s.set('person', 'counter', person, 16 * s.below(4))
    s.set('game_state', 'routes_in_use', STATE, s.random.randrange(20, 60))
    s.set('game_state', 'last_route', STATE, s.below(401))
    s.set('game_state', 'newest_route', STATE, s.below(400))
    reserved = s.below(17)
    s.set('game_state', 'landing_reservation_count', STATE, reserved)
    for i in range(16):
        row = s.row('landing_reservations', 'landing_reservation', i)
        s.set('landing_reservation', 'cell', row, s.near(s.cell(s.one(s.objects[VEHICLE])), 5) & 0xFEFE)
        s.set('landing_reservation', 'turns', row, 1 + s.below(3) if i < reserved else 0)
    for vehicle in s.objects[VEHICLE]:
        if s.chance(2):
            for name, pushes in (('push_x', (0, 1, 30, 200, -20, -300)), ('push_y', (0, 1, 30, 200, -20, -300)),
                                 ('push_height', (0, 0, 20, 79, 80, 200, -50, -20)), ('motion_timer', (0, 1, 30, 100, -100, -7))):
                s.set('vehicle', name, vehicle, s.one(pushes))
        if s.chance(2):
            s.flip('vehicle', 'flags3', vehicle, 8)
        if s.chance(2):
            s.flip('vehicle', 'navigation_flags', vehicle, s.one((0x40000, 1, 0x100)))
        if s.chance(4):
            s.set('vehicle', 'height', vehicle, s.below(1200))


def put_on_route(s, person):
    """Move a person, or what he sits in, to the point of his route that comes next."""
    number = s.get('person', 'route', person)
    if not 0 < number < 400:
        return
    route = s.row('routes', 'route', number)
    count, step = s.get('route', 'point_count', route), s.get('person', 'route_step', person)
    first = route + offset('route', 'points')
    vehicle = s.get('person', 'vehicle', person)
    inside = vehicle and not s.get('person', 'flags4', person) & 0x2000000
    mover = s.o.u32(OBJECTS + 4 * vehicle) if inside else person
    at = first + 4 * step if count else route + offset('route', 'from_x')
    s.point(mover + offset('object', 'x'), s.near(s.o.u16(at), s.one((0, 0, 1, 2, 3))))
    if s.chance(2):
        last = first + 4 * (count - 1) if count else route + offset('route', 'from_x')
        s.point(person + offset('person', 'goal_x'), s.o.u16(last))


def follow_routes(s):
    people, vehicles = s.objects[PERSON], s.objects[VEHICLE]
    seated = [p for p in people if s.get('person', 'vehicle', p)]
    routed = [p for p in people if s.get('person', 'route', p)]
    person = s.one([p for p in seated if s.get('person', 'route', p)] or seated or people)
    if s.get('person', 'vehicle', person) and s.chance(2):  # the others go with him
        vehicle = s.o.u32(OBJECTS + 4 * s.get('person', 'vehicle', person))
        for seat in range(5):
            if other := s.get('vehicle', 'seats', vehicle, seat):
                for name in ('route', 'route_step', 'vehicle'):
                    s.set('person', name, s.o.u32(OBJECTS + 4 * other), s.get('person', name, person))
    if not s.chance(6):
        s.set('person', 'flags2', person, s.get('person', 'flags2', person) & ~0x80000)
        s.set('person', 'flags4', person, s.get('person', 'flags4', person) & ~0x2000000)
    put_on_route(s, person)
    s.call('advance_route', person)

    walkers = [p for p in routed if not s.get('person', 'vehicle', p)] or people
    walker = s.one(walkers)
    s.set('person', 'flags2', walker, s.get('person', 'flags2', walker) & ~0x80000)
    put_on_route(s, walker)
    s.call('advance_route', walker)
    if s.chance(2):  # the next point is where a vehicle lies
        cell, step = s.cell(s.one(vehicles)), s.get('person', 'route_step', walker)
        route = s.row('routes', 'route', s.get('person', 'route', walker))
        set_point(s, route, step, cell, 1)
        s.o.set_u8(route + offset('route', 'points') + 4 * max(0, step - 1) + 2, 0)
        s.point(walker + offset('person', 'x'), s.near(cell, 1))
        s.call('advance_route', walker)
    s.call('route_vehicle_available', s.one((person, walker)))
    go_aboard(s, s.one(walkers))
    s.call('mark_orders_end_at_landing', s.one((person, walker)))
    return person, walker


def go_aboard(s, person):
    """On foot at the shore, and the next points are in an empty boat of his tribe."""
    boat = s.one([v for v in s.objects[VEHICLE] if s.get('vehicle', 'model', v) < 3])
    cell, route = s.cell(boat), s.row('routes', 'route', s.get('person', 'route', person))
    for seat in range(5):
        s.set('vehicle', 'seats', boat, 0, seat)
    for name, value in (('passenger_count', 0), ('crew_tribe', s.get('person', 'tribe', person)),
                        ('tribe', s.get('person', 'tribe', person)), ('state', 1)):
        s.set('vehicle', name, boat, value)
    s.set('person', 'flags2', person, s.get('person', 'flags2', person) & ~0x80082001)
    s.set('person', 'route_step', person, 0)
    s.set('route', 'point_count', route, s.one((2, 3, 4)))
    s.set('route', 'flags', route, 1)
    for i, (place, in_vehicle) in enumerate(((s.near(cell, 2), 0), (cell, 1), (s.near(cell, 3), s.below(2)))):
        set_point(s, route, i, place, in_vehicle)
    s.point(person + offset('person', 'x'), s.one((cell, s.near(cell, 1))))
    s.set('person', 'height', person, s.get('vehicle', 'height', boat))
    s.call('advance_route', person)
    s.set('person', 'route_step', person, 1)
    s.call('advance_route', person)


def boats(s):
    """Routes, and everything that boats and balloons add to them."""
    mix_vehicles(s)
    person, walker = follow_routes(s)
    people, vehicles, houses = s.objects[PERSON], s.objects[VEHICLE], s.objects.get(BUILDING, s.objects[PERSON])
    vehicle = s.one(vehicles)
    s.call('step_landing_reservations')
    s.call('step_vehicle_push', vehicle)
    s.call('step_vehicle_push', s.one(vehicles))

    for some in (vehicle, s.one(vehicles), s.one(vehicles)):
        cell = s.near(s.cell(some), 5)
        s.point(person + offset('person', 'waypoint_x'), cell)
        s.point(person + offset('person', 'goal_x'), s.near(cell, 4))
        flags = s.get('person', 'flags4', person)
        s.set('person', 'flags4', person, s.one((flags | 0x8000000, flags | 0x8000000, flags & ~0x8000000)))
        s.call('arrive_with_vehicle', some, person)
    s.call('adjust_vehicle_destination', person, s.point(A, s.near(s.cell(vehicle), 3)))
    s.call('set_planned_person_destination', person, s.point(A, s.any_cell()))

    # Searches, with and without boats
    start = s.one(people)
    s.set('person', 'vehicle', start, 0)
    s.o.set_u32(A, s.near(s.cell(s.one(vehicles)), 4))
    s.o.set_u32(B, s.cell(s.one(people)) if s.chance(2) else s.any_cell())
    tribe = s.row('tribes', 'tribe', s.get('person', 'tribe', start) & 3)
    s.set('tribe', 'flags', tribe, s.get('tribe', 'flags', tribe) | 0x20)
    s.call('search_person_path', 0, start, A, B, s.below(3) if s.chance(3) else 0, 1)
    s.call('build_person_route', start, A, B, 0)
    s.o.set_u32(A, s.cell(person))
    s.o.set_u32(B, s.any_cell())
    s.call('search_person_path', 0, person, A, B, 0, 0)
    s.o.set_u32(A, s.cell(s.one(houses)))
    s.call('correct_route_endpoints', s.one((person, walker)), A, B)
    s.set('game_state', 'path_person', STATE, person)
    for cell in (s.cell(s.one(houses)), s.any_cell()):
        s.call('path_cell_blocked', cell)
    probe, cell = address('line_probe'), s.cell(vehicle)
    s.set('path_probe', 'vehicle', probe, vehicle)
    s.set('path_probe', 'cell', probe, 0)
    s.o.write(C, struct.pack('<iiB', 0x1400 + (s.near(cell, 2) & 0xFF), 0x1400 + (s.near(cell, 2) >> 8), s.below(2)))
    s.o.set_u8(address('may_change_vehicle'), s.below(2))
    for direction in range(4):
        s.call('probe_path_step', C, direction, probe)
    s.call('test_straight_line', start, s.any_cell(), s.any_cell())

    # The table of routes
    s.call('attach_route', start, s.random.randint(1, 399))
    s.call('attach_reserved_route', start, s.random.randint(1, 399))
    number = s.random.randint(1, 399)
    route = s.row('routes', 'route', number)
    for i in range(8):
        failed = s.row('failed_routes', 'failed_route', i)
        s.set('failed_route', 'turns', failed, s.below(3))
        for end in ('from', 'to'):
            cell = s.o.u16(route + offset('route', end + '_x')) if s.chance(2) else s.any_cell()
            s.o.set_u16(failed + offset('failed_route', end + '_x'), cell & 0xFEFE)
    s.call('clear_failed_route', number)

    # Who may share a route. A search that begins at the first records goes on at number 400, which is never used
    if number < 390:
        s.set('person', 'route', start, 0)
        for row in (s.row('routes', 'route', n) for n in range(397, 401)):
            s.o.write(row, s.o.read(route, size('route')))
            s.set('route', 'references', row, s.below(3))
            s.set('route', 'flags', row, s.one((0, 0, 0, 1, 2, 4)))
        if s.chance(6):
            s.set('person', 'route', start, 397)
        s.set('game_state', 'last_route', STATE, s.below(4))
        s.set('game_state', 'routes_in_use', STATE, s.random.randint(1, 6))
        s.o.set_u32(A, s.near(s.o.u16(route + offset('route', 'from_x')), s.one((0, 2, 3))))
        s.o.set_u32(B, s.near(s.o.u16(route + offset('route', 'to_x')), s.one((0, 0, 0, 1))))
        s.call('reusable_person_route', start, A, B)


def begin_wood(s):
    """Searches for wood everywhere, also over the edge of the map."""
    s.begin()
    s.run('reset_wood_searches')
    trees, people = s.objects[SCENERY], s.objects[PERSON]
    for x, y in ((254, 254), (254, 30), (30, 254), (252, 252), (0, 0), (2, 254)):
        s.o.write(A, struct.pack('<HHh', x + 1 << 8, y + 1 << 8, 50))
        s.run('move_object', s.one(trees), A)
    houses = s.objects.get(BUILDING, trees)
    for i in range(14):
        s.o.set_u8(B, 0xFF)
        entrance = s.near(s.cell(s.one(trees if i % 3 else houses)), 6) if i > 3 else (0xFEFE, 0x1EFE, 0xFE1E, 0)[i]
        s.run('refresh_wood_search', B, entrance, s.below(2048), s.one(people))
    for _ in range(40):
        s.run('step_wood_searches')
    s.start = s.memory.look()


def wood_searches(s):
    rows = (s.row('wood_searches', 'wood_search', i) for i in range(120))
    return [row for row in rows if s.get('wood_search', 'flags', row) & 1]


def mix_wood(s):
    s.begin()
    if s.chance(3):
        s.o.set_u32(address('level_flags'), s.o.u32(address('level_flags')) ^ 4)
    if s.chance(3):
        for _ in range(60):
            s.flip('cell', 'flags', s.row('cells', 'cell', s.below(16384)), 8)
    expanding = 0
    for search in wood_searches(s):
        asks = s.one((0, s.ident(s.one(s.objects[PERSON])), s.ident(s.one(s.objects[SCENERY]))))
        for name, value in (('person', asks), ('idle_turns', s.random.randint(318, 321)), ('tribe', s.below(4))):
            if s.chance(3):
                s.set('wood_search', name, search, value)
        if s.chance(3):
            s.flip('wood_search', 'flags', search, 2)
            s.set('wood_search', 'step', search, s.below(5))
        expanding += s.get('wood_search', 'flags', search) >> 1 & 1
        candidate = s.get('wood_search', 'first', search)
        while candidate:
            if s.chance(4):  # checked, or not
                change = 1 if s.get('wood_candidate', 'flags', candidate) & 2 else -1
                s.flip('wood_candidate', 'flags', candidate, 2)
                s.set('wood_search', 'unchecked_count', search, s.get('wood_search', 'unchecked_count', search) + change)
            if s.chance(4):
                s.flip('wood_candidate', 'flags', candidate, 4)
            if s.chance(5):
                s.set('wood_candidate', 'cell', candidate, s.near(s.get('wood_candidate', 'cell', candidate), 1) & 0xFEFE)
            if s.chance(9):
                s.set('wood_candidate', 'cost', candidate, s.random.randrange(-5, 70))
            candidate = s.get('wood_candidate', 'next', candidate)
    unchecked = sum(s.get('wood_search', 'unchecked_count', search) for search in wood_searches(s))
    for name, value in (('expanding_count', expanding), ('unchecked_count', s.one((unchecked, 299, 300, 499, 500, 999, 1000))),
                        ('expand_wait', 1 + s.below(2)), ('check_wait', 1 + s.below(2)),
                        ('expand_next', s.below(121)), ('check_next', s.below(121))):
        s.set('game_state', f'wood_{name}', STATE, value)


def wood(s):
    """The searches for wood, half done."""
    mix_wood(s)
    people, trees = s.objects[PERSON], s.objects[SCENERY]
    searches = wood_searches(s)
    search = s.one(searches)
    for other in searches[:6]:
        s.call('update_wood_availability', other)
        if first := s.get('wood_search', 'first', other):
            s.call('choose_wood_in_block', other, first, s.below(2), s.below(2))
    s.set('wood_search', 'person', search, s.ident(s.one(people)))
    s.call('step_wood_searches')
    s.call('check_wood_routes', s.below(121), 1 + s.below(3))
    s.call('expand_wood_search', search)
    s.call('query_wood_search', s.below(16), A, s.one(people), s.below(2), s.below(2))
    own = s.get('wood_search', 'cell', search)
    s.o.set_u8(B, s.one((0xFF, 0, 3, s.below(120))))
    entrance = s.one((own, own | 0x101, s.near(s.cell(s.one(trees)), 8)))
    s.call('refresh_wood_search', B, entrance, s.below(2048), s.one((0, s.one(people))))
    s.call('end_wood_search', B, entrance)
    s.call('add_wood_to_searches', s.one(trees))
    s.call('invalidate_wood_routes', s.near(s.cell(s.one(trees)), s.one((4, 20, 60))), s.below(12))
    number = s.below(121) - 1
    s.call('wood_available', number, s.below(2))
    s.call('wood_routes_checked', number)
    s.call('keep_wood_search', number)
    for block in (0xFCFC, 0x1CFC, 0xFC1C, s.cell(s.one(trees)), s.near(s.cell(s.one(trees)), 6)):
        block &= 0xFCFC
        s.call('block_has_wood', block, s.below(4))
        s.call('ordered_wood_cells', C, s.near(block, 200), block)
        s.call('first_wood_in_cell', s.row('cells', 'cell', (block >> 9) * 128 + (block & 0xFF) // 2), s.below(4))
        house = s.one(s.objects.get(BUILDING, trees))
        s.call('wood_needed_by_neighbors', s.near(s.cell(house), 7) & 0xFEFE, s.below(4))
    first = s.get('wood_search', 'first', search)
    block = s.get('wood_candidate', 'cell', first) if first else s.cell(s.one(trees))
    s.call('measure_wood_route', own, block & 0xFCFC, s.one(people), A, s.below(4))
    if s.chance(6):
        s.call('convert_wood_links', 1)
        s.run('convert_wood_links', 1)
        s.call('convert_wood_links', 0)
        s.call('reset_wood_searches')


# Kind and model of objects that recount_tribes puts into lists of their own
COUNTED = ((1, 1), (1, 7), (1, 8), (2, 18), (2, 19), (3, 1), (3, 7), (5, 9), (6, 6), (7, 18), (7, 90), (8, 6),
           *((10, model) for model in (1, 2, 4, 6, 8, 9, 10, 12, 13, 16)))


def counts(s):
    """Lists and counts of all objects, and who attacks whom."""
    s.begin()
    fill_vehicles(s)
    for _ in range(40):  # they become something else
        at = s.one(s.objects[SCENERY])
        kind, model = s.one(COUNTED)
        for name, value in (('class', kind), ('model', model), ('tribe', s.below(4)), ('substate', s.one((2, 3, 4, 5, 8)))):
            s.set('object', name, at, value)
        s.flip('object', 'flags4', at, s.one((0, 0, 0x800, 0x20000000)))
        if (kind, model) == (10, 4):
            s.set('object', 'substate', at, 8)
            s.set('unused_soul', 'turns_left', at, s.below(2))
        if kind == PERSON:
            s.set('person', 'state', at, s.one((14, 32, 5)))
            s.set('person', 'assignment', at, s.one((0, 4)))
            s.set('person', 'selection_flags', at, s.one((0, 0x80)))
            s.set('person', 'reservation_next', at, s.below(4))
    people = s.objects[PERSON]
    everything = [at for some in s.objects.values() for at in some]
    late = s.o.u32(OBJECTS + 4 * 1850)  # the only object of the second list: a Guard Post
    s.o.set_u32(address('secondary_objects_active'), late)
    for name, value in (('next', 0), ('class', 10), ('model', 16)):
        s.set('object', name, late, value)
    s.set('guard_post', 'age', late, s.below(2))
    player = s.row('tribes', 'tribe', s.o.u8(address('player_tribe')))
    s.flip('tribe', 'flags', player, s.one((0, 0x80)))
    s.flip('game_state', 'game_flags', STATE, s.one((0, 2, 0x20)))
    s.set('game_state', 'turn', STATE, s.below(64))
    s.call('recount_tribes')

    angel, shooter = s.one(people), s.one(people)
    for name, value in (('substate', s.below(9)), ('animation_mode', s.below(4)), ('life', s.below(6)),
                        ('target', s.ident(s.one(everything)) if s.chance(2) else 0)):
        s.set('person', name, angel, value)
    s.set('angel', 'angel_flags', angel, s.below(3) if s.chance(3) else 0)
    if s.chance(2):
        s.flip('person', 'flags2', shooter, 0x800000)
    s.call('angel_attacked_by_firewarrior', angel, shooter)
    target = s.one(s.objects.get(BUILDING, everything) if s.chance(2) else everything)
    s.set('person', 'tribe', shooter, s.below(4))
    s.set('person', 'model', shooter, s.one((6, 6, 4, 3, 8)))
    if s.chance(2):  # under assault
        s.set('building', 'building_flags', target, 16)
    around = s.one((0, 2, 6))
    s.call('detect_firewarrior_target', shooter, s.near(s.cell(target), 2), around, around, s.below(2), s.below(2))


TOPICS = dict(boats=(boats, None), wood=(wood, begin_wood), counts=(counts, None),
              **{name: (play, invented_objects.calm) for name, play in invented_objects.TOPICS.items()})


class Order:
    """Compares the calls that a function makes, and the calls that these make."""

    def __init__(self, situation, header):
        self.mission, self.memory, self.made = situation.mission, situation.memory, []
        for name in FUNCTIONS:
            if f' {name}(' not in header:  # hooks need the numbers it takes
                continue
            kinds = calls.signature(name, header)[1] or []
            masks = [(1 << 8 * calls.RETURNS.get(k, 4)) - 1 for k in kinds]
            if name == 'refresh_scenery_flags':  # the original leaves chance in the upper half
                masks = [0xFFFF]
            self.watch(name, masks)
        self.mission.o.cpu.ctl_flush_tb()

    def watch(self, name, masks):
        o = self.mission.o

        def hit(*_):
            esp = o.cpu.reg_read(UC_X86_REG_ESP)
            given = [o.u32(esp + 4 + 4 * i) & mask for i, mask in enumerate(masks)]
            # Locals lie in other places, and a copy of a point is as good as the point
            self.made.append((name, *(None if esp <= n < host.STACK + host.STACK_SIZE - 0x800 else n for n in given)))

        o.cpu.hook_add(UC_HOOK_CODE, hit, begin=FUNCTION[name], end=FUNCTION[name])

    def run(self, call, name):
        """The calls that it makes, or None if it stops."""
        self.made = []
        stops = isinstance(call.run(self.mission.o, self.memory, FUNCTION[name]), str)
        return None if stops else self.made

    @staticmethod
    def same(a, b): return len(a) == len(b) and all(p == q or i and None in (p, q) for i, (p, q) in enumerate(zip(a, b)))

    def compare(self, name, some, seconds):
        """The first difference, or None."""
        end, code = time.time() + seconds, self.mission.o.read(FUNCTION[name], 5)
        expected = [(call, self.run(call, name)) for call in some if time.time() < end]
        swap(self.mission, FUNCTIONS, name)
        differences = (next(((a, b) for a, b in zip_longest(made, self.run(call, name), fillvalue=()) if not self.same(a, b)),
                            None) for call, made in expected if made is not None)
        found = next((d for d in differences if d), None)
        self.count = sum(len(made or ()) for _, made in expected)
        patch(self.mission, FUNCTION[name], code)
        return found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('topic', choices=TOPICS)
    parser.add_argument('--mission', type=int, default=5)
    parser.add_argument('--turns', type=int, default=60)
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--rounds', type=int, default=40)
    parser.add_argument('--seconds', type=int, default=60)
    parser.add_argument('--order', action='store_true', help='also compare the calls of other functions')
    options = parser.parse_args()
    play, begin = TOPICS[options.topic]
    situation = Situation(options.game, options.mission, options.turns, options.seed, 30)
    host.SECONDS = 3
    if begin:
        begin(situation)
    end = time.time() + options.seconds * 0.6
    for _ in range(options.rounds):
        if time.time() < end:
            play(situation)
    header = calls.HEADER.read_text()
    calls.BUDGET = options.seconds
    total = different = 0
    for name, some in sorted(situation.calls.items()):
        count, blocks, problem = calls.compare(situation.mission, situation.memory, FUNCTIONS, header, name, some, UNUSED)
        total, different = total + count, different + bool(problem)
        print(f'{calls.covered(name, FUNCTIONS, blocks):3}% {problem or f"{name}: {count} calls the same"}', flush=True)
    print(f'{options.topic} in mission {options.mission} seed {options.seed}: {len(situation.calls)} functions, '
          f'{total} calls, {different} differ')
    if options.order:
        order = Order(situation, header)
        wrong, count = {}, 0
        for name, some in sorted(situation.calls.items()):
            wrong[name] = order.compare(name, some, options.seconds / 10)
            count += order.count
        for name, found in wrong.items():
            if found:
                print(f'{name} calls {found[1]} instead of {found[0]}')
        different += sum(map(bool, wrong.values()))
        print(f'{len(wrong)} functions with {count} calls inside, {sum(map(bool, wrong.values()))} call something else')
    sys.exit(bool(different))


if __name__ == '__main__':
    main()
