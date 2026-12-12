"""Command 33 selection before phase dispatch. Usage: python -B SCRIPT EXE

Supply the linked Vault and trigger, mid-task timer, position, order and flags.
Only non-entry visits run. No movement, original input or display is simulated.
"""
import ctypes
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
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, native_cpu

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
cpu.mem_map(0x2000000, 0x30000)
p, b, trigger, stack, stop = 0x2000000, 0x2001000, 0x2002000, 0x202d000, 0x202f000


def read(address, fmt='I'):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def observe(machine, address, size, user):
    sp = machine.reg_read(UC_X86_REG_ESP)
    calls.append((read(sp+4), read(sp+8, 'B'), read(sp+12, 'B')))


# Observe 004458d0 without intercepting it. Zero frame index for prayer.
cpu.hook_add(UC_HOOK_CODE, observe, begin=0x4458d0, end=0x4458d0)
write(0x59df44, 'I', 0x2010000)
write(0x890394, 'II', b, trigger)
write(trigger+0x2a, 'BB', 6, 6)
write(trigger+0x9a, 'i', 100)
cases, expected = [], []
for phase, selected, locked, unrelated in itertools.product(
    range(1, 10), (0, 128), (False, True), (0, 0x4000000)
):
    for timer in ([1, 7] if phase in (3, 8) else [7]):
        cpu.mem_write(p, bytes(256))
        cpu.mem_write(b, bytes(256))
        write(b+0x2a, 'BBBBBB', 2, 18, 2, 0, 0, 255)
        write(b+0x33, 'H', 154 if phase < 4 else 153)
        write(b+0xa4, 'H', 2)
        write(p+0x2a, 'BBBB', 1, 7, 10, phase)
        write(p+0x89, 'H', 1)
        write(p+0x7a, 'B', selected | 1)
        flags = [unrelated | (65536 if locked else 0), unrelated | (128 if locked else 256),
                 unrelated | selected]
        write(p+0xc, 'III', *flags)
        write(p+0x4f, 'H', 0 if phase == 2 else 510)
        write(p+0x70, 'h', timer)
        write(stack, 'II', stop, p)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        calls = []
        cpu.emu_start(0x43c7a0, stop, count=200000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop
        assert calls == ([(p, 0, 0)] if 4 <= phase <= 8 else [])
        cases.append([phase, timer, selected | 1, *flags])
        expected.append([read(p+0x2d, 'B'), read(p+0x7a, 'B'), read(p+0xc),
                         read(p+0x10), read(p+0x14)])

port = """
import { createWorld } from './app/model.ts'
import { processVaultTask } from './app/vault.ts'
import { finishLevelStart } from './tests/level-start-fixture.mjs'
let data = ''
for await (const chunk of process.stdin) data += chunk
const w = finishLevelStart(createWorld(3))
const u = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
const p = u.native, vault = w.shrines.find(v => v.kind === 'vault')
console.log(JSON.stringify(JSON.parse(data).map(([phase,timer,selectionFlags,flags2,flags4,flags3])=>{
  Object.assign(vault,{model:phase<4?154:153,active:true,work:0})
  Object.assign(p,{x:0,y:0,goalX:phase===2?0:510,goalY:0,workTarget:vault.id,
    commandPhase:phase, timer,selectionFlags,flags2,flags4,flags3})
  w.selected = selectionFlags & 128 ? [u.id] : []
  if(processVaultTask(w,u)) throw Error('unexpected completion')
  if(w.selected.includes(u.id)!==!!(p.selectionFlags&128)) throw Error('stale selection')
  return [p.commandPhase,p.selectionFlags,p.flags2,p.flags4,p.flags3]
})))
"""
result = subprocess.run(['node', '--input-type=module', '-e', port], cwd=ROOT, check=True,
                        text=True, input=json.dumps(cases), stdout=subprocess.PIPE)
actual = json.loads(result.stdout)
assert len(actual) == len(expected)
for case, want, got in zip(cases, expected, actual):
    assert want == got, (case, want, got)
print(f'PASS: {len(cases)} Vault selection visits with both timer boundaries')
