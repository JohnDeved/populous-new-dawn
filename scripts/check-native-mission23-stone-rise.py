"""Measure Mission 23 scenery 306 emerging under original 004a8950.

Supply the map, startup template, turn and per-object counter. Run allocation,
copy and class dispatch, with secondary contacts and presentation intercepted.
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
    'levels/levl2023.dat': '12f4a91df64f18cdc154d9d0e39780d52d2e4e1e4efd708fd7a35dd9c3b344dc',
    'levels/levl2023.hdr': 'd141635a840bb16a4b5e41beec064fd154aead055bbe663710dbcfe417574976',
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
entries = [0x4a8950, 0x4a8860, 0x4a6480, 0x4a5ef0, 0x4a6210, 0x4ed700]
intercepts = {0x4a9030: 'contacts', 0x48a050: 'sound', 0x4eebc0: 'camera', 0x4a6e20: 'cleanup',
              0x4be230: 'terrain-texture', 0x4bdff0: 'globe-texture', 0x4bdd40: 'shadow-texture',
              0x4206d0: 'landscape-redraw', 0x422a60: 'walk-mask-update', 0x4951b0: 'route-invalidation'}
counts = {name: 0 for name in intercepts.values()}
sound_calls = []  # (return, unit, cue, flags, turn, unit counter) for every 0x48a050 call, startup included


def instrument(c, addr, size, data):
    if addr in intercepts:
        c.reg_write(UC_X86_REG_EAX, 0)
        counts[intercepts[addr]] += 1
        sp = c.reg_read(UC_X86_REG_ESP)
        if addr == 0x48a050:
            unit = read(sp + 4, 'I')
            sound_calls.append((read(sp, 'I'), unit, read(sp + 8, 'H'), read(sp + 12, 'H'),
                                read(TADDR, 'I'), read(unit + 0x2e, 'B')))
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


for address in (0x4ed820, 0x4ed880, 0x4ee300):
    call(address)
data = blobs['levels/levl2023.dat']
terrain = bytearray(16 * 16384)
for i, h in enumerate(struct.unpack_from('<16384h', data)):
    struct.pack_into('<h', terrain, i * 16 + 4, h)
cpu.mem_write(LAND, bytes(terrain))
write(0x892443, 'I', 0x2022000)

# Regression for slot 306 in the supplied Mission 23 data using native allocation, copy, class dispatch, motion and terrain sampling.
SLOT, TRIG, TURN0, LAST, START = 306, 305, 5488, 184, -550
rec = lambda i: 0x14043 + 55 * i
s16 = lambda v: ((v & 0xffff) ^ 0x8000) - 0x8000
model, cls, owner, x, y = struct.unpack_from('<BBBHH', data, rec(SLOT))
tmodel, tcls = struct.unpack_from('<BB', data, rec(TRIG))
links = struct.unpack_from('<HH', data, rec(TRIG) + 13)
assert (cls, model, owner, x, y) == (5, 9, 255, 15616, 43264), ('template 306', cls, model, owner, x, y)
assert (tcls, tmodel, links) == (6, 6, (307, 304)) and links[0] - 1 == SLOT, ('trigger 305', tcls, tmodel, links)
snap = lambda u: dict(st=read(u + 0x2c, 'B'), sub=read(u + 0x2d, 'B'), ctr=read(u + 0x2e, 'B'), var=read(u + 0x97, 'B'),
                      h=read(u + 0x41, 'h'), off=read(u + 0x93, 'h'), d86=read(u + 0x86, 'h'), d7c=read(u + 0x7c, 'h'))
# Expected snapshots are the measured values for variant 0 with a zero +7c field.
E = lambda st, sub, ctr, h, off, d86: dict(st=st, sub=sub, ctr=ctr, var=0, h=h, off=off, d86=d86, d7c=0)
ALLOC, COPY = E(11, 0, 1, -467, -550, 3), E(11, 0, 1, -467, 0, 0)
BOUNDS = {1: E(11, 1, 1, -464, -547, 3), 93: E(11, 1, 93, -188, -271, 3), LAST: E(10, 0, 184, 83, 0, 3)}

def alloc(turn):
    write(TADDR, 'I', turn)
    write(POINT, 'HHh', x, y, s16(call(0x44e940, x, y)))
    u = call(0x4ed8a0, cls, model, owner, POINT)
    assert u, ('allocation failed', 'turn', turn, 'cls', cls, 'model', model, 'owner', owner, 'at', x, y)
    return u

# The startup template is allocated at turn 0 and the regression unit at TURN0.
uStartup = alloc(0)
uNew = alloc(TURN0)
a = snap(uNew)
assert uNew != uStartup, ('second allocation reused the startup unit', hex(uNew))
assert (read(TADDR, 'I'), a) == (TURN0, ALLOC), ('allocation state', read(TADDR, 'I'), a, 'expected', TURN0, ALLOC)
# The copy must keep state, sub, counter, variant, height and +7c and reset offset and +86 to zero.
call(0x4ede10, uNew, uStartup)
c = snap(uNew)
changed = sorted(f for f in a if a[f] != c[f])
assert changed == ['d86', 'off'] and c == COPY, ('copy preservation', 'changed', changed, 'got', c, 'expected', COPY, 'alloc', a)
ground = s16(call(0x44e940, x, y))
assert ground == 83, ('terrain sample', ground, 'at', x, y)
c0, snd0, con0, cues, prev = c['ctr'], counts['sound'], counts['contacts'], [], c
for k in range(1, LAST + 1):
    turn = TURN0 + k - 1
    write(TADDR, 'I', turn)
    # The harness advances the unit counter by one per visit after the first.
    if k > 1: write(uNew + 0x2e, 'B', (c0 + k - 1) & 0xff)
    n, snd = len(observed), counts['sound']
    call(0x4ed700, uNew)
    hit, r, exp = observed[n:], snap(uNew), min(0, START + 3 * k)
    if counts['sound'] != snd: cues.append((k, counts['sound'] - snd))
    fail = ('visit', k, 'turn', turn, 'got', r, 'expected off', exp, 'ground', ground, 'prev', prev,
            'hits', [hex(p) for p in hit][:16])
    assert r['st'] == (10 if k == LAST else 11), ('state',) + fail
    # Variant 0 rises three units per visit from -550 and height tracks ground plus offset.
    assert r['off'] == exp and r['h'] == ground + exp, ('trajectory',) + fail
    assert (r['var'], r['d86'], r['d7c']) == (0, 3, 0) and r['sub'] == int(k < LAST), ('fields',) + fail
    assert hit.count(0x4a6480) == 1 and hit.count(0x4a8950) == 1, ('class dispatch missing',) + fail
    assert (0x4a8860 in hit) == (k == 1), ('0x4a8860 expected on first visit only',) + fail
    if k in BOUNDS:
        assert r == BOUNDS[k], ('boundary', BOUNDS[k]) + fail
    prev = r
snd, con = counts['sound'] - snd0, counts['contacts'] - con0
# The totals count intercepted sound events and secondary contact hits without asserting what they mean.
assert (snd, con) == (5, 6) and cues and cues[0][0] == 32 and LAST not in dict(cues), \
    ('intercepted totals', 'sound', snd, 'contacts', con, 'cue visits', cues)
RUMBLE = ((32, 5519), (64, 5551), (96, 5583), (128, 5615), (160, 5647))  # (visit, turn)
want = [(0x4a89a2, uNew, 0x9f, 0, t, (c0 + v - 1) & 0xff) for v, t in RUMBLE]
assert sound_calls == want and cues == [(v, 1) for v, _ in RUMBLE], \
    ('0x48a050 calls', sound_calls, 'want', want, 'cue visits', cues)
print('PASS slot 306', 'visits', LAST, 'surface turn', TURN0 + LAST - 1, 'ground', ground,
      'intercepted sound', snd, 'secondary contacts', con)
