"""Trace globe Spy marker dispatch with one supplied bucket-zero node."""
import struct
import sys
from pathlib import Path
from decomp import native_cpu, configure_native_constants
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x20000)
person, node, stack, stop = 0x2000000, 0x2001000, 0x2010000, 0x201e000


def write(a, fmt, *values):
    cpu.mem_write(a, struct.pack('<' + fmt, *values))


def capture(c, address, size, user):
    sp = c.reg_read(UC_X86_REG_ESP)
    ret, *args = struct.unpack('<7I', c.mem_read(sp, 28))
    if address == 0x41f680:
        dispatch.append((*args[:4], args[4] & 255, args[5]))
        return  # execute the original shape selector
    if address == 0x415f70:
        colors.append(args[0] & 255)
    if address == 0x516040:
        triangles.append(args)
    if address == 0x5255b0:
        circles.append((*args[:3], args[3] & 255, args[4]))
    if address == 0x527d10:
        dots.append(args[:2])
    c.reg_write(UC_X86_REG_EIP, ret)
    c.reg_write(UC_X86_REG_ESP, sp + (8 if address == 0x415f70 else 4))


for leaf in (0x41f680, 0x415f70, 0x516040, 0x5255b0, 0x527d10):
    cpu.hook_add(UC_HOOK_CODE, capture, begin=leaf, end=leaf)
cpu.mem_write(0x75d50c, bytes(40))
write(0x75d50c, 'I', node)
write(node + 6, 'Ihh', person, 100, 80)
write(person + 0x2a, 'BB', 1, 5)
write(0x89c6f5, 'B', 172)
palette = [220, 244, 236, 227]
for tribe, color in enumerate(palette):
    write(0x59bc19 + 4 * tribe, 'B', color)
n = 0
small = [cpu.mem_read(0x5a89c8 + i * 5, 1)[0] for i in range(4)]
assert small == [219, 244, 237, 227]
for width in (320, 321, 640, 1240):
    write(0x89c6cf, 'H', width)
    for player in range(4):
        write(0x89c6f0, 'B', player)
        for owner in range(4):
            write(person + 0x2f, 'B', owner)
            for target in range(4):
                for left in (0, 1, 31, 63):
                    write(person + 0xb2, 'B', target << 6 | left)
                    for turn in (0, 1, 2, 3, 0xfffffffe, 0xffffffff):
                        write(0x89d188, 'I', turn)
                        dispatch, colors, triangles, circles, dots = [], [], [], [], []
                        write(stack, 'I', stop)
                        cpu.reg_write(UC_X86_REG_ESP, stack)
                        cpu.emu_start(0x41e5b0, stop, count=2000)
                        assert cpu.reg_read(UC_X86_REG_EIP) == stop
                        if width == 320:
                            assert not dispatch and colors == [small[owner]] and dots == [[100, 80]]
                            continue
                        assert not dots
                        owned = player == owner
                        visible = owner if left and (not owned or turn & 2) else target
                        fill = palette[visible]
                        assert dispatch == [(person, 100, 80, 5 if owned else 2, fill, 1)], dispatch
                        if owned:
                            assert colors == [fill, 172], colors
                            assert triangles == [[96, 84, 100, 76, 104, 84], [95, 84, 99, 76, 103, 84]], triangles
                            assert not circles
                        else:
                            assert circles == [(100, 80, 3, fill, 1), (100, 80, 3, 172, 0)], circles
                            assert not triangles
                        n += 1
print(f'PASS {n} globe Spy palette and shape cases and 1536 narrow controls')
