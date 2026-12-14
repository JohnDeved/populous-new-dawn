"""Trace 0049d2a0 and 004a1f50 at 640x480 and check the ordinary HUD sheet.

python -B scripts/check-native-tribe-frames.py GAME_ROOT/d3dpoptb.exe
Only final raster submissions are intercepted. No save, asset or reference writes.
"""
import ctypes
import hashlib
import json
from pathlib import Path
import runpy
import struct
import sys

from PIL import Image

if sys.platform == 'darwin':
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None).sysctlbyname(
        b'hw.cachelinesize', ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit('Native probe blocked: hw.cachelinesize unavailable to this Python process')

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, native_cpu


def run(executable):
    cpu, identity = native_cpu(executable)
    assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
    hud = runpy.run_path(str(ROOT / 'scripts/import-spell-hud-icons.py'))
    bank = hud['original_frames'](executable.parent, range(906, 978))
    raw = (executable.parent / 'data/hfx0-0.dat').read_bytes()
    assert hashlib.sha256(raw).hexdigest() == hud['HASHES']['data/hfx0-0.dat']
    cpu.mem_map(0x2000000, 0x400000)
    atlas, stack, stop, texture = 0x2000000, 0x201e000, 0x201f000, 0x2100000

    def read(address, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))

    def call(address, *values):
        write(stack, 'I' * (len(values) + 1), stop, *values)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=500000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(address)

    for index in range(struct.unpack_from('<I', raw, 4)[0]):
        width, height, pixels = struct.unpack_from('<HHI', raw, 8 + 8 * index)
        write(atlas + 8 * index, 'IHH', pixels, width, height)
    write(0x59df14, 'I', atlas)
    write(0x89c6cf, 'HH', 640, 480)
    call(0x44a280)  # allocate actual controls
    write(0x5ce0bc, 'I', texture)
    write(texture + 0x24804a, 'iiii', -10000, -10000, 10000, 10000)
    write(texture + 0x20002a, 'I', texture + 0x100)
    frames, draws = [], []

    def observe(machine, address, size, data):
        sp = machine.reg_read(UC_X86_REG_ESP)
        if address == 0x4a1f50:
            frames.append(struct.unpack('<4i', machine.mem_read(read(sp + 4), 16)))
            return
        if address == 0x47dfd0:
            x, y, w, h, u, v = struct.unpack('<6f', machine.mem_read(sp + 4, 24))
            x += read(0xa68f64, 'f')
            y += read(0xa68f60, 'f')
            assert (4 * u, 4 * v) == (w, h) and all(n.is_integer() for n in (x, y, w, h))
            draws.append((read(sp + 32, 'H'), int(x), int(y), int(w), int(h)))
        else:
            entry = read(sp + 12)
            assert atlas <= entry < stack and (entry - atlas) % 8 == 0
            w, h = (read(entry + 4, 'H'), read(entry + 6, 'H')) if address == 0x5162e0 else (
                read(sp + 16, 'i'), read(sp + 20, 'i'))
            draws.append(((entry - atlas) // 8, read(sp + 4, 'i'), read(sp + 8, 'i'), w, h))
        machine.reg_write(UC_X86_REG_EAX, 0)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp + (44 if address == 0x47dfd0 else 4))

    for address in (0x4a1f50, 0x47dfd0, 0x5162e0, 0x516430):
        cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)

    sheet = Image.new('RGBA', (20, 35))
    traces = []
    for model, (first, top, bottom) in enumerate(((906, 113, 124), (933, 126, 136), (960, 137, 148)), 1):
        p = 0x68452c + (6 + model) * 0x71
        assert read(p + 0x53) == 0x49d2a0 and read(p + 0x63, 'B') == model
        write(p + 0x10, 'I', 1)  # visible, active opponent, no defeat timer
        write(0x89d1c8 + model * 0xc65 + 0xc20, 'B', 1)
        write(0x89d1c8 + model * 0xc65 + 0x949, 'i', 0)
        for context, hover, phase, loss, alternate in (
            (0, 0, 0, 0, False), (0, 1, 0, 0, False), (16, 1, 0, 0, True),
            (0, 0, 4, 40, True), (0, 0, 0, 40, False), (0, 0, 4, 0, False),
        ):
            frames.clear()
            draws.clear()
            write(p + 0xc, 'I', hover)
            write(0x89c665, 'B', context)
            write(0x897981, 'B', phase)
            write(0x89ddec + model * 0xc65, 'B', loss)
            call(0x49d2a0, p)
            assert frames == [(77, top, 97, bottom)]
            start = first + (9 if alternate else 0)
            assert [d[0] - start for d in draws] == [8, 4, 5, 6, 7, 0, 1, 2, 3]
            traces.append(dict(model=model, context=context, hover=hover, phase=phase, loss=loss,
                               bounds=frames[0], pieces=draws.copy()))
            if alternate:
                continue
            pixels = {}
            for sprite, x, y, w, h in draws:
                tile = bank[str(sprite)]
                assert tile.size == (4, 4)
                for dy in range(h):
                    for dx in range(w):
                        point = (x + dx - 77, y + dy - 113)
                        assert point not in pixels and 0 <= point[0] < 20 and top <= y + dy < bottom
                        pixels[point] = tile.getpixel((dx % 4, dy % 4))
            assert len(pixels) == 20 * (bottom - top)
            for point, color in pixels.items():
                if not (hover or phase or loss):
                    sheet.putpixel(point, color)
                assert sheet.getpixel(point) == color

    with Image.open(ROOT / 'public/original/hud-tribes.png') as installed:
        assert installed.size == sheet.size and installed.convert('RGBA').tobytes() == sheet.tobytes()
    print(json.dumps(dict(executable=identity['sha256'], inputs=hud['HASHES'], traces=traces,
                          rgbaSha256=hashlib.sha256(sheet.tobytes()).hexdigest())))


if __name__ == '__main__':
    run(Path(sys.argv[1]))
