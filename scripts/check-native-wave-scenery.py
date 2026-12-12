"""Run both original model deformation gates using supplied points, camera and hit."""
import struct
import sys
from pathlib import Path
from decomp import native_cpu
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
stack, obj, model, tribe, points = 0x2003000, 0x2004000, 0x2005000, 0x2006000, 0x74daf8
cpu.mem_map(0x2000000, 0x10000)


def write(addr, fmt, *values):
    cpu.mem_write(addr, struct.pack('<' + fmt, *values))


write(0x74a350, 'I', tribe)
write(obj + 0x61, 'H', 0x0404)
write(obj + 0x41, 'h', 100)
vertices = [(640, 356, 640), (700, 228, 640), (1664, 356, 640)]
write(model + 4, 'h', len(vertices))
for start, stop, record, geometry in [(0x47108c, 0x4710ac, 0x80, 0x14),
                                      (0x47240b, 0x472432, 0x90, 0x28)]:
    write(stack + record, 'I', obj)
    write(stack + geometry, 'I', model)
    write(obj + 0x65, 'B', 1)
    for frame in range(5):
        for i, v in enumerate(vertices):
            write(points + i * 32, 'iii', *v)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(start, stop, count=50000, timeout=1000000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop
        result = []
        for i, (x, y, z) in enumerate(vertices):
            a, b, c = struct.unpack('<iii', cpu.mem_read(points + i * 32, 12))
            assert b == y
            result.append((a-x, c-z))
        assert cpu.mem_read(obj + 0x65, 1)[0] == [2, 3, 4, 0, 0][frame]
        expected = [(0, 10 >> frame), (4 >> frame, 0), (0, 0)] if frame < 3 else [(0, 0)] * 3
        assert result == expected, (frame, result)
    print(hex(start), 'PASS: three deformation visits, retirement, idle draw')
print('EXE SHA256', identity['sha256'])
