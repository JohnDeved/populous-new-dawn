"""Run the Temple tile update between original frame start and deadline gates.

python -B scripts/check-native-temple-clock.py EXE GAME/data/anibl0-0.dat
Eligible gameplay draws only. Supply clock reads, frame limits, opaque texture
handles and the loaded archive. Skip input, simulation, draw body and GPU work.
"""
import hashlib
import struct
import sys
from pathlib import Path

from decomp import native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import (UC_X86_REG_EAX, UC_X86_REG_EBP, UC_X86_REG_EIP,
                               UC_X86_REG_ESI, UC_X86_REG_ESP)

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
data = Path(sys.argv[2]).read_bytes()
assert hashlib.sha256(data).hexdigest() == 'e243a4fc4f336d5f3879f0906c750acad8370fc2796c948054107b74162933b9'
CLOCK, STACK, STOP = 0x2000000, 0x200e000, 0x200f000
cpu.mem_map(CLOCK, 0x10000)


def write(addr, value):
    cpu.mem_write(addr, struct.pack('<I', value))


def read(addr):
    return struct.unpack('<I', cpu.mem_read(addr, 4))[0]


def run(start, end):
    cpu.emu_start(start, end, timeout=1000000, count=10000)
    assert cpu.reg_read(UC_X86_REG_EIP) == end


def tick(c, address, size, user):
    sp = c.reg_read(UC_X86_REG_ESP)
    c.reg_write(UC_X86_REG_EAX, times.pop(0))
    c.reg_write(UC_X86_REG_EIP, read(sp))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


cpu.hook_add(UC_HOOK_CODE, tick, begin=CLOCK, end=CLOCK)
cpu.reg_write(UC_X86_REG_ESI, CLOCK)
cpu.reg_write(UC_X86_REG_EBP, STACK + 256)
cpu.reg_write(UC_X86_REG_ESP, STACK)
write(STACK, STOP)
for i in range(256):
    write(0x974160 + i * 4, 0x3100000 + i * 16)
    write(0x5d2110 + i * 4, 0x3200000 + i * 16)
    write(0x5d2510 + i * 4, 0x3200000 + i * 16)
cpu.mem_write(0x5a9f20, data)
run(0x44fc40, STOP)
assert cpu.mem_read(0x5a9f46, 1)[0] == 0
cpu.mem_write(0x88f000, bytes([2]))  # gameplay
frames = [92, 93, 94, 95, 100, 101, 102, 103, 108]
now = 1000
visits = 0
for normal in (40, 12, 60):
    cpu.mem_write(0x89ce62, bytes([normal]))
    for before, after, rate in [(0, 0, normal), (4, 4, 20), (1, 1, 24), (2, 2, 14),
                                (0, 4, 60), (4, 0, normal), (7, 7, 14)]:
        for late in (False, True):
            cpu.mem_write(0x96ead4, bytes([before]))
            times = [now]
            run(0x4a45a1, 0x4a45db)
            assert not times
            due = now + 1000 // rate
            assert read(0x98e7cc if after else 0x98e7e0) == due
            run(0x4a4732, 0x4a4755)  # includes the call and dispatch to draw_main
            visits += 1
            cpu.mem_write(0x96ead4, bytes([after]))
            times = [now + 100] if late else [due - 1, due]
            now = times[-1]
            run(0x4a4792, 0x4a47cc)
            assert not times
            assert cpu.mem_read(0x5a9f46, 1)[0] == visits % 9
            assert read(0x5d2510 + 92 * 4) == 0x3200000 + frames[visits % 9] * 16
print('PASS:', visits, 'Temple visits, 21 late draws, 3 rate settings and 7 limiter cases')
print('EXE SHA256', identity['sha256'])
