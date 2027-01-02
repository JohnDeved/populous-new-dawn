"""Situations for invented.py: how objects begin and end, their pictures, triggers with rewards, guards, and places to rest."""
import struct
from itertools import islice

import host
from names import address, offset, size
from original import OBJECTS, STATE
from player import BUILDING, PERSON, SCENERY, VEHICLE

GENERAL, EFFECT, PLAN, HELPER = 6, 7, 9, 10
MODELS = {1: 9, 2: 20, 3: 8, 4: 5, 5: 20, 6: 12, 7: 94, 8: 9, 9: 1, 10: 20, 11: 22}
# Effects that delete_object knows
EFFECTS = (3, 0x33, 0x3D, 0x41, 0x4A, 0x4B, 0xB, 0x12, 0x15, 0x1B, 0x20, 0x4F, 1, 34)
EMPTY_SPRITE = 0x650
LAST_PICTURES = (1099, 0x454, 0x49C, 0x4AA, 0x4D8, 0x4F0, 0x518, EMPTY_SPRITE)


def calm(s):
    """Some seeds end in the final battle, where no building is left. Then take another one."""
    seconds, host.SECONDS = host.SECONDS, 60
    while BUILDING not in s.objects:
        game, mission, turns, seed, vehicles = s.options
        s.__init__(game, mission, turns, seed + 100, vehicles)
    host.SECONDS = seconds


def find(s, number): return s.o.u32(OBJECTS + 4 * number)


def put_fields(s, record, at, **fields):
    for name, value in fields.items():
        s.set(record, name, at, value)


def put_global(s, name, value): s.o.set_u32(address(name), value & 0xFFFFFFFF)


def give(s, *values):
    """Creation values for the next object."""
    top = s.o.u32(address('creation_args_top'))
    s.o.write(top, struct.pack('<5I', *(v & 0xFFFFFFFF for v in (*values, 0, 0, 0, 0, 0)[:5])))
    put_global(s, 'creation_args_top', top + 20)
    s.o.set_u8(address('has_creation_args'), 1)


def give_to(s, at, *values):
    """The same for an object that is there already."""
    give(s, *values)
    s.o.set_u8(address('has_creation_args'), 0)
    s.set('object', 'flags2', at, s.get('object', 'flags2', at) | 0x400)


def move(s, at, cell):
    s.point(0x100 + s.scratch, cell)
    s.run('move_object', at, s.scratch + 0x100)


def become(s, at, kind, model, state=1, **fields):
    """An object of another kind, in the same place."""
    s.o.write(at + 0x68, bytes(size('object') - 0x68))
    put_fields(s, 'object', at, **{'class': kind, 'model': model, 'state': state, 'draw_type': 0, 'morph': 0, **fields})


def short_lived(s):
    """A few objects in the second list."""
    for _ in range(4):
        s.run('create_secondary_object', EFFECT, s.one((3, 0x41, 0x4B)), 0, s.one(s.objects[SCENERY]) + offset('object', 'x'))


def in_list(s, first, objects):
    """Link objects over next_in_list."""
    s.o.set_u32(first, objects[0] if objects else 0)
    for at, following in zip(objects, [*objects[1:], 0]):
        s.set('object', 'next_in_list', at, following)


def everything(s): return [at for some in s.objects.values() for at in some]


def begin(s):
    import calls
    s.begin()
    s.scratch = calls.SCRATCH
    # Links of a list that ended with the last recount lead nowhere now
    put_global(s, 'create_bare_object', 0)


def creation_values(s, kind, model):
    """What a maker would give, or None."""
    if kind == HELPER and model == 0x13:
        return [s.one(s.objects[BUILDING])]
    if kind == HELPER and model == 5:
        return [s.below(8)]
    if kind == HELPER and model == 3:
        return [s.below(32)]
    if (kind, model) == (GENERAL, 9):
        return [s.below(4), s.below(4) - 1, s.one(s.objects[BUILDING])]
    if (kind, model) == (GENERAL, 7):
        return [1 + s.below(4)]
    if (kind, model) == (GENERAL, 2):
        return s.one(([11, 1 + s.below(21), s.one((1, 3)), s.below(2)], [2, 1 + s.below(18), s.one((1, 3)), 1], [6, 0, 3, 1]))


def pools(s):
    """Records and lists."""
    if not s.chance(3):
        put_global(s, 'object_count', s.o.u32(address('object_count_low')) + s.one((1099, 1100, 1101, 1300)))
    if s.chance(4):
        put_global(s, 'object_count_low', s.one((592, 593)))
    for name in ('free_objects_low', 'free_objects_high', 'free_secondary_objects'):
        if s.chance(4):
            put_global(s, name, 0)
    for _ in range(4):
        kind = s.one((GENERAL, HELPER, SCENERY, 1, 7, 8, 9))
        model = 1 + s.below(MODELS[kind] - 1 or 1) if kind in (GENERAL, HELPER) else 1 + s.below(8)
        place = s.one(everything(s)) + offset('object', 'x')
        s.set('game_state', 'tree_bank_toggle', STATE, s.below(4))
        bare = kind in (7, 8, 9) or s.chance(5)
        put_global(s, 'create_bare_object', 0)
        s.o.set_u8(address('create_bare_object'), bare)
        s.o.set_u8(address('has_creation_args'), 0)
        if (values := creation_values(s, kind, model)) and (kind, model) == (GENERAL, 9) or values and s.chance(2):
            give(s, *values)
        elif (kind, model) == (GENERAL, 9):
            continue
        elif bare and s.chance(2):
            give(s, 1)
        s.call('create_object', kind, model, s.below(5) - 1, place)
        if s.chance(2):
            s.call('create_secondary_object', *s.one(((EFFECT, 3), (EFFECT, 0x41), (HELPER, 3), (HELPER, 0x10))), 0, place)
    s.o.set_u8(address('has_creation_args'), 0)
    s.o.set_u8(address('create_bare_object'), 0)
    for kind, model, kept in ((EFFECT, 3, 20), (EFFECT, 0x33, 32), (EFFECT, 0x41, 20), (EFFECT, 0x4A, 10), (EFFECT, 0x4B, 20),
                              (EFFECT, 5, 0), (HELPER, 3, 1), (HELPER, 0x10, 4), (HELPER, 1, 0), (1, 3, 0)):
        for more in (0, 1):
            put_global(s, 'secondary_object_count', 160 - kept + more)
            s.call('secondary_pool_has_room', kind, model)


