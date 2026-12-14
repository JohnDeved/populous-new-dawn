"""Trace Western world-selector titles through the original 0047e8a4..0047e9c9.

Usage: python -B scripts/check-native-world-titles.py GAME/d3dpoptb.exe
Supply the selected body, decoded English string pointers, sprite dimensions,
CRT formatting and texture handles. Observe the actual glyph queue before D3D.
"""
import hashlib
import json
import runpy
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
bodies, strings, handles, entries, frames, stack = (
    0x2000000, 0x2100000, 0x2200000, 0x2300000, 0x2400000, 0x2ffd000)
assets = ROOT / 'public/original/world-selector/text'
provenance = json.loads((assets / 'provenance.json').read_text())
results = json.loads((ROOT / 'app/original-result-ui.json').read_text())


def read(address, fmt='I'):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def source(filename, digest=None):
    raw = (exe.parent / filename).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == (digest or provenance['inputs'][filename])
    return raw


def encode(value):
    return (value + '\0').encode('utf-16le')


layout = source('data/plsdata.dat', '5fcb40325e64694860c88db1ea91cd33ddfd2bff88cd8b9b859ad78a6b66fbb9')
rows = bytes(255 ^ x ^ (1 << ((i - 3) & 7)) for i, x in enumerate(layout))
selected = {}
for row in rows.splitlines():
    fields = row.split(b'#')[0].split()
    if not fields:
        continue
    index, level = int(fields[0]), int(fields[6])
    selected[level] = index
    write(bodies + index * 52 + 40, 'I', level)
assert sorted(selected) == list(range(1, 26))
write(0x5f13bc, 'I', bodies)
language = source('language/lang00.dat').decode('utf-16le').split('\0')
for record in results['provenance']['titleSources'].values():
    offset = record['languageId']
    ptr = strings + offset * 1024
    string = language[offset]
    assert offset < 1024 and len(encode(string)) <= 1024
    write(0x972ba8 + offset * 4, 'I', ptr)
    cpu.mem_write(ptr, encode(string))

palette = source('data/plspl0-c.dat')
cpu.mem_write(0xd05528, palette)
sprites, _, _ = runpy.run_path(ROOT / 'scripts/import-world-selector-text.py')['load_decoder'](
    ROOT / 'scripts/import-original.py')
glyphs = sprites(source('data/fenew/felo20we.spr'), palette, alpha=False)
assert len(glyphs) == 224
atlas = Image.open(assets / 'title-font-c.png').convert('RGBA')
for i, (w, h, rgba) in enumerate(glyphs):
    write(handles + i * 4, 'I', i + 1)
    write(entries + i * 4, 'I', frames + i * 8)
    write(frames + i * 8, 'IHH', 0, w, h)
    rect = provenance['fonts']['title']['glyphs'][i]
    assert (rect['width'], rect['height']) == (w, h)
    x, y = rect['x'], rect['y']
    assert atlas.crop((x, y, x + w, y + h)).tobytes() == rgba
write(0x985998, 'II', handles, entries)
write(0x89bc6a, 'I', 0)
write(0x98489c, 'B', 80)
assert read(0x59c330) == 0x4296b0 and read(0x59c334) == 0x4296f0
titles, uploads, measured = [], [], []


def measure(c, _address, _size, _context):
    sp = c.reg_read(UC_X86_REG_ESP)
    assert read(sp + 4) == 0x985998
    measured.append(read(sp + 12))


def intercept(c, address, _size, _context):
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x55b5c0:
        dest, fmt, number, ptr = struct.unpack('<4I', c.mem_read(sp + 4, 16))
        assert bytes(c.mem_read(fmt, 20)) == encode('%02d : %s')
        assert (ptr - strings) % 1024 == 0
        label = (ptr - strings) // 1024
        value = language[label]
        assert bytes(c.mem_read(ptr, len(encode(value)))) == encode(value)
        title = '%02d : %s' % (number, value)
        titles.append((number, label, title))
        c.mem_write(dest, encode(title))
        c.reg_write(UC_X86_REG_EAX, len(title))
    else:
        handle, desc = struct.unpack('<II', c.mem_read(sp + 4, 8))
        uploads.append((handle, read(desc + 4), read(desc + 8)))
    c.reg_write(UC_X86_REG_ESP, sp + (4 if address == 0x55b5c0 else 12))
    c.reg_write(UC_X86_REG_EIP, read(sp))


cpu.hook_add(UC_HOOK_CODE, measure, begin=0x4296b0, end=0x4296b0)
for hook in (0x55b5c0, 0x4608a0):
    cpu.hook_add(UC_HOOK_CODE, intercept, begin=hook, end=hook)

observations = []
for number in range(1, 24):
    write(0x5f13b0, 'I', selected[number])
    title = results['titles'][str(number)]
    expected_id = results['provenance']['titleSources'][str(number)]['languageId']
    widths = [glyphs[ord(ch) - 32][0] for ch in title]
    for screen in (640, 641, 800, 1024, 1440, 1920):
        titles.clear()
        uploads.clear()
        measured.clear()
        write(0x5fc9b0, 'I', screen)
        write(0x59c294, 'I', 0)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(0x47e8a4, 0x47e9c9, count=100000)
        assert cpu.reg_read(UC_X86_REG_EIP) == 0x47e9c9
        assert cpu.reg_read(UC_X86_REG_ESP) == stack
        assert titles == [(number, expected_id, title)]
        assert read(0x5e0900) == 0x59c328 and read(0x5e0904) == 0x985998
        assert measured == list(map(ord, title))
        assert read(0x59c294) == len(uploads) == len(title)
        left = screen // 2 - sum(widths) // 2
        for i, ch in enumerate(title):
            handle = ord(ch) - 31
            x, y, _, texture, _ = struct.unpack('<5I', cpu.mem_read(0x65b5c8 + i * 20, 20))
            assert uploads[i] == (handle, *glyphs[handle - 1][:2])
            assert (x, y, texture) == (left + sum(widths[:i]), 400, handle)
        observations.append([number, selected[number], expected_id, screen, left, sum(widths)])
print(json.dumps({'exe': identity, 'titles': len(observations), 'glyphs': len(glyphs),
                  'cases': observations}))
