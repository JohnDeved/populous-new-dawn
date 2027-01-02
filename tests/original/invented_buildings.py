"""Situations for invented.py: schools and workshops with their queues, and people who go in."""
import struct

from invented_objects import HELPER, ORDERS, become, begin, order, put_fields, put_global
from names import address, offset, size
from original import STATE
from player import BUILDING, PERSON, SCENERY

GOES_IN, WAITS = 8, 3  # the order to enter a building, and the substate of who has his place in the queue
SCHOOLS, WORKSHOPS, OTHERS = (5, 6, 7, 8), (13, 14, 15, 16), (1, 2, 3, 4, 10, 18, 19)
FINISHED = 8
ALIVE = 0x20000  # flags2: in the list of a cell
SHOT = 8
COMPUTER = 1
PLAN = 9  # kind of an object
VAULT, OPEN, SHUT = 18, 153, 155  # the last two are models of a Vault
SINKS, FOLLOWS_LINK = 5, 6  # states of a building
EARLY_VISIT = 0x40  # of level_flags_1


def send_in(s, number, house, person):
    order(s, number, GOES_IN, 0, person)
    s.set('order', 'a', s.row('orders', 'order', number), s.ident(house))


def kind_of(model): return address('building_types') + model * size('building_type')


def product(s, model): return s.get('building_type', 'product', kind_of(model))


def fill_queue(s, house, waiting):
    """People behind each other. Some are dead, or have gone. In others' records there is something else."""
    chain = list(waiting)
    for _ in range(s.one((0, 0, 0, 1, 2))):
        at = s.one(s.objects[SCENERY])
        if at not in chain:
            become(s, at, *s.one(((SHOT, 1), (HELPER, 1), (SCENERY, 1))))
            chain.insert(s.below(len(chain) + 1), at)
    s.set('building', 'queue_head', house, s.ident(chain[0]) if chain else 0)
    for i, at in enumerate(chain):
        s.set('person', 'reservation_next', at, s.ident(chain[i + 1]) if i + 1 < len(chain) else 0)
        if at not in waiting and s.chance(2):  # its own number, which leads out of this queue
            other = s.one([p for p in s.objects[SCENERY] if p not in chain])
            s.set('person', 'reservation_next', other, 0)
            s.set('person', 'reservation_next', at, s.one((0, s.ident(other))))
        if at in waiting and s.chance(12):
            s.set('object', s.one(('class', 'flags2')), at, 1 if s.chance(2) else 0)
    return chain


def make_wait(s, house, person, number, place):
    send_in(s, number, house if not s.chance(10) else s.one(s.objects[BUILDING]), person)
    if s.chance(4):  # as an order that comes before the others
        s.set('person', 'immediate_order', person, number)
    put_fields(s, 'person', person, state=s.one((10,) * 9 + (14, 14, 21)), substate=s.one((WAITS,) * 9 + (0, 2, 6)),
               order_phase=place if not s.chance(20) else 128 + place, order_aux=s.one((0, 0, 0, 1, 1, 2)), target=s.ident(house), work_target=s.ident(house),
               speed=s.one((0, 0, 0, 50)), counter=s.one((0, 0, 16, 32, 1, 7)), timer=s.one((0x100, 0x100, 1, 2)))
    s.set('person', 'flags3', person, s.get('person', 'flags3', person) & ~0x20 | s.one((0x20,) * 7 + (0,)))


def mix_house(s, house, model, tribe):
    if s.chance(2):  # schools of this game have one place, but the program could train several at once
        s.set('building_type', 'slots', kind_of(model), 1 + s.below(6))
    slots = s.get('building_type', 'slots', kind_of(model))
    for person in range(2, 8):
        if s.chance(2):
            s.set('person_type', 'population_value', address('person_types') + person * size('person_type'), 1 + s.below(3))
    if s.chance(2):  # another ground plan
        s.set('building', 'sprite', house, s.get('building_type', 'first_model', kind_of(s.one((1, 4, 5, 13, 15, 18)))))
        s.set('building', 'angle', house, 512 * s.below(4))
    s.set('game_state', 'game_flags', STATE, s.get('game_state', 'game_flags', STATE) & ~0x22 | s.one((0, 0, 0, 2, 0x20)))
    cost = s.one((0, 100, 3500, 4000, 40000))
    put_fields(s, 'building', house, model=model, tribe=tribe, state=s.one((2,) * 9 + (1, 3, 4, 5, 0)), counter=s.one((0, 0, 8, 16, 32, 1, 5)),
               building_flags=FINISHED * (not s.chance(12)) | s.one((0, 0, 0x2000)) | s.one((0, 0, 0x80)) | s.one((0, 0, 0, 2, 0x40, 0x11, 0x400)),
               damage=s.one((0, 0, 0, 1, 1999, 2000)), queue_from=s.one((0, 0, 1, 2, 5)), entry_delay=s.one((0, 0, 0, 1, 16)),
               entering=s.one((0, 0, 0, 1, 2, slots, 119, 120, 121)), entry_timer=s.one((0, 1, 1, 16)), attacker=s.one((-1, 0, 1, 3)),
               phase_timer=s.one((1, 2, 9, 0, -128)), training_cost=cost, stored_mana=s.one((cost, cost, 0, 99, 65535)),
               workpiece=0, smoke=0, annex=0, plan=0)
    s.set('object', 'flags2', house, s.get('object', 'flags2', house) & ~0x0A00000D | s.one((0,) * 5 + (4, 8, 0xC, 0x2000000, 0x100008, 0x8000000)))
    s.set('object', 'flags3', house, s.get('object', 'flags3', house) & ~0x40 | s.one((0, 0, 0, 0x40)))
    return slots


