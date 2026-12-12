"""Compare earned Mission 3 Vault closure with original building visits.

Usage: python -B scripts/check-native-vault-retirement.py EXE
Requires the original objects/objs0-2.dat and objects/shapes.dat beside EXE.
The port supplies the pose, actor target, start turn, and building visit phase.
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
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_EAX
from decomp import native_cpu

PORT = """
import { createGameStore } from './app/game-store.ts'
import { command, select, tick } from './app/model.ts'
import { finishLevelStart } from './tests/level-start-fixture.mjs'
import { buildingPosition, buildingShapeCells } from './app/building-shapes.ts'
import { vaultShapePose } from './app/vault-geometry.ts'
import { terrainPointHeight } from './app/native-terrain.ts'
const store = createGameStore()
store.startMission(3)
const w = finishLevelStart(store.getWorld())
const vault = w.shrines.find(h=>h.kind==='vault' && h.reward==='temple')
const pose = vaultShapePose(vault), position = buildingPosition(pose)
const cells = buildingShapeCells(pose).map(c=>c.index)
const height = terrainPointHeight(w.land,position)
select(w,'shaman')
if(!command(w,vault)) throw Error('command 33 rejected')
while(w.turn<1300 && vault.morph?.to!==155)tick(w,1/12)
if(vault.morph?.to!==155)throw Error('no closing morph')
const turn = w.turn, visits=[]
do {
  if(visits.length) tick(w,1/12)
  const {model,descent,morph}=vault
  visits.push([
    model,model ? descent?.height ?? height : null,
    descent?.wait ?? (morph ? morph.duration-(w.turn-morph.started) : 0),
    cells.filter(i=>w.land.flags[i]&0x100000),
    cells.filter(i=>(w.land.flags[i]&512)&&(w.land.buildingIds[i]&1023)===vault.id),
    w.sounds.filter(e=>e.turn===w.turn && e.cue===159 && e.x===vault.x && e.z===vault.z).length
  ])
} while(vault.model && visits.length<400)
console.log(JSON.stringify({id:vault.id,turn,pose,position,height,cells,visits}))
"""


def run(exe):
    root = Path(__file__).resolve().parents[1]
    result = subprocess.run(
        ['node', '--experimental-strip-types', '--input-type=module', '-e', PORT],
        cwd=root, check=True, text=True, capture_output=True,
    )
    data = json.loads(result.stdout)
    assert (data['turn'], data['id'], data['height']) == (1060, 92, 229)
    pose, point, cells = data['pose'], data['position'], data['cells']
    cpu, identity = native_cpu(exe)
    assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
    cpu.mem_map(0x2000000, 0x30000)
    person, building, stack, stop = 0x2000000, 0x2001000, 0x202d000, 0x202f000

    def read(address, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))

    def call(address, *args):
        write(stack, 'I' * (len(args) + 1), stop, *args)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=200000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))

    for name, ptr, location, digest in [
        ('objs0-2.dat', 0x2005000, 0x895ec1, 'e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d'),
        ('shapes.dat', 0x2008000, 0x59df3c, 'ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849'),
    ]:
        raw = (exe.parent / 'objects' / name).read_bytes()
        assert hashlib.sha256(raw).hexdigest() == digest
        cpu.mem_write(ptr, raw)
        write(location, 'I', ptr)

    # Supply loader I/O, Shaman recovery and facing, and sound output.
    # Record the sink, mask, physical removal and retirement without replacing them.
    events, sounds = [], []
    observed = (0x407060, 0x40baf0, 0x403860, 0x4edcf0)

    def visit(machine, address, size, user):
        sp = machine.reg_read(UC_X86_REG_ESP)
        if address in observed:
            assert read(sp + 4) == building
            events.append((index, address))
            return
        if address == 0x48a050:
            assert read(sp + 4) == building and read(sp + 8, 'H') == 0x9f
            sounds.append(index)
        machine.reg_write(UC_X86_REG_EAX, 1)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp + 4)

    for address in (*observed, 0x49a890, 0x49bdf0, 0x4d4ee0, 0x40a980, 0x48a050):
        cpu.hook_add(UC_HOOK_CODE, visit, begin=address, end=address)
    index = 0
    call(0x40c880)
    write(0x890390 + 4 * data['id'], 'I', building)
    write(building + 0x24, 'HH', data['id'], pose['angle'])
    write(building + 0x2a, 'BBBBBB', 2, 18, 2, 0, 0, 255)
    # 00403610 copies the descriptor's damage exemption into flags_3.
    assert read(0x5a77c8) == 0x78000
    write(building + 0x14, 'I', (read(0x5a77c8) >> 8) & 0x80)
    write(building + 0x33, 'H', 153)
    write(building + 0x3d, 'HHh', point['x'], point['y'], data['height'])
    write(building + 0x7a, 'HH', pose['anchorX'], pose['anchorY'])
    write(building + 0xaf, 'B', 255)
    write(person + 0x2d, 'B', 8)
    write(person + 0xc, 'I', 0x40000000)
    write(person + 0x89, 'H', data['id'])
    call(0x403a00, building, 1)
    call(0x43c7a0, person)
    assert read(building + 0x2c, 'B') == 5
    write(0x89c669, 'B', 0x40)
    call(0x403280, building)
    assert not events and read(building + 0xa7, 'B') == 40
    write(0x89c669, 'B', 0)
    for index, port in enumerate(data['visits']):
        if index:
            write(building + 0x2e, 'B', (data['turn'] + index) & 255)
            call(0x403280, building)
        live = read(building + 0x2a, 'B') == 2
        height = read(building + 0x41, 'h')
        native = [
            read(building + 0x33, 'H') if live else 0,
            height if live else None,
            read(building + 0xa7, 'B'),
            [c for c in cells if read(0x8a03e4 + 16 * c) & 0x100000],
            [c for c in cells if read(0x8a03e4 + 16 * c) & 512
             and read(0x8a03ec + 16 * c, 'H') & 1023 == data['id']],
            sounds.count(index),
        ]
        assert native == port, (index, native, port)
    assert index == 276 and height == -803 and not live
    assert [i for i, a in events if a == 0x407060] == list(range(1, 277))
    assert [(i, hex(a)) for i, a in events if a != 0x407060] == [
        (104, '0x40baf0'), (276, '0x403860'), (276, '0x4edcf0')
    ]
    assert len(cells) == 25 and len(data['visits'][0][4]) == 9
    print(json.dumps(dict(executable=identity['sha256'], start=data['turn'],
                          visits=index, cues=sounds, retiredHeight=height)))


if __name__ == '__main__':
    if len(sys.argv) != 2 or not __debug__:
        raise SystemExit(__doc__)
    run(Path(sys.argv[1]))
