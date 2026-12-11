"""Execute Tornado pickup, timber scenery visits, release and landing on the supplied PE.

Usage: python scripts/check-native-tornado-timber.py EXE --trace FRESH.json
Supplies flat terrain, a carrier with cargo, controller heading, visit order, and
explicit parent-loss/harvest controls. Sound playback and footprint-display leaves are intercepted.
"""
import argparse
import ctypes
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE, UcError
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EDX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu, configure_native_constants

options = argparse.ArgumentParser(description=__doc__)
options.add_argument('exe', type=Path)
options.add_argument('--trace', type=Path)
args = options.parse_args()
if sys.platform == 'darwin':
    # Unicorn can abort the process when the host hides its cache-line size.
    cache_line = ctypes.c_size_t()
    length = ctypes.c_size_t(ctypes.sizeof(cache_line))
    libc = ctypes.CDLL(None, use_errno=True)
    status = libc.sysctlbyname(
        b'hw.cachelinesize', ctypes.byref(cache_line), ctypes.byref(length), None, 0
    )
    if status or not cache_line.value:
        raise SystemExit('Native probe blocked: macOS did not report a cache-line size')
cpu, identity = native_cpu(args.exe)
configure_native_constants(cpu, args.exe)
cpu.mem_map(0x2000000, 0x80000)
PERSON, POINT, OBJECTS, STACK, STOP = 0x2000000, 0x2001000, 0x2010000, 0x207d000, 0x207e000
LAND, POOL, ACTIVE, RNG = 0x8a03e4, 0x890390, 0x890324, 0x89d178


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(entry, *values):
    write(STACK, 'I' * (1 + len(values)), STOP, *values)
    cpu.reg_write(UC_X86_REG_ESP, STACK)
    try:
        cpu.emu_start(entry, STOP, count=500000)
    except UcError as error:
        raise RuntimeError(f'{entry:08x} stopped at {cpu.reg_read(UC_X86_REG_EIP):08x}') from error
    assert cpu.reg_read(UC_X86_REG_EIP) == STOP, (hex(entry), hex(cpu.reg_read(UC_X86_REG_EIP)))
    return cpu.reg_read(UC_X86_REG_EAX)


def position(unit):
    return dict(zip(('x', 'y', 'h'), struct.unpack('<HHh', cpu.mem_read(unit + 0x3d, 6))))


def cell(p):
    return (p['y'] >> 9) * 128 + (p['x'] >> 9)


def snapshot(unit):
    offsets = {'slot': (0x24, 'H'), 'class': (0x2a, 'B'), 'model': (0x2b, 'B'), 'state': (0x2c, 'B'),
               'phase': (0x2d, 'B'), 'physics': (0x30, 'B'), 'flags2': (0xc, 'I'),
               'flags3': (0x14, 'I'), 'flags4': (0x10, 'I'), 'heading': (0x5d, 'H'),
               'angle': (0x26, 'H'), 'timer': (0x99, 'i'), 'backlink': (0x91, 'H'),
               'wood': (0x84, 'h'), 'motionTimer': (0x61, 'h'), 'life': (0x6e, 'h')}
    return {**position(unit), **{k: read(unit + off, fmt) for k, (off, fmt) in offsets.items()},
            'velocity': dict(zip(('x', 'y', 'z'), struct.unpack('<3h', cpu.mem_read(unit + 0x49, 6)))),
            'rng': read(RNG, 'I')}