def fill_house(s, house, slots, people):
    """Some places may be free, also before others."""
    inside, ghosts = 0, s.chance(4)
    for i in range(6):
        person = people.pop() if i < slots and people and not s.chance(3) else None
        s.set('building', 'occupants', house, s.ident(person) if person else 0, i)
        if not person:
            continue
        inside += 1
        number = ORDERS[-1 - i]
        send_in(s, number, house, person)
        put_fields(s, 'person', person, state=10, substate=s.one((11, 12, 13)), work_target=s.ident(house), counter=s.one((0, 1)),
                   model=s.one((2, 2, 2, 3, 4, 5, 6, 7)))
        s.set('object', 'flags2', person, s.get('object', 'flags2', person) | 0x800000)
        if ghosts:
            s.set('object', 'flags4', person, s.get('object', 'flags4', person) | 0x800)
        cursor = s.below(8)  # his order lies anywhere in the ring, and others may wait behind it
        s.set('person', 'orders', person, 0, 0)
        s.set('person', 'orders', person, number, cursor)
        s.set('person', 'order_cursor', person, cursor)
        for _ in range(s.one((0, 1, 2))):
            s.set('person', 'orders', person, s.one(ORDERS[:3]), (cursor + 1 + s.below(7)) % 8)
    s.set('building', 'inside', house, s.one((inside, inside, inside, 0)))


def near_goal(s, person, goal):
    """At his goal, nearly there, or somewhere else."""
    x, y = struct.unpack('<HH', s.o.read(goal, 4))
    if s.chance(8):  # some of the places are then on the other side of 0x8000
        x, y = s.one(((0x7FFB, y), (x, 0x8005), (0xFFFB, y)))
    far = s.one(((0, 0), (0, 0), (11, -11), (12, 0), (0, -12), (111, 100), (-112, 0), (0, 112), (1335, 900), (1336, 0), (0, -1336), (3000, 50)))
    s.o.write(s.scratch, struct.pack('<HHh', x + far[0] & 0xFFFF, y + far[1] & 0xFFFF, 60))
    s.run('move_object', person, s.scratch)
    put_fields(s, 'person', person, goal_x=x, goal_y=y)


def enter(s, house, person, number, waits):
    """One person with the order, at every step of the way."""
    put_fields(s, 'person', person, state=10, target=s.ident(house), work_target=s.ident(house) if not s.chance(9) else s.below(1800))
    send_in(s, number, house, person)
    before = s.memory.look()
    for step in (*range(14), WAITS, WAITS, WAITS) if waits else range(14):
        s.memory.become(before)
        door = s.scratch + 0x40
        s.run(s.one(('building_outside_point', 'building_inside_point')), house, door)
        if waits and step in (0, 2, 3):
            s.run('building_queue_point', house, s.get('person', 'order_phase', person), door)
        near_goal(s, person, door)
        put_fields(s, 'person', person, substate=step, counter=s.one((0, 0, 0, 16, 2, 1)), speed=s.one((0, 0, 40)),
                   cargo=s.one((0, 0, 100, 250)), order_aux=s.one((0, 0, 1, 1, 2)), timer=s.one((0x100, 1, 2)))
        for bits in ((0x2000, 4, 0x800000, 0x80, 0x8000) if s.chance(2) else ()):
            if s.chance(3):
                s.flip('person', 'flags2', person, bits)
        if s.chance(6):
            s.flip('person', 'flags4', person, 0x800)
        if s.chance(5):
            s.flip('person', 'flags3', person, 0x20)
        if s.chance(3):
            s.set('person', 'model', person, product(s, s.get('object', 'model', house)))
        s.call('step_enter_building_order', person)
    s.memory.become(before)


