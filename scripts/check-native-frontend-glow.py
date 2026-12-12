"""Run the main menu's pointer glow branch with supplied clocks and cursor masks.

Usage: python -B scripts/check-native-frontend-glow.py EXE
No original frame submission, compositing or input dispatch is executed.
"""
import struct
import sys
from pathlib import Path

from decomp import native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
CLOCK, MASKS, STACK = 0x2000000, 0x2001000, 0x200e000
cpu.mem_map(CLOCK, 0x10000)


def write(addr, value):
    cpu.mem_write(addr, struct.pack('<I', value))


def read(addr):
    return struct.unpack('<I', cpu.mem_read(addr, 4))[0]


def clock(c, addr, size, data):
    c.reg_write(UC_X86_REG_EAX, times.pop(0))
    sp = c.reg_read(UC_X86_REG_ESP)
    c.reg_write(UC_X86_REG_EIP, read(sp))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


write(0xd0c784, CLOCK)
cpu.hook_add(UC_HOOK_CODE, clock, begin=CLOCK, end=CLOCK)
write(0x749d7c, MASKS)
write(0x749d80, 8)
write(0x749df4, 121)
write(0x749df8, 260)
for i in range(8):
    write(MASKS + 8 * i + 4, 128 | (128 << 16))

cases = 0
for start in range(8):
    write(0x749ca0, start)
    write(0x749c84, 1000)
    frame, last = start, 1000
    for visible, now, stamp in [
        (True, 1099, None), (True, 1100, None), (True, 1101, 1103),
        (True, 1203, None), (False, 1519, None), (False, 1534, None),
        (True, 1536, 1536), (True, 1536, None), (True, 1636, None),
        (True, 1637, 1637), (True, 9000, 9000),
    ]:
        times = ([now] if visible else []) + ([] if stamp is None else [stamp])
        write(0x749dfc, 0x20 if visible else 0)
        cpu.reg_write(UC_X86_REG_ESP, STACK)
        end = 0x45924f if visible else 0x4592b8
        cpu.emu_start(0x4591dd, end, timeout=1000000, count=200)
        assert cpu.reg_read(UC_X86_REG_EIP) == end and not times
        if stamp is not None:
            frame, last = (frame + 1) % 8, stamp
        assert (read(0x749ca0), read(0x749c84)) == (frame, last)
        if visible:
            sp = cpu.reg_read(UC_X86_REG_ESP)
            assert [read(sp + i * 4) for i in range(4)] == [57, 196, MASKS + 8 * frame, 1]
        cases += 1
print(f'PASS: {cases} menu visits, wrap, 100/101 ms, keyboard hold, resume, no catch-up')
print('EXE SHA256', identity['sha256'])
