"""Run 004e5bf0 and 004c8910 against the Mission 2 Green Tower configuration.

Supply the building list, actor list, state mask and task slots. No callbacks
are intercepted. This checks allocation and empty selection, not mission timing.
"""
import hashlib
import struct
import sys
from pathlib import Path

from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1]).resolve()
assert hashlib.sha256(exe.read_bytes()).hexdigest() == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x60000)
ai = 0x89D1C8 + 3 * 0xC65
old, tower, warrior = 0x2020000, 0x2020200, 0x2020400
stack, stop = 0x205D000, 0x205E000


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt='I'):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(address, *args):
    write(stack, 'I' * (1 + len(args)), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=2000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return cpu.reg_read(UC_X86_REG_EAX)


def unit(address, index, kind, model, state):
    cpu.mem_write(address, bytes(256))
    write(0x890390 + index * 4, 'I', address)
    write(address + 0x24, 'H', index)
    write(address + 0x2A, 'BBB', kind, model, state)
    write(address + 0x2F, 'B', 3)


assert read(0x5A7248 + 76 * 4, 'B') == 1
cpu.mem_write(ai, bytes(0xC65))
write(ai + 0xC22, 'B', 3)
call(0x461D70, ai)
ready = bytes(cpu.mem_read(ai, 0xC65))


def setup():
    cpu.mem_write(ai, ready)
    write(ai + 0x59A, 'I', 0x1206EB)
    write(ai + 0x885, 'I', old)
    unit(old, 22, 2, 4, 2)
    unit(tower, 1023, 2, 4, 2)
    unit(warrior, 21, 1, 3, 17)
    write(old + 8, 'I', tower)
    write(old + 0xA6, 'B', 1)
    write(old + 0x86, 'H', 21)


for states, duplicate, model, state, inside, expected in [
    (0x1206EB, False, 4, 2, 0, True),
    (0x12066B, False, 4, 2, 0, False),
    (0x1206EB, True, 4, 2, 0, False),
    (0x1206EB, False, 1, 2, 0, False),
    (0x1206EB, False, 4, 1, 0, False),
    (0x1206EB, False, 4, 2, 1, False),
    (0x1206EB, False, 4, 2, 255, True),
]:
    setup()
    write(ai + 0x59A, 'I', states)
    write(ai + 0x74, 'I', 1)
    write(ai + 0x85, 'B', 7 if duplicate else 9)
    write(tower + 0x2B, 'BB', model, state)
    write(tower + 0xA6, 'B', inside)
    slot = ai + 82
    assert bool(call(0x4E5BF0, ai, 1)) == expected
    assert bool(read(slot + 0x74) & 1) == expected
    if expected:
        assert read(slot + 0x85, 'B') == 7
        assert read(slot + 0x68) == 1023
        assert read(slot + 0x6C) == read(slot + 0x70) == read(slot + 0x78, 'H') == 0

# A full Tower is reconsidered only with a positive model-6 census
# and a live occupant other than model 6. The first matching Tower wins.
for count, resident, expected in [(0, 3, 1023), (1, 3, 22), (1, 4, 22), (1, 6, 1023), (-1, 3, 1023)]:
    setup()
    write(ai + 0xA33, 'h', count)
    write(warrior + 0x2B, 'B', resident)
    assert call(0x4E5BF0, ai, 0) == 1
    assert read(ai + 0x68) == expected

setup()
write(ai + 0x881, 'I', warrior)
unit(warrior + 256, 23, 1, 2, 17)
write(warrior + 8, 'I', warrior + 256)
unit(warrior + 512, 24, 1, 7, 17)
write(warrior + 256 + 8, 'I', warrior + 512)
assert call(0x4E5BF0, ai, 0) == 1
assert read(ai + 0x68) == 1023
call(0x4C8910, ai, 0)
assert read(ai + 0x78, 'H') == 3 and read(ai + 0x5B3, 'B') == 0
assert (read(ai + 0x3A), read(ai + 0x3E)) == (6, 4)
call(0x4C8910, ai, 0)
assert read(ai + 0x78, 'H') == 7 and read(ai + 0x5B3, 'B') == 10
call(0x4C8910, ai, 0)
assert not read(ai + 0x74) & 1
assert read(tower + 0xA6, 'B') == 0
print('PASS: twelve Tower producer cases and default 6/4 selection, lock release and retirement')
