"""Run a Firewarrior's automatic attack through selection and pursuit setup.

Usage: python scripts/check-native-passenger-combat.py EXE
Supplies flat land, records, command 21 and imported animation lengths. All
calls execute until dispatch or early return, before any firing animation.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import ROOT, configure_native_constants, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x20000)
base, order, counts, stack, stop = 0x2000000, 0x2001000, 0x2008000, 0x201D000, 0x201E000
x, y = 8704, 9216
dispatch, early = 0x51A8DB, 0x51BE34


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


# The animation setter in 004d4ee0 needs the loaded counts. These bytes are
# independently compared to the two original banks in original-animation-count-handoff.
lengths = json.loads((ROOT / "app/original-units.json").read_text())["frameCounts"]
assert hashlib.sha256(bytes(lengths)).hexdigest() == (
    "608e09881a12aa927f2c4830d300648957d794e1a180d8ec9e0f2176d296ce2e"
)
write(0x59DF44, "I", counts)
for index, length in enumerate(lengths):
    write(counts + 6 * index + 1, "B", length)
land = bytearray(16384 * 16)
for cell in range(16384):
    struct.pack_into("<h", land, cell * 16 + 4, 128)


def register(index, model, tribe, offset, kind=1):
    p = base + 256 * index
    write(0x890390 + 4 * index, "I", p)
    write(p + 0x24, "H", index)
    write(p + 0x2A, "BBB", kind, model, 17)
    write(p + 0x2F, "b", tribe)
    write(p + 0x3D, "HHh", x + offset, y, 128)
    write(p + 0x6E, "h", 1000)
    head = 0x8A03E4 + (((x + offset) >> 9) + (y >> 9) * 128) * 16 + 6
    write(p + 0x20, "H", read(head, "H"))
    write(head, "H", index)
    return p


def observe(c, address, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if address in (dispatch, early):
        c.emu_stop()
    elif address == 0x51C3C0:
        scans.append((read(sp + 16, "B"), read(read(sp + 8, "I") + 8, "H")))
    elif address == 0x520300:
        prepared.append(read(sp + 12, "H"))
    else:
        calls.append(address)


scans, prepared, calls = [], [], []
for entry in (0x51C3C0, 0x51D0B0, 0x520300, 0x4D4EE0, 0x4E9D80, 0x435550, dispatch, early):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=entry, end=entry)


def check(seat, distance, expected, *, specialist=None, fallback=False):
    scans.clear()
    prepared.clear()
    calls.clear()
    cpu.mem_write(0x8A03E4, bytes(land))
    cpu.mem_write(0x890390, bytes(4096))
    cpu.mem_write(base, bytes(5 * 256))
    cpu.mem_write(0x9608B6, bytes(4))
    write(0x89D17C, "I", 0)
    write(0x89C6F0, "B", 0)
    source = register(1, 6, 0, 0)
    warrior = register(2, 3, 2, distance)
    aboard = seat != "land"
    airborne = seat == "airborne"
    if aboard:
        register(3, 3 if airborne else 1, 0, 0, kind=4)
        write(source + 0x9F, "H", 3)
    if specialist:
        reserved = register(4, specialist, 2, -1450)
        write(reserved + 0x10, "I", 0x200000)
    write(source + 0x2C, "BBB", 10, 0, 248)
    write(source + 0x30, "B", 17)
    write(source + 0x0C, "III", 0x20000, 0x28000100 | (0x2000000 if airborne else 0), 0x40000)
    write(source + 0x33, "HHhBB", 40, 0, 7, 3, 18)
    write(source + 0x4F, "HH", x + 1500, y)
    write(source + 0x5F, "h", 60)
    write(source + 0x76, "H", 0x110)
    write(source + 0xA7, "B", 21)
    write(order, "BBHHHH", 21, 32, 3, 0, ((x >> 8) & 254) | (y & 0xFE00), 0x0606)
    write(stack, "III", stop, source, order)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x51A2A0, stop, count=1_000_000)

    wanted = [(int(aboard), 0x0606)]
    if fallback:
        wanted.append((0, 0x0808))
    if expected:
        wanted.append((0, 0))  # Periodic local rescan at counter 248.
    assert scans == wanted, (seat, distance, specialist, scans)
    assert calls.count(0x51D0B0) == len(scans)
    assert cpu.reg_read(UC_X86_REG_EIP) == (dispatch if expected else early)
    assert prepared == ([expected] if expected else [])
    assert read(source + 0x89, "H") == expected
    assert read(source + 0x2D, "B") == (10 if expected else 0)
    assert read(source + 0x9F, "H") == (3 if aboard else 0)
    assert 0x435550 not in calls
    halt = bool(expected) and not airborne
    assert read(source + 0x5F, "h") == (0 if halt else 60)
    assert calls.count(0x4D4EE0) == calls.count(0x4E9D80) == int(halt)
    assert read(warrior + 0x32, "B") == (48 if expected == 2 else 0)
    if specialist:
        assert read(reserved + 0x32, "B") == (48 if expected == 4 else 0)
    if expected:
        assert read(base + 256 * expected + 0x10, "I") & 0x200000


for seat in ("boat", "airborne", "land"):
    check(seat, 1152, 2)
    check(seat, 1153, 2, fallback=seat != "land")
    check(seat, 2700, 0, fallback=True)
    for specialist in (6, 7, 8):
        check(seat, 1400, 2 if seat == "land" else 4, specialist=specialist)
print(f"PASS: 18 native command-21 selection and pursuit cases ({identity['sha256']})")
