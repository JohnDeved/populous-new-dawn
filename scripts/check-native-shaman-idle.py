"""Recheck the Mission 1 Shaman neighbor scan and its downstream RNG boundary.

Run python -B scripts/check-native-shaman-idle.py EXE. The supplied positions
come from #1551. Each visit starts independently. No calls are intercepted.
"""
import hashlib
from pathlib import Path
import struct
import sys

from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1])
assert hashlib.sha256(exe.read_bytes()).hexdigest() == (
    "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
)
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x20000)
stack, stop = 0x201e000, 0x201f000
# Shaman and six Braves, in original search order. One occupant per cell.
positions = {
    30: (4352, 55040),
    18: (3840, 55552),
    16: (4864, 55552),
    14: (4864, 55040),
    17: (4864, 54528),
    15: (3840, 54528),
    13: (3840, 55040),
}


def person(index):
    return 0x2000000 + 256 * index


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def run(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=50000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


def visit(counter, *, model=7, limit=1, first_tribe=0, first_substate=5):
    cpu.mem_write(0x8a03e4, bytes(0x40000))
    write(0x890390, "I", 0)
    for index, (x, y) in positions.items():
        p = person(index)
        cpu.mem_write(p, bytes(256))
        write(0x890390 + 4 * index, "I", p)
        write(0x8a03e4 + 16 * ((y >> 9) * 128 + (x >> 9)) + 6, "H", index)
        write(p + 0x24, "H", index)
        write(p + 0x3d, "HH", x, y)
        if index == 30:
            write(p + 0x2a, "6B", 1, model, 19, 8, counter, 0)
        else:
            substate, tribe = (first_substate, first_tribe) if index == 18 else (5, 0)
            write(p + 0x2a, "6B", 1, 2, 19, substate, 0, tribe)
            write(p + 0x0c, "I", 0x20000)

    # A follower already in substate 9 must not count as a new reaction.
    def fields(index):
        p = person(index)
        return read(p + 0x2d, "B"), read(p + 0x57, "H"), read(p + 0x0c, "I")

    before = {index: fields(index) for index in positions}
    run(0x4e0270, person(30), limit)
    return [(index, *fields(index)) for index in positions if fields(index) != before[index]]


first = [(18, 9, 768, 0x40021080)]
second = [(16, 9, 1280, 0x40021080)]
for counter in range(110, 143):
    assert visit(counter) == (first if counter % 8 == 0 else [])
    assert visit(counter, model=2) == []
    assert visit(counter, limit=0) == []
    if counter % 8 == 0:
        assert visit(counter, first_tribe=1) == second
for substate in range(12):
    assert visit(112, first_substate=substate) == (first if substate in (5, 7, 8) else second)
print("PASS: 33 independent visits, 70 controls and 12 first-follower substates")


def draw(value):
    v = (value * 0x24a1 + 0x24df) & 0xffffffff
    return (v >> 13) | ((v << 19) & 0xffffffff)


# Compare steady state 19 visits. Supply an already initialized pose and
# timer, independently of the Shaman's counter and the original frame clock.
for seed in (3549007374, 0, 1, 0xffffffff, 0x87654321):
    for counter in (31, 32, 33, 64, 96, 128, 160, 192, 224, 255, 0):
        for admitted in (False, True):
            assert visit(112, limit=int(admitted)) == (first if admitted else [])
            p = person(18)
            write(p + 0x2e, "B", counter)
            write(p + 0x0c, "I", read(p + 0x0c, "I") & ~0x40000000)
            write(p + 0x70, "H", 20)
            write(p + 0x33, "H", 64 if admitted else 48)
            write(0x89d1c8 + 0x89d, "I", person(30))
            write(0x89d178, "I", seed)
            write(0x89bc72, "I", 1234)
            run(0x4d73e0, p)
            expected = draw(draw(seed)) if not admitted and counter % 32 == 0 else seed
            assert read(0x89d178, "I") == expected
            if admitted:
                assert read(p + 0x70, "H") == 19
print("PASS: 110 native resting visits distinguish the gameplay RNG schedules")
