"""Exercise 004673b0's battlefield palette choice before sprite submission.

Run with d3dpoptb.exe. Supply the selected person, render flags, camera
and clocks. Skip sprite submission between the palette, health and arrow
branches. Check group digit admission after selection. No artwork is submitted.
"""
import struct
import sys
from pathlib import Path
from decomp import native_cpu, configure_native_constants
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
configure_native_constants(cpu, Path(sys.argv[1]))
cpu.mem_map(0x2000000, 0x20000)
person, camera, stack = 0x2000000, 0x2001000, 0x2010000


def write(a, fmt, value):
    cpu.mem_write(a, struct.pack('<' + fmt, value))


def init_person(c, address, size, user):
    # As in the Mission 12 probe, supply the generic initializer only.
    sp = c.reg_read(UC_X86_REG_ESP)
    c.reg_write(UC_X86_REG_EAX, 0)
    c.reg_write(UC_X86_REG_EIP, struct.unpack('<I', c.mem_read(sp, 4))[0])
    c.reg_write(UC_X86_REG_ESP, sp + 4)


# The rejected arrow branches directly into the group test. It is also
# a probe entry point, so stop explicitly even after the code was cached.
def stop_arrow(c, address, size, user):
    if checking_arrow:
        c.emu_stop()


checking_arrow = False
cpu.hook_add(UC_HOOK_CODE, init_person, begin=0x4d5920, end=0x4d5920)
cpu.hook_add(UC_HOOK_CODE, stop_arrow, begin=0x4694f2, end=0x4694f2)
write(0x74a350, 'I', camera)
write(stack + 0x20, 'I', person)
write(0x89c6f0, 'B', 0)
n = 0
for owner in range(4):
    cpu.mem_write(person, bytes(256))
    write(person + 0x2a, 'B', 1)
    write(person + 0x2b, 'B', 5)
    write(person + 0x2c, 'B', 10)
    write(person + 0x2f, 'B', owner)
    write(stack, 'I', 0x201e000)
    write(stack + 4, 'I', person)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x4d23d0, 0x201e000, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == 0x201e000
    assert cpu.mem_read(person + 0x10, 1)[0] & 0x20
    assert cpu.mem_read(person + 0xb2, 1)[0] == owner << 6
    for flagged in (False, True):
        write(person + 0x10, 'I', 0x20 if flagged else 0)
        for target in range(4):
            for remaining in (0, 1, 2, 31, 62, 63):
                write(person + 0xb2, 'B', (target << 6) | remaining)
                for turn in (0, 1, 2, 3, 4, 5, 6, 7, 0xfffffffe, 0xffffffff):
                    write(0x89d188, 'I', turn)
                    write(0x89d184, 'I', turn ^ 2)
                    write(0x897981, 'I', turn ^ 3)
                    write(stack + 0x44, 'I', 0xffffffff)
                    write(stack + 0x7c, 'I', 0)
                    write(person + 0x7a, 'B', 128)
                    write(0x87ca1c, 'I', 8)
                    cpu.reg_write(UC_X86_REG_ESP, stack)
                    cpu.emu_start(0x468c37, 0x468d08, count=100)
                    assert cpu.reg_read(UC_X86_REG_EIP) == 0x468d08
                    assert cpu.reg_read(UC_X86_REG_ESP) == stack
                    actual, = struct.unpack('<I', cpu.mem_read(stack + 0x44, 4))
                    expected = target if flagged and (not remaining or not (turn & 2)) else owner
                    assert actual == expected, (owner, flagged, target, remaining, turn, actual)
                    # Keep both outputs from the original palette branch. Leave
                    # the real tribe pointer and apparent owner unmodified.
                    ref, = struct.unpack('<I', cpu.mem_read(stack + 0x7c, 4))
                    assert ref == person + 0x2f
                    assert cpu.mem_read(ref, 1)[0] == owner
                    for start, allowed, denied in ((0x468e1c, 0x468e4a, 0x468e58),
                                                   (0x469400, 0x46943c, 0x4694f2)):
                        end = allowed if owner == 0 else denied
                        checking_arrow = start == 0x469400
                        cpu.emu_start(start, end, count=20)
                        assert cpu.reg_read(UC_X86_REG_EIP) == end, (start, owner, target)
                        assert cpu.reg_read(UC_X86_REG_ESP) == stack
                    # 0046940e overrides ECX for the arrow only. The group
                    # branch reads the original apparent tribe at ESP+44.
                    write(person + 0x7a, 'B', 128 | 2)
                    cpu.mem_write(0x89d168, bytes([5, 0, 0, 0, 0, 0]))
                    end = 0x46955a if expected == 0 else 0x4697a5
                    checking_arrow = False
                    cpu.emu_start(0x4694f2, end, count=24)
                    assert cpu.reg_read(UC_X86_REG_EIP) == end, (owner, target, turn, expected)
                    assert cpu.reg_read(UC_X86_REG_ESP) == stack
                    n += 1
print(f'PASS: {n} original battlefield palette selections, independent counters, real-owner health and selection, apparent-owner group gates')
