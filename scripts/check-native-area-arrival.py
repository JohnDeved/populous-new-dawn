"""Check command 19 area arrival and its range helper with supplied positions.
Usage: python -B scripts/check-native-area-arrival.py EXE
No interception. No level loader, path choice, target selection or combat.
"""
import ctypes
from pathlib import Path
import struct
import sys

if sys.platform == "darwin":
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b"hw.cachelinesize", ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit("Native probe blocked: hw.cachelinesize unavailable to this Python process")

from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
configure_native_constants(cpu, exe)
person, order, owner, stack, stop = 0x2000000, 0x2000200, 0x2000300, 0x200E000, 0x200F000
cpu.mem_map(person, 0x10000)


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def call(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=10000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return cpu.reg_read(UC_X86_REG_EAX) & 255


def check(x, y, h, goal, circle, expected, building=0, flags=0):
    write(person + 0x2A, "BB", 1, 6)
    write(person + 0x3D, "HHh", x, y, h)
    write(person + 0x10, "I", 0x80000 if goal else 0)
    if goal:
        write(person + 0x4F, "HH", *goal)
    write(order, "BBHHHH", 19, 0, 1, 0, 64275, 0)
    write(0x89D17C, "I", flags)
    cell = 0x8A03E4 + 16 * ((y >> 9) * 128 + (x >> 9))
    write(cell, "I", 512 if building else 0)
    write(cell + 8, "H", 0x400 | 96)
    write(0x890390 + 96 * 4, "I", owner)
    write(owner + 0x2A, "BB", 2, building)
    actual = call(0x5200F0, person), call(0x438AF0, person, order)
    assert actual == (circle, expected), (actual, circle, expected, x, y, h)


# Mission 10. Brave 121 trains at 98, moves to the bank, then targets Tower 65.
check(6066, 63811, 120, (4864, 63872), 9, 1)
# Chromium followed the same clicks with a later start and different unit ID.
check(6124, 63841, 96, (4864, 63872), 9, 1)
check(7616, 0, 1, (4864, 63872), 9, 0)
# Packed center (4864, 64256), both axes, including exact boundary and Tower bonus.
count = 3
for height, model, flags, length in [
    (-1, 0, 0, 9), (120, 1, 0, 9), (120, 4, 0, 13), (921, 0, 0, 17), (120, 0, 2, 19)
]:
    for delta, expected in [(-1, 1), (0, 0)]:
        distance = length * 256 + 56 + delta
        for dx, dy in [(distance, 0), (0, -distance)]:
            check(4864 + dx, 64256 + dy, height, None, length, expected, model, flags)
            count += 1
print(identity["sha256"], count, "area and circle comparisons passed")
