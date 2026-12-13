"""Check Mission 5's two linked rewards from a supplied Blue completion.

Run with the native research Python and a stock d3dpoptb.exe path.
See decomp/research/mission5-angel.md for fixture and interception limits.
"""
import ctypes
import hashlib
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

if not __debug__:
    raise SystemExit('Run without -O to enable native assertions')

exe = Path(sys.argv[1]).resolve()
inputs = {
    'data/vstart-0.ani': '64a8975f234aa67eafc4d4d9edd7cc4aeba9f5743d028d8203e0c67ca199a1aa',
    'data/vfra-0.ani': 'c91720da3c636fb74cb749c5f8747ae884c1d76dbeed4b845f5a199ef1a55258',
    'data/aniob0-0.dat': '28401a8c1036bbb6cfad18809303b9df87c38f1a958d8a65993942816bce0888',
    'levels/levl2005.dat': 'fce3c6555933d9e6d04490739a90f0cd188bc561a977c0c28e04aa265955f90b',
    'data/anibl0-0.dat': 'e243a4fc4f336d5f3879f0906c750acad8370fc2796c948054107b74162933b9',
    'objects/objs0-0.dat': 'aa0f296cac5515814702d41c8253844495376ba885ac21475dfffd105b486d4b',
    'objects/shapes.dat': 'ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849',
    'levels/constant.dat': 'e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24',
}
blobs = {f: (exe.parent / f).read_bytes() for f in inputs}
assert all(hashlib.sha256(blobs[f]).hexdigest() == sha for f, sha in inputs.items())
cpu, identity = native_cpu(exe)
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
configure_native_constants(cpu, exe)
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


TADDR = 0x89d188
observed = []
entries = [0x479840, 0x479890, 0x4ed8a0, 0x4ede10, 0x4ed700, 0x50a750, 0x4db980, 0x515180,
           0x4ef180, 0x4edcf0]
intercepts = {0x4a9030: 'contacts', 0x48a050: 'sound', 0x4eebc0: 'camera', 0x4a6e20: 'cleanup',
              0x4be230: 'terrain-texture', 0x4bdff0: 'globe-texture', 0x4bdd40: 'shadow-texture',
              0x4206d0: 'landscape-redraw', 0x422a60: 'walk-mask-update', 0x4951b0: 'route-invalidation'}
counts = {name: 0 for name in intercepts.values()}
sounds, allocations, copies, removals = [], [], [], []


def point(addr):
    return struct.unpack('<HHh', cpu.mem_read(addr, 6))


