"""Compare Tower fills and local specialist outlines with the original globe caller.

Usage: python -B scripts/check-native-globe-tower.py EXE
Supplies one list entry, active tribe state, fog cell, palette and projection.
Only the final triangle and quad queue submissions are intercepted.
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
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_ECX, UC_X86_REG_FPCW
from decomp import configure_native_constants, native_cpu


exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x40000)
ctx, stack, stop, building = 0x5fe2f0, 0x203d000, 0x203e000, 0x2021000
entries, attempts, triangles = [], [], []
cases, expected = [], []
local_cases, local_fills = [], []
rings, outlines, quads, requests = [], [], [], []
person = building + 0x200
cell_building = person + 0x200
outline_end = []


def read(addr, fmt="I"):
    fmt = "<" + fmt
    return struct.unpack(fmt, cpu.mem_read(addr, struct.calcsize(fmt)))[0]


def write(addr, fmt, *values):
    cpu.mem_write(addr, struct.pack("<" + fmt, *values))


def call(addr, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.reg_write(UC_X86_REG_ECX, ctx)
    cpu.reg_write(UC_X86_REG_FPCW, 0x27f)
    cpu.emu_start(addr, stop, count=2000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


def capture(machine, addr, size, data):
    sp = machine.reg_read(UC_X86_REG_ESP)
    if addr in (0x41efb0, 0x41f160):
        entries.append(addr)
        return
    if addr == 0x41f370:
        requests.append((read(sp + 4), read(sp + 8), read(sp + 16, "B"), read(sp + 20)))
        return
    if addr == 0x41f35d:
        # Later footprint submissions share the final quad entry.
        outline_end.append(len(quads))
        return
    if addr == 0x47d980:
        vertices = []
        for i in range(1, 5):
            p = read(sp + i * 4)
            vertices.append([read(p, "f"), read(p + 4, "f"), read(p + 16)])
        assert read(sp + 20) == 0 and read(sp + 24) == 64
        quads.append(vertices)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp + 28)
        return
    if addr == 0x41f510:
        attempts.append(read(sp + 28, "B"))
        return
    # 0041f510 emits A, B, center in that order. Record the three
    # resolved vertices, including ARGB, after winding rejection.
    vertices = []
    for i in range(1, 4):
        p = read(sp + i * 4)
        vertices.append([read(p, "f"), read(p + 4, "f"), read(p + 16)])
    triangles.append(vertices)
    assert [read(sp + i * 4) for i in (4, 5, 6)] == [0, 64, 0]
    machine.reg_write(UC_X86_REG_EIP, read(sp))
    machine.reg_write(UC_X86_REG_ESP, sp + 28)


for address in (0x41efb0, 0x41f160, 0x41f510, 0x47d8a0, 0x41f370, 0x41f35d, 0x47d980):
    cpu.hook_add(UC_HOOK_CODE, capture, begin=address, end=address)
for filename, base, digest in (
    ("pal0-c.dat", 0xd05528, "6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53"),
    ("al0-c.dat", 0x87f000, "afc46e78b56f901f1331ceb0b02052eeaba2b6446b8747a03d0f12639ae17310"),
):
    raw = (exe.parent / "data" / filename).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == digest
    cpu.mem_write(base, raw)


def run(x, y, dx, dy, *, player=0, team=3, active=True, model=4,
        fog=False, seen=False, w=640, h=480, occupant=0, slot=0, retired=0, kind=1,
        height=0, counted=True, resident_height=0, adjacent=0, game_flags=2):
    outline_end.clear()
    quads.clear()
    requests.clear()
    entries.clear()
    attempts.clear()
    triangles.clear()
    cpu.mem_write(ctx, bytes(0x110))
    write(ctx + 8, "4i", w, h, w // 2, h // 2)
    write(ctx + 0x18, "2i", x, y)
    call(0x42d180, w // 2, h // 2, h * 4 // 10, 20480)
    cpu.mem_write(0x89d1c8, bytes(4 * 0xc65))
    cpu.mem_write(0x8a03e4, bytes(16384 * 16))
    tribe = 0x89d1c8 + team * 0xc65
    write(tribe + 0xc20, "B", int(active))
    write(tribe + 0xc22, "B", team)
    write(tribe + 0x885, "I", building)
    write(0x895da8, "I", 4 if fog else 0)
    write(0x89d17c, "I", game_flags if occupant == 6 else 0)
    write(0x89c6f0, "B", player)
    write(0x890324, "I", 0)
    tx, ty = (x + dx) & 65535, (y + dy) & 65535
    write(0x8a03e4 + 16 * ((ty >> 9) * 128 + (tx >> 9)), "B", 8 if seen else 0)
    write(building + 0x2a, "BBBBBB", 2, model, 2, 0, 0, team)
    write(building + 0x3d, "HHh", tx, ty, height)
    write(building + 0x86, "HH", 0, 0)
    write(building + 0xa6, "B", int(bool(occupant) and counted))
    if occupant:
        write(building + 0x86 + 2 * slot, "H", 115)
        write(0x890390 + 115 * 4, "I", person)
        write(person + 0xc, "I", retired)
        write(person + 0x2a, "BB", kind, occupant)
        if occupant == 6:
            # Mission 10 first-slot position differs from the Tower center.
            px, py = (tx + 35) & 65535, (ty + 33) & 65535
            write(person + 0x3d, "HHh", px, py, resident_height)
            cell = 0x8a03e4 + 16 * ((py >> 9) * 128 + (px >> 9))
            if adjacent:
                write(cell, "H", read(cell, "H") | 0x200)
                write(cell + 8, "H", 0x400 | 96)
                write(0x890390 + 96 * 4, "I", cell_building)
                write(cell_building + 0x2a, "BB", 2, adjacent)
    call(0x41d730)
    if active and model == 4 and team == player and occupant == 4 and not (slot or retired) and kind:
        assert requests == [(0x500, 32, read(0x59bc19 + 4 * team, "B"), 0)]
        rings.append([dict(x=x, y=y, width=w, height=h), dict(x=tx, y=ty), team])
        outlines.append(quads.copy())
    elif occupant == 6:
        assert len(requests) == len(outline_end) == 1
        radius, count, color, pulse = requests[0]
        assert (count, color, pulse) == (32, read(0x59bc19 + 4 * team, "B"), 0)
        if game_flags & 2:
            assert radius == 0x1300
        rings.append([dict(x=x, y=y, width=w, height=h), dict(x=tx, y=ty), team,
                      resident_height, adjacent == 4, game_flags])
        outlines.append([radius, quads[:outline_end[0]]])
    else:
        assert not requests and not quads
    if not active or model != 4:
        assert not entries and not triangles
    elif team == player:
        assert entries == [0x41f160]
        resident = occupant if counted and kind and not (slot or retired) else 0
        local_cases.append([dict(x=x, y=y, width=w, height=h), dict(x=tx, y=ty),
                            team, resident, height])
        local_fills.append(triangles.copy())
    else:
        assert entries == [0x41efb0]
        if fog and not seen:
            assert not attempts and not triangles
        else:
            cases.append([dict(x=x, y=y, width=w, height=h), dict(x=tx, y=ty), team])
            expected.append(triangles.copy())
    return len(attempts), len(triangles)


for options in (dict(team=0), dict(active=False), dict(model=2), dict(fog=True)):
    run(31989, 32111, 54, -118, **options)
assert run(31989, 32111, 54, -118, w=1240, h=1000) == (32, 32)
assert run(31989, 32111, 54, -118, fog=True, seen=True) == (32, 32)
for team in range(4):
    for w, h in ((640, 480), (1240, 1000), (1024, 768)):
        for dx in (0, 19200, 20200, 20479, 20480, 21000, 23100, -20399, -20992):
            for dy in (0, 1536, -3000):
                run(65535, 38, dx, dy, team=team, player=(team + 1) % 4, w=w, h=h)

# Mission 10 camera, slot and ownership controls, wrap and rim clipping.
local = dict(team=0, occupant=4, w=1240, h=1000)
for control in [dict(slot=1), dict(retired=1), dict(kind=0), dict(occupant=3),
                dict(team=3), dict(active=False), dict(model=2)]:
    run(10542, 64735, -17, 0, **(local | control))
run(10542, 64735, -17, 0, **local)
assert len(quads) == 32
for team in range(4):
    for dx in (0, 19200, 20479, 20480, 20992, -20399, -23000):
        run(65535, 38, dx, -1024, player=team, team=team, occupant=4, fog=True)

assert read(0x5a7378, "B") == 1
assert [read(0x5a7082 + i * 50, "B") for i in range(9)] == [0, 0, 5, 8, 5, 10, 8, 5, 0]
for resident in (0, 4):
    run(10542, 64735, -17, 0, height=63, **(local | dict(occupant=resident)))
run(10542, 64735, -17, 0, height=63, counted=False, **local)
for resident in range(1, 9):
    for height in (-1, 0, 63, 255, 256, 409, 410, 512, 1023):
        for dx in (0, 20480, -21999):
            run(65535, 38, dx, -1024, player=resident % 4, team=resident % 4,
                occupant=resident, height=height, fog=True)

run(10542, 64735, -17, 0, team=0, occupant=6, w=1240, h=1000,
    height=63, resident_height=63, adjacent=4, game_flags=0)
assert requests == [(0xd00, 32, 220, 0)] and outline_end == [32]
for i, elevation in enumerate((-1, 0, 127, 128, 255, 256, 384, 512, 640, 768, 895, 896, 1023)):
    for neighbor in (0, 2, 4):
        for dx in (0, 20480, -21999):
            run(65535, 38, dx, -1024, player=i % 4, team=i % 4, occupant=6, height=63,
                resident_height=elevation, adjacent=neighbor, game_flags=0)

js = """
import {firewarriorCircleLength} from './app/melee-engagement.ts'
import {lineQuad} from './app/lightning.ts'
import {globeTowerRadius,globeTowerFill,globeCircle,globePalette} from './app/globe.ts'
import hud from './app/original-hud.json' with {type:'json'}
import {readFileSync} from 'node:fs'
const palette = readFileSync('public/original/landscape.bin')
const [fans,rings] = JSON.parse(readFileSync(0,'utf8'))
const result = fans.map(([view,pos,team,resident,height])=>{
  const radius = resident === undefined ? undefined : globeTowerRadius(resident,height)
  const {center, wedges, color} = globeTowerFill(view,pos,team,radius)
  const index = hud.alphaColors[color >> 4] * 4
  const argb = ((color & 15) * 16 << 24) | palette.readUIntBE(index,3)
  return wedges.map(([a,b])=>[a,b,center].map(p=>[p.x,p.y,argb >>> 0]))
})
for (const [view,pos,team,h,tower,flags] of rings) {
  const radius = h === undefined ? 0x500 : firewarriorCircleLength(h,tower,flags)<<8
  const rgb = palette.readUIntBE(globePalette.tribes[team]*4,3)
  const quads = globeCircle(view,pos,radius,null).map(line=>{
    const xy = lineQuad(line)
    return [0,2,4,6].map(i=>[xy[i],xy[i+1],((line.alpha<<24)|rgb)>>>0])
  })
  result.push(h === undefined ? quads : [radius,quads])
}
console.log(JSON.stringify(result))
"""
output = subprocess.run(["node", "--input-type=module", "-e", js], check=True,
                        input=json.dumps([cases + local_cases, rings]), text=True, capture_output=True,
                        cwd=Path(__file__).resolve().parents[1])
actual = json.loads(output.stdout)
assert len(actual) == len(expected) + len(local_fills) + len(outlines)
for case, native, port in zip(cases + local_cases + rings, expected + local_fills + outlines, actual):
    assert native == port, (case, len(native), len(port), native[:1], port[:1])
print(json.dumps(dict(executable=identity["sha256"], cases=len(cases), controls=11,
                      local_cases=len(local_cases), local_triangles=sum(map(len, local_fills)),
                      local_sha256=hashlib.sha256(json.dumps(local_fills).encode()).hexdigest(),
                      rings=len(rings), model6=sum(len(r) == 6 for r in rings),
                      quads=sum(len(q[1] if len(r) == 6 else q) for r, q in zip(rings, outlines)),
                      outline_sha256=hashlib.sha256(json.dumps(outlines).encode()).hexdigest(),
                      triangles=sum(map(len, expected)),
                      sha256=hashlib.sha256(json.dumps(expected).encode()).hexdigest())))
