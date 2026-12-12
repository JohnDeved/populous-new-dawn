"""Check producer 5, Hut choice and order 8 on a supplied Mission 1 roster.

Usage: python scripts/check-native-m1-type3.py /path/to/d3dpoptb.exe
Rebuild both lists, run the scheduler, alternate two tasks and publish a
real order. The physical slots, state mask, clock, actors and seed are
fixture inputs. No campaign, travel, admission or birth simulation.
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
ai = 0x89D1C8 + 1 * 0xC65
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
    write(address + 0x2F, 'B', 1)
    write(address + 0x10, 'I', 0x20000000)


call(0x4ED820)
call(0x4ED880)
people = read(0x89037C)

def actor(index):
    return people + 179 * (index - 1)


hut, camp = actor(1), actor(31)
cpu.mem_write(ai, bytes(0xC65))
write(ai + 0xC22, 'B', 1)
call(0x461D70, ai)
ready = bytes(cpu.mem_read(ai, 0xC65))
slot = ai + 82


def setup():
    cpu.mem_write(ai, ready)
    cpu.mem_write(0x938830, bytes(8000))
    write(0x96AA78, 'H', 1)
    write(ai + 0x59A, 'I', 0x12066B)
    write(ai + 0x74, 'I', 1)
    write(ai + 0x85, 'B', 9)
    unit(hut, 1, 2, 3, 2)
    unit(camp, 31, 2, 7, 2)
    for index, model, state, assignment, reserved, x, y in [
        (32, 7, 19, 273, 0, 2304, 7424),
        (33, 3, 10, 280, 0, 2304, 4864),
        (34, 3, 19, 1, 0, 1280, 5376),
        (35, 2, 19, 1, 0, 3840, 5376),
        (38, 2, 19, 281, 99, 65280, 64256),
    ]:
        p = actor(index)
        unit(p, index, 1, model, state)
        write(p + 0x3D, 'HH', x, y)
        write(p + 0x76, 'H', assignment)
        write(p + 0xAF, 'B', reserved)
        write(p + 0xC, 'I', 33686016 if index == 33 else 131072)
        write(p + 0x10, 'I', {33: 536871176, 38: 671088896}.get(index, 536871168))
    call(0x4EE300)
    write(0x89C6F0, 'B', 3)
    write(0x89D17C, 'I', 32)
    write(0x89D188, 'I', 62)
    call(0x4ECAC0)
    write(0x89D17C, 'I', 64)
    assert read(ai + 0x885) == hut and read(hut + 8) == camp
    node = read(ai + 0x881)
    for index in (32, 33, 34, 35, 38):
        assert node == actor(index)
        node = read(node + 8)
    assert node == 0


# Stand-in animation counts. Pose output is outside this comparison.
write(0x59DF44, 'I', 0x2030000)
warrior = actor(34)
brave = actor(35)


def published_to(person):
    assert read(person + 0x8B, 'H') == 1
    assert bytes(cpu.mem_read(0x93883A, 10)) == struct.pack('<BB4H', 8, 0, 1, 0, 1, 0)
    assert read(person + 0x2C, 'B') == 10


# The port has no occupied slots at the first opportunity. Use the original
# pre-table producer and all producer bodies in their initialized order.
setup()
write(ai + 0x74, 'I', 0)
write(ai + 0x85, 'B', 0)
write(ai + 0x5B5, 'B', 7)
write(0x89D188, 'I', 63)
call(0x4625E0, ai)
assert [read(ai + 0x85 + i * 82, 'B') for i in range(10) if read(ai + 0x74 + i * 82) & 1] == [9, 3]
assert read(slot + 0x68) == 34
attempts = [(read(ai + 0x36E + 20 * i, 'B'), read(ai + 0x376 + 20 * i)) for i in range(12)]
assert attempts == [(1, 1), (0, 1), (3, 1), (4, 1), (6, 0), (7, 0),
                    (8, 0), (9, 0), (2, 0), (11, 0), (5, 1), (10, 0)]
for turn, phase in enumerate([0, 4, 4, 5, 5, 6, 6, 7, 7, 3], 64):
    write(0x89D188, 'I', turn)
    if turn == 69:
        write(0x89D178, 'I', 2291033406)
    call(0x4623E0, ai)
    assert read(slot + 0x78, 'H') == phase, turn
    if turn == 69:
        assert read(0x89D178) == 1190084180 and read(warrior + 0x2C, 'B') == 14
    if turn < 73:
        assert not read(warrior + 0x8B, 'H')
published_to(warrior)
assert not read(brave + 0x8B, 'H')
print('PASS: list rebuild, producer table, selection draw and order 8 to Hut 1 without intercepts')

for name, expected in [
    ('ordinary', 34), ('braves-only', 35), ('inactive', 0), ('duplicate', 0),
    ('five-free', 34), ('four-free', 0), ('reserved', 35), ('flagged', 35),
    ('ineligible', 35), ('assigned', 35), ('inside', 35), ('neither', 0),
]:
    setup()
    occupied = {'five-free': 5, 'four-free': 6}.get(name, 1)
    for i in range(1, occupied):
        write(ai + 0x74 + i * 82, 'I', 1)
    if name == 'braves-only':
        write(0x89D17C, 'I', 80)
    if name == 'inactive':
        write(ai + 0x59A, 'I', 0x120663)
    if name == 'duplicate':
        write(ai + 0x85, 'B', 3)
    if name == 'reserved':
        write(warrior + 0xAF, 'B', 1)
    if name == 'flagged':
        write(warrior + 0x10, 'I', 0x800)
    if name == 'ineligible':
        write(warrior + 0x2C, 'B', 10)
    if name == 'assigned':
        write(warrior + 0x76, 'H', 0x800)
    if name == 'inside':
        write(warrior + 0xC, 'I', 0x800000)
    if name == 'neither':
        write(warrior + 0xAF, 'B', 1)
        write(brave + 0xAF, 'B', 99)
    base = ai + occupied * 82
    assert bool(call(0x4E5950, ai, occupied)) == bool(expected), name
    assert bool(read(base + 0x74) & 1) == bool(expected), name
    if expected:
        assert read(base + 0x85, 'B') == 3 and read(base + 0x68) == expected
        assert read(base + 0x78, 'H') == read(base + 0x3C, 'H') == 0
print('PASS: 12 original type-3 requests and negative controls')

# First building, second building, expected destination. Each building has
# a model, signed occupant count, cell X byte and state. Cell Y is zero.
for first, second, expected in [
    ((3, 0, 0, 2), (7, 0, 0, 2), 1),
    ((3, 5, 0, 2), (4, 0, 0, 2), 0),
    ((1, 0, 0, 1), (2, 4, 0, 2), 0),
    ((1, 0, 0, 2), (2, 3, 20, 2), 31),
    ((1, 0, 0, 2), (2, 3, 22, 2), 1),
    ((1, 2, 236, 2), (2, 0, 2, 2), 1),
    ((1, 0, 254, 2), (2, 0, 2, 2), 31),
    ((1, 0, 254, 2), (2, 0, 4, 2), 1),
    ((1, 2, 2, 2), (2, 3, 6, 2), 31),
    ((1, 0, 24, 2), (3, 0, 26, 2), 31),
    ((1, 255, 0, 2), (3, 0, 0, 2), 1),
]:
    setup()
    for b, (model, count, x, state) in ((hut, first), (camp, second)):
        write(b + 0x2B, 'BB', model, state)
        write(b + 0xA6, 'B', count)
        write(b + 0x3D, 'H', x << 8)
    result = call(0x4F8B30, ai, slot + 0x36)
    assert (result, read(slot + 0x3C, 'H')) == (11 if expected else 2, expected), (first, second)
print('PASS: 11 original Hut choices including signed count, wrap, equality and one free place')

for control in ['ordinary', 'braves-only', 'full', 'busy', 'cancel', 'lost']:
    setup()
    if control == 'braves-only':
        write(0x89D17C, 'I', 80)
    if control == 'full':
        write(hut + 0xA6, 'B', 5)
    assert call(0x4E5950, ai, 1) == 1
    phases = []
    for _ in range(10):
        phase = read(slot + 0x78, 'H')
        phases.append(phase)
        if control == 'busy' and phase == 5:
            write(warrior + 0xAF, 'B', 1)
        if control == 'cancel' and phase == 6:
            write(slot + 0x74, 'I', 3)
        if control == 'lost' and phase == 7:
            write(hut + 0x2A, 'B', 0)
        call(0x4C81A0, ai, 1)
        if not read(slot + 0x74) & 1:
            break
    expected = {'full': [0, 3], 'busy': [0, 4, 5, 3], 'cancel': [0, 4, 5, 6]}
    assert phases == expected.get(control, [0, 4, 5, 6, 7, 3]), (control, phases)
    assert not read(ai + 0x596) & 2 and read(ai + 0x5B3, 'B') == 10, control
    if control in ('ordinary', 'braves-only'):
        published_to(warrior if control == 'ordinary' else brave)
    else:
        assert not read(warrior + 0x8B, 'H') and not read(brave + 0x8B, 'H'), control
print('PASS: six original task lifecycles including cancellation and target loss')
