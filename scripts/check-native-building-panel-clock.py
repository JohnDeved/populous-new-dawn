"""Trace the offline command counter through the panel blink bit producer.

Run with the verified D3D executable. Supply time and one tribe's command
buffer. Skip command effects, tribe work, replay and object processing.
"""
import struct
import sys
from pathlib import Path
from decomp import native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
cpu.mem_map(0x2000000, 0x20000)
stack, stop = 0x201d000, 0x201e000


def write(a, fmt, value):
    cpu.mem_write(a, struct.pack('<' + fmt, value))


def read(a, fmt='I'):
    return struct.unpack('<' + fmt, cpu.mem_read(a, struct.calcsize('<' + fmt)))[0]


def leaf(c, addr, size, user):
    sp = c.reg_read(UC_X86_REG_ESP)
    c.reg_write(UC_X86_REG_EAX, 100 if addr == 0x2000000 else 0)
    c.reg_write(UC_X86_REG_EIP, read(sp))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


def skip_objects(c, addr, size, user):
    c.reg_write(UC_X86_REG_EIP, 0x4eca67)


def run(start, end):
    cpu.reg_write(UC_X86_REG_ESP, stack)
    write(stack, 'I', stop)
    cpu.emu_start(start, end, timeout=1000000, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == end


for a in [0x2000000, 0x43e890, 0x47aac0, 0x43e320, 0x47ac30, 0x4b3920, 0x461510, 0x4a5d40]:
    cpu.hook_add(UC_HOOK_CODE, leaf, begin=a, end=a)
cpu.hook_add(UC_HOOK_CODE, skip_objects, begin=0x4ec709, end=0x4ec709)
write(0xd0c784, 'I', 0x2000000)
write(0x89d161, 'B', 12)
write(0x89bb81, 'B', 0)
write(0x89c669, 'I', 0)
write(0x890324, 'I', 0)
write(0x890330, 'I', 0)
write(0x96eac0, 'B', 1)
write(0x89dde8, 'B', 1)
n = 0
for paused in (False, True):
    for ready in (False, True):
        for subturns in (0, 1, 2):
            for seed in [*range(1, 17), 0xffffffff]:
                write(0x89c661, 'I', 2 if paused else 0)
                write(0x89d184, 'I', seed)
                write(0x89d188, 'I', 20)
                write(0x895dac, 'b', subturns - 1)
                write(0x5cd92c, 'I', 99)
                write(0x8979d3, 'H', 1)
                write(0x8979d5, 'H', 0)
                write(0x8979d9, 'I', seed if ready else 0)
                run(0x4a5590, stop)
                command = (seed + int(ready)) & 0xffffffff
                assert read(0x89d184) == command
                assert read(0x89d188) == 20 + (subturns if ready and not paused else 0)
                run(0x4a470b, 0x4a472d)
                assert read(0x897987, 'B') == (command >> 1) & 1
                assert read(0x897989, 'B') == (command >> 2) & 1
                n += 1
print(f'PASS: {n} offline visits including Space pause, missed commands, extra subturns and wrap')
