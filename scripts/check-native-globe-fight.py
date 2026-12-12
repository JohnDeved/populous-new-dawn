"""Exercise ordinary fight allocation, primary visits and the last globe bucket.

Usage: python -B scripts/check-native-globe-fight.py EXE
Supplied free slot, cell, visits, view and HFX dimensions. Intercept sprite submission only.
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
from unicorn.x86_const import (UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_EAX,
                               UC_X86_REG_ECX, UC_X86_REG_FPCW)
from decomp import native_cpu, ROOT

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu.mem_map(0x2000000, 0x40000)
stack, stop, actor, pos = 0x203d000, 0x203e000, 0x2000000, 0x2001000
ctx, cell, pool, hfx = 0x5fe2f0, 0x2002000, 0x2003000, 0x2010000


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


source = (exe.parent / "data/hfx0-0.dat").read_bytes()
assert hashlib.sha256(source).hexdigest() == "681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf"
width, height = struct.unpack_from("<HH", source, 8 + 59 * 8)
assert (width, height) == (19, 14)
write(hfx + 59 * 8, "IHH", 0, width, height)
write(0x59df14, "I", hfx)
write(0x75d504, "I", pool + 4096)
write(0x89031c, "I", actor)
write(actor + 0x24, "H", 641)
write(0x890390 + 641 * 4, "I", actor)
write(pos, "HHH", 1024, 3072, 128)
assert read(0x5a684f, "B") & 16 and read(0x96eacb, "B") == 0
call(0x4ed8a0, 10, 8, 255, pos)
assert cpu.reg_read(UC_X86_REG_EAX) == actor
assert read(actor + 0x35, "B") & 16 and read(0x96eacb, "B") == 0
write(cell + 6, "H", 641)


def capture(cpu, address, size, data):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    assert read(sp + 12, "I") == hfx + 59 * 8
    sprites.append([93, 375, width, height, read(sp + 4, "i"), read(sp + 8, "i"), width, height])
    cpu.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


cpu.hook_add(UC_HOOK_CODE, capture, begin=0x5162e0, end=0x5162e0)
cases, expected = [], []
views = [(640, 480, 0, 0), (1240, 1000, 65535, 32767), (1152, 901, 31731, 1599)]
for visit in range(264):
    counter = read(actor + 0x2e, "B")
    assert counter == visit & 255
    w, h, x, y = views[visit % len(views)]
    cpu.mem_write(ctx, bytes(0x110))
    write(ctx + 8, "4i", w, h, w // 2, h // 2)
    write(ctx + 0x18, "2i", x, y)
    call(0x42d180, w // 2, h // 2, h * 4 // 10, 20480)
    px, py = (x + visit * 109 % 18001 - 9000) & 65535, (y - visit * 157 % 18001 + 9000) & 65535
    write(actor + 0x3d, "HH", px, py)
    fog, seen = (visit & 1) * 4, (visit & 2) * 4
    write(0x895da8, "I", fog)
    write(cell, "I", seen)
    for model in (8, 9):
        write(actor + 0x2b, "B", model)
        cpu.mem_write(0x75d50c, bytes(40))
        write(0x75d508, "I", pool)
        sprites = []
        call(0x41deb0, cell)
        assert read(0x75d530, "I") == (pool if model == 8 else 0)
        call(0x41e5b0)
        assert len(sprites) == int(model == 8 and bool(counter & 4))
        cases.append([dict(width=w, height=h, x=x, y=y), px, py, counter, model, fog, seen])
        expected.append(sprites)
    write(actor + 0x2b, "B", 8)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x4ec898, 0x4ec8cb, count=10000)
    assert cpu.reg_read(UC_X86_REG_EIP) == 0x4ec8cb

js = """
import {loadSceneFixture} from './tests/support/bloodlust-scene.mjs'
const {createWorld}=await loadSceneFixture()
const {GlobeRenderer}=await import('./app/globe-renderer.ts')
const world=createWorld(23)
world.units=[]; world.buildings=[]; world.trees=[]; world.shrines=[]
world.land.flags.fill(0)
let draws
const ctx={clearRect(){},drawImage(img,...a){draws.push(a)}}
const renderer={canvas:{getContext:()=>ctx},buildingIcons:new Set(),icons:{complete:true,naturalWidth:1},
  drawEffects(){},markers:{material:{map:{}}}}
let input=''
for await (const chunk of process.stdin) input+=chunk
console.log(JSON.stringify(JSON.parse(input).map(([v,x,y,markerCounter,model,fog,seen])=>{
  draws=[]
  world.manaWorld.levelFlags=fog
  world.land.flags[(y>>9)*128+(x>>9)]=seen
  world.fights=[{x:x/256-8,z:-y/256-8,markerCounter,encounter:model===9?[1,2]:undefined}]
  GlobeRenderer.prototype.drawMarkers.call(renderer,v,world,{palette:new Uint8Array(1024)})
  return draws
})))
"""
result = subprocess.run(["node", "--input-type=module", "-e", js], input=json.dumps(cases),
                        capture_output=True, text=True, cwd=ROOT, check=True)
actual = json.loads(result.stdout)
assert len(actual) == len(expected)
for i, (browser, native) in enumerate(zip(actual, expected)):
    assert browser == native, (i, cases[i], browser, native)
print(json.dumps(dict(cases=len(cases), sprites=sum(map(len, expected)),
                      sha256=hashlib.sha256(json.dumps(expected).encode()).hexdigest())))
