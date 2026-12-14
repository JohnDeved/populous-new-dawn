"""Observe the positioned-notification badge in the supplied executable.

Usage: python scripts/check-native-positioned-tab.py GAME/d3dpoptb.exe
Execute opcode 1177 before requesting a settled tab draw at 0049f9c0.
Supply HFX sizes, tab geometry and pointer/box state. Stop at draw calls.
"""
import hashlib
import importlib.util
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, native_cpu

exe = Path(sys.argv[1])
cpu, _ = native_cpu(exe)
program, tribe, hfx, slot = 0x2000000, 0x2008000, 0x2040000, 0x683b92
stack, stop = 0x20fd000, 0x20fe000
cpu.mem_map(program, 0x100000)
cpu.mem_map(0x2100000, 0x260000)
events = []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(address, *args):
    write(stack, 'I' * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=300000, timeout=1000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))


def observe(cpu, address, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    if address == 0x4a1dd0:
        events.append(('frame', read(0x68417e, 'I'), read(0x68418e, 'I')))
        return  # Keep executing the frame routine.
    if address == 0x5162e0:
        x, y, sprite = struct.unpack('<iiI', cpu.mem_read(sp + 4, 12))
        assert (sprite - hfx) % 8 == 0 and read(0x5da074, 'I') == 0
        events.append(('sprite', (sprite - hfx) // 8, x, y))
    elif address == 0x47dfd0:
        events.append(('quad', read(sp + 32, 'H')))
    elif address == 0x48a050:
        events.append(('sound', read(sp + 8, 'I')))
    cpu.reg_write(UC_X86_REG_EAX, 0)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + (44 if address == 0x47dfd0 else 4))


spec = importlib.util.spec_from_file_location('assets', ROOT / 'scripts/import-original.py')
assets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(assets)
table = json.loads((ROOT / 'app/original-messages.json').read_text())


def verified(name):
    data = (exe.parent / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == table['sha256'][name]
    return data


art = assets.sprites(verified('data/hfx0-0.dat'), verified('data/pal0-c.dat'))
assert art[177][:2] == (10, 10)
assert hashlib.sha256(art[177][2]).hexdigest() == '53511386253054f177b780e6a488fb8b37f9304043ba1f28b07aec0d6921a253'
for index, (width, height, _) in enumerate(art):
    write(hfx + index * 8, 'IHH', 0, width, height)
write(0x59df14, 'I', hfx)
write(0x5ce0bc, 'I', 0x2100000)
for entry in (0x47dfd0, 0x4a1dd0, 0x493210, 0x516d30, 0x451b40, 0x5162e0, 0x48a050):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=entry, end=entry)


def issue(width, height):
    cpu.mem_write(0x683b70, bytes(0x680))
    write(0x89bc72, 'I', 0x12345678)
    write(0x89c669, 'I', 0)
    write(0x89c6cf, 'HH', width, height)
    write(0x89c6f0, 'b', 0)
    write(0x89c66c, 'I', 0)
    write(0x89d1ec, 'HH', 0x1234, 0xabcd)
    write(0x89d1fa, 'H', 0x555)
    code, fields = program + 0x4000, program + 0x5000
    write(program + 0x3100, 'II', fields, code)
    write(code, 'HHHHH', 1177, 0, 1, 2, 3)
    for i, value in enumerate((68, 204, 96, 308)):
        write(fields + i * 8, 'ii', 0, value)
    events.clear()
    call(0x491040, tribe, program)
    assert events == [('sound', 227)]
    assert struct.unpack('<HHH', cpu.mem_read(slot + 18, 6)) == (644, 0x60cc, 308)
    assert (read(slot + 32, 'B'), read(slot + 33, 'I')) == (3, 0x36f1)
    write(0x683b78, 'ii', 10240, 3328)
    write(slot + 4, 'i', 65536 - read(slot + 8, 'i'))


def draw(profile, state, box, owner, positioned):
    # Profile 3 is the issued message. Profile 1 and the cleared bit are controls.
    flags = 0x36d0 | (profile == 3) | state | positioned
    write(slot + 32, 'BI', profile, flags)
    write(0x89bb81, 'B', box)
    write(0x89bb86, 'B', owner)
    events.clear()
    call(0x49f9c0, slot)
    active = bool(state & 2 or (box and owner == 0))
    assert events[0] == ('frame', int(bool(state & 4)), int(active))
    base = 1014 if active else 996 if state & 4 else 1005
    assert events[1:6] == [('quad', base + i) for i in (8, 4, 5, 6, 7)]
    assert [item[:2] for item in events[6:10]] == [('sprite', base + i) for i in range(4)]
    x, y = events[6][2:]
    # 0049f9c0 scales the span itself. The bottom tile instead uses the
    # scaled end point, which can differ by one pixel (800 x 600).
    span_x = (read(0x683b7c, 'i') * read(0x89c6cf, 'H')) >> 16
    span_y = (read(slot + 8, 'i') * read(0x89c6d1, 'H')) >> 16
    right, bottom = x + span_x, y + span_y
    icon = 174 if profile == 3 else 171
    w, h = art[icon][:2]
    expected = [('sprite', 177, right - 11, y)] if positioned else []
    expected.append(('sprite', icon, x + (right - x - w) // 2, y + (bottom - y - h) // 2))
    assert events[10:] == expected, (events, expected)
    assert read(slot + 33, 'I') == flags & ~2
    return events[:10] + events[-1:]


count = 0
for width, height in ((640, 480), (800, 600), (1024, 768), (1440, 1000), (1920, 1080)):
    issue(width, height)
    for profile in (3, 1):
        for state, box, owner in ((0, 0, 0), (4, 0, 0), (2, 0, 0), (0, 2, 0), (0, 3, 0), (0, 2, 1)):
            marked = draw(profile, state, box, owner, 32)
            plain = draw(profile, state, box, owner, 0)
            assert marked == plain
            count += 2
print(f'PASS {count} positioned and ordinary draws across five sizes, both profiles, '
      'hover, activation, open owner and sibling. HFX 177 follows flag 0x20 before the icon.')
