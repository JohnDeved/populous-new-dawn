"""Guard Post model 7 and shared ANIBL tile, D3D EXE with adjacent data and objects.
Supply a camera, placed post, relocated original geometry and opaque handles.
Run ordinary projection and face admission, isolate each submitted fire triangle,
then intercept texture binding and the first GPU triangle. No native rasterization.
"""
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX
import hashlib
import json
import struct
import sys
from pathlib import Path
from unicorn.x86_const import UC_X86_REG_ESP, UC_X86_REG_EIP, UC_X86_REG_FPCW
from decomp import native_cpu, ROOT

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
cpu.mem_map(0x2000000, 0x1000000)
unit, objects, faces, vertices = 0x2000000, 0x2010000, 0x2020000, 0x2200000
camera, ui, pool, stack, stop = 0x2300000, 0x2310000, 0x2400000, 0x2ffd000, 0x2ffe000
cpu.reg_write(UC_X86_REG_FPCW, 0x27f)


def write(a, fmt, *values):
    cpu.mem_write(a, struct.pack('<' + fmt, *values))


def read(a, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(a, struct.calcsize('<' + fmt)))[0]


def call(a, *args):
    write(stack, 'I' * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(a, stop, count=2000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


provenance = json.loads((ROOT / 'public/original/provenance.json').read_text())['sha256']
for name, address in [('objs', objects), ('facs', faces), ('pnts', vertices)]:
    data = (exe.parent / 'objects' / (name + '0-2.dat')).read_bytes()
    assert hashlib.sha256(data).hexdigest() == provenance['objects/' + name + '0-2.dat']
    cpu.mem_write(address, data)
    if name == 'objs':
        for i in range(len(data) // 54):
            for offset, stride, base in [(16, 60, faces), (20, 60, faces), (24, 6, vertices), (28, 6, vertices)]:
                n = read(objects + i * 54 + offset, 'I')
                write(objects + i * 54 + offset, 'I', base + (n - 1) * stride if n else 0)
write(0x895ec1, 'I', objects)
write(0x895ec5, 'I', faces)
write(0x74a350, 'I', camera)
write(0xafc2f4, 'I', ui)
write(0x75d504, 'I', pool + 0x100000)
call(0x401040)
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
anibl = (exe.parent / 'data/anibl0-0.dat').read_bytes()
assert hashlib.sha256(anibl).hexdigest() == 'e243a4fc4f336d5f3879f0906c750acad8370fc2796c948054107b74162933b9'
write(camera + 0x2a, 'i', 65536)
write(0x74a354, '9i', 16384, 0, 0, 0, 16384, 0, 0, 0, 16384)
for address, value in [(0x87ca5c, 0), (0x87ca64, 4096), (0x87ca68, 12)]:
    write(address, 'i', value)
write(0x87ca90, 'hh', 1240, 1000)
write(0x87caa4, 'hh', 620, 500)
write(ui + 0xcf8, 'ii', 4, 4)
write(ui + 0xd00, 'ff', .0625, .0625)
for tile in range(256):
    write(0x974160 + tile * 4, 'I', 0x3100000 + tile * 16)
    write(0x5d2110 + tile * 4, 'I', 0x3200000 + tile * 16)
    write(0x5d2510 + tile * 4, 'I', 0x3200000 + tile * 16)
cpu.mem_write(0x5a9f20, anibl)
call(0x44fc40)
assert read(0x5a9f20 + 20 + 18, 'B') == 0
assert read(0x5d2510 + 92 * 4, 'I') == 0x3200000 + 92 * 16
textures, triangles = [], []

def supplied_gpu(c, address, size, user):
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x487e30:
        textures.append(read(sp + 4, 'I'))
        write(read(sp + 8, 'I'), 'I6f', 0, 0, 0, 1, 1, 1 / 32, 0)
        c.reg_write(UC_X86_REG_EAX, 0)
        c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
        c.reg_write(UC_X86_REG_ESP, sp + 20)
    else:
        triangles.append([read(read(sp + 4 + v * 4, 'I') + 16, 'I') for v in range(3)])
        c.reg_write(UC_X86_REG_EIP, stop)

for address in (0x487e30, 0x47d8a0):
    cpu.hook_add(UC_HOOK_CODE, supplied_gpu, begin=address, end=address)

write(unit + 0x24, 'HH', 1, 0)
write(unit + 0x2a, 'BBB', 10, 16, 15)
write(unit + 0x33, 'H', 7)
write(unit + 0x3a, 'B', 2)
frames = [92, 93, 94, 95, 100, 101, 102, 103, 108]
assert read(0x5a9f45, 'B') == 9
# Hold each shared phase while cycling the post byte. Project the actual
# original model for each pair. Restrict the material pass to one queued
# triangle at a time, retaining its screen coordinates, shade and texture.
for flags in (0x1a2, 0x122):  # draw 2 with and without the post pick flag
    write(unit + 0x35, 'H', flags)
    for phase, tile in enumerate(frames):
        if phase or flags == 0x122:
            call(0x44fbd0)
        assert read(0x5a9f46, 'B') == phase
        for local in range(9):
            assert read(unit + 0x39, 'B') == local
            write(0x75d508, 'I', pool)
            cpu.mem_write(0x75d50c, bytes(3585 * 4))
            call(0x4708d0, unit)
            end = read(0x75d508, 'I')
            assert read(pool, 'B') == 6
            flames = 0
            p = pool
            while p < end:
                if read(p, 'B') == 21:
                    p += 18
                    continue
                assert read(p, 'B') == 6
                if read(p + 0x45, 'B') == 32:
                    assert read(p + 0x44, 'B') == 93
                    cpu.mem_write(0x75d50c, bytes(3585 * 4))
                    write(0x75d50c + 3584 * 4, 'I', p)
                    write(p + 2, 'I', 0)
                    before = len(textures)
                    call(0x4673b0)
                    assert len(textures) == len(triangles) == before + 1
                    assert textures[-1] == 0x3200000 + tile * 16, (flags, phase, local, tile, textures[-1])
                    flames += 1
                p += 70
            assert p == end and flames == 4
            call(0x4f0f60, unit)
            assert read(unit + 0x39, 'B') == (local + 1) % 9
            assert read(0x5a9f46, 'B') == phase
assert len(triangles) == 648
print('PASS: 81 post/shared frame pairs per pick flag, 648 model-7 triangles bind the shared ANIBL tile')
