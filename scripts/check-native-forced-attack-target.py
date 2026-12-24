"""Check opcode 1221's target mode and the periodic forced-attack caller.

Usage: python scripts/check-native-forced-attack-target.py EXE
Supplied tribe and person records, command words and visit turns. The original
allocates, prepares and attaches its own orders. Hooks only record calls.
"""
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

cpu, identity = native_cpu(Path(sys.argv[1]))
script, shaman, warrior = 0x2000000, 0x2004000, 0x2004100
stack, stop = 0x201D000, 0x201E000
blue, red, pool, cursor = 0x89D1C8, 0x89D1C8 + 0xC65, 0x938830, 0x96AA78
mode = red + 0x941
unrelated = 0x80000102
point_mode, shaman_mode = unrelated | 0x40, unrelated | 0xC0
cpu.mem_map(script, 0x20000)
dispatch, allocate, prepare = 0x41CC20, 0x436C20, 0x438730
attach = [0x436CA0, 0x436D00]
issued = [dispatch, allocate, prepare, *attach]
seen = []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt="I"):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def observe(machine, address, size, data):
    seen.append(address)


for entry in [0x41CA10, *issued]:
    cpu.hook_add(UC_HOOK_CODE, observe, begin=entry, end=entry)


def call(entry, *args):
    seen.clear()
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(entry, stop, count=500_000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


def target(present):
    write(blue + 0x89D, "I", shaman if present else 0)
    write(blue + 0x881, "I", shaman if present else 0)
    write(blue + 0x91D, "I", int(present))
    write(warrior + 4, "I", shaman if present else 0)


def reset(present=True):
    cpu.mem_write(blue, bytes(4 * 0xC65))
    cpu.mem_write(shaman, bytes(512))
    cpu.mem_write(pool, bytes(800 * 10))
    write(cursor, "H", 1)
    write(0x89C6F0, "B", 0)
    write(0x89D188, "I", 9)
    write(0x890324, "I", warrior)
    for p, tribe, owner, model, number in [(shaman, blue, 0, 7, 90), (warrior, red, 1, 3, 101)]:
        write(0x890390 + 4 * number, "I", p)
        write(p + 0x24, "H", number)
        write(p + 0x2A, "BBBxxB", 1, model, 19, owner)
        write(p + 0x6C, "hh", 1000, 1000)
        write(p + 0x3D, "HHh", 256, 256, 128)
        write(tribe + 0x881, "I", p)
        write(tribe + 0x91D, "I", 1)
        write(tribe + 0xC20, "B", 1)
        write(tribe + 0xC22, "B", owner)
    write(shaman, "I", warrior)
    write(red + 0x911, "HH", 512, 1024)
    target(present)
    write(mode, "I", unrelated if present else unrelated | 0x80)


def command(on=True):
    write(script, "3H", 1006, 1221, 1022 if on else 1023)
    write(script + 0x3104, "I", script)
    call(0x48CC60, red, script)


def check(flags, slot, calls):
    assert read(mode) == flags and seen == calls, (hex(read(mode)), seen)
    assert read(cursor, "H") == slot + 1
    order = pool + 10 * slot
    assert read(order + 2, "H") == 1
    if slot > 1:
        assert read(order - 10 + 2, "H") == 0
    if flags & 0x80:
        assert read(order, "B") == 28 and read(order + 6, "H") == 90
    else:
        assert read(order, "B") == 3


def visit(turn, flags, slot, calls=()):
    write(0x89D188, "I", turn)
    call(0x41CB40)
    check(flags, slot, list(calls))


reset()
command()
check(shaman_mode, 1, [0x41CA10, *issued])
visit(16, shaman_mode, 1)
visit(32, shaman_mode, 1)
target(False)
visit(47, shaman_mode, 1)
visit(48, point_mode, 2, issued)
visit(64, point_mode, 2)
target(True)
visit(80, shaman_mode, 3, issued)
write(mode, "I", shaman_mode | 0x400)
visit(96, shaman_mode, 4, issued)
visit(112, shaman_mode, 4)
command(False)
assert read(mode) == unrelated | 0x80 and not seen
target(False)
visit(128, unrelated | 0x80, 4)

reset(False)
command()
check(point_mode, 1, [0x41CA10, *issued])
write(mode, "I", point_mode | 0x400)
visit(16, point_mode | 0x400, 1)
target(True)
visit(32, shaman_mode, 2, issued)  # Both reasons, one replacement.
for address, fmt in [(red + 0xC20, "B"), (red + 0x949, "I")]:
    active = read(address, fmt)
    write(address, fmt, 1 - active)
    write(mode, "I", shaman_mode | 0x400)
    target(False)
    visit(64, shaman_mode | 0x400, 2)
    write(address, fmt, active)

reset()
command()
write(mode, "I", shaman_mode | 0x400)
target(False)
visit(16, point_mode | 0x400, 2, issued)
visit(32, point_mode, 3, issued)
visit(64, point_mode, 3)

# The bit changes only on allocation, not on opcode entry or a failed retry.
for present in (False, True):
    for case in ("empty", "dead", "blocked", "full"):
        reset(present)
        if case == "empty":
            write(red + 0x881, "I", 0)
            write(red + 0x91D, "I", 0)
            write(0x890324, "I", read(blue + 0x881))
            write(shaman, "I", 0)
        elif case == "dead":
            write(warrior + 0x6E, "h", 0)
        elif case == "blocked":
            write(warrior + 0x2C, "B", 20)
        else:
            for index in range(800):
                write(pool + 10 * index + 2, "H", 1)
        before = read(mode) | 0x40
        command()
        expected = [dispatch, allocate, *attach] if case == "full" else [dispatch]
        assert seen == [0x41CA10, *expected] and read(mode) == before
        write(mode, "I", before | 0x400)
        write(0x89D188, "I", 32)
        call(0x41CB40)
        assert seen == expected and read(mode) == before
        assert read(cursor, "H") == 1

print(f"PASS: forced attack target changes, retry, guards and eight allocation controls ({identity['sha256']})")