def observe(c, address, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x48a050:
        sounds.append(read(sp + 8, 'B'))
        c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
        c.reg_write(UC_X86_REG_ESP, sp + 4)
    elif address == 0x50f6a6:
        scan.update(cell=(c.reg_read(UC_X86_REG_EDX) - LAND) // 16, startRng=read(RNG, 'I'))
    elif address == 0x50fc3d:
        scan['endRng'] = read(RNG, 'I')
    elif address == 0x4d58e8:
        dropped.append(c.reg_read(UC_X86_REG_EAX))
    elif address == 0x4a6cc0:
        initialized_logs.append(read(sp + 4, 'I'))
    elif address == 0x4ed8a0:
        allocations.append([read(sp + 4, 'B'), read(sp + 8, 'B')])
    elif address == 0x4e6d00:
        physics_visits.append(snapshot(read(sp + 4, 'I')))


for hook in (0x48a050, 0x50f6a6, 0x50fc3d, 0x4ed8a0, 0x4e6d00, 0x4d58e8, 0x4a6cc0):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=hook, end=hook)

inputs = {}
for path, addr, sha in (
    ('objects/objs0-2.dat', OBJECTS, 'e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d'),
    ('data/mwsearch.dat', 0x8929cd, '0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0'),
):
    blob = (args.exe.parent / path).read_bytes()
    inputs[path] = hashlib.sha256(blob).hexdigest()
    assert inputs[path] == sha
    cpu.mem_write(addr, blob)
write(0x895ec1, 'I', OBJECTS)
write(0x96aa74, 'I', 0x96aaba)
cpu.mem_write(0x96aaba, bytes([255]) * 8192)
cpu.mem_write(LAND, struct.pack('<Ih10x', 0, 100) * 16384)
sounds, allocations, physics_visits, scan = [], [], [], {}
dropped, initialized_logs = [], []
for entry in (0x4ed820, 0x4ed880, 0x4ee300):
    call(entry)


def drop(x):
    write(PERSON + 0x3d, 'HHh', x, 0x3100, 100)
    write(PERSON + 0x78, 'h', 100)
    call(0x4d58c0, PERSON, 0)
    unit = dropped[-1]
    assert unit and initialized_logs[-1:] == [unit], (dropped, initialized_logs, allocations)
    initial = snapshot(unit)
    assert (initial['class'], initial['model'], initial['state'], initial['physics']) == (5, 11, 4, 0), initial
    assert initial['phase'] == initial['backlink'] == initial['timer'] == 0
    assert initial['wood'] == 100
    return unit


log = drop(0xff00)
center_log = drop(0x100)
write(POINT, 'HHh', 0xff89, 0x3100, 100)
tornado = call(0x4ed8a0, 7, 20, 0, POINT)
parent_slot = read(tornado + 0x24, 'H')
assert allocations.count([7, 41]) == 16, (hex(tornado), allocations)
write(tornado + 0x5d, 'H', 512)
write(tornado + 0x76, 'h', 10)
write(RNG, 'I', 0x4a8220)
# Replay each scenario from identical PE data, pool, cell lists and controller.
data_start, data_end = 0x598000, 0xd0c000
checkpoint = bytes(cpu.mem_read(data_start, data_end - data_start))
results = []
for name in ('dry', 'water', 'occupied', 'retired-link', 'empty-class-link', 'lost-parent', 'harvest'):
    cpu.mem_write(data_start, checkpoint)
    sounds.clear()
    allocations.clear()
    physics_visits.clear()
    scan.clear()
    if name in ('occupied', 'retired-link', 'empty-class-link'):
        # Simulate the former owner via an otherwise unused pool record.
        other_slot = 32
        other = read(POOL + 4 * other_slot, 'I')
        assert read(other + 0x2a, 'B') == 0
        write(other + 0x2a, 'B', 0 if name == 'empty-class-link' else 7)
        write(other + 0xc, 'I', int(name == 'retired-link'))
        write(log + 0x91, 'H', other_slot)
        write(log + 0x2d, 'B', 4)
    before = snapshot(log)
    call(0x50f490, tornado)
    picked = snapshot(log)
    tail = tornado
    for _ in range(16):
        tail = read(POOL + 4 * read(tail + 0x74, 'H'), 'I')
        assert read(tail + 0x2b, 'B') == 41
    assert cell(position(tornado)) == cell(position(center_log)), (position(tornado), position(center_log), position(tail))
    assert scan['cell'] == cell(position(tail)) == cell(before) != cell(position(tornado)), (scan, position(tornado), position(tail), before)
    assert scan['startRng'] == scan['endRng'] and read(center_log + 0x91, 'H') == 0, (scan, snapshot(center_log))
    expect = dict(before, rng=picked['rng'])
    if name != 'occupied':
        expect.update(backlink=parent_slot, flags4=before['flags4'] | 0x400)
    assert picked == expect, (name, picked, expect)
    result = dict(name=name, before=before, picked=picked, scan=dict(scan),
                  tornado=position(tornado), tail=position(tail), visits=[])
    results.append(result)
    if name == 'occupied':
        continue
    for visit in range(80):
        if name == 'lost-parent' and visit == 1:
            write(tornado + 0xc, 'I', read(tornado + 0xc, 'I') | 1)
        if name == 'water' and visit == 1:
            # Convert terrain support without disturbing the allocated unit lists.
            terrain = bytearray(cpu.mem_read(LAND, 16 * 16384))
            terrain[4::16] = bytes(16384)
            terrain[12::16] = bytes([1]) * 16384
            cpu.mem_write(LAND, bytes(terrain))
            cpu.mem_write(0x96aaba, bytes(8192))
        old = snapshot(log)
        physics_visits.clear()
        allocations.clear()
        sounds.clear()
        call(0x4ed700, log)
        after = snapshot(log)
        sample = dict(after=after, physics=list(physics_visits), allocations=list(allocations), sounds=list(sounds))
        if after['class'] == 5:
            sample['cellWood'] = call(0x4a77d0, log + 0x3d)
            assert sample['cellWood'] >= after['wood']
        result['visits'].append(sample)
        assert after['timer'] == old['timer'] + 1
        if old['backlink'] and after['backlink']:
            assert after['phase'] == old['phase'] + 1 and after['flags2'] & 0x4000
            assert len(physics_visits) == 1
            assert position(log) == {k: physics_visits[0][k] for k in ('x', 'y', 'h')}
        if old['backlink'] and not after['backlink']:
            released = physics_visits[0]
            assert released['backlink'] == 0 and released['velocity']['y'] == 230
            assert released['flags2'] & 0x86000 == 0x82000
            assert position(log) != {k: released[k] for k in ('x', 'y', 'h')}
            assert old['phase'] == 19 or name == 'lost-parent'
        if name == 'harvest' and visit == 2:
            # Reached-pass transfer, with a supplied recipient; the original
            # capacity, depletion and unlinking own the resulting object state.
            write(PERSON + 0x2a, 'BB', 1, 2)
            write(PERSON + 0x78, 'h', 0)
            call(0x4a7860, log, PERSON, 100)
            result['harvest'] = dict(cargo=read(PERSON + 0x78, 'h'), log=snapshot(log))
            assert result['harvest']['cargo'] == 100 and read(log + 0x2a, 'B') == 0, (name, result)
            break
        if not after['flags4'] & 0x400:
            assert after['backlink'] == after['phase'] == 0, (name, old, sample)
            assert after['state'] == (2 if name == 'water' else 4), (name, sample)
            assert [7, 3] in allocations, (name, allocations)
            if name == 'water':
                water_landing_checkpoint = bytes(cpu.mem_read(data_start, data_end - data_start))
                call(0x4ed700, log)
                result['nextWaterVisit'] = snapshot(log)
                assert read(log + 0x2a, 'B') == 0, (name, result)
            break
    else:
        raise AssertionError(f'{name} failed to settle within 80 visits')
# Recreate an already occupied Hut and linked repair plan with original bank-2
# shapes. Registration, log creation, source-work debit and cell insertion run
# natively. Construction history and resident placement precede this fixture.
shapes = (args.exe.parent / 'objects/shapes.dat').read_bytes()
inputs['objects/shapes.dat'] = hashlib.sha256(shapes).hexdigest()
assert inputs['objects/shapes.dat'] == 'ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849'
shape_base = 0x2020000
cpu.mem_write(shape_base, shapes)
for n in range(64):
    addr = shape_base + n * 48 + 44
    write(addr, 'I', shape_base + 3072 + read(addr, 'I'))


def skip_footprint_display(c, address, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    c.reg_write(UC_X86_REG_EAX, 0)
    c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


def fixture_unit(kind, model):
    # Native loader's existing skip-init flag gives a real pool record and ID.
    # Supply the previously established resident/building/plan state below.
    write(0x89ce37, 'B', 1)
    unit = call(0x4ed8a0, kind, model, 1, POINT)
    assert unit and read(unit + 0x2a, 'B') == kind
    return unit


def next_rng(state):
    value = (state * 0x24a1 + 0x24df) & 0xffffffff
    return ((value >> 13) | (value << 19)) & 0xffffffff


def placement_step(c, address, size, phase):
    sp = c.reg_read(UC_X86_REG_ESP)
    if phase == 'return':
        unit = c.reg_read(UC_X86_REG_EAX)
    elif phase == 'search':
        unit = read(sp + 4, 'I') - 0x3d
    elif phase == 'entrance':
        unit = read(sp + 4, 'I') - 0x3d
    else:
        unit = initialized_logs[-1]
    placement[phase] = {**position(unit), 'rng': read(RNG, 'I')}


building_results = []
display_hooks = [cpu.hook_add(UC_HOOK_CODE, skip_footprint_display, begin=a, end=a)
                 for a in (0x450d50, 0x4bdd40)]
place_hooks = [cpu.hook_add(UC_HOOK_CODE, placement_step, user_data=label, begin=address, end=address)
               for address, label in [(0x4a8660, 'search'), (0x4a8ce0, 'entrance'),
                                      (0x4a6d00, 'jitter'), (0x498100, 'return')]]
for angle in (0, 512, 1024, 1536):
    cpu.mem_write(data_start, checkpoint)
    write(0x59df3c, 'I', shape_base)
    anchor = 0x6000
    write(POINT, 'HHh', anchor + 256, anchor + 256, 100)
    hut, plan, resident = [fixture_unit(kind, model) for kind, model in ((2, 1), (9, 1), (1, 2))]
    write(hut + 0x33, 'H', 107)
    write(hut + 0x26, 'H', angle)
    write(hut + 0x7a, 'HH', anchor, anchor)
    write(hut + 0x2c, 'B', 1)
    write(hut + 0x78, 'B', 3)
    write(hut + 0x86, 'H', read(resident + 0x24, 'H'))
    write(hut + 0x82, 'H', read(plan + 0x24, 'H'))
    write(plan + 0x92, 'H', read(hut + 0x24, 'H'))
    write(plan + 0x96, 'h', 300)
    call(0x4ee470, hut, hut + 0x3d)
    call(0x403a00, hut, 1)
    source_cell = cell(position(hut))
    assert read(LAND + 16 * source_cell, 'I') & 0x200
    assert (read(LAND + 16 * source_cell + 8, 'H') & 1023) == read(hut + 0x24, 'H')
    call(0x4044b0, hut, POINT)
    outside = list(struct.unpack('<HH', cpu.mem_read(POINT, 4)))
    seed = 0x4980a0
    write(RNG, 'I', seed)
    placement = {}
    initialized_logs.clear()
    call(0x4980a0, hut, 1)
    assert len(initialized_logs) == 1 and read(plan + 0x96, 'h') == 200
    created = snapshot(initialized_logs[0])
    source, centered, adjusted = (placement[k] for k in ('search', 'entrance', 'jitter'))
    assert cell(centered) != cell(source) and centered['rng'] == adjusted['rng'] == seed, placement
    assert cell(centered) == cell(adjusted) and source['x'] == position(hut)['x']
    assert read(LAND + cell(centered) * 16, 'I') & 0x606 == 0
    r1, r2 = next_rng(seed), next_rng(next_rng(seed))
    for k, r in [('x', r1), ('y', r2)]:
        assert created[k] == placement['return'][k] == (adjusted[k] + 32 - (r & 63)) & 65535
    assert created['rng'] == r2 and created['wood'] == 100
    building_results.append(dict(angle=angle, anchor=anchor, outside=outside,
                                 placement=placement, created=created))
assert any(c['placement']['jitter']['y'] != c['placement']['entrance']['y'] or
           c['placement']['jitter']['x'] != c['placement']['entrance']['x'] for c in building_results)
for handle in display_hooks + place_hooks:
    cpu.hook_del(handle)


def reach_cell(effect, target):
    # Supply contact in the chosen phase. All 16 particles move normally, and
    # the original scan must reach the target's actual linked landscape cell.
    write(POINT, 'HHh', (target['x'] & 0xfe00) + 256, (target['y'] & 0xfe00) + 256, 100)
    if effect is None:
        effect = call(0x4ed8a0, 7, 20, 1, POINT)
    else:
        call(0x4ee580, effect, POINT)
    write(effect + 0x5f, 'h', 0)
    write(effect + 0x76, 'h', 10)
    write(RNG, 'I', 0x4a8220)
    call(0x50f490, effect)
    assert scan['cell'] == cell(target), (target, scan)
    return effect


recaptures = []
for timing in ['during-carry', 'descending', 'landed']:
    cpu.mem_write(data_start, checkpoint)
    call(0x50f490, tornado)
    assert read(log + 0x91, 'H') == parent_slot
    for _ in range(80):
        call(0x4ed700, log)
        before = snapshot(log)
        if ((timing == 'during-carry' and before['phase'] == 6) or
            (timing == 'descending' and not before['backlink'] and before['flags4'] & 0x400 and
             before['velocity']['y'] < 0) or
            (timing == 'landed' and not before['backlink'] and not before['flags4'] & 0x400)):
            break
    else:
        raise AssertionError(timing)
    second = reach_cell(None, before)
    second_slot = read(second + 0x24, 'H')
    assert second_slot != parent_slot
    captured = snapshot(log)
    assert captured['phase'] == before['phase'] and captured['velocity'] == before['velocity']
    assert captured['backlink'] == (parent_slot if timing == 'during-carry' else second_slot)
    visits = []
    for _ in range(40):
        call(0x4ed700, log)
        v = snapshot(log)
        visits.append(v)
        if timing == 'descending':
            if not v['flags4'] & 0x400:
                assert v['phase'] == 0 and v['backlink'] == second_slot
                reach_cell(tornado, v)
                assert read(log + 0x91, 'H') == second_slot and not read(log + 0x10, 'I') & 0x400
                call(0x4ed700, log)
                assert position(log) == {k: v[k] for k in ('x', 'y', 'h')}
                break
            assert v['phase'] == 20 and v['backlink'] == second_slot and not v['flags2'] & 0x4000
        elif timing == 'landed':
            assert visits[0]['phase'] == 1 and visits[0]['flags2'] & 0x4000
            if not v['backlink']:
                assert v['phase'] == 20 and v['heading'] == (captured['heading'] + 147) & 2047
                break
        else:
            assert v['backlink'] == parent_slot and v['phase'] == 7
            break
    else:
        raise AssertionError((timing, visits))
    recaptures.append(dict(timing=timing, first=parent_slot, second=second_slot, before=before,
                           captured=captured, visits=visits, final=snapshot(log)))

def scenery_sample():
    return dict(snapshot(log), object=read(log + 0x33, 'H'),
                renderFlags=read(log + 0x35, 'H'), draw=read(log + 0x3a, 'B'),
                speed=read(log + 0x5f, 'h'), countdown=read(log + 0x7c, 'h'),
                counter=read(log + 0x2e, 'B'), terrainSupport=call(0x44f980, log + 0x3d) & 255)


raised_support = []
for timing in ('no-second-controller', 'state7', 'settled-state1'):
    cpu.mem_write(data_start, water_landing_checkpoint)
    before = scenery_sample()
    assert before['class'] == 5 and before['state'] == 2 and not before['terrainSupport'], before
    # Change only the input landscape and the normal walk map between processor visits.
    # Preserve the unit chains and the original motion/impulse fields in their entirety.
    terrain = bytearray(cpu.mem_read(LAND, 16 * 16384))
    terrain[4::16] = bytes([100]) * 16384
    terrain[5::16] = bytes(16384)
    terrain[12::16] = bytes(16384)
    cpu.mem_write(LAND, bytes(terrain))
    cpu.mem_write(0x96aaba, bytes([255]) * 8192)
    raised = scenery_sample()
    assert raised['terrainSupport'] and raised['state'] == 2 and raised['h'] == 0, raised
    case = dict(timing=timing, before=before, raised=raised, visits=[])
    raised_support.append(case)
    saw_seven = False
    settled = False
    prev = raised
    for _ in range(384):
        if 'contact' not in case and ((timing == 'state7' and prev['state'] == 7) or
                                        (timing == 'settled-state1' and settled)):
            second = reach_cell(None, prev)
            second_slot = read(second + 0x24, 'H')
            contact = scenery_sample()
            assert contact['backlink'] == second_slot and contact['flags4'] & 0x400, (prev, contact)
            assert contact['state'] == prev['state'] and contact['phase'] == prev['phase'], contact
            case['contact'] = dict(secondSlot=second_slot, scan=dict(scan), object=contact,
                                   afterVisits=len(case['visits']))
        physics_visits.clear()
        call(0x4ed700, log)
        current = scenery_sample()
        case['visits'].append(current)
        assert current['timer'] == prev['timer'] + 1 and not physics_visits, (timing, prev, current)
        if current['class'] == 0:
            assert settled and prev['state'] == 1 and prev['countdown'] == 1, (timing, prev, current)
            break
        if prev['state'] == 2:
            assert current['state'] == 1 and current['h'] == 100 and not current['phase'], current
            assert not current['flags3'] & 0x200000, current
        if current['state'] == 7:
            saw_seven = True
            if prev['state'] == 7:
                assert current['object'] == 23 + (((current['x'] >> 6) + (current['y'] >> 6)) & 3), current
        if prev['state'] == 7 and current['state'] == 1:
            settled = True
            assert current['countdown'] == 128 and current['object'] == 23, current
        if 'contact' in case:
            assert current['backlink'] == case['contact']['secondSlot'] and not current['phase'], current
        prev = current
    else:
        raise AssertionError((timing, 'did not retire within 384 visits', prev))
    assert saw_seven and settled and ('contact' in case) == (timing != 'no-second-controller'), case



# Detached model 11, produced by the real loaded carrier. No Tornado visit,
# supplied motion flags or scenery state writes occur during these two controls.
fresh_support = []
for flooded in (False, True):
    cpu.mem_write(data_start, checkpoint)
    fresh = drop(0x4100)
    initial = snapshot(fresh)
    assert initial['flags2'] == 0x20000 and not initial['flags4'] & 0x400
    assert initial['backlink'] == 0 and initial['state'] == 4 and initial['h'] == 100
    tile = cell(initial)
    assert call(0x44f980, fresh + 0x3d) & 255
    assert call(0x4a77d0, fresh + 0x3d) == 100
    if flooded:
        # Supply the four final vertex heights and water-category nibble for
        # this tile. Landscape object IDs, flags and cell chains stay intact.
        for dx, dy in ((0,0), (1,0), (0,1), (1,1)):
            vertex = (((tile >> 7) + dy) & 127) * 128 + (((tile & 127) + dx) & 127)
            write(LAND + vertex * 16 + 4, 'h', 0)
        category = LAND + tile * 16 + 12
        write(category, 'B', (read(category, 'B') & 0xf0) | 1)
    support = call(0x44f980, fresh + 0x3d) & 255
    assert bool(support) == (not flooded)
    visits = []
    for _ in range(2):
        call(0x4ed700, fresh)
        visits.append(dict(unit=snapshot(fresh), cellWood=call(0x4a77d0, fresh + 0x3d)))
    first, last = (v['unit'] for v in visits)
    assert first['state'] == (2 if flooded else 4) and first['class'] == 5
    assert first['h'] == (0 if flooded else 100) and first['backlink'] == 0
    assert last['class'] == (0 if flooded else 5) and last['timer'] == 2, visits
    assert [v['cellWood'] for v in visits] == ([100, 0] if flooded else [100, 100]), visits
    fresh_support.append(dict(flooded=flooded, initial=initial, tile=tile, support=support, visits=visits))

print(json.dumps({r['name']: len(r['visits']) for r in results}))
if args.trace:
    with args.trace.open('x') as out:
        json.dump(dict(executableSha256=identity['sha256'], inputs=inputs, cases=results, buildingCases=building_results, recaptures=recaptures, raisedSupport=raised_support, freshSupport=fresh_support), out)
        out.write('\n')
