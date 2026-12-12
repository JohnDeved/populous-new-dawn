"""Exercise original command 33 on first prayer and first closing visits.

Usage: python -B scripts/check-native-vault-facing.py EXE
Requires original objects/objs0-2.dat and objects/shapes.dat beside EXE.
"""
import ctypes
import hashlib
import itertools
import json
from pathlib import Path
import struct
import subprocess
import sys

if sys.platform == 'darwin':
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b'hw.cachelinesize', ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit('Native probe blocked: hw.cachelinesize unavailable to this Python process')

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_EAX
from decomp import ROOT, native_cpu, load_native_shapes

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
for name, digest in [
    ('objs0-2.dat', 'e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d'),
    ('shapes.dat', 'ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849'),
]:
    assert hashlib.sha256((exe.parent / 'objects' / name).read_bytes()).hexdigest() == digest
cpu.mem_map(0x2000000, 0x30000)
p, b, trigger, stack, stop = 0x2000000, 0x2001000, 0x2002000, 0x202d000, 0x202f000
load_native_shapes(cpu, exe, 0x2005000, 0x2008000)


def read(address, fmt='I'):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def visit(machine, address, size, user):
    sp = machine.reg_read(UC_X86_REG_ESP)
    calls.append(address)
    if address == 0x48a050:
        assert read(sp+4) == b and read(sp+8, 'H') == 159
        machine.reg_write(UC_X86_REG_EAX, 0)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp+4)


# Observe the task's real stop, orientation, route and animation calls.
# Only audio is intercepted. Animation starts at frame zero. No frame advance.
for address in (0x4d4ee0, 0x40a980, 0x4ea460, 0x4d4040, 0x48a050):
    cpu.hook_add(UC_HOOK_CODE, visit, begin=address, end=address)
write(0x59df44, 'I', 0x2010000)
write(0x890394, 'II', b, trigger)
write(trigger + 0x2a, 'BB', 6, 6)
write(trigger + 0x9a, 'i', 100)
cases, expected = [], []
for phase, angle, anchor, offset, flags in itertools.product(
    (2, 8), range(0, 2048, 512), [(57856, 31744), (0, 0), (65024, 65024)],
    [(253, -767), (255, -770), (-11, 0), (256, 256)], (0, 128, 0x8000, 0x8080)
):
    # Supply the phase-7 ownership bit which 0043c7a0 also writes on
    # phase 8. This compares facing, not the separate selection lifecycle.
    if phase == 8:
        flags |= 0x10000
    cpu.mem_write(p, bytes(256))
    cpu.mem_write(b, bytes(256))
    x, y = [(a + d) & 65535 for a, d in zip(anchor, offset)]
    write(b+0x24, 'HH', 1, angle)
    write(b+0x2a, 'BBBBBB', 2, 18, 2, 0, 0, 255)
    write(b+0x33, 'H', 154 if phase == 2 else 153)
    write(b+0x7a, 'HH', *anchor)
    write(b+0xa4, 'H', 2)
    write(p+0x2a, 'BBBB', 1, 7, 10, phase)
    write(p+0x89, 'H', 1)
    write(p+0xc, 'I', flags | 0x40000000)
    write(p+0x3d, 'HH', x, y)
    write(p+0x4f, 'HH', x, y)
    write(p+0x5f, 'h', 68)
    write(p+0x63, 'H', 1)
    write(p+0x67, 'B', 5)
    write(stack, 'II', stop, p)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    calls = []
    cpu.emu_start(0x43c7a0, stop, count=200000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    assert calls == ([0x40a980, 0x4ea460, 0x4d4040] if phase == 2 else
                     [0x4d4ee0, 0x4d4040, 0x40a980, 0x4ea460, 0x48a050])
    cases.append([phase, angle, *anchor, x, y, flags])
    expected.append([read(p+o, f) for o, f in [
        (0x26, 'H'), (0x5d, 'H'), (0x57, 'H'), (0x5f, 'h'), (0xc, 'I'),
        (0x63, 'H'), (0x67, 'B'), (0x33, 'H'), (0x3a, 'B'), (0x70, 'h')
    ]])
port = """
import { createWorld } from './app/model.ts'
import { processVaultTask } from './app/vault.ts'
import { createMotionRoutes } from './app/person-routes.ts'
import { finishLevelStart } from './tests/level-start-fixture.mjs'
let data = ''
for await (const chunk of process.stdin) data += chunk
const w = finishLevelStart(createWorld(3))
const u = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
const p = u.native, vault = w.shrines.find(v => v.kind === 'vault')
console.log(JSON.stringify(JSON.parse(data).map(([phase,angle,ax,ay,x,y,flags])=>{
  Object.assign(vault, {model: phase === 2 ? 154 : 153, angle: angle*Math.PI/1024,
    x:ax/256-8,z:-ay/256-8,work:0,active:true,morph:null})
  Object.assign(p,{x,y,commandPhase:phase,workTarget:vault.id,flags2:flags|0x40000000,
    speed:68,goalX:x,goalY:y,motionGroup:1,motionIndex:5,angle:0,heading:0,turnAngle:0,
    timer:0,object:0,draw:0,f1:0,f2:0})
  w.motionRoutes = createMotionRoutes()
  if(processVaultTask(w,u)) throw Error('unexpected completion')
  return [p.angle,p.heading,p.turnAngle,p.speed,p.flags2,p.motionGroup,p.motionIndex,
    p.object,p.draw,p.timer]
})))
"""
result = subprocess.run(['node', '--input-type=module', '-e', port], cwd=ROOT, check=True,
                        text=True, input=json.dumps(cases), stdout=subprocess.PIPE)
actual = json.loads(result.stdout)
assert len(actual) == len(expected)
for case, want, got in zip(cases, expected, actual):
    assert want == got, (case, want, got)
print(f'PASS: {len(cases)} Vault prayer and closing entries, including wrapped poses and reversal')
