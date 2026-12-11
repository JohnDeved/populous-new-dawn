"""Execute Tornado pickup, timber scenery visits, release and landing on the supplied PE.

Usage: python scripts/check-native-tornado-timber.py EXE --trace FRESH.json
Supplies flat terrain, a carrier with cargo, controller heading, visit order, and
explicit parent-loss/harvest controls. Only sound playback is intercepted.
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
                call(0x4ed700, log)
                result['nextWaterVisit'] = snapshot(log)
                assert read(log + 0x2a, 'B') == 0, (name, result)
            break
    else:
        raise AssertionError(f'{name} failed to settle within 80 visits')
print(json.dumps({r['name']: len(r['visits']) for r in results}))
if args.trace:
    with args.trace.open('x') as out:
        json.dump(dict(executableSha256=identity['sha256'], inputs=inputs, cases=results), out)
        out.write('\n')
