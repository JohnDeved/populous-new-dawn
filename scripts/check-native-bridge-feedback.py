"""Trace local Land Bridge feedback, from stock payment to controller retirement.

Usage: python scripts/check-native-bridge-feedback.py GAME/d3dpoptb.exe
Supply a local Shaman, the cursor target and a completed projectile trip.
Observe the real effect, sound requests, message slots and tooltip visits.
The allocator, terrain refresh, sprite cleanup, sound and formatter are supplied.
See decomp/research/land-bridge-feedback.md for the exact boundaries.
"""
import hashlib
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE, UC_HOOK_MEM_WRITE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1])
cpu, _ = native_cpu(exe)
assert hashlib.sha256((exe.parent / 'levels/constant.dat').read_bytes()).hexdigest() == (
    'e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24')
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x100000)
shaman, stack, stop, tribe = 0x2000000, 0x20fd000, 0x20fe000, 0x89d1c8
slots, size = 0x683b92, 45 * 32


def write(a, fmt, *values):
    cpu.mem_write(a, struct.pack('<' + fmt, *values))


def read(a, fmt='I'):
    return struct.unpack('<' + fmt, cpu.mem_read(a, struct.calcsize('<' + fmt)))[0]


def pos(a):
    return struct.unpack('<HHh', cpu.mem_read(a, 6))


def call(a, *args):
    write(stack, 'I' * (1 + len(args)), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(a, stop, count=1000000, timeout=1000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))
    return cpu.reg_read(UC_X86_REG_EAX)


def hook(cpu, address, length, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    result = 0
    if address == 0x55b5c0:
        formatted.append(read(sp + 12))
    elif address == 0x4ed8a0:
        k, model, owner, point = struct.unpack('<IIII', cpu.mem_read(sp + 4, 16))
        k, model, owner = k & 255, model & 255, owner & 255
        if len(alloc) >= 3:
            assert (k, model) == (7, 3)
        index = 1000 + min(len(alloc), 3)
        result = 0x2010000 + (index - 1000) * 256
        cpu.mem_write(result, bytes(256))
        write(result + 0x24, 'H', index)
        write(result + 0x2a, 'BB', k, model)
        write(result + 0x2f, 'B', owner)
        write(result + 0x3d, 'HHh', *pos(point))
        write(0x890390 + index * 4, 'I', result)
        alloc.append((k, model, owner, result, pos(point)))
    elif address == 0x48a050:
        sounds.append((read(sp + 4), read(sp + 8, 'H')))
    elif address in (0x4edcf0, 0x4ef180):
        retired.append(read(sp + 4))
    elif address in (0x44ddf0, 0x44f2f0):
        changes.append(address)
    cpu.reg_write(UC_X86_REG_EIP, read(sp))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)
    cpu.reg_write(UC_X86_REG_EAX, result)


def notification(cpu, address, *args):
    if address == 0x44d7f0:
        sp = cpu.reg_read(UC_X86_REG_ESP)
        modes.append((read(sp + 4, 'B'), read(sp + 8, 'H'), read(sp + 12, 'h')))
    if address == 0x499d90:
        sp = cpu.reg_read(UC_X86_REG_ESP)
        requests.append((read(sp + 4), read(sp + 8)))
    notices.append((hex(address), hex(cpu.reg_read(UC_X86_REG_EIP))))


def observe(cpu, address, length, user):
    visits.append(hex(address))


for a in (0x44b060, 0x55b5c0, 0x4ed8a0, 0x48a050, 0x4edcf0, 0x4ef180, 0x4ed6f0, 0x4ed640,
          0x44ddf0, 0x44f2f0, 0x4be230, 0x4bdff0):
    cpu.hook_add(UC_HOOK_CODE, hook, begin=a, end=a)
for a in (0x44d7f0, 0x499d90, 0x430bd0, 0x430e40, 0x430e60, 0x430f30, 0x430f70, 0x4af440, 0x4af630):
    cpu.hook_add(UC_HOOK_CODE, notification, begin=a, end=a)
