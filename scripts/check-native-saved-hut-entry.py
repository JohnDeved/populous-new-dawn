"""Exercise the saved completed-Hut branch of 0043d0e0 on supplied actors."""
import struct
import sys
from pathlib import Path
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import native_cpu

cpu, identity = native_cpu(Path(sys.argv[1]))
cpu.mem_map(0x2000000, 0x20000)
person, hut, stack, stop = 0x2000000, 0x2000100, 0x201D000, 0x201E000
pool = 0x938830


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))


def visit(location, model=2, owner=3, full=False, flags=0, occupied=None, dismantling=False, vacant=False):
    cpu.mem_write(person, bytes(512))
    cpu.mem_write(pool, bytes(8000))
    write(0x96AA78, "HH", 1, 799 if full else 0)
    if full:
        for index in range(1, 800):
            write(pool + index * 10 + 2, "H", 1)
    write(0x890390 + 71 * 4, "I", hut)
    write(0x890390 + 5 * 4, "I", person)
    write(hut + 0x24, "H", 71)
    write(hut + 0x2A, "BBB", 2, 1, 2)
    write(hut + 0x9D, "B", 0x80 if dismantling else 0)
    write(hut + 0x2F, "B", owner)
    write(person + 0x24, "H", 5)
    write(person + 0x2A, "BBB", 1, model, 10)
    write(person + 0x2F, "B", 3)
    write(person + 0x10, "II", flags, 0x02000400)
    write(person + 0x83, "H", location)
    write(person + 0xA6, "B", 5)
    if location:
        cell = (((location - 1) & 254) >> 1) + (((location - 1) & 0xFE00) >> 2)
        write(0x8A03E4 + cell * 16, "I4xH", 0 if vacant else 512, 0 if vacant else 71)
    if occupied is not None:
        write(person + 0x0C, "I", 0x800000)
        write(person + 0x3D, "HH", ((occupied - 1) & 254) << 8, (occupied - 1) & 0xFE00)
    write(stack, "II", stop, person)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x43D0E0, stop, timeout=1000000, count=200000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return (cpu.reg_read(UC_X86_REG_EAX) & 255, read(person + 0x83, "H")[0],
            read(person + 0x14, "I")[0], read(person + 0xA6, "B")[0],
            read(person + 0x8B, "H")[0], read(pool + 10, "BBHHHH"), read(0x96AA78, "HH"))


count = 0
for loc in (1, 33391, 36953, 0xFEFF):
    for model in range(1, 8):
        for flags in (0, 0x800):
            allowed = int(model >= 2 or flags != 0)
            result = visit(loc, model, flags=flags)
            assert result == (allowed, 0, 0x400, 0 if allowed else 5, allowed,
                              (8, 32, 1, 0, 71, 0) if allowed else (0,) * 6,
                              (2, allowed)), result
            count += 1
    assert visit(loc, owner=2) == (0, 0, 0x400, 5, 0, (0,) * 6, (1, 0))
    assert visit(loc, full=True) == (0, 0, 0x400, 5, 0, (0, 0, 1, 0, 0, 0), (1, 799))
    assert visit(loc, occupied=loc) == (0, 0, 0x400, 5, 0, (0,) * 6, (1, 0))
    assert visit(loc, occupied=1025) == (1, 0, 0x400, 0, 1, (8, 32, 1, 0, 71, 0), (2, 1))
    assert visit(loc, dismantling=True) == (1, 0, 0x400, 0, 1, (10, 32, 1, 0, 71, 0), (2, 1))
    assert visit(loc, vacant=True) == (0, 0, 0x400, 5, 0, (0,) * 6, (1, 0))
    count += 6
assert visit(0) == (0, 0, 0x2000400, 5, 0, (0,) * 6, (1, 0))
print(f"PASS: {count + 1} completed-Hut controls through 0043d0e0, {identity}")
