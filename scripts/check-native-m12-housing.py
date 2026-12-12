"""Check the large-Hut branch of 004c6760, including 0043b180.

Usage: python -B scripts/check-native-m12-housing.py path/to/d3dpoptb.exe
Supply a Green building list, occupants and a turn. No intercepted calls.
Stop after command publication, before the next person visit.
"""
import hashlib
import struct
import sys
from pathlib import Path

from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import configure_native_constants, native_cpu

if not __debug__ or len(sys.argv) != 2:
    raise SystemExit('Run with assertions enabled and a path to D3DPopTB.exe')
exe = Path(sys.argv[1]).resolve()
assert hashlib.sha256(exe.read_bytes()).hexdigest() == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x60000)
ai = 0x89D1C8 + 3 * 0xC65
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
    cpu.mem_write(address, bytes(179))
    assert read(0x890390 + index * 4) == address
    write(address + 0x24, 'H', index)
    write(address + 0x2A, 'BBB', kind, model, state)
    write(address + 0x2F, 'B', 3)
    write(address + 0x10, 'I', 0x20000000)


call(0x4ED820)
call(0x4ED880)
people = read(0x89037C)

def actor(index):
    return people + 179 * (index - 1)


source, target, first, second = [actor(i) for i in [131, 250, 243, 276]]


def setup(turn=1018):
    cpu.mem_write(ai, bytes(0xC65))
    cpu.mem_write(0x938830, bytes(8000))
    write(0x96AA78, 'H', 1)
    for i, kind, model, state in [(131, 2, 3, 2), (250, 2, 1, 2), (243, 1, 2, 10), (276, 1, 2, 10)]:
        unit(actor(i), i, kind, model, state)
    write(0x89D188, 'I', turn)
    write(ai + 0xC22, 'B', 3)
    write(ai + 0x885, 'I', source)
    write(source + 8, 'I', target)
    write(source + 0xA6, 'B', 2)
    write(source + 0x86, 'HH', 243, 276)
    for p in (first, second):
        write(p + 0xC, 'I', 0x42804200)
        write(p + 0x14, 'I', 0x40000)


def check(chosen, exhausted=False):
    before = [(read(p + 0xC), read(p + 0x14)) for p in (first, second)]
    call(0x4C6760, ai)
    # This producer publishes a request. Occupancy changes at a different boundary.
    assert read(source + 0x86, 'H') == 243 and read(source + 0x88, 'H') == 276
    for p, (flags2, flags3) in zip((first, second), before):
        issued = p == chosen and not exhausted
        assert read(p + 0x8B, 'H') == int(issued)
        assert read(p + 0x14) == flags3 | int(p == chosen)
        assert read(p + 0xC) == flags2 | (16 if issued else 0)
    if chosen and not exhausted:
        assert bytes(cpu.mem_read(0x93883A, 10)) == struct.pack('<BB4H', 8, 0, 1, 0, 250, 0)
    elif not exhausted:
        assert read(0x96AA78, 'H') == 1


for turn in range(954, 1083):
    setup(turn)
    check(first if turn in (954, 1018, 1082) else None)
print('PASS: 129 supplied turns with completed recipient and both residents')

for name, chosen in [
    ('incomplete', None), ('empty', None), ('no-recipient', None),
    ('medium', first), ('large', None), ('tower', None), ('signed', first),
    ('one-free', first), ('full-with-brave', None), ('selected', second),
    ('both-selected', None), ('removed', second), ('pool-full', first),
]:
    setup()
    if name == 'incomplete':
        write(target + 0x2C, 'B', 1)
    if name == 'empty':
        write(source + 0xA6, 'B', 0)
    if name == 'no-recipient':
        write(source + 8, 'I', 0)
    if name in ('medium', 'large', 'tower'):
        write(target + 0x2B, 'B', {'medium': 2, 'large': 3, 'tower': 4}[name])
    if name == 'signed':
        write(target + 0xA6, 'B', 255)
    if name == 'one-free':
        write(target + 0xA6, 'B', 2)
    if name == 'full-with-brave':
        write(target + 0xA6, 'B', 3)
        for index in range(3):
            unit(actor(310 + index), 310 + index, 1, 2, 10)
            write(target + 0x86 + 2 * index, 'H', 310 + index)
    if name in ('selected', 'both-selected'):
        write(first + 0x2C, 'B', 14)
    if name == 'both-selected':
        write(second + 0x2C, 'B', 14)
    if name == 'removed':
        write(first + 0xC, 'I', 0x42804201)
    if name == 'pool-full':
        cpu.mem_write(0x938830, struct.pack('<BB4H', 3, 0, 1, 0, 2, 0) * 800)
    check(chosen, name == 'pool-full')
print('PASS: 13 recipient, slot, selection and pool controls')

# A smaller Hut can act as a donor first if it has no Brave and has
# finished its upgrade work. Test both list orders for the same recipient.
for smaller_first in (False, True):
    for model in (2, 3):
        setup()
        unit(actor(310), 310, 1, model, 10)
        write(target + 0x86, 'H', 310)
        write(target + 0xA6, 'B', 1)
        write(target + 0xA0, 'h', 2400)
        if smaller_first:
            write(ai + 0x885, 'I', target)
            write(target + 8, 'I', source)
            write(source + 8, 'I', 0)
        check(None if smaller_first and model == 3 else first)
print('PASS: 4 upgrade-threshold cases with a Brave or Warrior in both list orders')
