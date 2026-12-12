"""Verify startup model 9 contact with earlier trees on Missions 9 and 18.
Run python -B scripts/check-native-startup-tree-ignition.py GAME/d3dpoptb.exe.
Supplies authored records, terrain and ordinary pool setup, omits unrelated objects.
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

exe = Path(sys.argv[1]).resolve()
inputs = {
    'levels/levl2009.dat': 'ce84c652e4ed135e8d789c19aa2f6d57170642ff2b59dc57251485ae5da16d19',
    'levels/levl2009.hdr': '3e4783dcbfd2216a7bf93cf2f827f3212e992455f11e75b4e56f9488eb4927b3',
    'levels/levl2018.dat': 'e595708398cc656f422db6041129fb8732e4887dd7681891d3656dc569bd7e04',
    'levels/levl2018.hdr': '6ede1c60604d8f0e4f8c959ece873506e8a5882b93c93df12a000061483232c4',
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


observed = []
fires = []
allocations = []
entries = [0x4a9030, 0x4a7bd0, 0x4ed8a0, 0x4a5ef0, 0x4a67d0, 0x4a6210,
           0x4a6480, 0x4ee470, 0x4a6b20, 0x4a8c60, 0x4a7170, 0x4f0f60]
intercepts = {0x48a050: 'sound', 0x4eebc0: 'camera', 0x4a6e20: 'cleanup',
              0x4be230: 'terrain-texture', 0x4bdff0: 'globe-texture', 0x4bdd40: 'shadow-texture',
              0x4206d0: 'landscape-redraw', 0x422a60: 'walk-mask-update', 0x4951b0: 'route-invalidation'}
counts = {name: 0 for name in intercepts.values()}


def instrument(c, addr, size, data):
    if addr == 0x4a8c60:
        fires.append(read(c.reg_read(UC_X86_REG_ESP) + 4, 'I'))
    if addr == 0x4ed8a0:
        sp = c.reg_read(UC_X86_REG_ESP)
        allocations.append((read(sp + 4, 'B'), read(sp + 8, 'B')))
    if addr in intercepts:
        c.reg_write(UC_X86_REG_EAX, 0)
        counts[intercepts[addr]] += 1
        sp = c.reg_read(UC_X86_REG_ESP)
        c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
        c.reg_write(UC_X86_REG_ESP, sp + 4)
    else:
        observed.append(addr)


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


# Pool setup alone leaves an earlier allocated list linked. Restore the
# original writable image and scratch memory before each independent case.
data_start = 0x598000
checkpoint = bytes(cpu.mem_read(data_start, 0xd0c000 - data_start))
scratch = bytes(cpu.mem_read(OBJECTS, 0x30000))


def setup(n):
    cpu.mem_write(data_start, checkpoint)
    cpu.mem_write(OBJECTS, scratch)
    assert read(0x890324, 'I') == 0
    for address in (0x4ed820, 0x4ed880, 0x4ee300):
        call(address)
    assert blobs[f'levels/levl20{n:02}.hdr'][97] == 0
    data = blobs[f'levels/levl20{n:02}.dat']
    terrain = bytearray(16 * 16384)
    for i, h in enumerate(struct.unpack_from('<16384h', data)):
        struct.pack_into('<h', terrain, i * 16 + 4, h)
    cpu.mem_write(LAND, bytes(terrain))
    return data


def create(data, slot):
    model, cls, owner, x, y = struct.unpack_from('<BBBHH', data, 0x14043 + slot * 55)
    assert cls == 5 and owner == 255
    write(POINT, 'HHh', x, y, call(0x44e940, x, y))
    observed.clear()
    unit = call(0x4ed8a0, cls, model, owner, POINT)
    assert unit and all(a in observed for a in (0x4a5ef0, 0x4a67d0, 0x4ee470, 0x4a6210))
    assert (0x4a9030 in observed) == (model == 9)
    return unit


def check(trees, turn):
    for tree in trees:
        assert read(tree + 0x2c, 'B') == 5
        assert read(tree + 0x2d, 'B') == int(turn > 0)
        assert read(tree + 0x90, 'B') & 4
        visits = max(0, turn - 1)
        assert read(tree + 0x7c, 'h') == 76 - visits
        assert read(tree + 0x84, 'h') == 400 - 4 * visits


def primary_visits(mission, slots, seed):
    # Fresh primary list. Each new fire is inserted ahead of the saved
    # cursor, so its first processing visit must be on the next pass.
    fires.clear()
    data = setup(mission)
    trees = [create(data, i) for i in slots]
    create(data, seed)
    write(0x892443, 'I', 0x2022000)
    tiles = blobs['data/anibl0-0.dat'][20:40]
    assert tiles[17] == 9 and list(tiles[4:13]) == [92, 93, 94, 95, 100, 101, 102, 103, 108]
    for turn in range(1, 34):
        observed.clear()
        before = [(read(f + 0x39, 'B'), read(f + 0x2e, 'B')) for f in fires]
        camera = counts['camera']
        cpu.reg_write(UC_X86_REG_ESP, STACK)
        cpu.emu_start(0x4ec898, 0x4ec8cb, timeout=3000000, count=2000000)
        assert cpu.reg_read(UC_X86_REG_EIP) == 0x4ec8cb
        check(trees, turn)
        assert len(fires) == len(trees)
        assert observed.count(0x4a7170) == observed.count(0x4f0f60) == len(before)
        assert counts['camera'] - camera == sum((counter + 1) % 8 == 0 for _, counter in before)
        for fire, (frame, counter) in zip(fires, before):
            assert read(fire + 0x39, 'B') == (frame + 1) % 9
            assert read(fire + 0x2e, 'B') == (counter + 1) % 256
    print(f'PASS: M{mission} primary list, {len(trees)} fires, 32 increments per fire after creation')


for mission, slots, seed in [(9, [158, 164], 173), (18, [290], 477)]:
    fires.clear()
    data = setup(mission)
    trees = [create(data, i) for i in slots]
    assert all(read(t + 0x2c, 'B') == 1 for t in trees)
    body = create(data, seed)
    assert read(body + 0x2b, 'B') == 9
    assert observed.index(0x4ee470) < observed.index(0x4a9030)
    check(trees, 0)

    # Supply the pending creation stack. Run each tree through the scenery
    # dispatcher, including actual descriptor push, allocation and lifetime.
    # No other person, scenery, fire or effect updates run here.
    write(0x892443, 'I', 0x2022000)
    for turn in range(1, 33):
        observed.clear()
        for tree in trees:
            call(0x4a6480, tree)
        check(trees, turn)
        assert observed.count(0x4a7bd0) == len(trees)
        for address in (0x4a6b20, 0x4a8c60):
            assert observed.count(address) == (len(trees) if turn == 1 else 0)

    # Take each resulting fire through 76 independent visits. The actual
    # allocator creates the ember and smoke. Do not schedule those children.
    # Start with the no-fire M18 turn-two seed to isolate the extra draws.
    assert len(fires) == len(trees)
    for fire in fires:
        assert read(fire + 0x90, 'B') & 0x11 == 0x10
        assert read(fire + 0x7c, 'h') == 76
        seed_value = 616660989
        write(0x89d178, 'I', seed_value)
        for visit in range(1, 77):
            observed.clear()
            allocations.clear()
            call(0x4a6480, fire)
            assert allocations == [(7, 3)] + ([(7, 76)] if visit == 72 else []), (visit, allocations)
            for _ in range(3 + (visit == 72)):
                val = (seed_value * 0x24a1 + 0x24df) & 0xffffffff
                seed_value = ((val >> 13) | (val << 19)) & 0xffffffff
            assert read(0x89d178, 'I') == seed_value, (visit, seed_value, read(0x89d178, 'I'))
            assert observed.count(0x4a7170) == observed.count(0x4f0f60) == 1
        assert seed_value == 3453519475
        print('PASS: 76 ember allocations, smoke on visit 72, 229 gameplay draws')
    # Constructor order matters. Later trees cannot receive an earlier event.
    data = setup(mission)
    create(data, seed)
    late = [create(data, i) for i in slots]
    assert all(read(t + 0x2c, 'B') == 1 and not read(t + 0x90, 'B') & 4 for t in late)
    print(f'PASS: M{mission} slots {slots} before {seed}, 32 visits and reversed control')
    primary_visits(mission, slots, seed)
print('Intercepted', counts)
print('EXE SHA256', identity['sha256'])
