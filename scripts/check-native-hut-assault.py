"""Run 00408ed0 with the original 004b9d50 over empty Hut footprints.
Supply the map and intercept only the final 0048a050 audio request.
"""
import json
import struct
import subprocess
import sys
from itertools import product
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, configure_native_constants, load_native_shapes, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x40000)
load_native_shapes(cpu, exe, 0x2000000, 0x2004000)
hut, stack, stop = 0x2010000, 0x203D000, 0x203E000
rules = json.loads((ROOT / "app/original-rules.json").read_text())


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def observe(c, addr, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if addr == 0x4B9D50:
        output.append((read(sp + 12, "I"), read(sp + 16, "I")))
        return
    assert read(sp + 4, "I") == hut
    sounds.append([read(sp + 8, "I"), read(sp + 12, "I")])
    c.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


for addr in (0x4B9D50, 0x48A050):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=addr, end=addr)

cpu.mem_write(0x8A03E4, bytes(16384 * 16))
write(0x890390, "I", 0)
cases, expected = [], []
for model, quadrant, anchors, flags, counter, seed in product(
    (1, 2, 3), range(4), ((0, 0, 0), (0xFE00, 0xFE00, 24), (21504, 34304, 21)), (0, 2, 16, 20, 22, 0x50),
    (0, 1, 3, 4, 252, 255), (0, 1, 0xFFFFFFFF, 10000000)
):
    x, y, family = anchors
    obj = rules["buildingObjects"][model] + family
    cpu.mem_write(hut, bytes(256))
    write(hut + 0x26, "H", quadrant * 512)
    write(hut + 0x2A, "BBBBB", 2, model, 2, 0, counter)
    write(hut + 0x33, "h", obj)
    write(hut + 0x7A, "HH", x, y)
    write(hut + 0x9C, "H", flags)
    write(0x89BC72, "I", seed)
    write(0x89D178, "I", 0xABC123)
    output, sounds = [], []
    write(stack, "II", stop, hut)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x408ED0, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    assert read(0x89D178, 'I') == 0xABC123
    cells = []
    for base, count in output:
        cells.extend((read(base + i * 8, "I") - 0x8A03E4) // 16 for i in range(read(count, "I")))
    cases.append(dict(object=obj, angle=quadrant * 512, anchorX=x, anchorY=y,
                      buildingFlags=flags, counter=counter, randomState=seed))
    expected.append(dict(flags=read(hut + 0x9C, "H"), seed=read(0x89BC72, "I"), cells=cells, sounds=sounds))

js = """import {stepHutAssault} from './app/building-runtime.ts'
let input = ''
for await (const chunk of process.stdin) input += chunk
console.log(JSON.stringify(JSON.parse(input).map(c => {
  const cells = []
  const heads = new Proxy({}, {get(_, key) { cells.push(Number(key)); return 0 }})
  const w = {units:[], objectCells:{heads}, cosmeticRandom:{randomState:c.randomState},
    sounds:[], soundSerial:0, turn:1}
  const b = {kind:'hut', counter:c.counter, object:c.object, angle:c.angle*Math.PI/1024,
    anchor:{x:c.anchorX,y:c.anchorY}, damageState:{buildingFlags:c.buildingFlags}}
  stepHutAssault(w,b)
  return {flags:b.damageState.buildingFlags, seed:w.cosmeticRandom.randomState,
    cells, sounds:w.sounds.map(s=>[s.cue, s.owner ?? 0])}
})))"""
run = subprocess.run(["node", "--input-type=module", "-e", js], cwd=ROOT, input=json.dumps(cases),
                     capture_output=True, text=True, check=True)
actual = json.loads(run.stdout)
assert len(actual) == len(expected)
for case, got, want in zip(cases, actual, expected):
    assert got == want, (case, got, want)
print(f"PASS: {len(cases)} empty Hut sweeps, {sum(len(e['sounds']) for e in expected)} sound calls, {identity['sha256']}")