def endings(s):
    """Remove, delete and copy."""
    short_lived(s)
    late = s.o.u32(address('secondary_objects_active'))
    objects = everything(s)
    for name in ('remove_object', 'unlink_object', 'remove_object_light', 'remove_object_from_cell'):
        at = s.one(objects)
        if name != 'remove_object_from_cell' or s.get('object', 'flags2', at) & 0x20000:
            if s.chance(2):
                s.run('add_terrain_light', at, 4, 4, 0)
            s.call(name, at)
    dying = s.one(objects)
    s.run('remove_object', dying)
    s.call('free_object', dying)
    s.call('remove_beacon', s.one(s.objects[SCENERY]))
    s.call('free_secondary_record', late)
    s.call('free_secondary_object', late)
    s.call('delete_object', late)
    s.call('delete_object', dying)
    for at in (s.one(s.objects[VEHICLE]), s.one(s.objects[BUILDING]), s.one(s.objects[PERSON]), s.one(objects)):
        s.call('delete_object', at)
    other, glow, picture = s.random.sample(s.objects[SCENERY], 3)
    for model in (0x20, *s.random.sample(EFFECTS, 4)):
        become(s, other, EFFECT, model, sprite=s.one((0x21, 0x551, 7)))
        s.call('delete_object', other)
    become(s, other, HELPER, s.one((2, 3, 1, 8, 13, 16)))
    s.call('delete_object', other)
    become(s, glow, GENERAL, 8)
    become(s, picture, GENERAL, 10)
    put_fields(s, 'reward_picture', picture, kind=11, model=s.below(3), glow=s.one((0, s.ident(glow))))
    s.call('delete_object', picture)
    become(s, other, GENERAL, s.one((2, 2, 6, 1)))
    if s.get('object', 'model', other) == 2:
        put_fields(s, 'reward', other, kind=s.one((11, 11, 2)), model=s.below(3), glow=s.one((0, s.ident(glow))))
    s.set('object', 'model', s.one(s.objects[SCENERY]), 9)
    s.run('recount_tribes')
    s.call('delete_object', other)

    copy, source = s.one(objects), s.one(objects)
    for at in (copy, source):
        s.flip('object', 'flags2', at, s.one((0, 1, 0x20000)))
        s.flip('object', 'flags4', at, s.one((0, 0x20000000)))
        s.flip('object', 'flags3', at, s.one((0, 4)))
    if copy != source:
        s.call('copy_object_template', copy, source)


def places(s):
    at, other = s.one(everything(s)), s.one(everything(s))
    if s.get('object', 'flags2', at) & 0x20000:
        s.flip('object', 'flags3', at, s.one((0, 0x100, 0x200, 0x300)))
        for cell in (s.cell(at), s.near(s.cell(at), 3), s.cell(other)):
            point = s.point(s.scratch, cell)
            s.o.set_u16(point + 4, s.below(500))
            s.call('move_object', at, point)
    s.call('insert_object_in_cell', at, s.point(s.scratch, s.cell(other)))
    s.call('put_object_on_ground', at)
    for one in (at, s.one(s.objects[BUILDING])):
        s.call('object_outside_building', one)
    move(s, at, s.cell(other))
    s.set('object', 'class', at, s.get('object', 'class', other))
    if s.chance(2):
        s.set('object', 'model', at, s.get('object', 'model', other))
    s.call('same_model_in_cell', at)
    s.call('same_model_in_cell', other)
    s.call('model_may_share_cell', s.below(8), s.below(8))
    s.call('change_object_state', s.one(s.objects[VEHICLE]), 1 + s.below(4))
    for at in (s.one(s.objects[PERSON]), s.one(s.objects[BUILDING]), s.one(s.objects[SCENERY])):
        s.call('init_object_state', at)
        s.call('step_object', at)


def generals(s):
    """Kind 6 and 10, and objects that hang on others."""
    trees, houses = s.objects[SCENERY], s.objects[BUILDING]
    for model in s.random.sample(range(1, 11), 4):
        at = s.one(trees)
        become(s, at, GENERAL, model, 0)
        if model in (2, 7, 10) and s.chance(2):
            move(s, at, s.cell(s.one(houses)))
        values = creation_values(s, GENERAL, model)
        if model == 9 or values and s.chance(2):
            give_to(s, at, *values)
        s.run('remove_object_from_cell', at) if s.get('object', 'flags2', at) & 0x20000 else None
        s.set('object', 'flags3', at, s.one((0, 4)))
        s.call('init_general_object', at)
        s.call('init_object_type', at)
        if direct := {7: 'init_workpiece', 9: 'init_hut_annex', 6: 'init_trigger', 2: 'init_reward'}.get(model):
            s.call(direct, at)
        s.run('init_general_object', at)
        s.set('object', 'counter', at, s.one((0, 0, 3)))
        if s.chance(2):
            s.flip('object', 'flags2', at, 4)
        s.call('step_general_object', at)
        s.call('step_object', at)
    for state in (1, 2, 3, 6, 10):
        at = s.one(trees)
        become(s, at, GENERAL, 3, state, angle=512 * s.below(4) + s.below(500), sprite=s.below(150))
        s.call('init_general_state', at)
        if state == 2:
            s.run('init_general_state', at)
            s.set('aligned_model', 'quarter_turn', at, s.below(4))
            s.call('align_model_to_cell', at)
    for _ in range(3):
        house, at = s.one(houses), s.one(trees)
        become(s, at, GENERAL, 9, 0)
        give_to(s, at, *creation_values(s, GENERAL, 9))
        s.call('init_hut_annex', at)
        become(s, at, GENERAL, 7, 6)
        move(s, at, s.cell(house))
        s.set('building', 'model', house, s.one((13, 15, 14)))
        s.set('building', 'progress', house, s.one((-1, 0, 1, s.below(1200), s.below(1200), 100 * s.below(9), 100 * s.below(9))))
        s.set('object', 'counter', at, s.one((0, 0, 8, 3)))
        if s.chance(2):
            s.flip('object', 'flags2', at, 4)
        s.call('step_workpiece', at)
        s.call('init_workpiece', at)

    at, link = s.one(trees), s.scratch + 0x200
    s.o.set_u16(link, s.one((0, s.ident(house), s.ident(at))))
    if s.chance(3):
        s.flip('object', 'flags2', house, 1)
    s.set('object', 'support_height', house, s.below(300))
    for name in ('follow_linked_object', 'init_object_link', 'detach_linked_object'):
        s.call(name, at, link)


