"""Check Tutorial panel dispatch and the portrait highlight through D3D quad submission.

Usage: python -B scripts/check-native-tutorial-highlight.py path/to/d3dpoptb.exe
"""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, native_cpu

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
inputs = {
    "levels/levl2079.dat": "22bd7ec9aa287245d8a41f42f40f468f06f09663304b87c8ccf75e15101068d8",
    "levels/cpscr057.dat": "cdb5d7abd327933ac22e7824aebae70a60faa504049d05d8ff32dedc730d3603",
    "levels/levl2079.hdr": "58a80720a75c6c7018e4e8e95c1e1e3d87de1038e524b8a712a1bc905a40f641",
    "levels/cpatr057.dat": "6f17daf7484583dcef9b5d3a3e7a61ad5037ded27ca2a04a7fb770ab7f5d52c7",
    "data/hfx0-0.dat": "681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf",
    "data/pal0-c.dat": "6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53",
    "data/al0-c.dat": "afc46e78b56f901f1331ceb0b02052eeaba2b6446b8747a03d0f12639ae17310",
}
cpu.mem_map(0x2000000, 0x50000)
atlas, program, stack, stop = 0x2000000, 0x2010000, 0x2040000, 0x2041000
portraits, bounds, quads = [], [], []
# Count actual panel-cell dispatches. The shared panel frame also runs on other tabs.
painters = (0x49daf0, 0x49d690, 0x4a0200, 0x4a0e70, 0x4a1580)
cells = []


