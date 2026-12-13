"""Run Tutorial mana, knowledge and training-marker commands in the original EXE.

Usage: python -B scripts/check-native-tutorial-training.py /path/to/d3dpoptb.exe
The caller supplies the command cursor, initial masks and the trigger cell.
No dispatch leaves are intercepted. The test stops before cloning or training.
"""
import hashlib
from pathlib import Path
import struct
import sys

from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"


def verified(name, digest):
    data = (exe.parent / "levels" / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    return data


header = verified("levl2079.hdr", "58a80720a75c6c7018e4e8e95c1e1e3d87de1038e524b8a712a1bc905a40f641")
script = verified("cpscr057.dat", "cdb5d7abd327933ac22e7824aebae70a60faa504049d05d8ff32dedc730d3603")
level = verified("levl2079.dat", "22bd7ec9aa287245d8a41f42f40f468f06f09663304b87c8ccf75e15101068d8")
program, trigger, stack, stop = 0x2000000, 0x2010000, 0x201E000, 0x201F000
cpu.mem_map(program, 0x20000)
cpu.mem_write(program, script)
cpu.mem_write(0x89B741, header)


def put(address, value, width=4):
    cpu.mem_write(address, value.to_bytes(width, "little"))


def get(address, width=4):
    return int.from_bytes(cpu.mem_read(address, width), "little")


def command(index, opcode, following):
    address = program + 2 * index
    assert (get(address, 2), get(address + 2, 2)) == (1006, opcode)
    put(program + 0x3104, address)
    cpu.mem_write(stack, struct.pack("<III", stop, 1, program))
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x48CC60, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    assert get(program + 0x3104) == program + 2 * following


put(program + 0x3100, program + 8192)
put(0x89DB1D, 0)
for expected in (500, 1000, 1500):
    command(343, 1138, 347)
    assert get(0x89DB1D) == expected

for seed in (int.from_bytes(header[:4], "little"), 0, 0x80000004, 0xFFFFFFFF):
    cpu.mem_write(0x96070A, header[:112])
    put(0x96070A, seed)
    for index, bits in ((1053, 4), (1057, 12), (1053, 12), (1057, 12)):
        command(index, 1144, index + 4)
        assert get(0x96070A) == seed | bits
        assert bytes(cpu.mem_read(0x96070E, 108)) == header[4:112]

# 004fbf40 follows the slot table at the marker's coarse cell.
start = 0x14043 + 112 * 55
assert level[start:start + 2] == bytes((6, 6))
put(trigger + 0x2A, 0x606, 2)
put(trigger + 0x6D, 1, 1)
put(0x890390 + 113 * 4, trigger)
cell = 0x8A03EA + 16 * (125 + 128 * 51)
for occupant, flags in ((0, 1), (113, 3)):
    put(cell, occupant, 2)
    command(1061, 1151, 1064)
    assert get(trigger + 0x6D, 1) == flags
print("PASS: three mana credits, 16 permanent-mask writes and empty/occupied marker 1")
