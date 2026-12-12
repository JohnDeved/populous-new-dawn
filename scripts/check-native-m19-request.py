"""Exercise the original Mission 19 type-16 producer with supplied census rows."""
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

from decomp import native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit("Usage: python -B scripts/check-native-m19-request.py path/to/d3dpoptb.exe")

exe = Path(sys.argv[1]).resolve()
header = (exe.parent / 'levels/levl2019.hdr').read_bytes()
program = (exe.parent / 'levels/cpscr031.dat').read_bytes()
assert hashlib.sha256(header).hexdigest() == '72c4982a400702b8e6b05afd2257cb2453a4f3113d493d744db5352925e1661a'
assert hashlib.sha256(program).hexdigest() == '5e2ca2197261d52c43f9dfbcf0936d973959dd38900c1030f818661a1184e2a5'
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu.mem_map(0x2000000, 0x60000)
ai, script, building, people, stack, stop = 0x2000000, 0x2010000, 0x2020000, 0x2030000, 0x205d000, 0x205e000
attributes = 0x9607ea + 48


def write(p, fmt, *values):
    cpu.mem_write(p, struct.pack('<' + fmt, *values))


def read(p, fmt='I'):
    return struct.unpack('<' + fmt, cpu.mem_read(p, struct.calcsize('<' + fmt)))[0]


def call(p, *args):
    write(stack, 'I' * (len(args)+1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(p, stop, count=500000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return cpu.reg_read(UC_X86_REG_EAX)


cpu.mem_write(0x89b741, header)
cpu.reg_write(UC_X86_REG_ESP, stack)
cpu.emu_start(0x4855dc, 0x48564d, count=10000)
assert cpu.reg_read(UC_X86_REG_EIP) == 0x48564d
call(0x485e60, 17)
cpu.mem_write(script, program)
write(ai+0xc22, 'B', 1)
write(0x89d188, 'I', 0)
call(0x48c6b0, ai, script)

assert read(ai + 0x59a) == 1806319
assert list(cpu.mem_read(attributes + 20, 2)) == [8, 0]
assert call(0x408dd0, 13, 1)
assert struct.unpack('<12h', cpu.mem_read(0x5d5518, 24)) == (13, 14, 15, 16, 20, 20, 21, 21, 1, 2, 3, 4)
assert read(0x5a7248 + 13*76, 'B') == 4
write(ai + 0x885, 'I', building)
write(building + 0x2a, 'BBB', 2, 13, 2)
write(building + 0x2f, 'B', 1)
write(building + 0x24, 'H', 149)
write(0x890390 + 149*4, 'I', building)
write(ai + 0x91d, 'I', 33)
write(ai + 0xb97, 'H', 1)
write(ai + 0x881, 'I', people)
# Equal-distance idle Braves, not the native campaign's actual actor list.
for i in range(27):
    p = people + 256*i
    write(p + 0x2a, 'BBB', 1, 2, 19)
    write(p + 0x24, 'H', i + 1)
    write(p + 0x2f, 'B', 1)
    write(0x890390 + 4*(i+1), 'I', p)
    write(p + 8, 'I', p + 256 if i < 26 else 0)

seed = 2735951634
snapshot = bytes(cpu.mem_read(ai, 0xc65))


def request(*, free=10, existing=False, quota=8, stock=0, completed=1, ready=27,
            inside=0, entering=0, queue=0, enabled=True):
    cpu.mem_write(ai, snapshot)
    for slot in range(free, 10):
        write(ai + 0x74 + slot*82, 'I', 1)
        write(ai + 0x85 + slot*82, 'B', 16 if existing else 3)
    if not enabled:
        write(ai + 0x59a, 'I', read(ai + 0x59a) & ~0x10000)
    write(attributes + 20, 'B', quota)
    write(ai + 0xba7, 'h', stock)
    write(ai + 0xb97, 'h', completed)
    write(building + 0xa2, 'H', queue)
    write(building + 0xa6, 'B', inside)
    write(building + 0xad, 'B', entering)
    for i in range(27):
        write(people + i*256 + 0xaf, 'B', int(i >= ready))
    assert call(0x4f67b0, ai) == ready
    write(0x89d178, 'I', seed)
    actual = call(0x4e5ca0, ai, 0)
    draws = enabled and free >= 5 and not existing and quota and completed and stock <= 33 // quota
    assert read(0x89d178) == (965358107 if draws else seed)
    expected = bool(draws and ready >= 4 and not queue and not inside and entering < 4)
    assert actual == expected == bool(read(ai + 0x74) & 1)
    if expected:
        assert (read(ai + 0x85, 'B'), read(ai + 0x68), read(ai + 0x78, 'H')) == (16, 149, 0)


for slots in range(1, 11):
    for available in (3, 4, 27):
        for stock in (0, 4, 5):
            request(free=slots, ready=available, stock=stock)
for control in (dict(enabled=False), dict(free=9, existing=True), dict(quota=0),
                dict(completed=0), dict(queue=1), dict(inside=1), dict(entering=3), dict(entering=4)):
    request(**control)
request()
print('PASS: 99 original requests including allocation, RNG, quota, availability and queue gates')

# Leave native selection and lock transitions intact. Stop at person state
# callbacks, command publication and downstream selection consumers.
states, orders = [], []


def observe(machine, address, *_):
    sp = machine.reg_read(UC_X86_REG_ESP)
    args = struct.unpack('<4I', machine.mem_read(sp + 4, 16))
    if address == 0x4ed640:
        states.append((read(args[0] + 0x24, 'H'), read(args[0] + 0x2c, 'B')))
    if address == 0x435730:
        orders.append(args)
    machine.reg_write(UC_X86_REG_EIP, read(sp))
    machine.reg_write(UC_X86_REG_ESP, sp + 4)


for leaf in (0x4ed6f0, 0x4ed640, 0x435730, 0x4359b0, 0x418ce0):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=leaf, end=leaf)
for phase, locked, count in [(3, True, 0), (4, True, 4), (5, True, 4), (7, False, 4)]:
    call(0x4c9920, ai, 0)
    assert read(ai + 0x78, 'H') == phase
    assert bool(read(ai + 0x596) & 2) == locked
    assert read(ai + 0x36) == count
    if count:
        assert read(ai + 0x5b1, 'B') == 20
assert states == [(i, 14) for i in range(1, 5)]
assert orders == [(ai, 8, 149, 0)]
call(0x4c9920, ai, 0)
assert not read(ai + 0x74) & 1
print('PASS: 004c9920 selects four, publishes order 8 targeting 149, releases the lock and retires')
