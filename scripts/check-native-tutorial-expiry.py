"""Compare CPSCR057 command 1217's lifetime writes and RNG to app/messages.ts.

Supply the original executable. The caller supplies the linked list, its ages and
both RNG seeds. No native list creation, UI draw or campaign execution is implied.
"""

import json
from pathlib import Path
import subprocess
import sys

from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

ROOT = Path(__file__).resolve().parents[1]
CPU, identity = native_cpu(Path(sys.argv[1]))
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
BASE = 0x2000000
STACK, STOP = BASE + 0xE000, BASE + 0xF000
CPU.mem_map(BASE, 65536)


def write(address, value, width=4):
    CPU.mem_write(address, value.to_bytes(width, "little"))


def read(address, width=4):
    return int.from_bytes(CPU.mem_read(address, width), "little")


def schedule(count, seed):
    # Scramble physical slots while preserving the original oldest-first list.
    slots = [BASE + 64 * ((i * 19 + 5) % 32) for i in range(count)]
    write(0x6841E3, count, 1)
    write(0x683B74, slots[0] if count else 0)
    write(0x89BC72, seed)
    write(0x89D178, 0x1234BCDE)
    for i, slot in enumerate(slots):
        write(slot + 0x29, slots[i + 1] if i + 1 < count else 0)
        write(slot + 0x10, 0x7777, 2)
    write(STACK, STOP)
    CPU.reg_write(UC_X86_REG_ESP, STACK)
    CPU.emu_start(0x431040, STOP, count=40000)
    assert CPU.reg_read(UC_X86_REG_EIP) == STOP
    assert read(0x89D178) == 0x1234BCDE
    return [count, seed, [read(slot + 0x10, 2) for slot in slots], read(0x89BC72)]


cases = [
    schedule(count, seed)
    for count in range(33)
    for seed in (0, 1, 0xDEADBEEF, 0xFFFFFFFF, 0x80000000, 71, 200)
]

compare = """
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { staggerMessageExpiry } from './app/messages.ts'
import { random } from './app/native-math.ts'
const cases = JSON.parse(readFileSync(0, 'utf8'))
for (const [count, seed, observed, end] of cases) {
  const slots = Array(32).fill(null), messages = [], rng = { randomState: seed }
  for (let i = 0; i < count; i++) {
    const message = { age: count - i, lifetime: 0x7777 }
    slots[(i * 19 + 5) % 32] = message
    messages.push(message)
  }
  staggerMessageExpiry({ slots }, () => random(rng))
  assert.deepEqual(messages.map(m => m.lifetime), observed, JSON.stringify({ count, seed }))
  assert.equal(rng.randomState, end)
}
console.log(cases.length, 'native message expiry schedules and final RNG states matched')
"""
subprocess.run(
    ["node", "--experimental-strip-types", "--input-type=module", "-e", compare],
    input=json.dumps(cases), text=True, cwd=ROOT, check=True,
)
