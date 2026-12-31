"""Compares functions with the original in situations that no played mission reaches.

python tests/original/invented.py GAME_FOLDER TOPIC [--mission 5] [--turns 60] [--seed 1] [--rounds 40]
                         [--seconds 60] [--order]

calls.py repeats calls from a game. Here the state itself is mixed up first: people sit in boats, routes
lead over water, searches for wood are half done, objects belong to other tribes. Then every function of
the topic gets arguments that fit, in the original and in ours. "covered" is the part of the original
function that ran. --order also compares which functions of the game each call reaches, in which order and
with what, sounds too, which leave no trace in memory. That takes several times as long. A new system adds
a topic of its own at the end of this file, or in a file like invented_objects.py.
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

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ESP

import calls
import host
import invented_buildings
import invented_menus
import invented_objects
import invented_panel
from host import STOP
from names import FORMATS, FUNCTION, RECORDS, address, offset, size
from original import OBJECTS, STATE
from player import BUILDING, PERSON, SCENERY, VEHICLE, Player, launch_vehicles
from swap import load, patch, swap

A, B, C = calls.SCRATCH, calls.SCRATCH + 0x40, calls.SCRATCH + 0x80
PLAN = 9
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


def mix_cells(s, places, many):
    """Other flags, heights, coasts and heat around some objects."""
    for _ in range(many):
        cell = s.near(s.cell(s.one(places)), s.one((0, 1, 2, 4))) & 0xFEFE
        row = s.row('cells', 'cell', (cell >> 9) * 128 + (cell & 0xFF) // 2)
        for _ in range(1 + s.below(2)):
            s.flip('cell', 'flags', row, s.one((1, 2, 4, 8, 8, 0x200, 0x400, 0x10000, 0x40000, 0x80000, 0x1000000, 0x4000000)))
        if s.chance(2):
            s.set('cell', 'height', row, s.one((0, 0, 1, 90, 400, 1000, 1023)))
        if s.chance(2):
            s.set('cell', 'category', row, s.below(16))
        if s.chance(3):
            s.set('cell', 'cliff', row, s.one((0, 30, 91, 92, 93, 94, 127, 128, 159, 160, 170, 171, 197, 230, 255)))
        if s.chance(3):
            s.set('cell', 'object_shadow', row, s.below(9) << 4 | s.below(16))
        if s.chance(3):
            s.set('cell', 'site_and_towers', row, s.below(256))
            s.set('cell', 'territory', row, s.below(256))
        if s.chance(4) and BUILDING in s.objects:
            s.set('cell', 'building', row, s.ident(s.one(s.objects[BUILDING] + s.objects.get(PLAN, []))))
        s.o.write(STATE + offset('game_state', 'steep_walk_mask') + ((cell | s.below(2) << 8) >> 3), s.random.randbytes(1))


def mix_movers(s, movers):
    """People and things that are thrown, turn, slide, steer and lean."""
    pushes = (0, 0, 1, -1, 2, 30, -40, 180, -190, 250, -250, 700, -2100)
    for at in movers:
        for bits in (0x80000, 0x2000, 0x800, 0x20000000, 0x1000, 0x80, 0x200000, 0x200, 0x8000, 0x20, 0x40000, 4, 2):
            if s.chance(4):
                s.flip('person', 'flags2', at, bits)
        for bits in (1, 2, 4, 0x10000, 0x400, 0x400, 0x2000, 0x800000, 0x1000000):
            if s.chance(5):
                s.flip('person', 'flags4', at, bits)
        for bits in (0x8000000, 0x10000):
            if s.chance(5):
                s.flip('person', 'flags3', at, bits)
        for name in ('push_x', 'push_y', 'push_height'):
            s.set('person', name, at, s.one(pushes))
        for name, values in (('animation_turns', (0, 0, 0, 1, 3, 12)), ('motion_timer', (0, 1, 2, 5)), ('counter', (1, 2, 4, 32, 64)),
                             ('recovery_counter', (0, 30, 64, 65, 99, 100)), ('motion_mode', (0, 1, 2, 47, 48)),
                             ('speed', (0, 20, 40, 60, 90)), ('support_height', (0, 0, 40))):
            s.set('person', name, at, s.one(values))
        if s.chance(5):  # small things, with a slope limit of their own
            s.set('person', 'physics', at, 11)
        s.set('person', 'heading', at, s.below(2048))
        s.set('person', 'height', at, s.get('person', 'height', at) + s.one((0, 0, 0, 1, 40, 300, -30)))
        if s.chance(2):  # the goal is near, or he is there
            s.o.write(at + offset('person', 'turn_to_x'), struct.pack('<HH', *(
                (s.get('person', axis, at) + s.random.randint(-80, 80) * s.one((0, 1, 1))) & 0xFFFF for axis in 'xy')))
        if s.chance(3) and s.get('person', 'class', at) == PERSON:
            s.set('person', 'model', at, 1 + s.below(7))
            s.set('person', 'target', at, s.ident(s.one(s.objects[PERSON])))
            work = s.one(s.objects.get(PLAN, []) + s.objects.get(BUILDING, []) + s.objects[PERSON])
            s.set('person', 'work_target', at, s.ident(work))


def begin_ground(s):
    """Some people stand in buildings, some things at the edge of the map, and there are searches for wood."""
    s.begin()
    for _ in range(6):
        s.o.set_u8(B, 0xFF)
        s.run('refresh_wood_search', B, s.near(s.cell(s.one(s.objects[SCENERY])), 6), 0, s.one(s.objects[PERSON]))
    for _ in range(9):
        s.run('step_wood_searches')
    for house in s.objects.get(BUILDING, [])[:6]:
        for _ in range(3):
            s.point(A, s.cell(house))
            s.o.set_u16(A + 4, 200)
            s.run('move_object', s.one(s.objects[PERSON]), A)
    for cell in (0xFEFE, 0x20FE, 0xFE20):
        s.point(A, cell)
        s.o.set_u16(A + 4, 200)
        s.run('move_object', s.one(s.objects[SCENERY]), A)
    s.start = s.memory.look()


def ground(s):
    """Movement on foot and through the air, and all that changes or reads the ground."""
    s.begin()
    people, things, vehicles = s.objects[PERSON], s.objects[SCENERY], s.objects[VEHICLE]
    houses = s.objects.get(BUILDING, people)
    everything = [at for some in s.objects.values() for at in some]
    s.flip('game_state', 'game_flags', STATE, s.one((0, 2)))
    s.o.set_u32(address('level_flags'), s.o.u32(address('level_flags')) ^ s.one((0, 4)))
    s.o.set_u32(address('level_flags_2'), s.o.u32(address('level_flags_2')) ^ s.one((0, 0x800, 0x1000, 0x1800)))
    s.o.set_u32(address('session_flags'), s.o.u32(address('session_flags')) ^ s.one((0, 0, 0, 2, 8, 0x80)))
    mover, thing, near = s.one(people), s.one(things), s.one(s.one((everything, houses, vehicles)))
    mix_cells(s, [mover, thing, near, near, s.one(vehicles)], 60)
    mix_movers(s, [mover, thing])
    house = s.one(houses)
    s.set('building', 'state', house, 1 + s.below(2))
    s.set('building', 'stage', house, s.below(5))
    enter_building(s, house)
    for name in ('fall_if_unsupported', 'mark_person_airborne', 'cancel_obstacle_steering', 'step_obstacle_steering',
                 'clear_push_velocity', 'step_physics'):
        s.call(name, mover)
    s.call('step_physics', thing)
    for some in (mover, thing):
        s.call('move_effect', some)
        s.call('ground_not_walkable', some + offset('person', 'x'), some)
        for name in ('step_push', 'steer_around_obstacle', 'person_step_collision', 'settle_person'):
            s.o.write(A, s.o.read(some + offset('person', 'x'), 6))
            s.call(name, some, A)
        s.call('bounce_off_obstacle', some, A, s.below(2))
    cell = s.near(s.cell(near), s.one((0, 2, 6)))
    s.point(A, cell)
    s.point(B, s.near(cell, s.one((1, 4, 200))))
    s.o.set_u16(A + 4, s.below(1200))
    s.o.set_u16(B + 4, s.below(1200))
    most = s.one((9, 300, 3000))
    s.o.write(C, struct.pack('<3h', *(s.random.randint(-most, most) for _ in range(3))))
    angle, other, way = s.below(2048), s.below(2048), s.random.randint(-400, 400)
    s.call('standing_collision', A, s.below(2))
    s.call('terrain_drift', A, C)
    s.call('terrain_slope_velocity', A, C)
    s.call('ground_velocity', C, A, s.random.randint(-20, 200), angle)
    s.call('add_velocity', C, way, angle)
    s.call('add_velocity_to_position', C, A)
    s.call('apply_friction', C, s.below(300))
    s.call('clear_downward_velocity', C)
    s.call('clear_horizontal_velocity', C)
    s.call('limit_push_velocity', mover, C)
    s.call('limit_walk_velocity', mover, C)
    s.call('move_by_angle', A, angle, way)
    s.call('move_by_heading_and_pitch', A, angle, other, way)
    s.call('move_by_pitch_and_heading_split', A, angle, other, way, s.random.randint(-400, 400))
    s.call('turn_toward_point', A, B, angle, 1 + s.below(200))
    s.call('turn_angle_toward', angle, other, 1 + s.below(200))
    s.call('direction_to_3d', C, C + 8, A, B)
    s.call('positions_overlap', A, s.below(900), B, s.below(900))
    more_ground(s, near, cell)
    leave_building(s, mover, s.one(houses))


def enter_building(s, house):
    """A person with each of the four reasons to go in."""
    person, target, cell = s.one(s.objects[PERSON]), s.one(s.objects[PERSON]), s.cell(house)
    row = s.row('cells', 'cell', (cell >> 9) * 128 + (cell & 0xFF) // 2)
    s.set('cell', 'building', row, s.ident(house))
    s.set('cell', 'flags', row, 0x200)
    s.o.write(target + offset('person', 'x'), s.o.read(s.one((house, person)) + offset('person', 'x'), 4))
    s.set('person', 'target', person, s.ident(target))
    s.point(A, cell)
    for reason in (1, 2, 4, 0x10000):
        s.set('person', 'flags4', person, reason)
        s.set('person', 'work_target', person, s.one((0, s.ident(house), s.ident(s.one(s.objects.get(PLAN, [house]))))))
        s.call('building_blocks_person', person, row)
        s.call('person_step_collision', person, A)


def leave_building(s, person, house):
    """He walks around in a house, or stands near the line through its door."""
    s.point(A, s.cell(house))
    s.run('building_approach_point', house, person + offset('person', 'x'), A)
    at = [(s.o.u16(A + 2 * i) + s.random.randint(-130, 130)) & 0xFFFF for i in range(2)]
    if s.chance(3):
        at = s.get('object', 'x', house), s.get('object', 'y', house)
    s.o.write(person + offset('person', 'x'), struct.pack('<HH', *at))
    s.set('person', 'flags2', person, 0x20020800)
    s.set('person', 'flags4', person, s.one((0, 0, 4)))
    s.set('person', 'motion_timer', person, s.one((0, 0, 1, 2)))
    s.set('person', 'support_height', person, 40)
    s.call('step_obstacle_steering', person)


def moving(s):
    """Boats and balloons with and without a driver, near obstacles, others and their goals."""
    s.begin()
    s.o.set_u32(address('level_flags'), s.o.u32(address('level_flags')) ^ s.one((0, 4)))
    vehicles = s.objects[VEHICLE]
    for at in s.random.sample(vehicles, min(6, len(vehicles))):
        is_boat, driver, other = s.get('vehicle', 'model', at) < 3, s.one(s.objects[PERSON]), s.one(vehicles)
        for name, values in (('speed', (0, 1, 110, 500, 500, 500, 500)), ('avoid_turn', (0, 0, 68, -68)), ('collision_timer', (0, 0, 0, 5)),
                             ('blocked_steps', (0, 1, 7, 24, 25)), ('replan_delay', (0, 0, 0, 1, 9)), ('counter', (1, 8)),
                             ('push_height', (0, 0, 5))):
            s.set('vehicle', name, at, s.one(values))
        s.set('vehicle', 'navigation_flags', at, s.one((0, 0, 0, 0, 1, 0x101, 4, 0x80000, 0x80000) if is_boat else (0, 4, 0x80000)))
        s.set('vehicle', 'heading', at, s.below(2048))
        s.set('vehicle', 'angle', at, s.below(2048))
        s.set('vehicle', 'tribe', at, 0)
        s.set('vehicle', 'seats', at, 0 if s.chance(5) else s.ident(driver))
        s.set('person', 'vehicle', driver, s.ident(at))
        s.set('person', 'route', driver, s.below(2))
        s.set('vehicle', 'seats', at, s.ident(s.one(s.objects[PERSON])), 1)
        s.point(driver + offset('person', 'waypoint_x'), s.near(s.cell(at), s.one((1, 6, 90))))
        s.point(at + offset('vehicle', 'turn_to_x'), s.near(s.cell(at), s.one((0, 1, 3, 40))))
        if s.chance(2) and other != at:
            s.point(A, s.near(s.cell(other), 1))
            s.o.set_u16(A + 4, 300)
            s.run('move_object', at, A)
        for _ in range(16):  # shores, and coasts where nobody can land
            cell = s.near(s.cell(at), 4)
            s.set('cell', 'category', s.row('cells', 'cell', (cell >> 9) * 128 + (cell & 0xFF) // 2), s.one((0, 0, 1, 4, 10, 13)))
        s.call('coast_vehicle', at)
        s.call('adjust_balloon_height', at)
        s.call('step_boat_physics' if is_boat else 'step_balloon_physics', at)
        s.call('step_vehicle_push', at)


def more_ground(s, near, cell):
    """What reads and changes cells, not movement."""
    row = s.row('cells', 'cell', (cell >> 9) * 128 + (cell & 0xFF) // 2)
    for name in ('terrain_cell_height_range', 'cell_has_blocking_scenery', 'refresh_scenery_flags'):
        s.call(name, cell)
    for name in ('terrain_triangle_height_range', 'terrain_supports_person', 'random_walkable_place'):
        s.call(name, A)
    s.call('calc_point_height', s.o.u16(A), s.o.u16(A + 2))
    s.call('height_of_thing_at', s.o.u16(A), s.o.u16(A + 2))
    s.call('calc_cell_shade', row)
    s.call('has_non_land', cell, s.below(3))
    s.call('random_point_on_coast', A, row, cell)
    s.call('count_connected_water', cell, s.one((10, 100, 300)))
    s.call('nearest_object_in_cell', s.get('object', 'class', near), s.get('object', 'model', near), near + offset('object', 'x'), B)
    for name in ('calc_distance_3d', 'distance_squared_3d', 'calc_distance_toroidal', 'calc_squared_distance_toroidal'):
        s.call(name, A, B)
    other = s.below(0x10000)
    for name in ('cell_distance', 'cell_distance_squared', 'half_cell_distance_squared', 'wrapped_coordinate_difference'):
        s.call(name, cell, other)
    s.call('wrapped_cell_rectangle', C, cell, s.near(other, 3) if s.chance(2) else other)
    s.o.write(C + 16, struct.pack('<4I', cell & 0xFE, cell >> 8 & 0xFE, s.below(12), s.below(12)))
    s.call('average_height', C + 16)
    s.call('step_terrain_height', row, s.below(1024), s.one((8, 128, 900)), s.below(2))
    s.call('queue_terrain_update', cell, s.one((0, 1, 3, 20)), 1)
    if s.chance(3):  # a beach
        for i in range(49):
            some = cell + 2 * (i % 7) - 4 & 0xFE | cell + 0x200 * (i // 7) - 0x400 & 0xFE00
            s.set('cell', 'height', s.row('cells', 'cell', (some >> 9) * 128 + (some & 0xFF) // 2), s.one((0,) * 12 + (300, 400)))
    s.run('queue_terrain_update', s.near(cell, 4), 3, s.below(2))
    s.call('process_terrain_updates')
    for number in range(4):
        s.point(s.row('tribes', 'tribe', number) + offset('tribe', 'start_x'), s.near(cell, 24))
    s.call('notify_terrain_objects', 1 + s.below(3), cell, s.below(4), s.below(5) - 1)
    tribe = s.below(4) if s.chance(2) else s.get('object', 'tribe', near) & 3
    record = s.row('tribes', 'tribe', tribe)
    s.set('tribe', 'player_type', record, 1 + s.below(2))
    own = s.o.u16(row + offset('cell', 'building')) & 0x3FF
    for model, place in ((s.below(20), cell), (13, cell), (s.below(9), s.near(cell, 12)), (14, s.near(cell, 12))):
        s.call('building_cell_valid', record, place, s.one((0, 1, 4, 8, 16, 32, 0x80)), model, s.one((0, own)), s.below(2))
    s.call('neighbors_clear', cell, s.one((0, own)), tribe)
    s.call('cell_belongs_to_tribe', cell, tribe)
    s.call('own_ground_on_ring', cell, tribe, s.below(5))
    house = s.one(s.objects.get(BUILDING, [near]))
    s.call('set_territory', house, s.one((5, 7, 9, 11, 3)), s.below(2))
    s.set('tribe', 'defense_radius', record, s.one((5, 7, 9)))
    s.set('game_state', 'turn', STATE, 111 - 8 * tribe if s.chance(2) else s.below(256))
    s.o.set_u8(address('cell_mark_value'), s.one((3, 253, 254, 255)))
    s.call('refresh_building_territory', record)
    s.call('count_connected_water', cell, 40)
    for name in ('clear_vehicle_park_marks', 'clear_vehicle_fetch_marks'):
        s.call(name, record)
    tower = s.get('tribe', 'buildings', record)
    if tower:
        s.set('building', 'model', tower, 4)
        s.set('building', 'inside', tower, 1)
        for slot in range(3):
            s.set('building', 'occupants', tower, s.ident(s.one(s.objects[PERSON])), slot)
    s.call('mark_tower_coverage', s.below(16))
    s.call('mark_reincarnation_site', near + offset('object', 'x'), tribe, s.below(2))
    s.call('list_cells_around', near + offset('object', 'x'), A, C + 32)
    s.o.set_u8(address('landscape_mode'), 3 if s.chance(8) else 0)
    s.set('cell', 'flags', row, s.get('cell', 'flags', row) & ~8)
    for mode in range(2, 6):
        s.call('reveal_cells', mode, cell)
    if s.chance(4):
        s.call('reveal_cells', s.below(2), cell)
    search_cells(s)
    burn_and_light(s, near, cell)


def search_cells(s):
    """Searches ring by ring and square by square, often at the end of a ring."""
    for kind in (1, 2, 2):
        first = s.below(33) if s.chance(4) else s.below(6)
        angle, last = s.below(4096), first + s.below(4) - 1
        s.call('start_cell_search', kind, angle, first, max(0, last))
        slot = 1
        while s.o.u8(search := address('cell_searches') + slot * size('cell_search')) and slot < 15:
            slot += 1
        s.run('start_cell_search', kind, angle, first, max(0, last))
        ring = s.get('cell_search', 'ring', search)
        cells = s.o.u16(address('ring_search_table') + 4 * ring + 2) if kind == 2 else 2 * ring
        s.set('cell_search', 'step', search, s.one((0, 1, max(0, cells - 1), cells)))
        if kind == 1:
            s.set('cell_search', 'side', search, s.below(4))
        for _ in range(3):
            s.call('next_search_cell', slot, A, B)
            s.run('next_search_cell', slot, A, B)


def burn_and_light(s, near, cell):
    lava = s.one(s.objects[SCENERY])
    s.point(A, s.near(cell, 2))
    s.o.set_u16(A + 4, 100)
    s.run('move_object', lava, A)
    for name, value in (('class', 7), ('model', 34), ('substate', s.one((0, 0, 0, 1))), ('tribe', s.below(4))):
        s.set('object', name, lava, value)
    s.set('lava', 'turns_left', lava, s.one((1, 2, 8, 30, 90)))
    s.set('lava', 'radius', lava, s.below(4))
    s.set('lava', 'amount', lava, s.one((0, 5000, 0x20001)))
    if s.chance(2):  # lava smokes once in 128 draws. So look for a number that makes the first draw do it
        while ((s.get('game_state', 'random', STATE) * 0x24A1 + 0x24DF) >> 13) % 128:
            s.set('game_state', 'random', STATE, s.below(1 << 32))
    s.call('step_lava_spread', lava)
    if s.chance(3):
        s.call('erode_terrain', cell, s.one((2, 4)))
    marks = s.one((0, 5, 100))
    for i in range(marks):
        mark, place = s.row('burnt_ground', 'burnt_ground', i), s.near(cell, 5) & 0xFEFE
        phase, kind = s.one((1, 2, 2)), s.one((1, 2, 2))
        for name, value in (('kind', kind), ('phase', phase), ('shape', 1 + s.below(4)), ('height', 1 + s.below(4)), ('cell', place),
                            ('age', s.one((40, 5980, 5984, 7000)))):
            s.set('burnt_ground', name, mark, value)
    s.set('game_state', 'burnt_ground_count', STATE, marks)
    s.call('add_burnt_ground', 1 + s.below(2), cell & 0xFEFE, 1 + s.below(4), 1 + s.below(4))
    s.set('game_state', 'turn', STATE, 16 * s.below(9) + s.one((0, 0, 7)))
    s.call('step_burnt_ground')
    if marks:
        s.call('fade_burnt_ground', s.row('burnt_ground', 'burnt_ground', 0), 1 + s.below(2))
    player = s.row('tribes', 'tribe', s.o.u8(address('player_tribe')))
    for some in (near, s.one(s.objects[PERSON])):
        if s.chance(2):
            s.set('tribe', 'camera_x', player, s.get('object', 'x', some) + s.random.randint(-0x2000, 0x2000))
            s.set('tribe', 'camera_y', player, s.get('object', 'y', some))
        s.call('add_terrain_light', some, s.below(16), 1 + s.below(9), 0)
        s.run('add_terrain_light', some, s.below(16), 1 + s.below(9), 0)
    light = s.row('lights', 'terrain_light', 0)
    s.call('apply_light_to_cell', s.near(s.o.u16(light + 5) & 0xFF | s.o.u16(light + 6) & 0xFF00, 6), light, s.below(49), s.below(9) - 4)
    for name in ('update_terrain_lights', 'clear_all_terrain_lights', 'clear_lights_when_disabled', 'build_sunlight_tables'):
        s.call(name)
    if s.get('terrain_light', 'is_used', light):
        s.call('clear_terrain_light', light)
    if s.chance(8):
        for name in ('fix_sun_when_not_rotating', 'sunlight_init_default', 'reset_sun_direction', 'reset_animated_tiles',
                     'step_animated_tiles', 'clear_terrain_queue', 'clear_cell_categories', 'clear_cell_flag_4_and_light',
                     'set_flat_land', 'queue_whole_map_update'):
            s.call(name)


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


def make(s, name, at):
    """Set up an object. It must not be in a cell yet, or it follows itself there for ever."""
    s.run('remove_object_from_cell', at)
    s.call(name, at)
    s.run('insert_object_in_cell', at, at + offset('object', 'x'))


def put(s, record, at, **values):
    for name, value in values.items():
        s.set(record, name, at, value)


def in_middle(s, at):
    """Into the middle of its cell."""
    for name in ('x', 'y'):
        s.set('object', name, at, s.get('object', name, at) & 0xFE00 | 0x100)


@cache
def cells_of(s, first, last):
    """All cells with a terrain category in this range: 0 is land, 1 water, 2 to 15 are coasts."""
    rows = ((i, s.get('cell', 'category', s.row('cells', 'cell', i)) & 15) for i in range(16384))
    return [(i % 128) * 2 | (i // 128) << 9 for i, category in rows if first <= category <= last]


def mix_crew(s, vehicle):
    """Every state of a vehicle, and passengers who jump, have orders or are dead."""
    flies = s.get('vehicle', 'model', vehicle) > 2
    put(s, 'vehicle', vehicle, state=s.one((2, 4, 6, 7, 9) if flies else (1, 3, 5, 7, 8, 9)),
        navigation_flags=s.one((0, 1, 2, 0x80, 0x101, 0x4000, 0x8000, 0x20000, 0x400000)) | s.one((0, 0, 0, 0, 0x10000)),
        life=s.one((0, 1, 2, 300)), hold_timer=s.below(3), collision_timer=s.one((0, 0, 1, 5)), dip_step=s.below(6),
        substate=s.below(3), pitch=s.one((0, 390, 398)), roll=s.one((0, 8, 508, 512, 1530, 1540, 2040)),
        speed=s.one((0, 0, 1, 2, 5, 9, 10, 11, 12, 20, 40, 60, 90)), counter=s.one((0, 4, 8, 16, 32, 40, 64, s.below(256))),
        reserved_time=s.below(2), goal_x=s.get('vehicle', 'x', vehicle) + s.one((0, 79, 80, -79, 3000)),
        goal_y=s.get('vehicle', 'y', vehicle) + s.one((0, 79, -80, 900)))
    for flag in (4, 0x2000, 0x40000000, 0x100000):
        if s.chance(5):
            s.flip('vehicle', 'flags2', vehicle, flag)
    if s.chance(5):
        s.set('vehicle', 'height', vehicle, s.one((-190, -180, 0, 1, 940, 950)))
    if s.chance(3):
        s.flip('vehicle', 'flags3', vehicle, 0x200)
    if s.chance(3):
        s.flip('vehicle', 'flags4', vehicle, 0x10)
    put(s, 'vehicle', vehicle, velocity_x=3, velocity_y=-4, velocity_height=5)
    if s.chance(5):  # a boat on dry land, a balloon anywhere
        s.point(vehicle + offset('object', 'x'), s.cell(s.one(s.objects[PERSON])))
    elif s.chance(3):
        s.point(vehicle + offset('object', 'x'), s.one(cells_of(s, *s.one(((1, 1), (2, 15))))))
    if not s.chance(4):
        in_middle(s, vehicle)
        if s.chance(2):  # nearly there
            put(s, 'vehicle', vehicle, x=s.get('vehicle', 'x', vehicle) + s.one((0, 12, 13, -5)),
                y=s.get('vehicle', 'y', vehicle) + s.one((0, -12, 13, 7)))
    count = s.one((0, 0, 1, 2, 5))
    for seat in range(5):
        person = s.one(s.objects[PERSON])
        taken = seat < count and not (seat == 0 and s.chance(4))
        s.set('vehicle', 'seats', vehicle, s.ident(person) if taken else 0, seat)
        if not taken:
            continue
        put(s, 'person', person, vehicle=s.ident(vehicle), animation_turns=s.one((0, 0, 1, 2, 3, 4, 5)), order_cursor=0,
            order_state=s.one((22, 3)), target=s.one((s.ident(vehicle), 1)), speed=s.one((0, 0, 30, 48)),
            model=s.one((2, 2, 5, 7)), state=s.one((10, 38)), cargo=s.one((0, 100)), route=s.one((0, 5)),
            waypoint_x=s.below(0x10000), waypoint_y=s.below(0x10000))
        s.set('person', 'orders', person, s.below(2))
        for flag in (0x80, 0x8000, 0x80000000):
            if s.chance(3):
                s.flip('person', 'flags2', person, flag)
        if s.chance(6):
            s.flip('person', 'flags2', person, 1)
        if s.chance(6):
            s.flip('person', 'assignment', person, 0x200)
        if s.chance(2):  # a jump that has only begun
            s.set('person', 'flags4', person, s.get('person', 'flags4', person) | 0x400)
    # A wrong count would never end: the crew is thrown out until it is 0
    count = sum(s.get('vehicle', 'seats', vehicle, seat) != 0 for seat in range(5))
    s.set('vehicle', 'passenger_count', vehicle, count)
    if count:
        s.run('choose_vehicle_driver', vehicle)  # somebody sits in the first seat
        if (first := s.get('vehicle', 'seats', vehicle)) and s.chance(2):  # who wants nothing, so another one drives
            put(s, 'person', s.o.u32(OBJECTS + 4 * first), orders=0, model=2, order_state=0)


def wait_for_friend(s, vehicle):
    """Somebody walks to this vehicle, while the driver is his friend, or he is one of the driver, or both."""
    walker, driver = s.random.sample(s.objects[PERSON], 2)
    tribe, other = s.random.sample(range(4), 2)
    cell, number, flies = s.cell(vehicle), s.random.randint(1, 399), s.get('vehicle', 'model', vehicle) > 2
    for seat in range(5):
        s.set('vehicle', 'seats', vehicle, 0 if seat else s.ident(driver), seat)
    s.set('vehicle', 'passenger_count', vehicle, 1)
    put(s, 'person', driver, tribe=tribe, vehicle=s.ident(vehicle))
    put(s, 'person', walker, tribe=other, route=number, route_step=0)
    route = s.row('routes', 'route', number)
    put(s, 'route', route, flags=2 if flies else 1, point_count=1)
    set_point(s, route, 0, cell, 1)
    land = set(cells_of(s, 0, 0))
    if places := [c for c in (s.near(cell, 9) & 0xFEFE for _ in range(60)) if c in land]:
        place = s.one(places)
        s.o.write(A, struct.pack('<HHh', (place & 0xFE) + 1 << 8, (place & 0xFE00) + 0x100, 100))
        s.run('move_object', walker, A)
    for friends, his in ((1, 0), (0, 1), (1, 1)):
        s.set('game_state', 'alliances', STATE, 1 << tribe | friends << other, tribe)
        s.set('game_state', 'alliances', STATE, 1 << other | his << tribe, other)
        s.call('passenger_coming', vehicle)


def vehicles(s):
    """All that boats and balloons do in one turn, and who gets in and out."""
    mix_vehicles(s)
    for tribe in range(4):  # one may be a friend of another who is not his
        s.set('game_state', 'alliances', STATE, 1 << tribe | s.below(16), tribe)
    some = s.objects[VEHICLE]
    for vehicle in some:
        mix_crew(s, vehicle)
    for vehicle in (s.one(some), s.one(some)):
        for name in ('step_vehicle', 'init_vehicle_state', 'age_vehicle', 'vehicle_boardable', 'balloon_can_board',
                     'move_passengers', 'choose_vehicle_driver', 'step_resting_vehicle', 'settle_resting_vehicle',
                     'passenger_coming', 'dip_vehicle', 'refresh_passenger_poses'):
            s.call(name, vehicle)
        make(s, 'place_new_vehicle', vehicle)
        s.call('slide_to_landing', vehicle, 12)
        s.call('vehicle_unload_ready', vehicle, s.below(2), s.below(2))
        s.call('find_vehicle_exit', vehicle, A)
        s.call('step_moving_balloon' if s.get('vehicle', 'model', vehicle) > 2 else 'step_moving_boat', vehicle)
        s.call('step_grounded_boat', vehicle)
        s.call('step_stranded_vehicle', vehicle)
        driver = s.get('vehicle', 'seats', vehicle) and s.o.u32(OBJECTS + 4 * s.get('vehicle', 'seats', vehicle))
        s.call('update_vehicle_speed', vehicle, driver, s.one((0, 48)))
        if s.chance(3):
            s.set('vehicle', 'model', vehicle, s.random.randint(1, 4))
            s.set('vehicle', 'flags2', vehicle, s.get('vehicle', 'flags2', vehicle) | 0x400)
            top = address('creation_args_top')
            s.o.write(s.o.u32(top), struct.pack('<5i', s.below(2), 0, 0, 0, 0))
            s.o.set_u32(top, s.o.u32(top) + 20)
            s.set('vehicle', 'flags3', vehicle, 0)
            make(s, 'init_vehicle', vehicle)
            s.o.set_u32(top, s.o.u32(top) - 20)

        # Off with a crew that stands, walks or carries something
        crew = [s.o.u32(OBJECTS + 4 * i) for i in (s.get('vehicle', 'seats', vehicle, seat) for seat in range(5)) if i]
        for person in crew:
            put(s, 'person', person, speed=s.one((0, 30)), cargo=s.one((0, 100)), model=2, state=s.one((10, 11, 24)))
        s.set('vehicle', 'state', vehicle, 4 if s.get('vehicle', 'model', vehicle) > 2 else 3)
        s.call('init_vehicle_state', vehicle)
        s.call('damage_vehicle', vehicle, s.random.randint(-1, 3), 50)
        s.call('init_grounded_boat', vehicle)
        for state, height in ((5, 0), (5, -185), (6, 940), (6, 950), (9, 0), (9, 200)):  # the ways to end
            put(s, 'vehicle', vehicle, state=state, height=height, hold_timer=s.one((1, 2, 9)))
            s.call('step_vehicle', vehicle)
        s.call('step_tumbling_vehicle', vehicle)
        put(s, 'vehicle', vehicle, state=7, passenger_count=0, substate=1, hold_timer=9, speed=5)
        for x, y in ((79, -79), (80, 0), (0, 80), (0, 0)):
            put(s, 'vehicle', vehicle, goal_x=s.get('vehicle', 'x', vehicle) + x, goal_y=s.get('vehicle', 'y', vehicle) + y)
            s.call('step_stranded_vehicle', vehicle)

    wait_for_friend(s, s.one(some))

    # Places, near the shore and with other vehicles around
    vehicle = s.one(some)
    for _ in range(4):
        place = s.near(s.cell(s.one(some)), s.one((0, 2, 9)))
        s.point(A, place)
        s.call('find_boat_landing', vehicle, A, B)
        s.call('find_balloon_landing', s.one((0, vehicle)), A, B)
        s.call('balloon_can_rest', s.one((0, vehicle)), A)
        s.call('vehicle_can_float', vehicle, A)
        s.call('vehicle_can_land', vehicle, A)
        s.call('find_vehicle_landing', vehicle, A, B, s.one((0, s.one(s.objects[PERSON]))))
        s.call('coast_heading', A, s.below(4096))
        s.call('shore_direction', A)
        s.call('vehicle_cell_free', place & 0xFEFE, s.one((vehicle, s.one(some))))
        s.o.set_u16(A + 4, s.one((0, 100, 900)))
        s.call('balloon_height', vehicle, A)
        s.call('raise_vehicle_to_ground', A)

    # People
    person, tribe = s.one(s.objects[PERSON]), s.below(4)
    for at in (vehicle, s.one(some)):
        put(s, 'person', person, tribe=tribe, model=s.random.randint(1, 7), cargo=s.one((0, 100)), route=s.one((0, 5, 6)))
        first = s.get('vehicle', 'seats', at)
        if first and s.chance(2):
            driver = s.o.u32(OBJECTS + 4 * first)
            s.set('person', 'tribe', driver, tribe)
            put(s, 'person', driver, route=s.one((0, 7)), route_step=1, goal_x=s.get('person', 'goal_x', person) + s.one((439, -439, 440)),
                goal_y=s.get('person', 'goal_y', person) + s.one((0, 439, 440)))
        if s.chance(2):
            put(s, 'vehicle', at, navigation_flags=0, speed=0)
        s.set('vehicle', 'task', at, s.below(2))
        s.set('tribe', 'player_type', s.row('tribes', 'tribe', tribe), 1 + s.below(2))
        cell = s.cell(at)
        row = s.row('cells', 'cell', (cell >> 9) * 128 + (cell & 0xFF) // 2)
        for name in ('vehicle_in_cell', 'boat_in_cell', 'balloon_in_cell'):
            s.call(name, row)
        for name in ('boarding_boat', 'boarding_balloon'):
            s.call(name, person, row)
        s.call('vehicle_can_board', at, person)
        s.call('nearest_free_balloon', person, person + offset('person', 'x'), s.one((0, 0x800)), s.one((0x800, 0x2800)))
        s.call('board_vehicle', person, at)
        if first:
            passenger = s.o.u32(OBJECTS + 4 * s.one([i for i in (s.get('vehicle', 'seats', at, n) for n in range(5)) if i]))
            s.call('launch_vehicle_person', at, s.one((0, passenger)), s.point(A, s.near(s.cell(at), 3)))
            s.call('leave_vehicle', passenger, s.below(2))
        s.set('vehicle', 'seats', at, 0)
        s.call('fill_driver_seat', at)


def mix_tribes(s):
    s.begin()
    s.o.set_u32(address('session_flags'), s.one((0, 0, 8)) | s.one((0, 0, 0x2000000)))
    s.o.set_u32(address('load_level_flags'), s.one((0, 0x200, 0x4000000)))
    s.o.write(address('player_tribe'), bytes([s.below(4)]))
    s.o.set_u32(address('level_flags'), s.one((0, 4)))
    s.o.set_u16(address('level_number'), s.one((3, 7)))
    put(s, 'game_state', STATE, turn=s.one((16, 17, 32, 48, 64, 1439, 1440, 1600)), game_flags=s.one((0, 0, 2, 0x100)),
        tribe_count=s.random.randint(2, 4))
    for number in range(4):
        tribe = s.row('tribes', 'tribe', number)
        put(s, 'tribe', tribe, player_type=s.one((1, 2, 2)), mana=s.below(5000), mana_pending=s.one((0, 10, 2000, 37000, 361000, 900000)),
            mana_release_delay=s.one((0, 0, 0, 5)), mana_release_rate=s.one((0, 0, 700)),
            mana_available=s.one((0, 3, s.below(13), s.below(13), 40, 3000, 60000, -20, -5000)),
            mana_rate_previous=s.one((0, 100000)), defeat_timer=s.one((0, 0, 0, 0, 1, 81, 97)), active=s.one((0, 1, 1, 1)),
            people_count=s.one((0, 7, 90, 198, 199)), index=number, flags=s.one((0, 0, 0x10000, 0x20000, 0x40000, 0x80002)),
            flags2=s.one((0, 0, 1, 0x40, 0x40, 0xC0, 0x440)), base_housing=s.below(200),
            building_count=s.below(60), plan_count=s.below(60))
        for model in range(9):
            s.set('tribe', 'people_by_model', tribe, 40000 if s.chance(12) else s.below(28), model)
        for spell in range(1, 22):
            s.set('tribe', 'spell_progress', tribe, s.one((0, 5, 3000, 40000, 400000)), spell)
        profile = s.row('profiles', 'tribe_profile', number)
        put(s, 'tribe_profile', profile, spells=s.one((0, 0x3FFFFE, 0x3FFFFE, 2 << s.below(4), s.below(1 << 22))),
            paused_spells=s.one((0, 0, 0xFFFFFFFF, s.below(1 << 22))))
        for spell in range(32):
            s.set('tribe_profile', 'spell_stock', profile, s.one((0, 0, 1, 4, 0x24)), spell)
        s.set('game_state', 'alliances', STATE, s.one((0, 15, s.below(16))), number)
    for house in s.objects.get(BUILDING, ()):  # schools, most of them at work
        put(s, 'building', house, model=s.one((1, 5, 6, 7, 8)), stored_mana=s.one((0, 50, 795, 1990, 2000)),
            training_cost=s.one((800, 2000, 5000)), building_flags=s.one((0, 0x80, 0x80)))


def begin_tribes(s):
    """For an attack on the Shaman order_forced_attack never sets `b` of the order. Ours gives 0."""
    known, first = calls.filler, offset('game_state', 'orders')

    def filler(at, state):
        order, byte = divmod(at - first, size('order'))
        return known(at, state) or 0 <= order < 800 and byte in (8, 9) and state[first + order * size('order')] == 28
    calls.filler = filler


def tribes(s):
    """Mana, results, orders for a whole tribe, and the building phase."""
    mix_tribes(s)
    number = s.below(4)
    tribe, person = s.row('tribes', 'tribe', number), s.one(s.objects[PERSON])
    s.call('distribute_all_mana')
    for i in range(4):
        s.call('distribute_mana', s.row('tribes', 'tribe', i))
    player, flags = s.o.u8(address('player_tribe')), s.o.u32(address('load_level_flags'))
    s.o.set_u8(address('player_tribe'), number)
    s.o.set_u32(address('load_level_flags'), 0)
    for more in (0, 1):  # just as much mana as spells to charge
        put(s, 'tribe', tribe, player_type=2, mana_pending=0, mana_rate_previous=0)
        s.set('game_state', 'turn', STATE, s.one((1439, 1440)))
        s.run('count_charging_spells', number, A, B, C)
        s.set('tribe', 'mana_available', tribe, s.o.u32(A) + more)
        s.call('distribute_mana', tribe)
    s.o.set_u8(address('player_tribe'), player)
    s.o.set_u32(address('load_level_flags'), flags)
    s.call('add_slow_mana', number, 700)
    for model in range(1, 9):
        put(s, 'person', person, model=model, order_state=s.one((0, 3, 17)))
        s.call('person_mana', person, A)
    s.call('fill_spells', tribe)
    s.call('count_charging_spells', number, A, B, C)
    s.call('stored_training_mana', tribe)
    for _ in range(4):
        s.o.set_u32(address('session_flags'), s.one((0, 8, 8)) | s.one((0, 0, 0x2000000)))
        s.set('game_state', 'turn', STATE, s.one((32, 48, 64, 33)))
        for i in range(4):
            put(s, 'tribe', s.row('tribes', 'tribe', i), defeat_timer=s.one((0, 0, 0, 1, 97)), people_count=s.one((0, 5, 5)))
            s.set('game_state', 'alliances', STATE, s.one((15, 15, s.below(16))), i)
        s.call('process_outcome')
        s.call('refresh_result_flags')
    # Won alone, won with allies, and lost, for the local player
    player = s.o.u8(address('player_tribe'))
    for session, flags, people in ((0, 0, 0), (0, 0x40000, 5), (8, 0, 0), (8, 0, 5), (0x4000000, 0x20000, 5)):
        s.o.set_u32(address('session_flags'), session)
        s.set('game_state', 'turn', STATE, 32)
        for i in range(4):
            put(s, 'tribe', s.row('tribes', 'tribe', i), active=1, defeat_timer=0, flags=flags, flags2=0,
                people_count=5 if i == player else people)
            s.set('game_state', 'alliances', STATE, 15, i)
        s.call('process_outcome')
        s.call('refresh_result_flags')
    s.call('count_living_tribes')
    for name in ('birth_allowed', 'birth_work_needed'):
        s.call(name, number, s.below(2) if name == 'birth_allowed' else 1 + s.below(3))
    if houses := s.objects.get(BUILDING):
        s.call('training_cost', s.one(houses), A, s.random.randint(3, 6), 1 + s.below(3))
    for name in ('is_tribe_out', 'is_tribe_being_defeated', 'init_tribe', 'clear_tribe_statistics', 'defeat_tribe',
                 'tribe_can_build_more'):
        s.call(name, number)
    s.o.set_u32(address('screen_coord_3_x'), 100 + s.below(300))
    s.o.set_u32(address('screen_coord_3_y'), 100 + s.below(300))
    s.call('store_camera_position', A)
    s.call('leave_result')
    s.call('clear_outcome')

    # People of the tribe in all sorts of states
    own = [p for p in s.objects[PERSON] if s.get('person', 'tribe', p) == number]
    for other in own:
        if s.chance(3):
            put(s, 'person', other, model=s.one((5, 6, 8, 2)), state=s.one((14, 10, 25)), life=s.one((0, 40)))
            s.flip('person', 'flags4', other, s.one((0x4000, 0x800, 0)))
    bodies = [s.one(s.objects[SCENERY]) for _ in range(3)]
    for body in bodies:
        s.run('remove_object', body)
        put(s, 'object', body, **{'class': 10, 'model': 12, 'tribe': number})
        s.set('body', 'new_model', body, s.one((7, 1)))
    s.call('defeat_tribe', number)
    s.call('order_forced_attack', tribe)
    s.call('step_forced_attacks')
    s.call('release_selected_of_models', tribe, 14, s.one((5, 2)), s.one((6, -1)), -1)
    s.call('objects_allied', person, s.one(s.objects[PERSON]))
    player = s.row('tribes', 'tribe', s.o.u8(address('player_tribe')))
    shaman = s.o.u32(player + offset('tribe', 'shaman'))
    s.o.set_u32(player + offset('tribe', 'shaman'), 0)
    s.call('start_last_stand', tribe)
    s.call('order_forced_attack', tribe)
    s.call('step_forced_attacks')
    s.o.set_u32(player + offset('tribe', 'buildings'), 0)
    s.call('order_forced_attack', tribe)
    s.o.set_u32(player + offset('tribe', 'people'), 0)
    s.call('order_forced_attack', tribe)
    s.o.set_u32(player + offset('tribe', 'shaman'), shaman)

    for name in ('reset_tribe_camera', 'set_shaman_start_point', 'order_shaman_start'):
        s.call(name, tribe)
    s.call('set_shamanless_casting', tribe, s.below(2))
    s.call('begin_land_shaping')
    s.o.write(STATE + offset('game_state', 'tribe_names'), bytes(4 * 34))
    s.call('reset_tribe_names')
    s.flip('game_state', 'game_flags', STATE, 0x20)
    s.set('game_state', 'land_shaping_end_turn', STATE, s.get('game_state', 'turn', STATE) + s.one((0, 11, 12, 500)))
    s.call('step_land_shaping')
    if (own := s.o.u32(player + offset('tribe', 'shaman'))) and s.chance(2):  # the camera is on its way to her
        s.o.set_u8(address('camera_glides'), 1)
        for axis in 'xy':
            s.o.set_u16(address(f'camera_goal_{axis}'), s.get('object', axis, own) + s.one((0, 0, 0, 1)))
        s.o.set_u16(address('camera_goal_angle'), 0xFFFF)
    for spell in range(31):  # how many shots, and how many of them are gifts
        s.set('tribe', 'saved_stock', s.row('tribes', 'tribe', number), s.below(256), spell)
    s.call('end_land_shaping')
    s.call('reset_tribe_camera', tribe)


def give(s, at, *numbers):
    """Arguments for an object that is made."""
    top = address('creation_args_top')
    s.o.write(s.o.u32(top), struct.pack('<5i', *numbers, *[0] * (5 - len(numbers))))
    s.o.set_u32(top, s.o.u32(top) + 20)
    s.set('object', 'flags2', at, s.get('object', 'flags2', at) | 0x400)


def mix_scenery(s, at):
    """It becomes something else, in a state that goes with it."""
    model, state = s.one(((9, 10), (9, 11), (9, 12), (9, 1), (10, 3), (10, 3), (11, 4), (11, 4), (11, 2), (12, 6), (12, 6),
                          (13, 7), (13, 1), (16, 8), (17, 9), (18, 1), (1, 1), (2, 5), (3, 5), (1, 2), (7, 1), (14, 1), (15, 13)))
    put(s, 'scenery', at, model=model, state=state, substate=s.below(3), counter=s.one((0, 8, 16, 32, s.below(256))),
        burn_timer=s.one((0, 0, 1, 2, 5, 28, 29, 30, 60)), wood=s.one((0, 5, 7, 8, 99, 100, 150, 400)), growth=s.one((1, 2, 20)),
        flame_size=s.one((30, 900)), flame_growth=s.one((0, 1, 60, -3)), draw_scale=s.one((1, 20, 880)), head_look=1 + s.below(5),
        head_offset=s.one((-700, -600, -550, -4, -3, -1, 0)), scenery_flags=s.one((0, 1, 2, 4, 0x10)),
        carrier=0, link=s.ident(s.one(s.objects[PERSON])), age=s.one((5, 10798, 10799)), reservations=s.below(12),
        reservation_timer=s.below(4), speed=s.one((2, 3, 4, 100)), shown_model=s.below(20), draw_type=s.one((4, 2)),
        frame_time=s.below(400), pitch=s.one((0, 32, 240, 255, 256, -32)), tribe=s.below(4))
    if model == 17:
        s.o.write(at + 0x68, struct.pack('<HHi', 5, 1 + s.below(6), s.one((1, 2))))
    for flag in (4, 8, 0x2000, 0x80000, 0x100000, 0x40000000):
        if s.chance(4):
            s.flip('scenery', 'flags2', at, flag)
    for flag in (0x10, 0x100000, 0x400):
        if s.chance(5):
            s.flip('scenery', 'flags4', at, flag)
    if s.chance(2):
        s.set('scenery', 'flags3', at, s.get('scenery', 'flags3', at) | 0x200)
    if s.chance(3):
        s.set('scenery', 'height', at, s.get('scenery', 'height', at) + s.one((79, 80, 81, -600, 300)))


STEPS = {1: 'step_standing_scenery', 2: 'step_sinking_scenery', 3: 'step_scenery_fire', 4: 'step_loose_wood',
         5: 'step_burning_tree', 6: 'step_reincarnation_stone', 9: 'step_replant'}
MAKERS = {10: 'create_scenery_fire', 11: 'drop_loose_wood', 12: 'init_reincarnation_stone', 1: 'init_standing_scenery'}


def scenery(s):
    """Trees, logs, fires, Stone Heads and stones, in every state."""
    s.begin()
    trees, people = s.objects[SCENERY], s.objects[PERSON]
    if s.chance(2):
        s.o.set_u32(address('level_flags'), s.o.u32(address('level_flags')) ^ 4)
    if s.chance(2):
        s.o.set_u32(address('session_flags'), 8)
    s.set('game_state', 'turn', STATE, s.one((1, 2, 3, 100)))
    some = [s.one(trees) for _ in range(12)]
    near = s.cell(s.one(s.objects.get(BUILDING, people)))
    for at in some:
        if s.chance(3):  # beside a building, or at the shore
            place = s.near(s.one((near, s.cell(s.one(s.objects[VEHICLE])))), 3)
            s.o.write(A, struct.pack('<HHh', (place & 0xFE) + 1 << 8, (place & 0xFE00) + 0x100, 50))
            s.run('move_object', at, A)
        mix_scenery(s, at)
    for at in some:
        s.call('step_scenery', at)
        if name := STEPS.get(s.get('scenery', 'state', at)):
            s.call(name, at)
        if s.get('scenery', 'model', at) == 9:
            for name in ('step_worship_head', 'step_head_motion', 'init_head_motion', 'level_cell_ground'):
                s.call(name, at)
            s.call('hit_around_head', at, s.below(2))
            s.call('worship_approach_point', at, s.point(A, 0))
            s.run('move_object', at, s.one(s.objects.get(BUILDING, people)) + offset('object', 'x'))
            for state in (11, 12):  # on its way, beside a building
                put(s, 'scenery', at, state=state, substate=1, burn_timer=0, counter=s.one((31, 32)), growth=s.one((3, -3)))
                s.call('step_head_motion', at)
    for at in some[:4]:
        for name in ('init_scenery_state', 'scenery_ground_changed', 'remove_scenery', 'reserve_wood', 'wood_is_free'):
            s.call(name, at)
        s.call('ignite_scenery', at, s.below(2), s.one((0, 0, 30)))
        s.call('take_wood', at, s.one((-100, -4, 1, 500)), s.random.randint(-1, 3))
        s.call('set_fire_lifetime', at, s.one((0, 1, 27, 28, 29, 30, 37, 38, 76)))
        s.call('set_scenery_model', at, 2, s.one((3, 0x4B, 0x60)))
        s.call('refresh_scenery_shadow', at)
        s.call('sum_wood_in_cell', at + offset('object', 'x'))
        s.call('tree_in_cell', at + offset('object', 'x'))
        s.set('scenery', 'flags2', at, s.get('scenery', 'flags2', at) & ~0x100000)
        if (model := s.get('scenery', 'model', at)) in (10, 17):
            give(s, at, *((s.below(2), s.below(2), s.one((8, 32)), s.below(2)) if model == 10 else (5, 2, 9)))
            make(s, 'init_scenery', at)
            if model == 10:
                make(s, 'create_scenery_fire', at)
            top = address('creation_args_top')
            s.o.set_u32(top, s.o.u32(top) - 20)
            s.flip('scenery', 'flags2', at, 0x400)
        make(s, 'init_scenery', at)
        if name := MAKERS.get(model):
            make(s, name, at)

    for number in range(4):
        s.set('game_state', 'start_ground_changed', STATE, 0, number)
    for model in (1, 7, 14):  # seen through the fog, or not
        s.flip('scenery_type', 'flags', address('scenery_types') + model * size('scenery_type'), s.one((0, 0x20000)))
    # Two Heads in one cell, or near the start of a tribe
    for at in some[4:6]:
        s.o.write(A, struct.pack('<HHh', s.get('object', 'x', some[4]), s.get('object', 'y', some[4]), 50))
        s.run('move_object', at, A)
        put(s, 'scenery', at, model=9, state=1, flags2=0)
    s.call('remove_scenery', some[4])
    for at in some[6:9]:
        for number in range(4):
            tribe = s.row('tribes', 'tribe', number)
            put(s, 'tribe', tribe, active=1, defeat_timer=s.one((0, 0, 1)),
                start_x=(s.get('object', 'x', at) & 0xFE00) + 0x100 + s.one((0, 0xDFF, -0xE00, 0xE00)),
                start_y=(s.get('object', 'y', at) & 0xFE00) + 0x100 + s.one((0, 0xDFF, -0xDFF, 0x1500)))
        put(s, 'scenery', at, model=s.one((1, 2, 7, 13, 13, 14, 16, 18)), flags2=0, state=1, counter=s.one((16, 32, 3)),
            burn_timer=s.one((0, 1, 2)), wood=s.one((0, 120, 400)))
        s.call('step_standing_scenery', at)
        make(s, 'init_standing_scenery', at)
        make(s, 'init_scenery', at)
        s.point(at + offset('object', 'x'), s.one(cells_of(s, *s.one(((1, 1), (2, 15), (0, 0))))))
        s.set('scenery', 'height', at, s.one((0, -100, -545, -560)))
        s.call('step_sinking_scenery', at)

    for _ in range(3):
        place = s.near(s.one((near, s.any_cell())), 6)
        for name in ('find_log_drop_cell', 'find_replant_site', 'shift_point_to_door'):
            s.call(name, s.point(A, place))
    for house in s.objects.get(BUILDING, [])[:6]:
        s.run('building_outside_point', house, A)
        s.call('shift_point_to_door', A)
    person = s.one(people)
    s.set('person', 'vehicle', person, s.one((0, 0, s.ident(s.one(s.objects[VEHICLE])))))
    s.call('search_wood_route', person, s.point(A, s.near(s.cell(s.one(some)), 4)), 0, 8, s.below(3))
    everybody = [person, *some[:2], *s.objects.get(BUILDING, [])[:2], *s.objects.get(9, [])[:2]]
    put(s, 'person', person, cargo=s.one((0, 0, 100, 300)), model=2)
    if house := s.objects.get(BUILDING):
        put(s, 'building', house[0], model=s.one((13, 15, 1)), progress=s.one((0, 100, 5000)))
    for source in everybody:
        for to in everybody:
            if source != to:
                s.call('wood_transfer', source, to, s.one((100, 1, 5000)))


TOPICS = dict(boats=(boats, None), wood=(wood, begin_wood), counts=(counts, None), ground=(ground, begin_ground),
              moving=(moving, None), vehicles=(vehicles, None), tribes=(tribes, begin_tribes), scenery=(scenery, None),
              **{name: (play, invented_objects.calm) for more in (invented_objects, invented_buildings, invented_menus, invented_panel)
                 for name, play in more.TOPICS.items()})


class Order:
    """Compares the calls that a function makes, and the calls that these make."""

    def __init__(self, situation, header):
        self.mission, self.memory, self.made = situation.mission, situation.memory, []
        for name in FUNCTIONS:
            if f' {name}(' not in header:  # hooks need the numbers it takes
                continue
            kinds = calls.signature(name, header)[1] or []
            masks = [(1 << 8 * calls.RETURNS.get(k, 4)) - 1 for k in kinds]
            if name in ('refresh_scenery_flags', 'wrapped_coordinate_difference'):  # chance in the upper halves
                masks = [0xFFFF] * len(masks)
            if f'thiscall)) {name}(' in header:  # the first one comes in a register, and is not on the stack
                masks.pop(0)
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
