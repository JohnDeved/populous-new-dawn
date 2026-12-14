"""Verify the terminal statistics prompt, Space handling and map destination.

Usage: python -B scripts/check-native-result-space.py GAME/d3dpoptb.exe
Supplies the original level and language data, panel and F00T3 metrics.
Skips row composition and intercepts file I/O, rendering and map entry.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import ROOT, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
cpu.mem_map(0x2000000, 0x100000)
stack, stop, string = 0x20fd000, 0x20fe000, 0x2021000
tribe, packet = 0x89d1c8, 0x897997
levels = (exe.parent / 'levels/levlspc2.dat').read_bytes()
lang = (exe.parent / 'language/lang00.dat').read_bytes()
assert hashlib.sha256(levels).hexdigest() == '28649cf28a49aeef9980b7481d2b9d836fe633d89c8c0a7f9641c604eb90608b'
assert hashlib.sha256(lang).hexdigest() == 'e826c478746d666a3ea9ea36cb7804d1d226d5f83084230987b1de293066cf7d'
copy = lang.decode('utf-16le').split(chr(0))[250]
assert copy == 'Press Space Bar'
art = json.loads((ROOT / 'app/original-result-ui.json').read_text())
width = sum(art['font']['rects'][ord(c) - 32]['advance'] for c in copy)
assert width == 138 and art['labels']['spacePrompt'] == copy
assert art['layout640']['promptY'] == 372
visits, texts, destinations = [], [], []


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
    visits.append(address)


def hook(cpu, address, length, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    if address == 0x525f80:
        assert read(sp + 8, 'I') == 0x89a00d
        cpu.mem_write(0x89a00d, levels)
        write(read(sp + 16, 'I'), 'I', len(levels))
    elif address == 0x527960:
        assert read(sp + 12, 'I') == string
        texts.append((read(sp + 4, 'i'), read(sp + 8, 'i')))
        return
    elif address == 0x516170:
        entry = read(sp + 4, 'I')
        index, extra = divmod(entry - entries, 8)
        assert not extra and 0 <= index < 224
        write(read(sp + 8, 'I'), 'I', 3)
        write(read(sp + 12, 'I'), 'I', index)
    elif address == 0x47dc50:
        x, y, font, index, color, flags = struct.unpack('<ff4I', cpu.mem_read(sp + 4, 24))
        assert color == 0xffffff and flags == 0 and font == 3, (font, index, color, flags)
        draws.append((index, x, y))
    elif address == 0x412960:
        destinations.append(read(sp + 4, 'I'))
    cpu.reg_write(UC_X86_REG_EAX, 0)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + (28 if address == 0x47dc50 else 4))


# Path assembly and level input, backend selection, panel tiles, texture
# handles and D3D quads, then unrelated cleanup and the selector boundary.
for a in (0x4fffe0, 0x55b450, 0x4a3200, 0x4a3d20, 0x5001b0, 0x525f80,
          0x493210, 0x523d40, 0x527960, 0x516170, 0x47dc50,
          0x49cad0, 0x480e70, 0x4270b0, 0x412960, 0x42c6d0, 0x42cd30):
    cpu.hook_add(UC_HOOK_CODE, hook, begin=a, end=a)
for a in (0x4aab80, 0x4ab4b2, 0x48b480, 0x41b4f0, 0x479cf0,
          0x43fb95, 0x4858f0, 0x485660, 0x4858dc, 0x4859c9):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=a, end=a)
# Statistics rows and rewards are outside this probe.
cpu.hook_add(UC_HOOK_CODE, lambda cpu, *args: cpu.reg_write(UC_X86_REG_EIP, 0x52495d),
             begin=0x52408b, end=0x52408b)
assert cpu.mem_read(0x5a1e50, 12) == b'LEVLSPC2.DAT'
assert cpu.mem_read(0x486375, 5) == bytes.fromhex('68 50 1e 5a 00')
call(0x486350)
assert read(0x89a315, 'B') == 54
write(0x89c6f0, 'B', 0)
write(0x89d17c, 'I', 0)
write(0x89ce71, 'I', 0)
write(0x98f746, 'I', 0)
write(0x8928de, 'B', 3)  # Normal English statistics font (0042bde0).
entries, texture = 0x2000000, 0x2040000
draws = []
write(0x87cbdc, 'I', entries)
for i, r in enumerate(art['font']['rects']):
    write(entries + i * 8, 'IHH', 0, r['w'], r['h'])
write(0x5ce0bc, 'I', texture)
write(0x684218, 'I', 1)
write(0x5da078, 'I', 0)
write(0x5da074, 'I', 0)
write(0x89bc6a, 'B', 0)
write(0x89d161, 'B', 12)
write(0x98489c, 'B', 80)
write(0x8926f3, 'hh', 384, 368)
write(0x892707, 'h', 18)
cpu.mem_write(string, copy.encode('utf-16le') + bytes(2))
write(0x972f90, 'I', string)


def render(outcome, tick, flag=32, loading=0, w=640, h=480):
    texts.clear()
    draws.clear()
    write(0x89c669, 'I', flag)
    write(0x89c665, 'I', loading)
    write(0x89c661, 'I', outcome)
    write(0x88f026, 'hhhh', 96, 0, w - 96, h)
    write(0x89c6d1, 'h', h)
    write(0x89d184, 'I', tick)
    cpu.emu_start(0x4a470b, 0x4a472d, count=1000)
    assert read(0x897989, 'B') == int(bool(tick & 4))
    call(0x523fa0)
    if not (flag & 32 and outcome & 0x6000000 and tick & 4 and not loading & 512):
        assert not texts and not draws
        return
    x = 96 + (w - 96 - 384) // 2 + (384 - width) // 2
    y = (h - 368) // 2 + 372
    if y > h:
        y = h - 20
    assert texts == [(x, y)], (texts, x, y)
    expected = []
    for c in copy:
        i = ord(c) - 32
        expected.append((i, x, y))
        x += art['font']['rects'][i]['advance']
    assert expected == draws, (expected, draws)


def press(outcome, turn=11, load=0, box=0, scan=0x39, modifiers=0):
    visits.clear()
    destinations.clear()
    cpu.mem_write(packet, bytes(15))
    write(0x89bb81, 'B', box)
    write(0x89d188, 'I', turn)
    write(0x89c669, 'I', 32)
    write(0x89c665, 'I', load)
    write(0x89c661, 'I', outcome)
    write(0x98e91c, 'B', modifiers)
    call(0x4a9d90, scan, 1)
    if box in (2, 3) or scan != 0x39 or turn <= 10 or load & 0x4000000:
        assert read(0x89c669, 'I') == 32
        assert visits == ([] if box or scan != 0x39 else [0x4aab80])
        assert cpu.mem_read(packet, 15) == bytes(15)
        return
    assert read(0x89c669, 'I') == 0
    start = [0x4aab80, 0x4ab4b2, 0x48b480, 0x41b4f0]
    if outcome & 8:
        assert read(0x89c661, 'I') == outcome | 32
        assert visits == start and cpu.mem_read(packet, 15) == bytes(15)
        return
    assert visits == start + [0x479cf0]
    assert read(0x89c665, 'I') == load | 0x8000000
    assert cpu.mem_read(packet, 15) == struct.pack('<3IBH', 0, 54, 0, 0x4a, 0)
    call(0x43e8e0, tribe, packet)
    assert visits == start + [0x479cf0, 0x43fb95, 0x4858f0, 0x485660, 0x4858dc, 0x4859c9]
    assert destinations == [0] and read(0x89b73f, 'B') == 99
    assert read(0x89c6dd, 'H') == 54 and read(0x89c665, 'I') == load | 512


for outcome in (0x2000000, 0x4000000):
    for w, h in ((640, 480), (800, 600), (1024, 768), (1440, 1000), (1920, 1080), (640, 370)):
        for t in range(16):
            render(outcome, t, w=w, h=h)
    render(outcome, 4, flag=0)
    render(outcome, 4, loading=512)
    press(outcome)
    press(outcome, turn=10)
    press(outcome, turn=5423, load=0x20000)
    press(outcome, load=0x4000000)
    press(outcome, box=2)
    press(outcome, box=3)
    press(outcome, scan=0x1c)
    press(outcome | 8)
    for mod in (1, 4, 16, 63):
        press(outcome, modifiers=mod)
render(0, 4)
print('197 prompt frames and 24 input cases, through selector dispatch', identity['sha256'])