def helpers(s):
    trees = s.objects[SCENERY]
    for model in (1, 3, 16, 18, 19, *s.random.sample(range(0, 20), 3)):
        at = s.one(trees)
        if s.get('object', 'flags2', at) & 0x20000:
            s.run('remove_object_from_cell', at)
        become(s, at, HELPER, model, 0, tribe=s.below(4))
        if model in (9, 10, 12, 7, 8):  # these need more than an object
            continue
        values = creation_values(s, HELPER, model)
        if values and s.chance(2):
            give_to(s, at, *values)
        s.call('init_internal_object', at)
    for state in (1, 2, 4, 5):
        at = s.one(trees)
        become(s, at, HELPER, 4, state, angle=s.below(2048))
        s.call('init_internal_object_state', at)
        s.call('step_internal_object', at)
    at = s.one(trees)
    become(s, at, HELPER, 18, 17, motion_mode=s.below(2), tribe=0)
    for i in range(16):
        s.o.set_u16(at + 0x68 + 4 * i, s.one((0, s.ident(s.one(everything(s))))))
    gone = find(s, s.o.u16(at + 0x68) or s.ident(trees[0]))
    if gone != at:
        s.flip('object', 'flags2', gone, 1)
    s.call('step_internal_object', at)


def pictures(s):
    frames = s.o.u32(address('frame_counter'))
    for n in range(10):
        at = s.one(everything(s))
        person = s.one(s.objects[PERSON])
        mode = n % 5
        rows = [i for i in range(53) if s.o.u8(address('draw_types') + i * 11 + 4) == mode]
        if mode == 2:
            at = person
        row = s.one(rows or [0])
        length = s.o.u8(address('draw_types') + row * 11 + 1) * 4
        put_fields(s, 'object', at, draw_type=row, visit_stamp=s.one((frames, 0)),
                   frame_time=s.one((0, 0, 1, 7, max(0, length - 4), 16, 20, 60, s.below(80))), frame=s.below(12), morph=s.below(24),
                   render_flags=s.one((0, 0, 0, 2, 0x1000, 0x1000, 0x400, 0xC00)),
                   sprite=s.one((0, 0x28, 0x48, 0xD8, 16)) if mode == 2 else s.one((*LAST_PICTURES, 9, 45)))
        s.flip('object', 'flags3', at, s.one((0, 0x40000)))
        if mode == 4:
            put_fields(s, 'drawn_model', at, morph_steps=s.below(9), morph_time=s.below(36))
        s.flip('object', 'flags2', at, 0)
        put_global(s, 'level_flags_2', s.o.u32(address('level_flags_2')) & ~0x10000 | s.one((0, 0, 0x10000)))
        s.call('step_object_animation', at)
        s.call('is_animation_held', at)
        s.call('release_animation', at)
        s.call('hold_animation', at)
        s.call('hold_animation_at', at, s.below(20))
        s.call('run_animation_to', at, s.below(20))
        s.call('start_model_morph', at, s.below(150), s.below(150), s.below(150), s.below(20))
        s.call('start_one_off_morph', at, s.below(150), s.below(150), s.below(20))
        s.call('step_flame_frame', at)
        s.call('set_object_model', at + offset('object', 'sprite'), s.below(53), s.below(1500))
    short_lived(s)
    if s.chance(3):
        put_global(s, 'session_flags', s.o.u32(address('session_flags')) ^ 2)
    s.call('step_animations')
    s.call('clear_queued_flags')


