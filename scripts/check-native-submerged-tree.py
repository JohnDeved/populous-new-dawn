"""Model-3 tree life under changed support. Run from the repository root.
python -B scripts/check-native-submerged-tree.py GAME/d3dpoptb.exe --trace NEW.json
"""
import argparse
import ctypes
import hashlib
import json
import struct
import sys
from pathlib import Path

if sys.platform == 'darwin':
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b'hw.cachelinesize', ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit('Native probe blocked: hw.cachelinesize unavailable to this Python process')

sys.path.insert(0, str(Path(__file__).resolve().parent))
from decomp import configure_native_constants, native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('exe', type=Path)
parser.add_argument('--trace', type=Path, required=True)
args = parser.parse_args()
args.exe = args.exe.resolve()
inputs = {
    'levels/levl2014.dat': 'bf8c5dc2f80dcb30dfc4de7764c6883ba007aa410ee674a95f452c3927e4bdcc',
    'levels/levl2014.hdr': 'eae951d3dc6e6d2ef664a767fa01395968cec5f322ff8de53554e9548bc1ea19',
    'objects/objs0-0.dat': 'aa0f296cac5515814702d41c8253844495376ba885ac21475dfffd105b486d4b',
    'objects/shapes.dat': 'ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849',
    'levels/constant.dat': 'e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24',
}
blobs = {f: (args.exe.parent / f).read_bytes() for f in inputs}
assert all(hashlib.sha256(blobs[f]).hexdigest() == sha for f, sha in inputs.items())
cpu, identity = native_cpu(args.exe)
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
configure_native_constants(cpu, args.exe)
cpu.mem_map(0x2000000, 0x30000)
OBJECTS, SHAPES, POINT, STACK, STOP = 0x2000000, 0x2010000, 0x2021000, 0x202d000, 0x202e000
LAND, POOL = 0x8a03e4, 0x890390


def read(a, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(a, struct.calcsize('<' + fmt)))[0]


def write(a, fmt, *values):
    cpu.mem_write(a, struct.pack('<' + fmt, *values))


def call(entry, *values):
    write(STACK, 'I' * (1 + len(values)), STOP, *values)
    cpu.reg_write(UC_X86_REG_ESP, STACK)
    try:
        cpu.emu_start(entry, STOP, count=2000000, timeout=3000000)
    except Exception as error:
        raise RuntimeError(f'{entry:08x} stopped at {cpu.reg_read(UC_X86_REG_EIP):08x}') from error
    assert cpu.reg_read(UC_X86_REG_EIP) == STOP, (hex(entry), hex(cpu.reg_read(UC_X86_REG_EIP)))
    return cpu.reg_read(UC_X86_REG_EAX)


observed = []
wet_sectors = []
entries = [0x4ed8a0, 0x4a5ef0, 0x4a67d0, 0x4a6210, 0x4a6480, 0x4a6f40, 0x4a80b0,
           0x4a6fd0, 0x4a6e20, 0x4edcf0, 0x44f980, 0x44e940, 0x503e60, 0x44f2f0,
           0x4ee470, 0x403c10, 0x450d50]
intercepts = {0x4be230: 'terrain-texture', 0x4bdff0: 'globe-texture', 0x4bdd40: 'shadow-texture',
              0x4206d0: 'landscape-redraw', 0x422a60: 'walk-mask-update', 0x4951b0: 'route-invalidation'}
counts = {name: 0 for name in intercepts.values()}


def instrument(c, addr, size, data):
    if addr in intercepts:
        counts[intercepts[addr]] += 1
        sp = c.reg_read(UC_X86_REG_ESP)
        c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
        c.reg_write(UC_X86_REG_ESP, sp + 4)
    else:
        observed.append(f'{addr:08x}')
        if addr == 0x503e60:
            wet_sectors.append(read(c.reg_read(UC_X86_REG_ESP) + 4, 'H') >> 8)


for address in [*entries, *intercepts]:
    cpu.hook_add(UC_HOOK_CODE, instrument, begin=address, end=address)
cpu.mem_write(OBJECTS, blobs['objects/objs0-0.dat'])
cpu.mem_write(SHAPES, blobs['objects/shapes.dat'])
write(0x895ec1, 'I', OBJECTS)
write(0x59df3c, 'I', SHAPES)
for i in range(64):
    a = SHAPES + i * 48 + 44
    write(a, 'I', SHAPES + 3072 + read(a, 'I'))
for address in (0x4ed820, 0x4ed880, 0x4ee300):
    call(address)
mission = blobs['levels/levl2014.dat']
record = mission[0x14043 + 44 * 55:0x14043 + 45 * 55]
model, unit_class, owner, x, y = struct.unpack_from('<BBBHH', record)
assert (unit_class, model, owner, x, y) == (5, 3, 255, 25344, 15104)
assert blobs['levels/levl2014.hdr'][97] == 0
tile = (y >> 9) * 128 + (x >> 9)
packed = (y & 0xfe00) | ((x >> 8) & 254)
source_heights = struct.unpack_from('<16384h', mission)
terrain = bytearray(16 * 16384)
for i, h in enumerate(source_heights):
    struct.pack_into('<h', terrain, i * 16 + 4, h)
cpu.mem_write(LAND, bytes(terrain))


def terrain_pass():
    call(0x44ddf0, packed, 4, 1)
    call(0x44df40)


def ground(level):
    # Supply the completed terrain edit in a 5x5 vertex patch. Recompute the
    # local original landscape categories and diagonals; preserve unit chains.
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            i = (((tile >> 7) + dy) & 127) * 128 + (((tile & 127) + dx) & 127)
            write(LAND + i * 16 + 4, 'h', level)
    terrain_pass()


