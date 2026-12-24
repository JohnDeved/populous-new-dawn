"""Controlled Ghost Army defeat. Exercise 004ecac0 → 00418e30 → 0041b8b0
through real person deletion, including active and map-cell unlinking.
Supply class-1 records, omit UI and sky effects, intercept sound, puff allocation
and network result only. Run with the project oracle and d3dpoptb.exe.
"""
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

GHOST = 0x800
YELLOW = 2


def tribe(owner):
    return 0x89d1c8 + owner * 0xc65


def check(yellow, multiplayer):
    cpu, _ = native_cpu(Path(sys.argv[1]))
    base, stack, stop = 0x2000000, 0x201d000, 0x201e000
    cpu.mem_map(base, 0x20000)
    events = []

    def read(address, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))

    def call(address):
        write(stack, 'I', stop)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=500000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop

    def observe(cpu, address, size, data):
        sp = cpu.reg_read(UC_X86_REG_ESP)
        if address in (0x4ef180, 0x4d4b50, 0x4edcf0):
            events.append((address, read(sp + 4)))
            return  # Execute deletion.
        if address == 0x4ed8a0:
            assert (read(sp + 4, 'B'), read(sp + 8, 'B')) == (7, 32)
        cpu.reg_write(UC_X86_REG_EAX, 0)
        cpu.reg_write(UC_X86_REG_EIP, read(sp))
        cpu.reg_write(UC_X86_REG_ESP, sp + 4)

    for address in (0x4ef180, 0x4d4b50, 0x4edcf0, 0x48a050, 0x4ed8a0, 0x4164b0):
        cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)

    # Real Blue and Green people prevent a terminal result. The Blue ghost
    # shares the cell with Yellow and must survive the very same traversal.
    actors = [(YELLOW, model, flags) for model, flags in yellow]
    actors[1:1] = [(0, 2, 0), (0, 3, GHOST), (3, 2, 0)]
    pointers = [base + 256 * i for i in range(len(actors))]
    write(0x890324, 'I', base)
    write(0x8a03ea, 'H', 1)  # Cell zero head.
    for i, (owner, model, flags) in enumerate(actors):
        p = pointers[i]
        after = i + 1 < len(actors)
        write(0x890390 + 4 * (i + 1), 'I', p)
        write(p, 'II', p - 256 if i else 0, p + 256 if after else 0)
        write(p + 0xc, 'II', 0x20000, 0x20000000 | flags)
        write(p + 0x20, 'HHH', i + 2 if after else 0, i, i + 1)
        write(p + 0x2a, 'BB', 1, model)
        write(p + 0x2f, 'B', owner)
        write(p + 0x6e, 'h', 1000)
    write(0x89c661, 'I', 8 if multiplayer else 0)
    write(0x96eac0, 'B', 4)
    for i in range(4):
        write(tribe(i) + 0xc20, 'B', 1)
        write(tribe(i) + 0xc22, 'B', i)
    write(tribe(1) + 0x949, 'I', 97)  # Red already defeated.
    write(tribe(YELLOW) + 0x93d, 'I', 0x10000)  # Omit sky and reveal.

    population = sum(not flags & GHOST for _, flags in yellow)
    for turn in (31, 32, 48):
        write(0x89d188, 'I', turn)
        write(0x89d17c, 'I', 32)  # Count-only rebuild.
        write(0x89c6f0, 'B', 1)
        call(0x4ecac0)
        assert read(tribe(YELLOW) + 0x91d) == population
        write(0x89d17c, 'I', 0)
        write(0x89c6f0, 'B', 0)
        call(0x418e30)
        defeated = turn >= 32 and population == 0
        expected = [
            p for p, (owner, _, _) in zip(pointers, actors) if defeated and owner == YELLOW
        ]
        assert events == [
            (address, p) for p in expected for address in (0x4ef180, 0x4d4b50, 0x4edcf0)
        ], (turn, events, expected)
        assert read(tribe(YELLOW) + 0x949) == (turn - 31 if defeated else 0)
        assert read(0x969dce) == int(defeated and not multiplayer)
        for p in expected:
            assert read(p + 0x2a, 'B') == 0 and read(p + 0xc) & 1
            assert not read(p + 0xc) & 0x20000 and read(p + 0x2e, 'B') == 3
        active, cell = read(0x890324), read(0x8a03ea, 'H')
        for p in pointers:
            if p not in expected:
                assert active == p and cell == read(p + 0x24, 'H'), (turn, hex(p), hex(active), cell)
                assert read(p + 0x2a, 'B') == 1
                active, cell = read(p + 4), read(p + 0x20, 'H')
        assert active == cell == 0


for roster in (
    [], [(7, 0)], [(2, GHOST)], [(2, GHOST), (7, 0)],
    [(model, GHOST) for model in (2, 3, 4, 5, 6, 7)],
):
    for multi in (False, True):
        check(roster, multi)
print('Passed 10 controlled campaign and multiplayer rosters at turns 31, 32 and 48')