def looks(s):
    """The camera of the player, and the alarm of his towers."""
    player = s.row('tribes', 'tribe', s.o.u8(address('player_tribe')))
    put_fields(s, 'tribe', player, camera_x=s.below(65536), camera_y=s.below(65536), camera_angle=s.below(2048))
    person = s.one(s.objects[PERSON])
    s.flip('object', 'flags2', person, s.one((0, 0x80, 0x8000)))
    if s.chance(3):
        put_global(s, 'session_flags', s.o.u32(address('session_flags')) ^ 8)
    if s.chance(3):
        s.o.set_u16(address('demo_flags'), s.o.u16(address('demo_flags')) ^ 0x10)
    s.call('face_player_camera', person)
    s.call('tribe_camera_heading', s.below(4), person + offset('object', 'x'))
    enemy, tower = s.one(s.objects[PERSON]), s.one(s.objects[BUILDING])
    s.set('object', 'state', enemy, s.one((10, 10, 0x19, 0x1D, 0x17)))
    s.set('object', 'state', tower, s.one((2, 2, 1)))
    s.set('building', 'inside', tower, s.below(2))
    s.flip('object', 'flags2', s.one((enemy, tower)), s.one((0, 0, 1)))
    cell = s.any_cell()
    put_global(s, 'tower_alarm_enemy', s.one((0, enemy)))
    put_global(s, 'tower_alarm_tower', s.one((0, 0, tower)))
    put_global(s, 'tower_alarm_cell', s.one((-1, cell, cell)))
    put_global(s, 'tower_alarm_turns', s.one((0, 1, 2, 90)))
    s.set('cell', 'category', s.row('cells', 'cell', (cell >> 9) * 128 + (cell & 0xFF) // 2), s.one((0, 0x10, 0x20)))
    for turn in (20, 24, 28, s.one((12, 21)), 0, s.below(32)):
        s.set('game_state', 'turn', STATE, turn + 64)
        s.call('step_tower_alarm')
    s.call('clear_tower_alarm')


NAMES_LEFT = [(kind, model) for kind in range(13) for model in range(96)]


def tables(s):
    """Everything at once: seldom, because it takes long."""
    for _ in range(110):
        if NAMES_LEFT:
            s.call('get_unit_name', *NAMES_LEFT.pop(), s.scratch, s.scratch + 0x80)
    if 'init_object_table' in s.calls and not s.chance(8):
        return
    for _ in range(3):
        s.run('remove_object', s.one(everything(s)))
    short_lived(s)
    for name in ('rebuild_object_lists', 'init_object_table', 'number_objects', 'reset_creation_args',
                 'clear_objects_and_cells', 'main_loop_inner'):
        s.call(name)


def turn(s):
    """What main_loop_inner does itself."""
    objects_ = everything(s)
    for tribe in range(4):
        s.set('tribe', 'loss_timer', s.row('tribes', 'tribe', tribe), s.below(3))
    for at in s.random.sample(objects_, 4):
        s.run('remove_object', at)
        s.set('object', 'counter', at, s.one((1, 1, 2, 3)))
    put_fields(s, 'game_state', STATE, portrait_person=s.one((0, s.ident(s.one(objects_)), s.ident(s.one(s.objects[PERSON])))),
               turn=16 * s.below(9) - 1 if s.chance(2) else s.below(4000), tower_coverage_dirty=s.one((0, 3)))
    for name in ('person_path_searches', 'path_attempts', 'paths_too_long', 'path_steps_taken'):
        put_global(s, name, 1 + s.below(9))
    put_global(s, 'combat_mood_receiver', s.one((0, s.scratch + 0x300)))
    if s.chance(3):
        s.flip('game_state', 'game_flags', STATE, 0x20)
    if s.chance(3):
        put_global(s, 'load_level_flags', s.o.u32(address('load_level_flags')) ^ 0x200)
    if s.chance(4):
        put_global(s, 'session_flags', s.o.u32(address('session_flags')) ^ 2)
    s.call('main_loop_inner')


def objects(s):
    """How objects begin and end, their places and their pictures."""
    for part in (pools, endings, places, generals, helpers, pictures, looks, tables, turn):
        begin(s)
        part(s)


ORDERS = range(700, 780)  # rows that no game reaches


def order(s, number, command, target, person):
    row = s.row('orders', 'order', number)
    put_fields(s, 'order', row, command=command, flags=s.one((0, 0, 0, 0, 1)), references=1, object=target)
    s.set('game_state', 'order_count', STATE, s.get('game_state', 'order_count', STATE) + 1)
    for i in range(8):
        s.set('person', 'orders', person, 0, i)
    put_fields(s, 'person', person, state=10, order_cursor=0, immediate_order=0, order_state=command)
    s.set('person', 'orders', person, number, 0)


def make_head(s, at, trigger, angle):
    become(s, at, SCENERY, 9, 10, angle=angle, sprite=45, draw_type=4)
    move(s, at, s.cell(trigger))
    s.set('object', 'flags2', at, s.get('object', 'flags2', at) & ~1)


def triggers(s):
    """Triggers with Stone Heads, people who pray, and what they give."""
    begin(s)
    trees = s.random.sample(s.objects[SCENERY], 12)
    trigger, other, head, second_head, *rest = trees
    kind = s.one((0, 0, 0, 1, 2, 3, 3, 4, 5))
    for at in (trigger, other):
        become(s, at, GENERAL, 6, 5, flags3=s.one((0, 4, 4)))
        put_fields(s, 'trigger', at, kind=kind, radius=s.below(4), chance=s.one((0, 0, 0, 1, 2)), uses=s.one((-1, 0, 1, 1, 2)),
                   flags=1 | s.one((0, 0, 2)) | s.one((0, 4)) | s.one((0, 8)) | s.one((0, 0x10, 0x20)) | s.one((0, 0x40)),
                   contest_timer=s.below(3), give_to_worshippers=s.below(2), wanted_people=s.one((1, 2, 5)),
                   restart_delay=s.one((-1, 0, 20)), work=s.one((0, 3, 50, 5000)), work_needed=s.one((0, 1, 1, 3, 200)),
                   fire_delay=s.one((0, 0, 0, 1, 2, 30)), leader=s.one((0, 1, 255)), reuse_work=s.one((0, 9, -9)))
        if kind == 1:
            s.set('trigger', 'people_by_tribe', at, s.below(3), 0)
        if kind == 2:
            s.set('trigger', 'wanted_people', at, s.below(4))
    for tribe in range(4):
        if s.chance(3):
            s.set('tribe', 'defeat_timer', s.row('tribes', 'tribe', tribe), 97)
    if kind == 4:
        vault = s.one(s.objects[BUILDING])
        s.set('building', 'model', vault, 18)
        s.set('building', 'state', vault, 2)
        move(s, trigger, s.cell(vault))
    # What it gives
    gifts = rest[:4]
    for at in gifts:
        gift, model = s.one(((GENERAL, 2), (GENERAL, 2), (1, 3), (GENERAL, 6), (SCENERY, 1), (1, 2)))
        become(s, at, gift, model, 0, tribe=s.below(4), flags3=4)
        if (gift, model) == (GENERAL, 2):
            put_fields(s, 'reward', at, kind=11, model=s.one((2, 3, 12)), mode=s.one((1, 3)), automatic=s.below(2))
        if gift == 1:
            put_fields(s, 'person', at, life=100, max_life=100, physics=0)
    if s.chance(3):
        move(s, gifts[1], s.cell(gifts[0]))
    links = [s.ident(at) for at in gifts if not s.chance(4)]
    for i, link in enumerate(links):
        s.set('trigger', 'links', trigger, link, i)
    if s.chance(3) and links:
        s.set('trigger', 'links', other, links[0], 3)
    if s.chance(4):
        move(s, other, s.cell(trigger))
    # Its head
    heads = []
    for at in (head, second_head)[:s.below(3)]:
        make_head(s, at, trigger if at == head or s.chance(2) else other, 512 * s.below(4) + s.below(100))
        s.set('object', 'state', at, s.one((10, 10, 10, 12)))
        heads.append(at)
    in_list(s, address('stone_heads'), heads)
    in_list(s, address('triggers'), [trigger, other] if s.chance(2) else [other, trigger])
    if heads and s.chance(2):
        s.set('trigger', 'head', trigger, s.ident(heads[0]))
    # Who prays
    place = s.cell(trigger)
    for number, person in zip(ORDERS, s.random.sample(s.objects[PERSON], min(14, len(s.objects[PERSON])))):
        if s.get('person', 'vehicle', person) or not s.get('object', 'flags2', person) & 0x20000:
            continue
        order(s, number, 27, s.ident(head), person)
        move(s, person, s.near(place, s.one((0, 4, 9))))
        put_fields(s, 'person', person, tribe=s.one((0, 0, 1, 2, -1)), speed=s.one((0, 0, 30)), substate=s.one((0, 1, 1)))
        if s.chance(3):
            s.set('person', 'model', person, 7)
        if s.chance(6):
            s.flip('person', 'flags4', person, 0x800)
    player = s.row('tribes', 'tribe', s.o.u8(address('player_tribe')))
    if (shaman := s.get('tribe', 'shaman', player)) and kind == 4 and s.get('object', 'flags2', shaman) & 0x20000:
        order(s, ORDERS[-1], 33, s.ident(vault), shaman)
        s.set('person', 'order_state', shaman, s.one((33, 33, 33, 3)))
        s.run('building_outside_point', vault, s.scratch + 0x180)
        door = s.o.u32(s.scratch + 0x180)
        move(s, shaman, s.one((s.cell(vault), door >> 8 & 0xFF | door >> 16 & 0xFF00, s.near(place, 9))))
    # Vaults, prayer and gifts
    s.set('object', 'counter', trigger, s.one((0, 0, 0, 4, 1)))
    for name in ('step_trigger', 'delete_empty_triggers'):
        s.call(name, *([trigger] if name == 'step_trigger' else []))
    s.call('update_stone_head', trigger, s.one((0, 0, head)), s.below(2), s.below(2))
    s.call('find_stone_head_in_cell', s.one((trigger, other)), s.below(2))
    s.call('force_trigger', s.one((s.cell(trigger), s.any_cell())))
    cell = s.one((s.cell(trigger), s.any_cell()))
    s.call('remove_trigger_in_cell', cell & 0xFF, cell >> 8)
    for link in links[:2]:
        s.call('trigger_link_shared', s.one((trigger, other)), link)
    s.set('trigger', 'flags', trigger, s.get('trigger', 'flags', trigger) & ~1 if s.chance(2) else 1)
    s.set('trigger', 'restart_timer', trigger, s.below(3))
    s.set('trigger', 'reset_request', trigger, s.below(3))
    s.call('step_trigger', trigger)
    s.call('init_trigger', trigger)
    s.call('suspend_trigger_templates')
    rewards(s, rest[4], rest[5])


def rewards(s, at, glow):
    become(s, at, GENERAL, 2, 4, sprite=7, substate=s.below(2))
    become(s, glow, GENERAL, 8)
    kind = s.one((2, 6, 11, 11))
    put_fields(s, 'reward', at, kind=kind, model=1 + s.below(17), mode=s.one((1, 3)), automatic=s.below(2),
               timer=s.one((0, 0, 1, 2, 40)), hide_timer=s.one((0, 1, 1, 2)), winner=s.below(4), mana=5000,
               glow=s.one((0, s.ident(glow))))
    if s.chance(4):
        s.flip('object', 'flags2', glow, 1)
    place = s.one([*s.objects[BUILDING], *s.objects.get(9, []), glow])
    move(s, at, s.cell(place))
    if s.get('object', 'class', place) == BUILDING and s.chance(2):
        s.set('object', 'model', place, 18)
    if s.chance(3):
        s.flip('object', 'flags2', at, 4)
    person = s.one(s.objects[PERSON])
    if s.get('object', 'flags2', person) & 0x20000:
        order(s, ORDERS[-2], 29, s.ident(at), person)
        move(s, person, s.cell(at))
        s.set('person', 'tribe', person, s.one((0, 1, -1)))
        if s.chance(5):
            s.flip('person', 'flags4', person, 0x800)
    s.set('object', 'counter', at, s.one((0, 0, 4, 1)))
    s.call('init_reward', at)
    s.call('deliver_reward', at)
    s.call('reward_display_point', at, s.scratch + 0x40)
    s.set('object', 'model', at, 10)
    put_fields(s, 'reward_picture', at, kind=kind, glow=s.one((0, s.ident(glow))))
    s.call('step_reward_picture', at)


def guards(s):
    """People on the circle of a guard order, and around their Shaman."""
    begin(s)
    s.set('game_state', 'turn', STATE, 640)
    walkers = [p for p in s.objects[PERSON] if s.get('object', 'flags2', p) & 0x20000 and not s.get('person', 'vehicle', p)
               and s.get('object', 'model', p) not in (0, 1, 8) and s.get('object', 'tribe', p) >= 0]
    helpers_ = s.random.sample(s.objects[SCENERY], 3)
    middle = s.any_cell() if s.chance(3) else s.near(s.cell(s.one(walkers)), 3)
    tribe = s.get('object', 'tribe', s.one(walkers))
    own = [p for p in walkers if s.get('object', 'tribe', p) == tribe]
    s.random.shuffle(own)
    numbers, placed = iter(ORDERS), []
    for n, at in enumerate(helpers_):
        become(s, at, HELPER, 10, 10, tribe=tribe if n < 2 or s.chance(2) else (tribe + 1) % 4, angle=s.below(2048),
               substate=s.one((0, 0, 1, 2, 3, 4, 4)))
        move(s, at, middle if n < 2 else s.any_cell())
        put_fields(s, 'guard_helper', at, last_turn=s.one((639, 639, 639, 640)), cell=middle & 0xFEFE, radius=s.one((608, 608, 152, 209, 551, 300)),
                   extent_x=s.one((0, 2, 4)), extent_y=s.one((0, 2, 6)), enemy_seen=s.one((0, 0, 0, 2)), countdown=s.one((1, 1, 2, 6, 99, 100)),
                   wave_timer=s.one((1, 1, 2)))
        s.set('object', 'flags2', at, s.get('object', 'flags2', at) & ~0x40000000 | s.one((0, 0, 0x40000000)))
        count = s.one((0, 1, 2, 3, 4, 6, 9))
        some, own = own[:count], own[count:]
        placed += some
        number = next(numbers)
        for person in some:
            order(s, number, 11, s.ident(at), person)
            s.set('game_state', 'order_count', STATE, s.get('game_state', 'order_count', STATE) - 1)
            move(s, person, s.near(middle, 3))
            put_fields(s, 'person', person, order_aux=s.one((0, 1, 2, 2, 2, 3)), guard_place=s.below(count),
                       goal_x=s.get('object', 'x', person) + s.one((0, 11, 12, 300)), goal_y=s.get('object', 'y', person))
        if some:
            s.set('game_state', 'order_count', STATE, s.get('game_state', 'order_count', STATE) + 1)
        s.set('guard_helper', 'cell_guards', at, len(some) + s.one((0, 0, 1)))
    # With a place from a larger circle the original would take chance for a goal
    def smallest():
        return min([n for at in helpers_ if (n := s.get('guard_helper', 'cell_guards', at))], default=1)
    for person in placed:
        s.set('person', 'guard_place', person, s.below(smallest()))
    s.call('step_guard_orders')
    # Later many are at their place, or nearly
    for turn in (641, 642):
        s.run('step_guard_orders')
        s.set('game_state', 'turn', STATE, turn)
        for person in placed:
            x, y = (s.get('person', name, person) + s.one((0, 0, 11, -11, 12, -12)) for name in ('goal_x', 'goal_y'))
            s.o.write(s.scratch, struct.pack('<HHh', x & 0xFFFF, y & 0xFFFF, 50))
            s.run('move_object', person, s.scratch)
    if all(s.get('person', 'guard_place', person) < smallest() for person in placed):
        s.call('step_guard_orders')
    around_shaman(s)


def around_shaman(s):
    leaders = [(t, p) for t in range(4) if (p := s.get('tribe', 'shaman', s.row('tribes', 'tribe', t)))
               and s.get('object', 'flags2', p) & 0x20000]
    if not leaders:
        return
    tribe, shaman = s.one(leaders)
    row, place = s.row('tribes', 'tribe', tribe), s.cell(shaman)
    where = s.below(5)
    if where == 1:
        house = s.one(s.objects[BUILDING])
        place = s.cell(house)
    elif where == 2:
        head = s.one(s.objects[SCENERY])
        s.set('object', 'angle', head, s.below(2048))
        order(s, ORDERS[-1], 27, s.ident(head), shaman)
        s.set('person', 'substate', shaman, 1)
        place = s.near(s.cell(head), 2)
    elif where == 3:
        place = s.any_cell()
    move(s, shaman, place)
    put_fields(s, 'person', shaman, speed=s.one((0, 0, 40, 90)), disguise=s.below(8))
    s.flip('object', 'flags3', shaman, s.one((0, 0x80000)))
    people, at = [], s.o.u32(row + offset('tribe', 'people'))
    while at:
        people.append(at)
        at = s.get('object', 'next_in_list', at)
    guards_ = [p for p in people if p != shaman and s.get('object', 'flags2', p) & 0x20000 and not s.get('person', 'vehicle', p)]
    guards_ = guards_[:s.one((0, 1, 4, 9))]
    for i, person in enumerate(guards_):
        order(s, ORDERS[-3 - i], 30, s.ident(shaman), person)
        move(s, person, s.near(place, s.one((0, 2, 3))))
        put_fields(s, 'person', person, guard_place=i, speed=s.one((0, 1, 10, 40, 60, 90)), immediate_order=0)
        if s.chance(3):
            s.set('person', 'model', person, 4)
        if s.chance(6):
            s.set('person', 'immediate_order', person, ORDERS[-1])
    put_fields(s, 'tribe', row, shaman_guard_count=len(guards_) or s.below(2), shaman_guard_angle=s.below(2048),
               shaman_guards_changed=s.below(2))
    s.call('step_shaman_guards')
    s.call('main_loop_inner')


def resting(s):
    """Places to rest: cells where some or all are taken, steep ground, and anchors within buildings."""
    begin(s)
    people = s.objects[PERSON]
    for _ in range(10):
        person = s.one(people)
        home = s.cell(s.one(s.objects[BUILDING])) if s.chance(2) else s.any_cell()
        s.point(person + offset('person', 'anchor_x'), home)
        s.set('person', 'heading', person, s.below(2048))
        s.set('person', 'resting_slot', person, s.below(256))
        s.set('person', 'physics', person, s.one((s.get('person', 'physics', person), s.below(21))))
        is_full = s.chance(3)  # but for the last place
        for i, other in enumerate(s.random.sample(people, min(len(people), s.one((0, 5, 20, 40))))):
            cell = home if is_full else s.near(home, s.one((0, 2, 4)))
            move(s, other, cell)
            s.set('person', 'assignment', other, s.get('person', 'assignment', other) & ~1 | (not s.chance(5)))
            s.set('person', 'resting_cell', other, cell & 0xFEFE if not s.chance(6) else s.any_cell())
            s.set('person', 'resting_slot', other, s.below(16) << 4 | (1 + i % 5 if is_full else s.below(8)))
        s.call('find_resting_slot', person)


def limit(s, model, name):
    """A number of a building's type, or a little less or more."""
    full = s.get('building_type', name, address('building_types') + model * size('building_type'))
    return max(full + s.one((-9, -1, -1, 0, 0, 1)), 0)


def idle(s):
    """People without work, with building sites, huts and a home near and far."""
    begin(s)
    people = s.objects[PERSON]
    idle_states = [i for i in range(46) if s.o.u8(address('person_state_types') + 5 * i + 1) & 2]
    for tribe in range(4):
        s.set('tribe', 'player_type', s.row('tribes', 'tribe', tribe), s.one((0, 1, 1)))
    for at in s.random.sample(s.objects[SCENERY], s.one((0, 4, 12))):  # sites
        building = s.one(s.objects[BUILDING])
        become(s, at, PLAN, 0, tribe=s.below(4))
        model = s.one((1, 2, 3, 4, 7, 13))
        put_fields(s, 'building_plan', at, building_model=model, worker_count=limit(s, model, 'builders_wanted'),
                   building=s.one((0, 1999, s.ident(building), s.ident(building))))
        move(s, at, s.any_cell())
    for at in s.objects[BUILDING]:
        if not s.chance(3):
            put_fields(s, 'building', at, state=s.one((1, 1, 2, 2, 2, 3)), inside=limit(s, s.get('building', 'model', at), 'slots'))
    for _ in range(25):
        s.set('game_state', 'game_flags', STATE, s.one((0, 0, 0, 4, 0x10, 0x14, 0x14, 0x14, 0x20)))
        put_global(s, 'load_level_flags', s.one((0, 0, 0, 0x4000000)))
        person = s.one(people)
        put_fields(s, 'person', person, model=s.one((1, 2, 2, 2, 2, 3, 4, 5, 6, 7)), idle_turns=s.one((0, 255, 256, 256, 300, 300, 900)),
                   state=s.one(idle_states) if not s.chance(8) else s.below(46), tribe=s.below(4),
                   vehicle=0 if not s.chance(10) else 1)
        s.set('person', 'flags4', person, s.get('person', 'flags4', person) & ~0x40000 | s.one((0, 0, 0x40000)))
        near = s.one(s.objects[BUILDING] if not s.chance(3) else s.objects[SCENERY])
        if not s.chance(4):
            s.set('person', 'tribe', person, s.get('object', 'tribe', near))
        move(s, person, s.near(s.cell(near), s.one((2, 20, 40, 100))))
        s.call('find_idle_work', person)


def orders(s):
    """Orders whose target is gone, and buildings that are to be taken apart while people have orders for them."""
    begin(s)
    people = s.objects[PERSON]
    things = people + s.objects[BUILDING] + s.objects[SCENERY]
    free = iter(ORDERS)  # each only once, or the count of them would be wrong
    for _ in range(6):
        building = s.one(s.objects[BUILDING])
        for number in islice(free, s.one((1, 4, 12))):
            person, target = s.one(people), building if s.chance(3) else s.one(things)
            command = s.one((3, 6, 6, 7, 7, 8, 10, 10, 11, 11, 19, 22, 25, 25, 26, 27, 27, 28))
            order(s, number, command, 0, person)
            at = s.row('orders', 'order', number)
            place = s.cell(target) if not s.chance(4) else s.any_cell()
            put_fields(s, 'order', at, flags=s.one((0, 0, 0, 1, 0x20)), a=s.ident(target), b=place & 0xFEFE,
                       references=s.one((1, 1, 2, 3)))
            if command in (11, 25):
                put_fields(s, 'order', at, a=place & 0xFEFE)
                if s.chance(2):  # a guard post there
                    post = s.one(s.objects[SCENERY])
                    become(s, post, HELPER, 16, 16, tribe=s.below(4))
                    move(s, post, place)
            put_fields(s, 'person', person, state=s.one((10, 10, 10, 19)), immediate_order=s.one((0, 0, number)))
        for at in s.random.sample(things, 5):
            s.set('object', 'flags2', at, s.get('object', 'flags2', at) | s.one((0, 0, 1)))
        for tribe in range(4):
            row = s.row('tribes', 'tribe', tribe)
            total = s.below(4)
            s.set('tribe', 'staged_total', row, total)
            for i in range(total):
                put_fields(s, 'order', row + offset('tribe', 'staged_orders') + 10 * i, command=s.one((3, 7, 8, 26, 27, 28)),
                           flags=s.one((0, 0, 1)), a=s.ident(s.one(things)) if not s.chance(5) else 0)
        within = s.random.sample(people, s.below(4))
        put_fields(s, 'building', building, inside=len(within), state=2, smoke=s.one((0, 0, s.ident(s.one(things)))))
        for i in range(6):
            s.set('building', 'occupants', building, s.ident(within[i]) if i < len(within) else 0, i)
        s.call('set_dismantling', building, s.below(2))
        s.call('cancel_invalid_orders')
    ends_of_orders(s, things)


def ends_of_orders(s, things):
    """People lose an order: for wood, to guard the Shaman, or to attack somebody who counts them."""
    for person in s.random.sample(s.objects[PERSON], 8):
        tribe = s.below(4)
        row, shaman, target = s.row('tribes', 'tribe', tribe), s.one(s.objects[PERSON]), s.one(things)
        put_fields(s, 'person', person, tribe=tribe, state=s.one((10, 10, 33, 19)), substate=s.one((1, 1, 1, 0, 2)),
                   order_cursor=s.below(8), order_state=s.one((3, 7)), work_target=s.one((0, s.ident(target), s.ident(target))),
                   assignment=s.one((0, 0x20, 0x8000, 0x120)), immediate_order=s.one((0, 0, 1)))
        put_fields(s, 'object', target, reaction_timer=s.below(3))
        s.set('object', 'flags4', target, s.get('object', 'flags4', target) | s.one((0, 0x100000)))
        s.set('object', 'flags2', target, s.get('object', 'flags2', target) & ~1 | s.chance(4))
        put_fields(s, 'person', shaman, model=7, speed=s.one((0, 40, 40)))
        s.set('object', 'flags3', shaman, s.one((0, 0, 0x80000)))
        s.set('object', 'flags2', shaman, s.get('object', 'flags2', shaman) & ~1)
        s.o.set_u32(row + offset('tribe', 'shaman'), s.one((0, shaman, shaman)))
        put_fields(s, 'tribe', row, shaman_guard_count=s.one((0, 1, 1, 2, 5)), shaman_guards_changed=0)
        for i in range(8):
            s.set('person', 'orders', person, s.one((0, 1 + i, 1 + i)), i)
            owned = s.one((0, 0, s.ident(s.one(s.objects[SCENERY]))))
            put_fields(s, 'order', s.row('orders', 'order', 1 + i), command=s.one((7, 7, 30, 30, 19, 21, 3)), flags=s.one((0, 0, 1)),
                       references=s.one((1, 1, 2)), object=owned)
        for place in (s.get('person', 'order_cursor', person), -1, s.below(8)):
            s.call('remove_person_order', person, place)


def targets(s):
    """Many people of all tribes close together, with fights, buildings and plans, and some who choose whom to attack."""
    begin(s)
    people = s.objects[PERSON]
    scratch, fights = s.scratch, []
    for _ in range(8):
        # With a wild person in a fight the original damages its own memory, see engine/README.md
        for fight in fights:
            for i in range(6):
                s.set('fight', 'members', fight, 0, i)
        s.set('game_state', 'game_flags', STATE, s.one((0, 0, 0, 2)))
        for tribe in range(4):
            s.set('game_state', 'alliances', STATE, s.one((1 << tribe, 1 << tribe, 1 << tribe | 1 << s.below(4))), tribe)
            s.set('tribe', 'player_type', s.row('tribes', 'tribe', tribe), s.one((1, 2)))
        middle = s.cell(s.one(s.objects[BUILDING] if s.chance(2) else people))
        around = s.random.sample(people, min(len(people), s.one((3, 12, 40, 90))))
        for at in around:
            move(s, at, s.near(middle, s.one((1, 3, 6))))
            put_fields(s, 'person', at, model=s.one((1, 2, 2, 3, 3, 4, 5, 6, 6, 7, 8)), tribe=s.one((0, 0, 1, 1, 2, 3, 255)),
                       life=s.one((0, 50, 50, 50, 50)), fight=0, vehicle=0 if not s.chance(8) else 1, state=s.one((10, 10, 19, 25, 29, 23)),
                       disguise=s.one((0, 0, 0x40, 0x80, 0x41)))
            s.set('object', 'flags2', at, 0x20000 | s.one((0, 0, 0, 0, 0, 0x800000, 0x10000)))
            s.set('object', 'flags4', at, 0x20000000 | s.one((0, 0, 0, 0x100000, 0x200000, 0x300000, 0x1000, 0x400, 0x2000000)))
            put_fields(s, 'object', at, reaction_timer=s.below(8), reaction_duration=s.below(3))
        for fight in s.random.sample(s.objects[SCENERY], s.one((0, 2, 5))):
            one, other = s.random.sample(range(4), 2)
            fights.append(fight)
            become(s, fight, HELPER, s.one((8, 8, 8, 9)), 1, tribe=255, reaction_timer=s.below(8))
            move(s, fight, s.near(middle, 3))
            s.set('object', 'flags4', fight, 0x20000000 | s.one((0, 0, 0x100000, 0x200000)))
            put_fields(s, 'fight', fight, tribe_a=one, tribe_b=other, winner=255, centre=s.one((0, s.ident(s.one(around)))))
            members = [p for p in around if s.get('person', 'tribe', p) in (one, other)][:s.one((1, 3, 6))]
            for i, member in enumerate(members):
                s.set('fight', 'members', fight, s.ident(member), i)
                s.set('person', 'fight', member, s.ident(fight))
        for who in s.random.sample(around, min(len(around), 6)):
            put_fields(s, 'person', who, model=s.one((2, 3, 5, 6, 6, 6, 7, 8)), life=50, tribe=s.below(4))
            extent = s.one((2, 6, 12, 20))
            order = struct.pack('<BBhHHBB', s.one((19, 19, 21, 21)), s.one((0, 2, 0x10, 0x12, 0x30)), 1, 0,
                                s.near(middle, 2) & 0xFEFE, extent, s.one((extent, 2, 8)))
            s.o.write(scratch, order)
            if s.get('person', 'model', who) in (6, 8):
                s.call('select_firewarrior_target', who, scratch, scratch + 16, s.below(2))
            else:
                s.call('select_combat_target', who, scratch, scratch + 16)


TOPICS = dict(objects=objects, triggers=triggers, guards=guards, resting=resting, idle=idle, orders=orders, targets=targets)