def step_in_each_state(s, house):
    before = s.memory.look()
    for state in (1, 2, 2, 3, 4, SINKS, SINKS, FOLLOWS_LINK):
        s.memory.become(before)
        put_fields(s, 'building', house, state=state, counter=s.one((0, 8, 16, 32, 1)), damage=s.one((0, 0, 1, 2000)),
                   phase_timer=s.one((0, 1, 2, 80, 120)))
        if state == SINKS:
            put_fields(s, 'building', house, model=VAULT, sprite=s.one((OPEN, SHUT, SHUT)), height=s.one((100, -793, -794, -795)), damage=0)
        if state == FOLLOWS_LINK:
            s.set('building', 'progress', house, s.one((0, s.ident(s.one(s.objects[SCENERY])), s.ident(s.one(s.objects[PERSON])))))
        if s.chance(3):  # only a Vault waits for its later turn then
            put_global(s, 'level_flags_1', s.o.u32(address('level_flags_1')) | EARLY_VISIT)
        s.call('step_building', house)
    s.memory.become(before)


def let_out(s, house, stranger):
    """Each one inside, the first one, and somebody who is not in it. They stand in this house, in another one or in none."""
    numbers = [s.o.u16(house + offset('building', 'occupants') + 2 * i) for i in range(6)]
    people = [s.o.u32(address('object_by_id') + 4 * number) for number in numbers if number]
    for person in (*people, stranger):
        s.call('leave_building_slot', house, person)
        x, y = s.get('object', 'x', person), s.get('object', 'y', person)
        row = s.row('cells', 'cell', (y >> 9) * 128 + (x >> 9))
        before = s.memory.look()
        for where in (house, s.one(s.objects[BUILDING]), s.one(s.objects.get(PLAN, [house])), 0):
            s.set('cell', 'building', row, s.ident(where) if where else 0)
            s.call('leave_building', person)
        s.memory.become(before)
        s.call('leave_building_slot', 0, person)
    s.call('leave_building_slot', house, 0)


def schools(s):
    begin(s)
    house = s.one(s.objects[BUILDING])
    model = s.one(s.one((SCHOOLS, SCHOOLS, SCHOOLS, WORKSHOPS, OTHERS)))
    tribe = s.below(4)
    s.set('tribe', 'player_type', s.row('tribes', 'tribe', tribe), s.one((COMPUTER, 2)))
    slots = mix_house(s, house, model, tribe)
    people = [p for p in s.objects[PERSON] if s.get('object', 'flags2', p) & ALIVE and not s.get('person', 'vehicle', p)
              and s.get('object', 'model', p) not in (0, 1, 8)]
    s.random.shuffle(people)
    for person in people[:24]:
        put_fields(s, 'person', person, tribe=tribe, model=s.one((2, 2, 2, 3, 4, 5, 6, 7, product(s, model) or 2)), fight=0)
    fill_house(s, house, slots, people)
    waiting = [people.pop() for _ in range(s.one((0, 1, 1, 2, 3, 5, 8))) if people]
    if s.chance(2):  # nobody who waits has anything to learn, or only the last one
        for person in waiting[:len(waiting) - s.below(2)]:
            s.set('person', 'model', person, product(s, model) or 2)
    for i, person in enumerate(waiting):
        make_wait(s, house, person, ORDERS[i % 4], i)
    chain = fill_queue(s, house, waiting)

    other = people.pop()
    for person in {s.one(chain or [other]), other}:
        s.call('is_queued_at_building', house, person)
        s.call('building_queue_predecessor', person, house)
        s.call('append_building_queue', person, house)
        s.call('leave_queue', person, house)
        s.call('leave_queue_if_reordered', person)
    for place in (-1, 0, 1, s.below(9)):
        s.call('building_queue_person', house, place)
    s.call('prune_building_queue', house)
    let_out(s, house, other)
    if model in SCHOOLS:
        s.call('step_training_conversion', house)
        # Full stores, and once without room for a new person
        put_fields(s, 'building', house, state=2, building_flags=FINISHED | 0x80, counter=s.one((0, 5)), stored_mana=65535, training_cost=1)
        s.call('step_training_conversion', house)
        before = s.memory.look()
        for bank in ('free_objects_low', 'free_objects_high'):
            first = s.o.u32(address(bank))
            if first and s.chance(2):
                s.set('object', 'next', first, 0)  # one is left
            else:
                s.o.set_u32(address(bank), 0)
        s.call('step_training_conversion', house)
        s.memory.become(before)
        # Somebody who has nothing to learn, and others behind him
        put_fields(s, 'building', house, building_flags=FINISHED, counter=16)
        first = s.get('building', 'occupants', house)
        if first:
            s.set('person', 'model', s.o.u32(address('object_by_id') + 4 * first), product(s, model))
        s.call('step_training_conversion', house)
    s.call('step_building', house)
    step_in_each_state(s, house)
    if waiting:
        enter(s, house, s.one(waiting), ORDERS[4], True)
    enter(s, house, other, ORDERS[5], False)


TOPICS = dict(schools=schools)
