"""Exercise Mission 3 Yellow producer 10 and type 5 in the original executable.

Usage: python -B scripts/check-native-m3-return.py path/to/d3dpoptb.exe
Supply an owned roster with physical handles, marks, state, task slots, origin
and animation data. No intercepted calls. The dispatcher processes a single
active task. The scheduler mix, motion, arrival and timing are separate.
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
ai = 0x89D1C8 + 2 * 0xC65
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
    write(address + 0x2F, 'B', 2)
    write(address + 0x10, 'I', 0x20000000)


call(0x4ED820)
call(0x4ED880)
people = read(0x89037C)


def actor(index):
    return people + 179 * (index - 1)


cpu.mem_write(ai, bytes(0xC65))
write(ai + 0xC22, 'B', 2)
call(0x461D70, ai)
ready = bytes(cpu.mem_read(ai, 0xC65))
write(0x59DF44, 'I', 0x2030000)


def setup():
    cpu.mem_write(ai, ready)
    cpu.mem_write(0x938830, bytes(8000))
    write(0x96AA78, 'H', 1)
    write(ai + 0x59A, 'I', 0x100F6B)
    write(ai + 0x36A, 'H', 0x52DE)
    write(ai + 0x5B4, 'B', 1)
    write(ai + 0x5B1, 'B', 20)
    write(0x89D188, 'I', 253)
    write(0x89D178, 'I', 208276068)
    write(0x89C6F0, 'B', 3)
    write(ai + 0x881, 'I', actor(101))
    for i in (101, 102, 103):
        p = actor(i)
        unit(p, i, 1, 2, 19)
        write(p + 8, 'I', actor(i + 1) if i < 103 else 0)
        write(p + 0x3D, 'HH', 56064, 20144)
        write(p + 0x76, 'H', 1)
        write(p + 0xC, 'I', 0x20000)
        write(p + 0x10, 'I', 0x20040100 if i != 102 else 0x20000100)
        write(p + 0x14, 'I', 0x40000)


def occupied(count, duplicate=False):
    for i in range(count):
        write(ai + 0x74 + i * 82, 'I', 1)
        write(ai + 0x85 + i * 82, 'B', 5 if duplicate else 9)


for name, active, expected in [
    ('opening', 2, 1), ('disabled', 2, 0), ('unmarked', 2, 0),
    ('duplicate', 1, 0), ('four-free', 6, 0), ('five-free', 5, 1)
]:
    setup()
    occupied(active, name == 'duplicate')
    if name == 'disabled':
        write(ai + 0x59A, 'I', 0x100F4B)
    if name == 'unmarked':
        for i in (101, 103):
            write(actor(i) + 0x10, 'I', 0x20000100)
    assert call(0x4E58B0, ai, active) == expected, name
    slot = ai + active * 82
    assert read(slot + 0x74) & 1 == expected, name
    if expected:
        assert read(slot + 0x85, 'B') == 5
        assert read(slot + 0x78, 'H') == 0
        assert bytes(cpu.mem_read(slot + 0x68, 12)) == bytes(12)
print('PASS: 6 original producer, mark, duplicate and slot controls')


for name in ['normal', 'contested', 'unselectable', 'loaded-origin', 'late-mark', 'lost-mark', 'thirteen']:
    setup()
    a, b, c = (actor(i) for i in (101, 102, 103))
    chosen = [a, c]
    if name == 'thirteen':
        for i in range(104, 115):
            p = actor(i)
            unit(p, i, 1, 2, 19)
            write(actor(i - 1) + 8, 'I', p)
            write(p + 0x3D, 'HH', 57001, 20685)
            write(p + 0xC, 'I', 131072)
            write(p + 0x10, 'I', 0x20040100)
            write(p + 0x76, 'H', 1)
            chosen.append(p)
    assert call(0x4E58B0, ai, 0) == 1
    if name == 'contested':
        write(ai + 0x596, 'I', 2)
        write(ai + 0x5B3, 'B', 4)
        call(0x4623E0, ai)
        assert read(ai + 0x78, 'H') == 2 and read(ai + 0x5B3, 'B') == 4
        write(ai + 0x596, 'I', 0)
        write(ai + 0x5B3, 'B', 10)
    call(0x4623E0, ai)
    assert read(ai + 0x78, 'H') == 3 and read(ai + 0x5B3, 'B') == 0
    assert read(ai + 0x596) & 2
    if name == 'unselectable':
        write(c + 0xC, 'I', 0x120000)
        chosen.remove(c)
    if name == 'late-mark':
        write(b + 0x10, 'I', 0x20040100)
        chosen.append(b)
    if name == 'lost-mark':
        write(a + 0x10, 'I', 0x20000100)
        chosen.remove(a)
    write(ai + 0x5B1, 'B', 0)
    call(0x4623E0, ai)
    assert read(ai + 0x78, 'H') == 4 and read(ai + 0x5B1, 'B') == 20
    people_now = [actor(i) for i in range(101, 115 if name == 'thirteen' else 104)]
    for p in people_now:
        assert not read(p + 0x10) & 0x40000
        assert read(p + 0x2C, 'B') == (14 if p in chosen else 19)
    call(0x4623E0, ai)
    assert read(ai + 0x78, 'H') == 5
    assert all(not read(p + 0x8B, 'H') for p in people_now)
    if name == 'loaded-origin':
        write(ai + 0x5B4, 'B', 0)
        write(ai + 0x5A2, 'H', 0x60DA)
    call(0x4623E0, ai)
    assert read(ai + 0x78, 'H') == 6 and read(ai + 0x5B3, 'B') == 10
    assert not read(ai + 0x596) & 2
    for p in people_now:
        assert read(p + 0x8B, 'H') == int(p in chosen), name
        assert read(p + 0x2C, 'B') != 14
    point = (0xDA80, 0x6080) if name == 'loaded-origin' else (0xDE80, 0x5280)
    assert bytes(cpu.mem_read(0x93883A, 10)) == struct.pack('<BB4H', 3, 0, len(chosen), 0, *point), name
    call(0x4623E0, ai)
    assert not read(ai + 0x74) & 3 and not read(ai + 0x596) & 2
    assert read(0x93883C, 'H') == len(chosen)
print('PASS: 7 unhooked task dispatches through selection, shared order, lock release and retirement')