cpu.hook_add(UC_HOOK_MEM_WRITE, notification, begin=slots, end=slots + size - 1)
for a in (0x4c24f0, 0x4c1b80, 0x4c1d10, 0x4c21e0, 0x50ee00):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=a, end=a)

for i in (597, 609):
    write(0x972ba8 + i * 4, 'I', i)
for gate in (0x89c661, 0x98f746, 0x89d17c, 0x89c664, 0x89c66d):
    write(gate, 'B', 0)
formatted, modes = [], []
write(0x89b739, 'I', 0)
write(0x5ca850, 'I', 24)
for cell in (0x4044, 0x403c, 0x4440, 0x3c40, 0x4444, 0x3c3c, 0x443c, 0x3c44):
    alloc, sounds, changes, visits, notices, retired, requests = [], [], [], [], [], [], []
    cpu.mem_write(tribe, bytes(0xc65))
    cpu.mem_write(shaman, bytes(0x100))
    cpu.mem_write(0x683b70, bytes(0x680))
    cpu.mem_write(0x8a03e4, bytes(0x40000))
    write(0x89c6f0, 'B', 0)
    write(0x89c6cf, 'HH', 640, 480)
    write(0x89d17c, 'I', 0)
    write(tribe + 0x89d, 'I', shaman)
    write(tribe + 0xc1f, 'B', 1)
    write(shaman + 0x2a, 'BB', 1, 7)
    write(shaman + 0x3d, 'HHh', 0x4000, 0x4000, 320)
    write(0x96071e + 12, 'B', 0x11)
    write(0x892443, 'I', 0x2092000)
    target = 0x2091000
    end = ((cell & 255) * 256 + 256, (cell & 0xff00) + 256, 0)
    write(target, 'HHh', *end)
    write(0x89ce81, 'B', 12)
    write(0x89c6e7, 'B', 13)
    write(0x87cabc, 'B', 1)
    write(0x87cae2, 'HH', *end[:2])
    assert call(0x4fefe0) == 1, hex(cell)
    call(0x4f4de0, tribe, 12, cell)
    assert read(0x96071e + 12, 'B') == 0x10
    spell = alloc[0][3]
    assert alloc == [(11, 12, 0, spell, end)]
    write(spell + 12, 'I', 0x400)
    call(0x4c14c0, spell)
    assert read(spell + 0x2d, 'B') == 3
    assert sounds == [(shaman, 128)]
    for _ in range(6):
        assert len(alloc) == 1
        call(0x4c1d10, spell)
    assert len(alloc) == 2 and alloc[1][:3] == (8, 1, 0)
    shot = alloc[1][3]
    assert pos(shot + 0x70) == (0x4000, 0x4000, 416)
    assert pos(shot + 0x76) == end
    assert read(spell + 0x2d, 'B') == 2 and read(spell + 0x68, 'H') == 1001
    # The shot has arrived. Supply removal without changing the saved target.
    write(spell + 0x68, 'H', 0)
    call(0x4c1d10, spell)
    bridge = alloc[2][3]
    assert alloc[2:] == [(7, 24, 0, bridge, pos(shot + 0x70))]
    assert pos(bridge + 0x57) == end
    call(0x509c10, bridge)
    assert read(bridge + 0x2c, 'B') == 25
    for _ in range(63):
        assert bridge not in retired
        call(0x50a750, bridge)
    assert retired == [spell, bridge]
    assert visits == ['0x4c24f0', '0x4c1b80'] + ['0x4c1d10'] * 6 + ['0x4c21e0', '0x4c1d10'] + ['0x50ee00'] * 63
    assert len(changes) == 1488 and len(alloc) == 747
    assert sounds == [(shaman, 128), (bridge, 171), (bridge, 41)]
    assert not (notices or formatted or modes) and not any(cpu.mem_read(slots, size))
    print(hex(cell), len(alloc) - 3, len(changes), [cue for _, cue in sounds])

write(tribe + 0xc5e, 'B', 0)
write(tribe + 0x5bd, 'B', 0)
write(shaman + 0x2c, 'B', 0)
index = ((end[1] >> 9) * 128 + (end[0] >> 9)) * 16

