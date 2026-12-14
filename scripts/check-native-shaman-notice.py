"""Exercise the local Shaman death notice in the supplied executable.

Usage: python scripts/check-native-shaman-notice.py GAME/d3dpoptb.exe
004d5cf0 calls the real 00499d90 and slot allocator. Supply effect allocation,
terrain and unrelated bookkeeping. Observe audio and modal calls at entry.
Advance the presentation timer explicitly, without wall-clock or drawing claims.
"""
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import native_cpu

cpu, _ = native_cpu(Path(sys.argv[1]))
cpu.mem_map(0x2000000, 0x20000)
source, link, fake = 0x2002000, 0x2003000, 0x2004000
stack, stop = 0x201d000, 0x201e000
slot, seed = 0x683b92, 0xabcdef01
requests, sounds, popups = [], [], []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(address, *args):
    write(stack, 'I' * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, timeout=1000000, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))


def intercept(cpu, address, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    result = 0
    if address == 0x499d90:
        requests.append((read(sp + 4, 'I'), read(sp + 8, 'I')))
        return  # Keep executing the notification code.
    if address == 0x48a050:
        sounds.append(read(sp + 8, 'I'))
    elif address == 0x4ed8a0:
        result = fake
    elif address == 0x44e940:
        result = 240
    elif address == 0x44f980:
        result = 1
    elif address == 0x4ffb90:
        result = 0x2005000
    elif address == 0x4af440:
        popups.append((visit, read(sp + 4, 'I') & 255, read(sp + 8, 'I')))
    elif address == 0x4af630:
        assert read(sp + 4, 'B') == 0
    cpu.reg_write(UC_X86_REG_EAX, result)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


for address in (0x4ed8a0, 0x4ed6f0, 0x4ed640, 0x4ee470, 0x44e940, 0x44f980, 0x4eeff0,
                0x48a050, 0x4d5fe0, 0x41b550, 0x4a3960, 0x499d90, 0x4d4b50, 0x4da0f0,
                0x4edcf0, 0x4ffb90, 0x4af440, 0x4af630, 0x4afac0, 0x44ff80):
    cpu.hook_add(UC_HOOK_CODE, intercept, begin=address, end=address)

gates = {
    'noHints': (0x89c66d, 8), 'game2': (0x89d17c, 2), 'land8': (0x89c661, 8),
    'land25': (0x89c664, 2), 'land26': (0x89c664, 4), 'playback': (0x98f746, 16),
}
for mode in ('expiry', 'close', 'repeat', 'delay', 'noSite', 'enemy', 'seen', 'prior', 'prison', 'prisonControl', *gates):
    sounds.clear()
    requests.clear()
    popups.clear()
    for gate, bits in gates.values():
        write(gate, 'B', 0)
    if mode in gates:
        address, bits = gates[mode]
        write(address, 'B', bits)
    cpu.mem_write(0x683b70, bytes(0x680))
    write(0x89bc72, 'I', seed)
    write(0x6841e8, 'H', 7)
    write(0x89c669, 'I', 0)
    write(0x89c6cf, 'HH', 640, 480)
    write(0x89c6f0, 'B', 0)
    history = 0x1000 if mode == 'seen' else 16 if mode == 'prior' else 0
    write(0x89b739, 'I', history)
    write(0x89d1c8 + 0x93d, 'I', 0x10000 if mode == 'noSite' else 0)
    for _ in range(2 if mode == 'repeat' else 1):
        cpu.mem_write(source, bytes(256))
        write(source + 0x2b, 'B', 7)
        write(source + 0x2d, 'B', int(mode == 'delay'))
        write(source + 0x2f, 'B', int(mode == 'enemy'))
        write(source + 0xb0, 'B', 255)
        write(source + 0x3d, 'HHh', 4352, 55040, 240)
        if mode in ('prison', 'prisonControl'):
            # Mission 15 records 168 (Prison) and 169 (blue Shaman). Supply
            # their shared cell and let 00419880 determine the site flag.
            tribe, prison = 0x89d1c8, 0x2006000
            cell = 0x8a03e4 + ((0x12 << 8) | (0x74 << 1)) * 4
            write(cell, 'I', 0x200)
            write(cell + 8, 'H', 168)
            write(0x890390 + 168 * 4, 'II', prison, source)
            write(prison + 0x24, 'H', 168)
            write(prison + 0x2a, 'BBB', 2, 19, 2)
            write(prison + 0x2f, 'B', 2)
            write(prison + 0x3d, 'HHh', 29696, 4608, 405)
            write(source + 0x24, 'H', 169)
            write(source + 0x2a, 'BBB', 1, 7, 10)
            write(source + 0x3d, 'HHh', 29952, 4864, 405)
            write(tribe + 0x89d, 'I', source)
            write(0x96aa78, 'H', 1)
            call(0x419880, tribe)
            assert read(source + 0x2c, 'B') == 42
            assert read(tribe + 0x93d, 'I') == 0x10000
            # Supply the Lightning handoff. Clear only the flag for the
            # counterfactual, independently of previous state and attacker.
            write(source + 0x7d, 'B', 42)
            write(source + 0x2c, 'B', 3)
            write(source + 0xb0, 'B', 2)
            if mode == 'prisonControl':
                write(tribe + 0x93d, 'I', 0)
        write(0x892443, 'I', link)
        call(0x4d5cf0, source)
    count = 0 if mode in ('delay', 'noSite', 'enemy', 'game2', 'prison') else 2 if mode == 'repeat' else 1
    assert requests == [(0x1000, 593)] * count, mode
    shown = mode in ('expiry', 'close', 'repeat', 'prior', 'prisonControl')
    assert read(0x89b739, 'I') == (history | (0x1000 if shown else 0)), mode
    assert read(0x89bc72, 'I') == (3288338684 if shown else seed), mode
    assert read(0x6841e8, 'H') == 7 + shown and sounds == [227] * shown, mode
    fields = [read(slot + off, fmt) for off, fmt in
              [(32, 'B'), (18, 'H'), (33, 'I'), (16, 'h'), (28, 'H'), (8, 'i'), (12, 'i')]]
    assert fields == ([3, 593, 0x202d1, 48, 7, 3412, 1268] if shown else [0] * 7), (mode, fields)
    print(json.dumps(dict(mode=mode, requests=requests, slot=fields, cues=sounds)))
    if mode in ('expiry', 'close'):
        call(0x431a80)
        end = 11 if mode == 'close' else 48
        for visit in range(1, end + 1):
            write(0x683b84, 'I', 0xffffffff)
            call(0x4314c0)
            assert popups == ([(10, 0, 593)] if visit >= 10 else [])
            assert read(slot + 32, 'B') == (3 if visit < end else 0)
            if visit == 10 and mode == 'close':
                call(0x431bb0, 0)
                assert read(slot + 33, 'I') & 8
        print(json.dumps(dict(mode=mode, popup=popups, removed=end)))
