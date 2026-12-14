"""Check immediate dry Move, person Attack, Stone Head and tree feedback in the supplied executable.

Usage: python scripts/check-native-order-feedback.py GAME/d3dpoptb.exe
Supply actors and a Move or Attack context. Resolve Worship and Gather through
00437010. Run action 0x7e and pass the actual submitted packet to 00444f60. Observe requests at the sound, pointer
and marker boundaries. This does not execute later simulation or rendering.
"""
import struct
import sys
from itertools import product
from pathlib import Path

from unicorn import UC_HOOK_CODE, UC_HOOK_MEM_WRITE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import native_cpu, load_native_shapes

exe = Path(sys.argv[1])
cpu, _ = native_cpu(exe)
cpu.mem_map(0x2000000, 0x100000)
load_native_shapes(cpu, exe, 0x2020000, 0x2030000)
stack, stop = 0x20fd000, 0x20fe000
tribe, packet, pool = 0x89d1c8, 0x897997, 0x938830
actor, other, marker, second = 0x2001000, 0x2003000, 0x2005000, 0x2007000
slots, length = 0x683b92, 45 * 32
sounds, markers, visits = [], [], []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(address, *args):
    write(stack, 'I' * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=300000, timeout=1000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))


def observe(cpu, address, size, user):
    visits.append(address)


def reject_message(cpu, access, address, size, value, user):
    raise AssertionError(('notification slot write', hex(address), hex(cpu.reg_read(UC_X86_REG_EIP))))


def supply(cpu, address, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    result = 0
    if address == 0x48a050:
        sounds.append(read(sp + 8, 'I'))
    elif address == 0x4edbd0:
        point = read(sp + 16, 'I')
        markers.append((read(sp + 4, 'I'), read(sp + 8, 'I'), read(sp + 12, 'B'),
                        read(point, 'H'), read(point + 2, 'H')))
        result = marker
    cpu.reg_write(UC_X86_REG_EAX, result)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


message_calls = (0x499d90, 0x430bd0, 0x430e40, 0x430e60, 0x430f30, 0x4af440, 0x4af630)
for entry in (0x4aa8b0, 0x479cf0, 0x47a550, 0x435780, 0x435cb0, 0x436330, *message_calls):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=entry, end=entry)
cpu.hook_add(UC_HOOK_MEM_WRITE, reject_message, begin=slots, end=slots + length - 1)
# Sound, marker allocation, pointer update and unit initialization/work.
for entry in (0x48a050, 0x4edbd0, 0x4fca00, 0x4ed640, 0x4ed6f0, 0x4e9b40):
    cpu.hook_add(UC_HOOK_CODE, supply, begin=entry, end=entry)


def stone_head(enabled, direct):
    trigger = 0x2009000
    cpu.mem_write(trigger, bytes(256))
    write(0x890390 + 31 * 4, 'I', trigger)
    write(trigger + 0x24, 'H', 31)
    write(trigger + 0x2a, 'BBB', 6, 6, 1)
    write(trigger + 0x2f, 'b', -1)
    write(trigger + 0x3d, 'HHh', 8192, 8192, 100)
    write(trigger + 0x6d, 'B', enabled)
    write(other + 0x2a, 'BBB', 5, 9, 1)
    write(other + 0x2f, 'b', -1)
    write(other + 0x20, 'H', 31)
    write(0x8a03ea + (16 * 128 + 16) * 16, 'H', 30)
    write(0x87cac2, 'H', 30 if direct else 0)
    write(0x87cace, 'H', 0)
    write(0x895e9b, 'BBB', 0, 1, 0)
    write(0x895ea0, 'B', 3)
    write(0x89c665, 'I', 0x20000)
    write(0x5cae80, 'i', -1)
    write(0x5cae74, 'B', 0)
    call(0x437010, 1)
    resolved = (read(0x895ea0, 'B'), read(0x895e7e, 'I'), read(0x895e9b, 'B'))
    assert resolved == ((27, 30, 1) if enabled else (3, 0, 0)), resolved
    assert (read(0x895e7a, 'I') & 0x800) == enabled * 0x800


def tree(kind, direct, shift):
    write(other + 0x2a, 'BBB', 5, kind, 1)
    write(other + 0x2f, 'b', -1)
    write(0x8a03ea + (16 * 128 + 16) * 16, 'H', 30)
    write(0x87cac2, 'H', 30 if direct else 0)
    write(0x87cace, 'H', 0)
    write(0x895e9b, 'BBB', 0, 1, 0)
    write(0x895ea0, 'B', 3)
    write(0x89c665, 'I', 0x20000)
    write(0x5cae80, 'i', -1)
    write(0x5cae74, 'B', 0)
    call(0x437010, 1)
    resource = int(kind <= 6)
    resolved = (read(0x895e7a, 'I'), read(0x895ea0, 'B'), read(0x895e7e, 'I'), read(0x895e9b, 'B'))
    # The direct hit is a one-bit operand here. Pointer feedback still uses
    # the actual scenery index. Stump models 7 and 8 have no resource flag.
    expected = ((25, 7, direct, 1) if resource else (1, 3, 0, 0))
    assert resolved == (expected[0] | shift << 20, *expected[1:]), (kind, direct, shift, resolved)


