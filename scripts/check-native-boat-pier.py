"""Run 004d32b0 from the observed Mission 22 pier launch, then vary shore support.

Supplies the post-unload person, a single-object cell registry, the prepared
Mission 22 terrain and tribe fields. Intercepts only presentation/allocation.
Usage from repo root: python scripts/check-native-boat-pier.py d3dpoptb.exe
"""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1])
digest = hashlib.sha256(exe.read_bytes()).hexdigest()
assert digest == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x20000)
p, stack, stop = 0x2000000, 0x201e000, 0x201f000

def write(addr, fmt, *values):
    cpu.mem_write(addr, struct.pack("<" + fmt, *values))

def read(addr, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(addr, struct.calcsize("<" + fmt)))[0]

terrain = subprocess.check_output(["node", "--input-type=module", "-e", """
import { createWorld } from './app/model.ts'
const {land} = createWorld(22)
console.log(JSON.stringify({
  mask: Array.from(land.walkMasks[0]),
  rows: Array.from(land.heights, (h,i)=>[h,land.flags[i],land.categories[i],land.buildingIds[i]])
}))
"""])
land = json.loads(terrain)
for i, (height, flags, category, building) in enumerate(land["rows"]):
    write(0x8a03e4 + 16*i, "IhHHxxB", flags, height, 0, building & 65535, category)
write(0x96aa74, "I", 0x96aaba)
cpu.mem_write(0x96aaba, bytes(land["mask"]))
write(0x890390 + 4*89, "I", p)
for model in range(1, 9):
    assert read(0x5a706a + model*50, "h") == -16
    assert read(0x5a706c + model*50, "h") == -256

def cell(x, y):
    return 0x8a03e4 + 16*((y >> 9)*128 + (x >> 9))

def launch(model, x, y, angle):
    for cy in range(10, 14):
        for cx in range(18, 23):
            write(cell(cx*512, cy*512) + 6, "H", 0)
    write(cell(10330,6177) + 6, "H", 89)
    write(0x89d1c8 + 0x24, "HH", x, y)
    write(0x89d1c8 + 0x32, "H", angle)
    write(0x89d178, "I", angle*7459)
    cpu.mem_write(p, bytes(256))
    write(p+12, "III", 0x40021000, 0x29000500, 0x40800)
    write(p+0x24, "HH", 89, 1280)
    write(p+0x2a, "7B", 1, model, 30, 0, 80, 0, read(0x5a7066+model*50, "B"))
    write(p+0x35, "H", 384)
    write(p+0x3d, "HHh", 10330, 6177, 48)
    write(p+0x49, "hhh", -118, 60, -109)
    write(p+0x53, "HHHH", 10212, 6116, 9600, 5504)
    write(p+0x5d, "Hh", 1280, 60)
    write(p+0x65, "B", 23)
    write(p+0x6c, "hh", 2000 if model == 7 else 1000, 1160 if model == 7 else 1000)
    write(p+0x72, "H", 95)
    write(p+0x76, "H", 409)
    write(p+0x7a, "B", 1)
    write(p+0x7d, "BB", 17, 5)
    write(p+0xb2, "B", 4)

events = []
def hook(cpu, addr, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    events.append((addr, read(sp+4, "I"), read(sp+8, "I") & 65535))
    if addr == 0x4d4040:
        write(p+0x35, "H", read(p+0x35, "H") | 256)
    cpu.reg_write(UC_X86_REG_EAX, 0)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    cpu.reg_write(UC_X86_REG_ESP, sp+4)

for addr in (0x4d4040, 0x48a050, 0x4ed8a0):
    cpu.hook_add(UC_HOOK_CODE, hook, begin=addr, end=addr)

def visit(i):
    events.clear()
    write(0x89d188, "I", 336+i)
    write(p+0x2e, "B", 80+i)
    write(stack, "II", stop, p)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x4d32b0, stop, count=200000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return (*struct.unpack("<HHh", cpu.mem_read(p+0x3d, 6)), read(p+0x2c,"B"), read(p+0x6e,"h"))

for model in (7, 2):
    life = 1160 if model == 7 else 1000
    for x, y in ((0,0), (10330,6177), (10496,6400)):
        for angle in range(0, 2048, 16):
            launch(model, x, y, angle)
            for i, pos in enumerate(((10214,6070,76),(10100,5965,72),(9988,5862,36),(9878,5761,0)), 1):
                row = visit(i)
                assert row[:3] == pos and row[4] == life, (model, i, row)
            assert row[3] == 2 and (0x48a050,p,17) in events, (row, events)
            assert any(a == 0x4ed8a0 and b & 255 == 7 and c & 255 == 65 for a,b,c in events), events
            for i in range(1,17):
                row = visit(i+4)
                assert row[2:] == (-16*i, 2 if i < 16 else 3, life if i < 16 else 0), (model, i, row)
                if i <= 13:
                    assert row[:2] == (9878+28*i, 5761+28*i), row
            if (x,y,angle) == (0,0,0):
                assert row[:2] == (10290,6233), row
    # Change support before the threshold visit. Recovery must win over death.
    launch(model, 0, 0, 0)
    for i in range(1,20):
        row = visit(i)
    addr = cell(row[0], row[1])+12
    before = read(addr,"B")
    write(addr,"B",0)
    recovered = visit(20)
    write(addr,"B",before)
    assert recovered[3:] == (10,life), recovered
    print(f"PASS: model {model}, 384 supplied launch traces and late dry recovery {recovered}")
print("D3D", digest, "terrain JSON", hashlib.sha256(terrain).hexdigest())