terrain_pass()
write(POINT, 'HHh', x, y, call(0x44e940, x, y))
observed.clear()
unit = call(0x4ed8a0, unit_class, model, owner, POINT)
constructor = list(observed)
assert unit and all(a in constructor for a in ('004a67d0', '004a6210', '004a80b0'))
slot = read(unit + 0x24, 'H')


def snap():
    xyh = struct.unpack('<HHh', cpu.mem_read(unit + 0x3d, 6))
    head = read(LAND + tile * 16 + 6, 'H')
    selected = call(0x493f10, LAND + tile * 16, 255)
    return dict(selected=read(selected + 0x24, 'H') if selected else 0, x=xyh[0], y=xyh[1], h=xyh[2], slot=slot, unitClass=read(unit + 0x2a, 'B'),
                model=read(unit + 0x2b, 'B'), state=read(unit + 0x2c, 'B'),
                phase=read(unit + 0x2d, 'B'), counter=read(unit + 0x2e, 'B'),
                flags2=read(unit + 0xc, 'I'), flags3=read(unit + 0x14, 'I'), flags4=read(unit + 0x10, 'I'),
                drawFlags=read(unit + 0x35, 'H'), object=read(unit + 0x33, 'H'), draw=read(unit + 0x3a, 'B'),
                physics=read(unit + 0x30, 'B'), wood=read(unit + 0x84, 'h'), reserved=read(unit + 0x31, 'B'),
                tilt=read(unit + 0x6c, 'h'), roll=read(unit + 0x6e, 'h'), countdown=read(unit + 0x7c, 'h'),
                head=head, category=read(LAND + tile * 16 + 12, 'B') & 15,
                ground=call(0x44e940, x, y), support=call(0x44f980, unit + 0x3d) & 255,
                cellWood=call(0x4a77d0, unit + 0x3d))


initial = snap()
assert (initial['state'], initial['h'], initial['head'], initial['selected'], initial['wood'], initial['cellWood']) == (1, 23, slot, slot, 400, 400), initial
assert (initial['flags2'], initial['flags3'], initial['flags4'], initial['drawFlags'], initial['draw'], initial['object'], initial['physics']) == (0x20040, 4, 0x20000000, 0x3a2, 2, 15, 10), initial
assert initial['support'] and not initial['flags2'] & (0x100000 | 4) and not initial['flags4'] & 0x400, initial
data_start = 0x598000
checkpoint = bytes(cpu.mem_read(data_start, 0xd0c000 - data_start))
cases = []
for name in ('dry', 'dry-dirty', 'wet-no-dirty', 'wet-dirty', 'raised'):
    cpu.mem_write(data_start, checkpoint)
    if name.startswith('wet') or name == 'raised':
        ground(0)
    if name in ('dry-dirty', 'wet-dirty', 'raised'):
        call(0x44f2f0, 1, packed, 0, 255)
    before = snap()
    expected_dirty = name in ('dry-dirty', 'wet-dirty', 'raised')
    assert bool(before['flags2'] & 4) == expected_dirty, (name, before)
    visits = []
    limit = 33 if name == 'wet-dirty' else 6 if name == 'raised' else 2
    for i in range(limit):
        if name == 'raised' and i == 4:
            ground(96)
            call(0x44f2f0, 1, packed, 0, 255)
        observed.clear()
        wet_sectors.clear()
        call(0x4ed700, unit)
        order = list(observed)
        after = snap()
        visits.append(dict(unit=after, calls=order, wetSector=wet_sectors[0] if wet_sectors else None))
        assert after['selected'] == after['head'] == (slot if after['unitClass'] == 5 else 0), (name, i, after)
        assert after['flags4'] == initial['flags4'] and after['phase'] == 0, (name, i, after)
        if name in ('dry', 'dry-dirty', 'wet-no-dirty'):
            assert after['h'] == 23 and after['flags2'] == 0x20040 and after['flags3'] == 4 and after['drawFlags'] == 0x3a2, (name, after)
            assert after['state'] == 1 and after['unitClass'] == 5 and after['cellWood'] == 400, (name, after)
        elif name == 'raised' and i >= 4:
            assert after['flags2'] == (0x20044 if i == 4 else 0x20040) and after['drawFlags'] == 0x3a2, after
            assert after['tilt'] == visits[3]['unit']['tilt'] and after['roll'] == visits[3]['unit']['roll'], after
            assert after['state'] == 1 and after['h'] == 96 and not after['flags3'] & 0x200000, (name, after)
        else:
            assert after['flags2'] == (0x20040 if i < 32 else 0x41) and after['flags3'] == 0x200004 and after['drawFlags'] == 0x382, (name, after)
            assert ('004a6e20' in order) == (i == 32), (name, i, order)
            assert after['state'] == 2 and after['h'] == -16 * i, (name, i, after)
            assert bool(after['unitClass']) == (i < 32) and after['cellWood'] == (400 if i < 32 else 0), (name, i, after)
    cases.append(dict(name=name, before=before, visits=visits))
r = dict(executableSha256=identity['sha256'], inputs=inputs, authoredSlot=44,
         authoredRecord=record.hex(), originalPoolSlot=slot, tile=tile, packedCell=packed,
         constructor=constructor, initial=initial, intercepts=counts, cases=cases)
with args.trace.open('x') as out:
    json.dump(r, out)
    out.write('\n')
print(json.dumps({c['name']: len(c['visits']) for c in cases}))