def snapshot():
    return (read(0x68c6bb, 'H'), read(0x68c6c0, 'B'), read(0x68c6bf, 'B'), read(0x68c6bd, 'h'))


count = 0
for fps in (12, 24, 60):
    write(0x5ca850, 'I', fps)
    for wet, vehicle, balloon in [(1, 0, False), (0, 1, True), (1, 1, True), (0, 1, False), (1, 1, False)]:
        write(0x8a03e4 + index + 12, 'B', wet)
        write(shaman + 0x9f, 'H', vehicle)
        write(shaman + 0x10, 'I', 0x2000000 if balloon else 0)
        write(0x89b739, 'I', 0)
        cpu.mem_write(0x68c6bb, bytes(8))
        for click in range(2):
            sounds.clear()
            notices.clear()
            formatted.clear()
            requests.clear()
            modes.clear()
            x, y = end[0] - click * 92, end[1] + click * 19
            write(0x87cae2, 'HH', x, y)
            # The approach predicate does not ask for a notification.
            assert call(0x4ff090) == 0
            assert not notices and not requests
            assert call(0x4fefe0) == 0
            ids = ([597] if wet else []) + ([609] if balloon else [])
            assert formatted == ids, (formatted, ids)
            assert requests == [(0x8000 if key == 597 else 0x8000000, key) for key in ids]
            assert modes == [(4 if key == 597 else 10, 0, 3 * fps) for key in ids]
            assert len(notices) == 2 * len(ids)
            assert not sounds and read(0x89b739) == 0
            assert not any(cpu.mem_read(slots, size))
            if ids:
                assert snapshot() == (cell, 8, 1, 3 * fps), snapshot()
                write(0x87cae2, 'HH', 0x1234, 0xabcd)
                for visit in range(1, 3 * fps):
                    write(0x68b69d, 'I', 0)
                    assert call(0x44db60) & 255
                    assert snapshot() == (cell, 8, 1, 3 * fps - visit)
                    assert read(0x68b69d) == 1
                assert call(0x44db60) & 255
            assert snapshot() == (0, 0, 0, 0), snapshot()
            count += 1

print('PASS', count, 'release refusals')
write(shaman + 0x9f, 'H', 0)
write(0x87cae2, 'HH', *end[:2])
for gate, mask in [(0x89c661, 8), (0x98f746, 16), (0x89d17c, 2), (0x89c664, 2),
                   (0x89c664, 4), (0x89c66d, 8), (0x89b739, 0x8000)]:
    requests.clear()
    modes.clear()
    write(gate, 'I' if gate == 0x89b739 else 'B', mask)
    assert call(0x4fefe0) == 0
    assert requests == [(0x8000, 597)]
    assert modes == ([(4, 0, 180)] if gate == 0x89c66d else [])
    assert read(0x89b739) == (mask if gate == 0x89b739 else 0)
    write(gate, 'I' if gate == 0x89b739 else 'B', 0)

# Each enabled message replaces the fixed owner. Neither updates history.
write(shaman + 0x9f, 'H', 1)
write(shaman + 0x10, 'I', 0x2000000)
for history in (0, 0x8000, 0x8000000, 0x8008000):
    write(0x89b739, 'I', history)
    cpu.mem_write(0x68c6bb, bytes(8))
    formatted.clear()
    modes.clear()
    requests.clear()
    assert call(0x4fefe0) == 0
    assert requests == [(0x8000, 597), (0x8000000, 609)]
    seen = [i for flag, i in requests if not flag & history]
    assert formatted == seen
    assert read(0x89b739) == history
    assert snapshot() == ((cell, 8, 1, 180) if seen else (0, 0, 0, 0))

# Unlimited casting still disallows a wet target, bypassing both notices.
write(0x89b739, 'I', 0)
write(tribe + 0x93f, 'B', 8)
requests.clear()
modes.clear()
notices.clear()
assert call(0x4fefe0) == 0
write(0x8a03e4 + index + 12, 'B', 0)
assert call(0x4fefe0) == 1
assert not requests and not modes and not notices and not sounds
assert not any(cpu.mem_read(slots, size))
print('PASS 8 paid casts, 30 refused releases and 13 gate controls')
