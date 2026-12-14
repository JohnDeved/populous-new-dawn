"""Verify the HUD clock's authored draw path and the imported F00T3 glyphs.

Usage: python -B scripts/check-native-campaign-countdown.py GAME/d3dpoptb.exe
Executes the original final overlay call through 004a5d70. Supplies the CRT
formatter and texture handles, and observes D3D quads before rasterization.
"""
import hashlib
import importlib.util
import json
import struct
import sys
from pathlib import Path

from PIL import Image
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import ROOT, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
cpu.mem_map(0x2000000, 0x1000000)
entries, texture, stack = 0x2000000, 0x2100000, 0x2ffd000


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def asset(name):
    raw = (exe.parent / name).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == meta['sha256'][name]
    return raw


spec = importlib.util.spec_from_file_location('assets', ROOT / 'scripts/import-original.py')
assets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(assets)
meta = json.loads((ROOT / 'app/original-hud.json').read_text())
atlas = Image.open(ROOT / 'public/original/hud.png').convert('RGBA')
palette = asset('data/pal0-c.dat')
cpu.mem_write(0xd05528, palette)
record = 0x5a3d70 + 3 * 0x120
assert bytes(cpu.mem_read(record, 16)).split(b'\0')[0] == b'data\\f00t3-0.dat'
assert read(record + 0x112, 'I') == 0x87cbdc
glyphs = assets.sprites(asset('data/f00t3-0.dat'), palette)
assert len(glyphs) == 224
write(0x87cbdc, 'I', entries)
for index, (width, height, rgba) in enumerate(glyphs):
    write(entries + index * 8, 'IHH', 0, width, height)
    rect = meta['rects'][f'f00t3-{index}']
    assert (rect['w'], rect['h']) == (width, height)
    x, y = rect['x'], rect['y']
    assert atlas.crop((x, y, x + width, y + height)).tobytes() == rgba

write(0x5ce0bc, 'I', texture)
write(0x684218, 'I', 1)
write(0x5da078, 'I', 0)
write(0x5da074, 'I', 0)
write(0x89bc6a, 'B', 0)
write(0x89d161, 'B', 12)
write(0x98489c, 'B', 80)
labels, draws = [], []


def consume(cpu, address, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    if address == 0x55b5c0:
        dest, fmt, minutes, seconds = struct.unpack('<4I', cpu.mem_read(sp + 4, 16))
        pattern = '%02d:%02d\0'.encode('utf-16le')
        assert fmt == 0x5cdb30 and cpu.mem_read(fmt, len(pattern)) == pattern
        text = f'{minutes:02d}:{seconds:02d}'
        cpu.mem_write(dest, (text + '\0').encode('utf-16le'))
        labels.append(text)
    elif address == 0x516170:
        entry = read(sp + 4, 'I')
        index, extra = divmod(entry - entries, 8)
        assert not extra and 0 <= index < 224
        write(read(sp + 8, 'I'), 'I', 3)
        write(read(sp + 12, 'I'), 'I', index)
    else:
        x, y, font, index, color, flags = struct.unpack('<ff4I', cpu.mem_read(sp + 4, 24))
        assert color == 0xffffff and flags == 0 and font == 3
        draws.append((index, x, y))
    cpu.reg_write(UC_X86_REG_EAX, 0)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + (28 if address == 0x47dc50 else 4))


for address in (0x55b5c0, 0x516170, 0x47dc50):
    cpu.hook_add(UC_HOOK_CODE, consume, begin=address, end=address)

cases = [(seconds * 12, 3, 0) for seconds in range(451)] + [
    (5399, 3, 0), (5388, 3, 0), (5387, 3, 0), (1, 3, 0), (0, 2, 0),
    (5400, 1, 0), (5400, 3, 32), (5400, 2, 0x20000000), (72000, 3, 0),
]
zero_width, zero_height = glyphs[16][:2]
assert (zero_width, zero_height) == (11, 19)
for width, height in ((320, 240), (640, 480), (800, 600), (1024, 768),
                      (1440, 1000), (1920, 1080)):
    write(0x89c6cf, 'HH', width, height)
    trace = []
    for turns, flags, level_flags in cases:
        write(0x96a85c, 'II', turns, flags)
        write(0x89c669, 'I', level_flags)
        labels.clear()
        draws.clear()
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(0x522ae9, 0x522afb, count=300000, timeout=1000000)
        assert cpu.reg_read(UC_X86_REG_EIP) == 0x522afb
        assert cpu.reg_read(UC_X86_REG_ESP) == stack
        trace.append((turns, flags, level_flags, labels.copy(), draws.copy()))
        if not flags & 2 or level_flags & 32:
            assert not labels and not draws
            continue
        label = '%02d:%02d' % divmod(turns // 12, 60)
        assert labels == [label]
        indices = [ord(c) - 32 for c in label]
        left = width - zero_width - sum(glyphs[i][0] for i in indices)
        expected = []
        for i in indices:
            expected.append((i, left, zero_height // 2))
            left += glyphs[i][0]
        assert draws == expected, (width, turns, expected, draws)
    print(json.dumps(dict(width=width, height=height, cases=len(trace), opening=trace[450],
                          sha256=hashlib.sha256(json.dumps(trace).encode()).hexdigest())))
