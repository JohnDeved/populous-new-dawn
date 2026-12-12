"""Exercise the Mission 18 Blue site writer, command 18 phase 3 and placement veto.
Usage: python -B scripts/check-native-m18-site.py path/to/d3dpoptb.exe
"""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, native_cpu

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
level = (exe.parent / "levels/levl2018.dat").read_bytes()
assert hashlib.sha256(level).hexdigest() == "e595708398cc656f422db6041129fb8732e4887dd7681891d3656dc569bd7e04"
model, kind, owner, x, y = struct.unpack_from("<3BHH", level, 0x14043 + 348*55)
assert (model, kind, owner, x, y) == (7, 1, 0, 60160, 768)
search = (exe.parent / "data/mwsearch.dat").read_bytes()
assert hashlib.sha256(search).hexdigest() == "0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0"
cpu.mem_write(0x8929cd, search)
cpu.mem_map(0x2000000, 0x10000)
person, order, params, stack, stop = 0x2000000, 0x2001000, 0x2002000, 0x200d000, 0x200e000
land, tribe = 0x8a03e4, 0x89d1c8


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def call(address, *args):
    write(stack, "I" * (len(args)+1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=500000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))
    return cpu.reg_read(UC_X86_REG_EAX) & 255


def marked():
    raw = cpu.mem_read(land, 0x40000)
    return [i for i in range(16384) if struct.unpack_from("<I", raw, 16*i)[0] & 0x10000]


# Flat, empty terrain. Isolate the land writes from fog reveal and stone spawning.
write(0x895da8, "I", 0)
cpu.mem_write(land, struct.pack("<Ih10x", 8, 192) * 16384)
cpu.mem_write(tribe, bytes(0xc65))
write(tribe + 0x89d, "I", person)
write(tribe + 0x969, "I", params)
write(params + 0xa2, "h", 192)
write(person + 0x3d, "HHh", x, y, 192)
cell = ((x >> 8) | (y & 0xff00)) & 0xfefe
center = (y >> 9)*128 + (x >> 9)
assert call(0x44ee50, tribe, cell, 1, 1, 0, 0)
call(0x419810, tribe)
expected = marked()
assert len(expected) == 77 and center in expected
assert not call(0x44ee50, tribe, cell, 1, 1, 0, 0)
assert read(tribe + 0x93d, "I") & 0x4000000
assert all(read(land + i*16 + 11, "B") == 1 for i in expected)

# Enter the phase on an odd counter so the subsequent carrier allocation is not due.
write(person + 0x2b, "5B", 7, 10, 3, 1, 0)
write(person + 0xc, "I", 0x40000000)
write(order, "BB", 18, 32)
write(order + 6, "HH", x, y)
write(land + 16*center, "I", 8)
call(0x433a10, person, order)
assert marked() == expected
assert read(person + 0x70, "h") == 8
print("PASS: original Mission 18 Blue initialization and phase 3, 77 marked cells, Hut cell allowed then vetoed")

# Force a nonzero light component alone and then a real building ID.
for packed in (0xfc00, 0xfc05):
    address = land + 16*center
    write(address, "I", 8)
    write(address + 8, "H", packed)
    write(address + 11, "B", 0xa3)
    call(0x44ff80, tribe + 0x911, owner, 1)
    assert read(address + 8, "H") == packed
    assert read(address + 11, "B") == (0xa3 if packed & 1023 else 0xa1)
    assert read(address, "I") == (8 if packed & 1023 else 0x10008)

js = """
import { createWorld, tick } from './app/model.ts'
const w = createWorld(18)
const sites = []
for (let t = 0; t <= 60; t++) {
  if ([0, 35, 36, 60].includes(t)) {
    const cells = []
    for (let i=0; i<w.land.flags.length; i++) {
      if (w.land.flags[i] & 0x10000) cells.push([i, w.land.owners[i] & 15])
    }
    sites.push([w.turn, w.levelStart[0].phase, cells])
  }
  tick(w, 1/12)
}
console.log(JSON.stringify(sites))
"""
actual = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
for (turn, phase, cells), sample in zip(actual, [(0, 0), (35, 3), (36, 3), (60, 4)]):
    assert (turn, phase) == sample
    assert cells == [[index, owner+1] for index in expected], (turn, len(cells))
assert len(actual) == 4
print("PASS: packed ownership, building guard and all 77 Blue cells at four Mission 18 checkpoints")