def raw(name):
    data = (exe.parent / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == inputs[name], name
    return data


def read(address, fmt="I"):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def write(address, fmt, *args):
    cpu.mem_write(address, struct.pack("<" + fmt, *args))


def call(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=500000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(address)


def consume(machine, address, size, user):
    sp = machine.reg_read(UC_X86_REG_ESP)
    if address in painters:
        cells.append(address)
    if address == 0x525bd0:
        bounds.append(struct.unpack("<4i", machine.mem_read(read(sp + 4), 16)))
        return  # Observe, then execute the original outline and palette path.
    if address == 0x49fe70:
        portraits.append(read(sp + 4))
    if address == 0x47d980:
        vertices = [struct.unpack("<2f8xI", machine.mem_read(read(sp + 4*i), 20)) for i in range(1, 5)]
        x, y, color = vertices[0]
        right, bottom, _ = vertices[2]
        assert vertices == [(x,y,color), (right,y,color), (right,bottom,color), (x,bottom,color)]
        quads.append([x, y, right - x, bottom - y, color])
    machine.reg_write(UC_X86_REG_EAX, 0)
    machine.reg_write(UC_X86_REG_EIP, read(sp))
    machine.reg_write(UC_X86_REG_ESP, sp + {0x415f70: 8, 0x47d980: 28}.get(address, 4))


# Skip ordinary control painters, unrelated HUD leaves and final GPU submission.
for address in (
    0x49d070, 0x49d1d0, 0x49d2a0, 0x49e8b0, 0x49fe70, 0x4a0050, 0x4a0510,
    0x4a0800, 0x4a1720, 0x4a1a30, 0x4a1be0, 0x4a1c60, 0x4a1f50, 0x516430,
    0x516890, 0x415f70, 0x527b70, 0x4fca00, 0x55bbc0, *painters,
    0x525bd0, 0x47d980,
):
    cpu.hook_add(UC_HOOK_CODE, consume, begin=address, end=address)

# Post-I/O buffers as in check-native-hud-insert.py, using level 79 and script 57.
header = raw("levels/levl2079.hdr")
assert header[88:90] == bytes((2, 57))
cpu.mem_write(0x89b741, header[:20] + bytes(32) + header[52:])
cpu.mem_write(0x89b9a9, bytes(48) + raw("levels/cpatr057.dat")[48:])
cpu.reg_write(UC_X86_REG_ESP, stack)
cpu.emu_start(0x42c7a6, 0x42c7f7, count=50000)
assert cpu.reg_read(UC_X86_REG_EIP) == 0x42c7f7
call(0x42ca00)
fx = raw("data/hfx0-0.dat")
for i in range(struct.unpack_from("<I", fx, 4)[0]):
    w, h, p = struct.unpack_from("<HHI", fx, 8 + 8*i)
    write(atlas + 8*i, "IHH", p, w, h)
write(0x59df14, "I", atlas)
write(0x89c6cf, "HH", 640, 480)
cpu.mem_write(0xd05528, raw("data/pal0-c.dat"))
write(0x87eff8, "I", 0xd05528)
cpu.mem_write(0x87f000, raw("data/al0-c.dat"))
write(0x5da078, "I", 0)
call(0x44a280)
cpu.mem_write(program, raw("levels/cpscr057.dat"))
write(program + 0x3100, "I", program + 8192)


def command(index, expected):
    address = program + 2*index
    assert read(address, "H") == 1142
    write(program + 0x3104, "I", address)
    call(0x491810, 1, program)
    assert read(program + 0x3104) == address + 6
    assert read(0x68c6c9, "B") == expected


def paint(frame):
    write(0x897981, "I", frame)
    portraits.clear()
    bounds.clear()
    quads.clear()
    call(0x44ac00)
    return quads.copy()


command(2658, 41)
frames = [paint(frame) for frame in range(12)]
assert len(portraits) == 1 and read(portraits[0]) == 41
assert bounds == [(32, 113, 62, 148)]
assert all(len(frame) == 16 for frame in frames)
portrait = portraits[0]
write(portrait + 4, "I", 0)
assert not paint(0) and not portraits and not bounds
write(portrait + 4, "I", 1)
assert paint(12) == frames[0]
command(2586, 255)
assert not paint(0) and portraits == [portrait] and not bounds

js = """
import {drawTutorialHighlight} from './app/hud-portrait.ts'
const sample = record => Array.from({length:12}, (_,frame) => {
  const edges = []
  const ctx = {
    save(){}, restore(){}, clearRect(){},
    fillRect(...rect){
      const rgb = Number.parseInt(this.fillStyle.slice(1),16)
      edges.push([...rect, rgb + this.globalAlpha * 255 * 2**24])
    }
  }
  drawTutorialHighlight({getContext:()=>ctx},frame,record)
  return edges
})
console.log(JSON.stringify([sample(41), sample(2)]))
"""
actual, hut = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
assert actual == frames
print("PASS: original Tutorial ON, portrait 41, 192 colored edges, inactive control, wrap and OFF")

# CPSCR057 word 2750 is the welcome. Select each other command site explicitly
# as a control, without claiming the intervening lessons ran.
def panel_counts():
    cells.clear()
    call(0x44ac00)
    return tuple(cells.count(address) for address in painters)


spells = (17, 0, 0, 0, 0)
buildings = (0, 9, 0, 0, 0)
followers = (0, 0, 4, 20, 0)
assert [read(0x5cc6f0 + 66*i + 41) for i in range(24)] == [0x4a0200]*4 + [0x4a0e70]*20
assert panel_counts() == spells
for index, expected in ((2750, followers), (1513, buildings), (2506, spells),
                        (1185, followers), (1051, followers), (1860, followers)):
    address = program + 2*index
    assert (read(address - 2, "H"), read(address, "H")) == (1006, 1143)
    write(program + 0x3104, "I", address - 2)
    call(0x48cc60, 1, program)
    assert read(program + 0x3104) == address + 4
    assert panel_counts() == expected and panel_counts() == expected, index
print("PASS: Tutorial 1143 welcome and five controls, two HUD draws each, 24 Followers cells at welcome")

# Record 2 draws only on the Buildings tab. Compare all 192 edges
# after translating the Hut canvas origin into the original HUD space.
def dispatch(index):
    address = program + 2*index
    write(program + 0x3104, "I", address - 2)
    call(0x48cc60, 1, program)


dispatch(1513)
dispatch(1516)
assert read(0x68c6c9, "B") == 2
for frame, edges in enumerate(hut):
    assert len(edges) == 16
    assert paint(frame) == [[x - 2, y + 202, w, h, color] for x, y, w, h, color in edges]
    assert bounds == [(2, 206, 48, 258)]
for index in (2506, 2750):
    dispatch(index)
    assert read(0x68c6c9, "B") == 2 and not paint(0)
dispatch(1513)
assert len(paint(0)) == 16
dispatch(1342)
assert read(0x68c6c9, "B") == 255 and not paint(0)
print("PASS: Hut record 2, 192 colored edges, panel switches, return and OFF")

# Isolate Tutorial startup from the panel commands above. Supply the
# post-I/O buffers, Blue owner and slot 75 as the only live reward source.
cpu, _ = native_cpu(exe)
# 0042ca00 calls 0041b520. Stub only its external statistics thunk.
cpu.hook_add(UC_HOOK_CODE, consume, begin=0x527b70, end=0x527b70)
cpu.mem_map(0x2000000, 0x50000)
cpu.mem_write(0x89b741, header[:20] + bytes(32) + header[52:])
cpu.mem_write(0x89b9a9, bytes(48) + raw("levels/cpatr057.dat")[48:])
write(0x89c6dd, "H", 79)
write(0x96eabf, "BB", header[88], header[88])
write(0x89c665, "I", 0x04000000)
write(0x89c6f0, "B", 0)
write(0x89d1c8 + 0xc22, "B", 0)
slot = 0x14043 + 55 * 75
reward = raw("levels/levl2079.dat")[slot:slot + 55]
assert reward[:2] == bytes((2, 6)) and reward[7:10] == bytes((11, 2, 1))
source = 0x2021000
cpu.mem_write(source + 0x2a, reward[:2][::-1])
write(source + 0x7c, "B", reward[7])
write(source + 0x74, "B", reward[8])
write(source + 0x80, "B", reward[9])
for seed in (0, 4, 0xff):
    write(0x960720, "B", seed)
    call(0x486160)
    assert read(0x960720, "B") == 0
    call(0x42ca00)
    assert read(0x960720, "B") == 0
    for ptr in (0, source):
        write(0x890324, "I", ptr)
        call(0x42cbc0, 0)
        assert read(0x96aa82) == (4 if ptr else 0)
        call(0x4c31e0, 2)
        assert cpu.reg_read(UC_X86_REG_EAX) & 255 == (4 if ptr else 0)
    call(0x4c3200)
    # Execute just the late stock loop from 0042b230.
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x42b518, 0x42b575, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == 0x42b575
    assert read(0x960720, "B") == 0 and not (read(0x96070a) & 4)
    for count in (0, 1, 4):
        write(0x960720, "B", count)
        call(0x4c3110, 2)
        assert cpu.reg_read(UC_X86_REG_EAX) & 255 == (3 if count else 0)
        if not count:
            call(0x4c31e0, 2)
            assert cpu.reg_read(UC_X86_REG_EAX) & 255 == 4
print("PASS: Tutorial starting stock and Blast discovery before and after earning shots")
