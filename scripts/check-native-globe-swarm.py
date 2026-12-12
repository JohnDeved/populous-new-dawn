"""Exercise the Swarm cell queue, projection, coordinate restore and painter.

Usage: python -B scripts/check-native-globe-swarm.py EXE
Supply an already visited cell, child, jitter and view. Capture final quads or points.
"""
import ctypes
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

if sys.platform == "darwin":
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b"hw.cachelinesize", ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit("Native probe blocked: hw.cachelinesize unavailable to this Python process")


from unicorn import UC_HOOK_CODE
from unicorn.x86_const import (UC_X86_REG_EIP, UC_X86_REG_ESP,
                               UC_X86_REG_ECX, UC_X86_REG_FPCW)
from decomp import native_cpu, ROOT

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu.mem_map(0x2000000, 0x40000)
stack, stop, actor = 0x203d000, 0x203e000, 0x2000000
ctx, cell, pool, pal = 0x5fe2f0, 0x2002000, 0x2003000, 0x2010000


def write(a, fmt, *values):
    cpu.mem_write(a, struct.pack("<" + fmt, *values))


def read(a, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(a, struct.calcsize("<" + fmt)))[0]


def call(a, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.reg_write(UC_X86_REG_ECX, ctx)
    cpu.reg_write(UC_X86_REG_FPCW, 0x27f)
    cpu.emu_start(a, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


source = (exe.parent / "data/pal0-c.dat").read_bytes()
hud = json.loads((ROOT / "app/original-hud.json").read_text())
assert hashlib.sha256(source).hexdigest() == hud["sha256"]["data/pal0-c.dat"]
cpu.mem_write(pal, source)
cpu.mem_write(0xd05528, source)
write(0x87eff8, "I", pal)
write(0x5da078,"I",0)
write(0x5da074,"I",0)
write(0x89c6f5, "B", 172)
write(0x75d504, "I", pool + 4096)
write(0x890390 + 641 * 4, "I", actor)
write(cell + 6, "H", 641)



def capture(cpu, address, size, data):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    if address == 0x47d980:
        vertices = [read(sp + 4 + i * 4, "I") for i in range(4)]
        points = [(read(v, "f"), read(v + 4, "f")) for v in vertices]
        x, y = points[0]
        assert points == [(x, y), (x + 2, y), (x + 2, y + 2), (x, y + 2)]
        assert all(read(v + 16, "I") == 0xff0b0f0b for v in vertices)
        assert read(sp + 24, "I") == 0
        draws.append([int(x), int(y), 2, 2, "rgb(11,15,11)"])
    else:
        assert read(sp + 12, "I") == 0xff0b0f0b
        draws.append([read(sp + 4, "i"), read(sp + 8, "i"), 1, 1, "rgb(11,15,11)"])
    cpu.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    cpu.reg_write(UC_X86_REG_ESP, sp + (28 if address == 0x47d980 else 4))


for leaf in [0x47d980, 0x527d10]:
    cpu.hook_add(UC_HOOK_CODE, capture, begin=leaf, end=leaf)
cases, expected = [], []
for i in range(512):
    w, h = [(1240, 1000), (320, 240), (321, 241), (640, 480)][i % 4]
    x, y = [(0, 0), (65535, 32767), (31731, 1599)][i % 3]
    cpu.mem_write(ctx, bytes(0x110))
    write(ctx + 8, "4i", w, h, w // 2, h // 2)
    write(ctx + 0x18, "2i", x, y)
    call(0x42d180, w // 2, h // 2, h * 4 // 10, 20480)
    write(0x89c6cf, "HH", w, h)
    px, py = (x + i * 109 % 18001 - 9000) & 65535, (y - i * 157 % 18001 + 9000) & 65535
    offsets = [(i * 43 + n * 79) % 512 - 256 for n in range(10)] if i % 7 else [0] * 10
    player, owner = i >> 2 & 3, i >> 4 & 3
    fog, seen, hidden = i >> 4 & 4, i >> 4 & 8, bool(i & 256)
    regions = [0, 1 << owner, 1 << (owner + 4), 1 << ((owner + 1) % 4)][i % 5 % 4]
    write(0x89c6f0, "B", player)
    write(0x895da8, "I", fog)
    write(cell, "I", seen)
    write(cell + 15, "B", regions)
    write(actor + 0x2a, "BB", 7, 27)
    write(actor + 0x2f, "B", owner)
    write(actor + 0x35, "H", 16 if hidden else 0)
    write(actor + 0x3d, "HH", px, py)
    write(actor + 0x76, "10h", *offsets)
    cpu.mem_write(0x75d50c, bytes(40))
    write(0x75d508, "I", pool)
    draws = []
    call(0x41deb0, cell)
    assert read(actor + 0x3d, "I") == px | (py << 16)
    call(0x41e5b0)
    assert read(0x75d508, "I") - pool == len(draws) * 14
    assert len(draws) in (0, 6)
    cases.append([dict(width=w, height=h, x=x, y=y),
                  dict(x=px, y=py, jitter=offsets, hidden=hidden), player, owner, fog, seen, regions])
    expected.append(draws)

js = """
import {loadSceneFixture} from './tests/support/bloodlust-scene.mjs'
const {createWorld}=await loadSceneFixture()
const {GlobeRenderer}=await import('./app/globe-renderer.ts')
import {readFileSync} from 'node:fs'
const palette=readFileSync('public/original/landscape.bin')
const world=createWorld(10)
world.units=[]; world.buildings=[]; world.trees=[]; world.shrines=[]
world.land.flags.fill(0)
let draws
const ctx={clearRect(){},fillRect(...a){draws.push([...a,this.fillStyle])}}
const renderer={canvas:{getContext:()=>ctx},buildingIcons:new Set(),icons:{complete:false},
  drawEffects(){},markers:{material:{map:{}}}}
let input=''
for await (const chunk of process.stdin) input+=chunk
console.log(JSON.stringify(JSON.parse(input).map(([v,insect,player,tribe,fog,seen,regions])=>{
  draws=[]
  world.manaWorld.playerTribe=player
  world.manaWorld.levelFlags=fog
  const cell=(insect.y>>9)*128+(insect.x>>9)
  world.land.flags[cell]=seen
  world.land.regions[cell]=regions
  world.effects=[{swarm:{tribe,insects:[insect]}}]
  GlobeRenderer.prototype.drawMarkers.call(renderer,v,world,{palette})
  return draws
})))
"""
result = subprocess.run(["node", "--input-type=module", "-e", js], input=json.dumps(cases),
                        capture_output=True, text=True, cwd=ROOT, check=True)
actual = json.loads(result.stdout)
assert len(actual) == len(expected)
for i, (browser, native) in enumerate(zip(actual, expected)):
    assert browser == native, (i, cases[i], browser, native)
print(json.dumps(dict(cases=len(cases), draws=sum(map(len, expected)),
                      sha256=hashlib.sha256(json.dumps(expected).encode()).hexdigest())))
