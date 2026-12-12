"""Compare 00502eb0 Guard Post particles with the live secondary pool.

Supply one admitted post and an available slot. Run the original producer
through its speed write, both trail phases, animation and terrain physics.
Intercept class callbacks, cell insertion and final free. Stop the post
before 004f0f60, audio and retirement. Run with d3dpoptb.exe.
"""
import json
import random
import struct
import subprocess
import sys
from pathlib import Path
from decomp import native_cpu, ROOT
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
cpu.mem_map(0x2000000, 0x20000)
post, child, stack, stop = 0x2000000, 0x2001000, 0x201d000, 0x201e000


def write(a, fmt, *values):
    cpu.mem_write(a, struct.pack('<' + fmt, *values))


def read(a, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(a, struct.calcsize('<' + fmt)))[0]


def hook(c, address, size, user):
    global alive
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x4edae0:
        assert read(sp + 4, 'I') == 7 and read(sp + 8, 'I') == 3
        c.reg_write(UC_X86_REG_EAX, 1)
    if address == 0x4ef180:
        assert read(sp + 4, 'I') == child
        alive = False
    if address == 0x4ee580:
        c.mem_write(child + 0x3d, bytes(c.mem_read(read(sp + 8, 'I'), 6)))
    c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


for leaf in (0x4edae0, 0x4ed6f0, 0x4ed640, 0x4ee580, 0x4ef180):
    cpu.hook_add(UC_HOOK_CODE, hook, begin=leaf, end=leaf)


def run(start, end):
    cpu.emu_start(start, end, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == end


def visit(address):
    write(stack, 'II', stop, child)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    run(address, stop)


def sample():
    return [alive, read(0x89bc72, 'I'), *[read(child + off, fmt) for off, fmt in (
        (0x3d, 'H'), (0x3f, 'H'), (0x41, 'h'), (0x5f, 'h'), (0x6c, 'h'),
        (0x2c, 'B'), (0x33, 'H'), (0x3a, 'B'), (0x37, 'h'), (0x39, 'B'))]]


rng = random.Random(0x502eb0)
land = dict(heights=[rng.randrange(1025) for _ in range(16384)], flags=[0] * 16384)
for index, h in enumerate(land['heights']):
    write(0x8a03e4 + index * 16, 'Ih', 0, h)
write(0x89ce61, 'B', 2)
write(0x89c6f0, 'B', 0)
cases, expected = [], []
for i in range(256):
    seed, cell = rng.randrange(2**32), rng.randrange(65536) & 0xfefe
    write(0x89bc72, 'I', seed)
    cpu.mem_write(post, bytes(256))
    write(post + 0x2a, 'BBB', 10, 16, 15)
    write(post + 0x2e, 'B', i * 2 & 255)
    write(post + 0x3d, 'HH', (cell & 254) * 256 + 256, (cell & 0xfe00) + 256)
    write(stack, 'II', stop, post)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    run(0x502eb0, 0x4edbd0)
    # Supply the allocator's record, running the original model initializer.
    sp = cpu.reg_read(UC_X86_REG_ESP)
    assert read(sp + 4, 'I') == 7 and read(sp + 8, 'I') == 3 and read(sp + 12, 'B') == 0
    cpu.mem_write(child, bytes(256))
    cpu.mem_write(child + 0x3d, bytes(cpu.mem_read(read(sp + 16, 'I'), 6)))
    write(child + 0x2a, 'BB', 7, 3)
    write(child + 0x30, 'B', 10)
    saved = cpu.context_save()
    write(stack - 0x400, 'II', stop, child)
    cpu.reg_write(UC_X86_REG_ESP, stack - 0x400)
    run(0x50bf60, stop)
    cpu.context_restore(saved)
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)
    cpu.reg_write(UC_X86_REG_EAX, child)
    run(read(sp, 'I'), 0x502ff0)
    alive = True
    rows = [sample()]
    for turn in range(7):
        assert alive
        visit(0x4ee7b0)
        visit(0x4ee7b0)
        visit(0x50a750)
        rows.append(sample())
    assert not alive
    cases.append([seed, cell])
    expected.append(rows)
assert {rows[0][5] for rows in expected} == set(range(4, 36))
js = """
import { allocateGuardPost, animateGuardPostSmoke, stepGuardPost, stepGuardPostSmoke } from './app/guard-posts.ts'
import { createSecondaryEffects } from './app/secondary-effects.ts'
let input = ''
for await (const chunk of process.stdin) input += chunk
const { land, cases } = JSON.parse(input)
land.categories = Array(16384).fill(0)
console.log(JSON.stringify(cases.map(([seed, cell]) => {
  const pool = createSecondaryEffects()
  const w = { land, secondaryEffects: pool, cosmeticRandom: { randomState: seed }, effectCounter: 0 }
  const parent = allocateGuardPost(w, cell)
  stepGuardPost(w, parent, pool.slots[parent])
  const slot = pool.order[0], smoke = pool.slots[slot], p = smoke.position
  const snapshot = () => [pool.slots[slot] === smoke, w.cosmeticRandom.randomState,
    p.x, p.y, p.h, p.speed, p.remaining, p.state, p.object, p.draw, p.f1, p.f2]
  const rows = [snapshot()]
  for (let i = 0; i < 7; ++i) {
    animateGuardPostSmoke(pool, 0)
    animateGuardPostSmoke(pool, 0)
    stepGuardPostSmoke(w, slot, smoke)
    rows.push(snapshot())
  }
  return rows
})))
"""
actual = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e', js], cwd=ROOT, text=True,
    input=json.dumps(dict(land=land, cases=cases))))
assert len(actual) == len(expected)
for case, original, browser in zip(cases, expected, actual):
    assert original == browser, (case, original, browser)
print('PASS: 256 Guard Post emissions, 32 speeds, 2048 snapshots including motion, animation, RNG and removal')
