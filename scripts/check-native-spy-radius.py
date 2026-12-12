"""Compare the lower Spy Tower region bit against a complete 00502090.

Usage: python -B scripts/check-native-spy-radius.py EXE
Supplied tribe lists, occupants, terrain and dirty mask. No call intercepts.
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

from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import native_cpu, configure_native_constants, ROOT


exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu.mem_map(0x2000000, 0x40000)
stack, stop, land = 0x203d000, 0x203e000, 0x8a03e4
search = (exe.parent / "data/mwsearch.dat").read_bytes()
assert hashlib.sha256(search).hexdigest() == "0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0"
cpu.mem_write(0x8929cd, search)


def put(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def coverage(team, positions, height, model=5):
    put(0x96eac0, "B", 4)
    head = 0x89da4d + team * 0xc65
    put(head, "I", 0x2021000 if positions else 0)
    for i, (x, y) in enumerate(positions):
        tower = 0x2021000 + i * 0x400
        person = tower + 0x200
        put(tower + 8, "I", tower + 0x400 if i + 1 < len(positions) else 0)
        put(tower + 0x2a, "BB", 2, 4)
        put(tower + 0x2f, "B", team)
        put(tower + 0x86, "H", 115 + i)
        put(tower + 0xa6, "B", 1)
        put(tower + 0x3d, "HHh", x * 512, y * 512, height)
        put(0x890390 + 4 * (115 + i), "I", person)
        put(person + 0x2a, "BB", 1, model)
    mask = 1 << team
    put(stack, "II", stop, mask)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x502090, stop, count=5000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    bits = cpu.mem_read(land, 16 * 16384)[15::16]
    return [i for i, v in enumerate(bits) if v & mask]


def digest(indices):
    return hashlib.sha256(",".join(map(str, indices)).encode()).hexdigest()


# Reproduce the previous executable-only expectations before applying balance.
seam = [(127, 108), (3, 108)]
raw = [digest(coverage(0, sites, h)) for sites, h in (
    (seam[:1], 0), (seam[1:], 0), (seam, 0), (seam[:1], 410), (seam[:1], 820))]
assert raw == [
    "20c16ae241e373ca9bd90aee50f5db95b2990e749d896069f3736f2e7c2cf651",
    "b135694f3dfa238a8b0d4affadbcdf71e3d099b85844d9297d109b9a6929c89d",
    "646eb0a3251781772087112ac1adc6696d7f048b9f4e7fc024c0a6ff648b8429",
    "38f96163fe0c5d64ed887918367c53fff75707779e46e339c254045c317c25dd",
    "ee3d053b2123df3c21dae77e7f880f89c83d3796cac7a8685c1bf0b1da29a6ee",
]
configure_native_constants(cpu, exe)
assert cpu.mem_read(0x5a717c, 1)[0] == 10
cases, expected = [], []
for team in range(4):
    for sites in (seam[:1], seam[1:], seam, [(125, 29)], [(0, 127)]):
        for h in (0, 63, 204, 205, 409, 410, 614, 615, 819, 820, 896, 1023):
            cases.append([team, sites, h, 5])
            expected.append(coverage(team, sites, h))
    for model in (2, 3, 4, 6, 7):
        cases.append([team, seam, 0, model])
        expected.append(coverage(team, seam, 0, model))

js = """
import {refreshSpyTowerMarkers} from './app/spy-tower-markers.ts'
import {teamForTribe} from './app/world-types.ts'
import {readFileSync} from 'node:fs'
console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(([team,positions,h,model])=>{
  const objects=new Map()
  const buildings=positions.map(([x,y],i)=>{
    objects.set(115+i,{class:1,model,flags2:0})
    return {kind:'tower',team:teamForTribe(team),hp:260,progress:1,foundation:h/45,
      anchor:{x:x*512,y:y*512},admission:{inside:1,occupants:[115+i]}}
  })
  const mask=1<<team, regions=new Uint8Array(16384)
  const world={buildings,objectCells:{objects},land:{regions},spyTowerDirtyTribes:mask}
  refreshSpyTowerMarkers(world)
  const indices=Array.from(regions.keys()).filter(i=>regions[i]&mask)
  world.buildings=[]
  world.spyTowerDirtyTribes=mask
  refreshSpyTowerMarkers(world)
  if(regions.some(Boolean))throw Error('Residual marker')
  return indices
})))
"""
output = subprocess.run(["node", "--input-type=module", "-e", js], check=True,
                        input=json.dumps(cases), text=True, capture_output=True, cwd=ROOT)
actual = json.loads(output.stdout)
assert len(actual) == len(expected)
for case, native, port in zip(cases, expected, actual):
    assert native == port, (case, len(native), len(port), digest(native), digest(port))
print(json.dumps(dict(cases=len(cases), sha256=hashlib.sha256(json.dumps(expected).encode()).hexdigest())))
