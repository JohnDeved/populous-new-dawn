"""Exercise the successful Load selection loop and the failed-read branch.

Supply the read result and rebuilt tribe lists. Intercept path formatting,
storage, order cleanup, world rebuilding and final UI/group refresh calls.
The selection loop itself executes from the reference executable.
"""
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

cpu, identity = native_cpu(Path(sys.argv[1]))
people, stack, stop = 0x2000000, 0x203D000, 0x203E000
cpu.mem_map(people, 0x40000)


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def boundary(c, address, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x428210:
        assert read(sp + 12, 'I') == 0x6B
    if address == 0x47A550:
        assert read(sp + 4, 'I') == 0
    calls.append(address)
    c.reg_write(UC_X86_REG_EAX, success if address == 0x428210 else 0)
    c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


for leaf in (0x4FFFE0, 0x55B450, 0x428210, 0x462D70, 0x41B5C0, 0x494930,
             0x4EE300, 0x4ECAC0, 0x503230, 0x435C40, 0x418CE0, 0x47A550,
             0x4776C0, 0x503F60, 0x4BDD40, 0x415580, 0x4154A0, 0x4319E0,
             0x4A2620, 0x419510):
    cpu.hook_add(UC_HOOK_CODE, boundary, begin=leaf, end=leaf)

checked = 0
for success in (0, 1):
    for seed in range(32):
        calls = []
        expected = []
        for tribe in range(4):
            start = people + tribe * 0x200
            write(0x89D1C8 + tribe * 0xC65 + 0x881, 'I', start)
            for slot in range(2):
                p = start + slot * 256
                bits = seed * 8 + tribe * 2 + slot
                flags = 0xDEADBE00 | bits
                write(p + 8, 'I', 0 if slot else p + 256)
                write(p + 0x14, 'I', flags)
                write(p + 0x7A, 'B', bits)
                expected.append((p, flags, bits))
        write(stack, 'II', stop, 0)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(0x443260, stop, count=100000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop
        assert cpu.reg_read(UC_X86_REG_EAX) & 255 == success
        assert calls.count(0x428210) == 1
        assert calls.count(0x435C40) == 4 * success
        assert calls.count(0x47A550) == success
        for p, flags, bits in expected:
            mask = ~128 if success else -1
            assert read(p + 0x14, 'I') == flags & mask
            assert read(p + 0x7A, 'B') == bits & mask
            checked += 1
print(f"PASS: {checked} person checks through 00443260, {identity['sha256']}")
