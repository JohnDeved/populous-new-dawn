"""Check the authored-owner pass of 00484a10 against playable campaign starts.
Usage: python scripts/check-native-result-tribes.py /path/to/d3dpoptb.exe
Use sibling levels/. Supply post-I/O bytes, bypass object allocation and post-load
effects. The separate check-native-outcomes.py covers 00418e30 with supplied lists.
"""
import ctypes
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

if sys.platform == 'darwin':
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None).sysctlbyname(b'hw.cachelinesize', ctypes.byref(line),
                                     ctypes.byref(size), None, 0) or not line.value:
        raise SystemExit('hw.cachelinesize unavailable before Unicorn startup')

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESI, UC_X86_REG_ESP
from decomp import native_cpu

exe = Path(sys.argv[1]).resolve()
cpu, _ = native_cpu(exe)
stack, buffer = 0x2001000, 0x2002000
cpu.mem_map(0x2000000, 0x4000)


def run(start, end):
    cpu.emu_start(start, end, count=10000)
    assert cpu.reg_read(UC_X86_REG_EIP) == end


def skip_allocation(machine, address, size, data):
    # The owner count has already changed. Rejoin at the ordinal/record advance.
    machine.reg_write(UC_X86_REG_EIP, 0x485038)


cpu.hook_add(UC_HOOK_CODE, skip_allocation, begin=0x484f39, end=0x484f39)
browser = subprocess.run(['node', '--experimental-strip-types', '--input-type=module', '-e', """
import {missionData, missionNumbers, tutorialLevel} from './app/mission-data.ts'
import {createGameStore} from './app/game-store.ts'
import {tick} from './app/model.ts'
const store = createGameStore()
console.log(JSON.stringify([...missionNumbers, tutorialLevel].map(number => {
  const {sourceSha256, headerSha256} = missionData(number).level
  store.startMission(number)
  const w = store.getWorld()
  const timers = w.manaTribes.map(t => t.defeatTimer)
  tick(w, 32/12)
  return {number, sourceSha256, headerSha256, timers, count: w.outcome.campaignTribes,
          turn: w.turn, credits: w.outcome.defeatedCounts}
})))
"""], cwd=Path(__file__).resolve().parents[1], check=True, capture_output=True, text=True)
rows = json.loads(browser.stdout)
assert [row['number'] for row in rows] == [*range(1, 24), 79]
mismatches = []
for row in rows:
    level = row['number']
    source = exe.parent / 'levels' / f'levl{2000 + level}'
    hdr = source.with_suffix('.hdr').read_bytes()
    dat = source.with_suffix('.dat').read_bytes()
    assert hashlib.sha256(hdr).hexdigest() == row['headerSha256'], level
    assert hashlib.sha256(dat).hexdigest() == row['sourceSha256'], level
    cpu.mem_write(0x89b741, hdr)
    run(0x42c7a6, 0x42c7b5)
    assert bytes(cpu.mem_read(0x96eabf, 2)) == bytes([row['count']] * 2), level
    cpu.reg_write(UC_X86_REG_ESP, stack + 0x270)
    run(0x484a10, 0x484a37)
    assert cpu.reg_read(UC_X86_REG_ESP) == stack
    assert not any(cpu.mem_read(stack + 0x2c, 16))
    for batch in range(20):
        start = 0x14043 + batch * 5500
        cpu.mem_write(buffer, dat[start:start + 5500])
        cpu.reg_write(UC_X86_REG_ESI, buffer)
        cpu.mem_write(stack + 0x28, struct.pack('<I', 1))
        run(0x484ed1, 0x485050)
    counts = struct.unpack('<4I', cpu.mem_read(stack + 0x2c, 16))
    slots = [0x89db11 + i * 0xc65 for i in range(4)]
    for slot in slots:
        cpu.mem_write(slot, bytes(4))
    # Two outstanding arguments to the preceding terrain call.
    cpu.reg_write(UC_X86_REG_ESP, stack - 8)
    run(0x48512b, 0x485153)
    timers = [struct.unpack('<I', cpu.mem_read(slot, 4))[0] for slot in slots]
    assert timers == [0 if n else 97 for n in counts]
    print(level, counts, timers, row['timers'], row['turn'], row['credits'])
    if row['timers'] != timers or row['turn'] != 32 or any(row['credits']):
        mismatches.append(level)
assert not mismatches, mismatches
print('PASS: 24 level owner scans and initial timers, no browser credit at turn 32')