def check(enabled, selected, group, model, shift, stay, direct=None, scenery=None):
    sounds.clear()
    markers.clear()
    visits.clear()
    for address, size in ((0x890390, 4096), (tribe, 0xc65), (pool, 8000), (packet, 15),
                          (marker, 256), (0x8a03e4, 16384 * 16), (slots, length)):
        cpu.mem_write(address, bytes(size))
    for index, person, kind, owner in ((10, actor, selected, 0), (11, second, 2, 0), (30, other, 7, 1)):
        cpu.mem_write(person, bytes(256))
        write(0x890390 + index * 4, 'I', person)
        write(person + 0x24, 'H', index)
        write(person + 0x2a, 'BBB', 1, kind, 19)
        write(person + 0x2f, 'b', owner)
        write(person + 0x3d, 'HHh', 8192, 8192, 100)
        write(person + 0x6c, 'h', 1000)
    write(actor + 0x7a, 'B', 128)
    if group:
        write(actor + 8, 'I', second)
        write(second + 0x7a, 'B', 128)
    write(tribe + 0x881, 'I', actor)
    write(tribe + 0x89d, 'I', actor if selected == 7 else 0)
    write(0x96aa74, 'I', 0x2060000)
    write(0x96aa78, 'HH', 1, 0)
    write(0x89c6f0, 'B', 0)
    write(0x89ce33, 'B', 12)
    write(0x89c6e7, 'B', 12)
    write(0x89bc1e, 'HH', 0, 0)
    write(0x895da8, 'I', 0 if stay else 0x100000)
    write(0x98e908, 'H', shift * 0x400)
    write(0x87caba, 'I', 0x12020)
    if model == 7:
        tree(scenery, direct, shift)
        target = direct
    elif model == 27:
        stone_head(enabled, direct)
        target = 30
    else:
        target = 30 if model == 28 else 0
        write(0x87cac2, 'H', target)
        write(0x87cace, 'H', 0)
        write(0x895e7e, 'I', target)
        write(0x895e9b, 'BBB', enabled, 1, 0)
        write(0x895ea0, 'B', model)
        write(0x89c665, 'I', 0x20000)
    # The pointer acknowledges a direct hit. An indirect cell click has a ground marker.
    pointed = (30 if direct else 0) if model in (7, 27) else target
    call(0x4aab80, 0x7e, 0, 0)
    data, point, kind = struct.unpack('<IIB', cpu.mem_read(packet + 4, 9))
    if enabled:
        assert (kind, data, point) == (0x57, model | target << 16, 0x12020 | stay << 17 | shift << 18)
        call(0x444f60, tribe, packet)
        assert visits == [0x4aa8b0, 0x479cf0, 0x47a550, 0x435780, 0x435cb0, 0x436330, 0x47a550], visits
        assert (read(pool + 10, 'B'), read(pool + 12, 'H')) == (model, group + 1)
        for person in ([actor, second] if group else [actor]):
            assert read(person + 0x8b, 'H') == 1
            assert read(person + 0x7a, 'B') == (129 if stay else 1)
        assert read(0x89c6e7, 'B') == (12 if stay else 0)
        assert (read(0x89bc1e, 'H'), read(0x89bc20, 'H')) == (5, pointed)
        assert markers == ([] if pointed else [(7, 61, 0, 0x2100, 0x2100)])
        assert read(marker + 0x6c, 'H') == (0 if pointed else 4)
        voices = {4: [63], 5: [59], 7: [25]}.get(selected, [55])
        if group and selected == 7:
            voices.append(55)
        elif group and selected in (4, 5):
            voices.insert(0, 55)
        assert sounds == [106, *voices], sounds
    else:
        assert visits == [0x4aa8b0, 0x47a550], visits
        assert not any((kind, data, point, read(0x89bc1e, 'I'), read(actor + 0x8b, 'H')))
        assert not sounds and not markers
    assert not any(cpu.mem_read(slots, length))


cases = product((0, 1), range(2, 8), (0, 1), (3, 28), (0, 1), (0, 1))
for index, case in enumerate(cases, 1):
    check(*case)
print(f'PASS {index} Move/person Attack cases, single and paired selections, Shift and retention, '
      'submission, order, pointer, marker and sound requests, no notification writes')

cases = product((0, 1), range(2, 8), (0, 1), (27,), (0, 1), (0, 1), (0, 1))
for index, case in enumerate(cases, 1):
    check(*case)
print(f'PASS {index} Stone Head cases with direct and ground hits, active and inactive triggers')

# Ordinary Brave commands only. Spy sabotage has a different command.
cases = product(range(1, 9), (0, 1), (0, 1), (0, 1), (0, 1))
for index, (scenery, group, shift, stay, direct) in enumerate(cases, 1):
    check(int(scenery <= 6), 2, group, 7, shift, stay, direct, scenery)
print(f'PASS {index} Brave tree and stump cases with direct and ground hits')