def instrument(c, addr, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if addr in intercepts:
        c.reg_write(UC_X86_REG_EAX, 0)
        counts[intercepts[addr]] += 1
        if addr == 0x48a050:
            sounds.append((read(sp, 'I'), read(sp + 4, 'I'), read(sp + 8, 'H')))
        c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
        c.reg_write(UC_X86_REG_ESP, sp + 4)
    else:
        observed.append(addr)
        if addr == 0x4ed8a0:
            cls, model, tribe, pos = struct.unpack('<4I', c.mem_read(sp + 4, 16))
            allocations.append((read(sp, 'I'), cls & 255, model & 255, tribe & 255, point(pos)))
        elif addr == 0x4ede10:
            copies.append((read(sp + 4, 'I'), read(sp + 8, 'I')))
        elif addr in (0x4ef180, 0x4edcf0):
            removals.append((addr, read(sp + 4, 'I')))


for address in [*entries, *intercepts]:
    cpu.hook_add(UC_HOOK_CODE, instrument, begin=address, end=address)
cpu.mem_write(OBJECTS, blobs['objects/objs0-0.dat'])
cpu.mem_write(SHAPES, blobs['objects/shapes.dat'])
write(0x895ec1, 'I', OBJECTS)
write(0x59df3c, 'I', SHAPES)
for i in range(64):
    a = SHAPES + i * 48 + 44
    write(a, 'I', SHAPES + 3072 + read(a, 'I'))
cpu.mem_write(0x5a9f20, blobs['data/anibl0-0.dat'])


for address in (0x4ed820, 0x4ed880, 0x4ee300):
    call(address)
data = blobs['levels/levl2005.dat']
terrain = bytearray(16 * 16384)
for i, h in enumerate(struct.unpack_from('<16384h', data)):
    struct.pack_into('<h', terrain, i * 16 + 4, h)
cpu.mem_write(LAND, bytes(terrain))
write(0x892443, 'I', 0x2022000)

# Stock animation lengths for the teleport presentation, as in check-native-animation.py.
frames = list(struct.iter_unpack('<HBBBBH', blobs['data/vfra-0.ani']))
frames_base = 0x2030000
cpu.mem_map(frames_base, 0x10000)
write(0x59df44, 'I', frames_base)
for i, (start, _) in enumerate(struct.iter_unpack('<HH', blobs['data/vstart-0.ani'])):
    frame, seen = start, set()
    while frame and frame not in seen:
        seen.add(frame)
        frame = frames[frame][-1]
    assert frame in (0, start)
    write(frames_base + i * 6 + 1, 'B', len(seen) & 255)
cpu.mem_write(0x5aa118, blobs['data/aniob0-0.dat'])


def record(slot):
    offset = 0x14043 + 55 * slot
    return data[offset:offset + 55]


def allocate(model, cls, tribe, x, z):
    write(POINT, 'HHH', x, z, call(0x44e940, x, z) & 0xffff)
    unit = call(0x4ed8a0, cls, model, tribe, POINT)
    assert unit, (model, cls, tribe)
    return unit


def place(slot):
    raw = record(slot)
    unit = allocate(*struct.unpack_from('<BBBHH', raw))
    cpu.mem_write(0x202f000, raw[:39])
    call(0x485b00, unit, 0x202f000)
    return unit


def resolve(unit, offset):
    index = read(unit + offset, 'H')
    target = read(POOL + 4 * index, 'I')
    assert index and target and read(target + 0x24, 'H') == index
    return target


LOCAL = (42752, 33536, 520)
REMOTE = (54528, 59648, 799)
RAISED = (*LOCAL[:2], 1120)
write(TADDR, 'I', 0)
stone, trigger = place(98), place(97)
call(0x4fb270, trigger)  # consume the pending +6e initialization before completion
call(0x4fbd20, trigger, stone, 0, 1)
assert read(stone + 0x97, 'B') == 5 and read(stone + 0x33, 'H') == 157
shaman = allocate(7, 1, 0, *LOCAL[:2])
assert read(0x89d1c8 + 0x89d, 'I') == shaman

# Resolve the two one-based DAT links into this fresh pool. Supply the winning
# tribe and completion flag. The handler itself must copy and dispatch both.
links = struct.unpack_from('<HH', record(97), 13)
assert links == (128, 129)
sources = [allocate(*struct.unpack_from('<BBBHH', record(link - 1))) for link in links]
write(trigger + 0x72, 'HH', *(read(u + 0x24, 'H') for u in sources))
write(trigger + 0xa0, 'B', 0)
write(trigger + 0x2e, 'B', 1)
write(trigger + 0x6d, 'B', read(trigger + 0x6d, 'B') | 3)
observed.clear()
allocations.clear()
call(0x4fb270, trigger)
assert [src for _, src in copies] == sources
(local, _), (remote, _) = copies
assert {0x479840, 0x50a750, 0x479890, 0x515180} <= set(observed)
assert allocations == [
    (0x4fbb5c, 7, 91, 0, LOCAL),
    (0x4799c4, 1, 8, 0, RAISED),
    (0x4fbb5c, 7, 88, 0, REMOTE),
    (0x5151c0, 7, 72, 0, REMOTE),
], allocations
assert removals == [(0x4ef180, unit) for unit in [*sources, trigger]]
assert resolve(local, 0x72) == stone
child = resolve(local, 0x74)
assert tuple(cpu.mem_read(child + 0x2a, 4)) == (1, 8, 28, 10)
assert read(child + 0x2f, 'B') == 0 and point(child + 0x3d) == LOCAL
assert read(child + 0x97, 'h') == 2500 and read(child + 0x7c, 'B') == 0
assert sounds == [(0x4d2612, child, 216)]
assert read(remote + 0x2c, 'B') == 73 and read(remote + 0x6c, 'h') == 1
assert point(shaman + 0x3d) == LOCAL

# Isolate one child visit, then step only the remote clone. No world scheduler.
observed.clear()
allocations.clear()
call(0x4ed700, child)
assert 0x4db980 in observed and allocations == [(0x4db9fa, 6, 8, 0, LOCAL)]
assert tuple(cpu.mem_read(resolve(child, 0x89) + 0x2a, 2)) == (6, 8)
assert read(child + 0x2d, 'B') == 11 and point(child + 0x3d) == RAISED
assert read(child + 0x97, 'h') == 2499
assert sounds == [(0x4d2612, child, 216), (0x4dba46, child, 219)]

allocations.clear()
for visit in range(2, 10):
    assert point(shaman + 0x3d) == LOCAL and len(removals) == 3
    write(TADDR, 'I', visit - 1)
    write(remote + 0x2e, 'B', (read(remote + 0x2e, 'B') + 1) & 255)
    call(0x4ed700, remote)
assert observed.count(0x515180) == 8
assert point(shaman + 0x3d) == REMOTE and removals[3:] == [(0x4edcf0, remote)]
assert [a[:4] for a in allocations] == [(0x5152e1, 7, 3, 0)] * 81
print('Mission 5 supplied completion passed: local Angel, cues 216/219, Shaman moved on remote visit 9')
print('Intercepts:', counts)
