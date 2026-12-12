"""Run 004d73e0 through its reservation read and ordinary overlap return.

Usage: python -B scripts/check-native-idle-reservation.py D3DPopTB.exe
The synthetic person has coincident position and goal, with +0c bit 2 set.
No calls are intercepted. Later slot and gesture branches are outside this case.
"""
import hashlib
import struct
import sys
from pathlib import Path

from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import native_cpu

if not __debug__ or len(sys.argv) != 2:
    raise SystemExit('Run with assertions enabled and a path to D3DPopTB.exe')
exe = Path(sys.argv[1]).resolve()
digest = hashlib.sha256(exe.read_bytes()).hexdigest()
assert digest == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
cpu, _ = native_cpu(exe)
person, stack, stop = 0x2000000, 0x2010000, 0x201F000
cpu.mem_map(person, 0x20000)


def call(address):
    cpu.mem_write(stack, struct.pack('<II', stop, person))
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.reg_write(UC_X86_REG_EAX, 0xFFFFFFFF)
    cpu.emu_start(address, stop, count=1000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return cpu.reg_read(UC_X86_REG_EAX)


checked = 0
for owner in range(256):
    cpu.mem_write(person + 0xAF, bytes([owner]))
    assert call(0x4F2480) == owner
    for flags in (0, 0x800):
        for initial in (0, 123, 65535):
            record = bytearray(179)
            struct.pack_into('<II', record, 0x0C, 4, flags)
            record[0x2A:0x2D] = bytes([1, 2, 19])
            record[0x7D] = 17
            struct.pack_into('<H', record, 0x87, initial)
            record[0xAF] = owner
            cpu.mem_write(person, bytes(record))
            assert call(0x4D73E0) & 255 == 0
            if not owner and not flags:
                struct.pack_into('<H', record, 0x87, (initial + 1) & 65535)
            assert cpu.mem_read(person, len(record)) == record, (owner, flags, initial)
            checked += 1
print(f'PASS {digest}, 256 reservation reads and {checked} complete overlap returns')
