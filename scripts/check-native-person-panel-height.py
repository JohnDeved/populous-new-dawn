"""Run 00509000 and its human sprite lookup over the shipped person frames."""
import hashlib
import json
import struct
import subprocess
import sys
from pathlib import Path

from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
cpu.mem_map(0x2000000, 0x1000000)
bank, frames, elements = 0x2000000, 0x2100000, 0x2200000
actor, panel, stack, stop = 0x2400000, 0x2401000, 0x2ffd000, 0x2ffe000


def load(name, sha):
    raw = (exe.parent / 'data' / name).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == sha, name
    return raw


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


# Same loaded layout as check-native-sprite-layers.py. Only dimensions
# are read. Keep the one-based bank and drop VFRA's next-frame link.
raw = load('hspr0-0.dat', '62e5cc915a16302670027bac9535f6b90f00e38694575294418dcefb04394655')
assert raw[:4] == b'PSFB'
for index in range(struct.unpack_from('<I', raw, 4)[0]):
    width, height = struct.unpack_from('<HH', raw, 8 + index * 8)
    write(bank + (index + 1) * 8, 'IHH', 0, width, height)
vfra = load('vfra-0.ani', 'c91720da3c636fb74cb749c5f8747ae884c1d76dbeed4b845f5a199ef1a55258')
cpu.mem_write(frames, b''.join(vfra[i:i + 6] for i in range(0, len(vfra), 8)))
vele = bytearray(load('vele-0.ani', 'e6158220383ae2f17db8d12844c16e4fb931030780fb3d02416fde303257a7c9'))
for i in range(0, len(vele), 10):
    piece = struct.unpack_from('<H', vele, i)[0]
    struct.pack_into('<H', vele, i, piece // 6 * 8)
cpu.mem_write(elements, bytes(vele))
write(0x59df18, 'I', bank)
write(0x59df48, 'I', frames)
write(0x59df4c, 'I', elements)
write(actor + 0x2a, 'B', 1)
write(actor + 0x3a, 'B', 14)
assert cpu.mem_read(0x5a6af8 + 14 * 11, 1)[0] == 10


def offset(source):
    write(actor + 0x33, 'H', source)
    write(panel + 8, 'h', -1)
    write(stack, 'III', stop, panel, actor)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x509000, stop, count=2000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return struct.unpack('<h', cpu.mem_read(panel + 8, 2))[0]


units = json.loads((ROOT / 'app/original-units.json').read_text())
expected = [offset(frame['source']) for frame in units['frames']]
by_source = {f['source']: h for f, h in zip(units['frames'], expected)}
assert [by_source[s] for s in (2554, 3933, 3934)] == [248, 208, 216]
changed = sum(h != frame['nativeHeight'] * 8 for frame, h in zip(units['frames'], expected))
print(f'Original 00509000 returned {len(expected)} offsets, {changed} differ from header height')
script = """import {personPanelOffset} from './app/person-panel.ts'
import units from './app/original-units.json' with {type:'json'}
console.log(JSON.stringify(units.frames.map((_, i) => personPanelOffset(i))))"""
actual = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=ROOT))
assert len(actual) == len(expected)
for i, value in enumerate(actual):
    assert value == expected[i], (i, units['frames'][i]['source'], value, expected[i])
print(f'PASS: {len(actual)} human panel offsets match including frame 2554 and controls 3933/3934')
