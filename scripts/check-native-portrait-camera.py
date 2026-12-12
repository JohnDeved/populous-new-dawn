"""Compare the stationary portrait camera with the mapped original.

Usage: python -B scripts/check-native-portrait-camera.py EXE SCENARIO_OUTPUT
Run scripts/local-render/mission1-portrait-camera.mjs first. Supplied camera,
terrain, stationary actor and input visits. No OS loop or native level start.
"""
import random
import subprocess
import ctypes
import hashlib
import json
from pathlib import Path
import struct
import sys

if sys.platform == "darwin":
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b"hw.cachelinesize", ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit("Native probe blocked: hw.cachelinesize unavailable to this Python process")

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu


# Only stub exit registration, globe texture update and binding allocation.
STUBS = (0x55bbc0, 0x41ef80, 0x55aca0)


def run(executable, data):
    cpu, identity = native_cpu(executable)
    assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
    cpu.mem_map(0x2000000, 0x30000)
    u, stack, stop = 0x2000000, 0x201e000, 0x201f000
    owner, translation, heap = 0x2020000, 0x2021000, 0x2022000
    allocations, matches, actions, requests = [], [], [], []

    def read(address, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))

    def call(address, *values):
        write(stack, 'I' * (len(values) + 1), stop, *values)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=500000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(address)
        return cpu.reg_read(UC_X86_REG_EAX)

    def observe(machine, address, size, data):
        sp = machine.reg_read(UC_X86_REG_ESP)
        first = read(sp + 4)
        if address == 0x489470:
            matches.append([read(sp + offset, 'B') for offset in (4, 8, 12)])
            return
        if address == 0x4aab80:
            actions.append(first)
            return
        if address not in STUBS:
            requests.append((address, first & 0xffff))
            return
        result = 0
        if address == 0x55aca0:
            assert first == 15 and len(allocations) < 188
            result = heap + 16 * len(allocations)
            allocations.append(result)
        machine.reg_write(UC_X86_REG_EAX, result)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp + 4)

    for address in (*STUBS, 0x489470, 0x4aab80, 0x419a60, 0x419a20, 0x41a0a0, 0x4429c0, 0x417d80):
        cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)

    # Real binding constructor, supplied object, translation storage and allocator.
    write(0x5f0550, 'I', translation)
    write(0x98ce6c, 'I', owner)
    cpu.reg_write(UC_X86_REG_ECX, owner)
    assert call(0x489300, 0x5d5de8) == owner and len(allocations) == 188

    terrain = json.loads((data / 'terrain.json').read_text())
    assert len(terrain['heights']) == len(terrain['flags']) == 16384
    land = bytearray(16384 * 16)
    for i, (height, flags) in enumerate(zip(terrain['heights'], terrain['flags'])):
        struct.pack_into('<Ih', land, i * 16, flags, height)
    cpu.mem_write(0x8a03e4, bytes(land))
    rows = json.loads((data / 'steps.json').read_text())
    visits = json.loads((data / 'visits.json').read_text())
    row = next(item for item in rows if item['label'] == 'registered')
    cam, actor = row['camera'], row['shaman']
    p = actor['native']
    assert p['state'] == 19 and p['speed'] == 0 and not any(p['velocity'].values())
    assert actor['id'] == 30 and actor['id'] in row['selected'] and actor['hp'] > 0
    write(0x89c6cf, 'HH', 640, 480)
    write(0x5ca850, 'I', 24)
    write(0x895dac, 'B', 0)
    write(0x89d1ec, 'HH', cam['x'], cam['y'])
    write(0x89d1fa, 'H', cam['angle'])

    def press():
        matches.clear()
        actions.clear()
        requests.clear()
        call(0x4a9d90, 0x2b, 1)
        call(0x4a9d90, 0x2b, 0)
        assert matches == [[43, 0, 1], [43, 0, 4]] and actions == [96, 0]

    def snapshot():
        return [read(a, 'H') for a in (0x89d1ec, 0x89d1ee, 0x89d1fa, 0x969e90)]

    # No registered target. Mode 3 arms but cannot move the camera.
    initial = snapshot()
    press()
    assert requests == [(0x419a60, 3), (0x419a20, 0)]
    call(0x419a90)
    assert not read(0x969e94, 'B') and snapshot() == initial

    # Execute the local portrait command fragment including admission and
    # 00442480. Stop before the continuation for vehicle occupants.
    write(u + 0x24, 'H', actor['id'])
    write(u + 0x2a, 'BBB', 1, 7, p['state'])
    write(u + 0x6e, 'h', actor['hp'])
    write(u + 0xc, 'I', p['flags2'])
    write(u + 0x14, 'I', p['flags3'])
    write(u + 0x76, 'H', p['assignment'])
    write(0x890390 + 4 * actor['id'], 'I', u)
    write(0x89d1c8 + 0x89d, 'I', u)
    write(stack + 0x3e4, 'I', 0x89d1c8)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x441b66, 0x441bac, count=20000)
    assert cpu.reg_read(UC_X86_REG_EIP) == 0x441bac and read(0x969e8a, 'H') == actor['id']
    write(0x89c661, 'I', 2)
    press()
    assert not requests and not read(0x969e94, 'B')
    write(0x89c661, 'I', 0)

    rng = random.Random(0x419a60)
    inputs, expected = [], []
    for i in range(3073):
        position = [rng.randrange(65536), rng.randrange(65536), rng.randrange(2048)]
        if i == 0:
            position = initial[:3]
        tx = (position[0] + rng.randrange(-4100, 4100)) & 65535
        ty = (position[1] + rng.randrange(-4100, 4100)) & 65535
        heading = rng.randrange(2048)
        if i == 0:
            tx, ty, heading = p['x'], p['y'], p['heading']
        elif i % 4 == 1:
            tx, ty = p['x'], p['y']
        if i == 3072:
            ridge = bytearray(len(land))
            struct.pack_into('<h', ridge, (3 * 128 + 3) * 16 + 4, 1200)
            cpu.mem_write(0x8a03e4, bytes(ridge))
            position = [2048, 2048, 64]
            tx, ty, heading = 2048, 2048, 1024
        write(0x89d1ec, 'HH', *position[:2])
        write(0x89d1fa, 'H', position[2])
        write(u + 0x3d, 'HH', tx, ty)
        write(u + 0x5d, 'H', heading)
        cpu.mem_write(0x969e90, bytes(13))
        press()
        assert requests == [(0x419a60, 3), (0x419a20, 0)]
        inputs.append([position, [tx, ty, heading]])
        trace = []
        for _ in range(8):
            call(0x419a90)
            assert read(0x969e94, 'B') == 1
            trace.append(snapshot())
        expected.append(trace)
        if i in (0, 1):
            distant = bool(read(0x969e97, 'B') & 2)
            call(0x419a90)
            assert read(0x969e94, 'B') == 0
            assert distant == (i == 1)
            assert any(address == 0x417d80 for address, _ in requests) == distant
        if i == 0:
            press()
            repeated = []
            for _ in range(8):
                call(0x419a90)
                repeated.append(snapshot())
            call(0x419a90)
            assert not read(0x969e94, 'B')
    assert [v['visit'] for v in visits] == list(range(1, 9))
    assert [[v['x'], v['y'], v['angle']] for v in visits] == [r[:3] for r in expected[0]]
    write(u + 0x6e, 'h', 0)
    press()
    call(0x419a90)
    assert read(0x969e8a, 'H') == 0 and not read(0x969e94, 'B')

    js = """import {startPortraitCamera,stepPortraitCamera} from './app/portrait-camera.ts'
    let raw='';for await(const chunk of process.stdin)raw+=chunk
    const [land,cases]=JSON.parse(raw)
    const traces=cases.map(([[x,y,angle],[tx,ty,heading]],index)=>{
      if(index===3072){
        land.heights.fill(0)
        land.flags.fill(0)
        land.heights[3*128+3]=1200
      }
      const c={x,y,angle},s=startPortraitCamera()
      const visit=state=>Array.from({length:8},()=>{
        stepPortraitCamera(state,c,{x:tx,y:ty,heading},land)
        return [c.x,c.y,c.angle,state.bearing]
      })
      const first=visit(s)
      if(!index) first.push(...visit(startPortraitCamera(s)))
      return first
    })
    console.log(JSON.stringify(traces))"""
    result = subprocess.run(['node','--experimental-strip-types','--input-type=module','-e',js], cwd=Path(__file__).resolve().parents[1], capture_output=True,text=True,input=json.dumps([terrain,inputs]))
    assert result.returncode==0,result.stderr
    actual = json.loads(result.stdout)
    assert actual[0][8:] == repeated
    actual[0] = actual[0][:8]
    assert len(expected) == len(actual)
    for index, (native, port) in enumerate(zip(expected, actual)):
        assert native == port, (index, inputs[index], native, port)
    print(json.dumps(dict(executable=identity['sha256'], cases=len(inputs), visits=len(inputs)*8+8, repeated=repeated, ridge=expected[-1],
                          terrain=hashlib.sha256(land).hexdigest(), first=expected[0])))


if __name__ == '__main__':
    if len(sys.argv) != 3 or not __debug__:
        raise SystemExit(__doc__)
    run(Path(sys.argv[1]), Path(sys.argv[2]))
