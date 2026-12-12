"""Replay the Mission 9 Matak opening up to the three timber orders.

The clock, person list, state and browser terrain are supplied. Hooks observe
only. No movement, recurring script, or command completion is simulated.
"""
import hashlib
import json
import struct
import subprocess
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1]).resolve()


def verified(path, digest):
    data = path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest, path.name
    return data


verified(exe, '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f')
levels = exe.parent / 'levels'
header = verified(levels / 'levl2009.hdr', '3e4783dcbfd2216a7bf93cf2f827f3212e992455f11e75b4e56f9488eb4927b3')
level = verified(levels / 'levl2009.dat', 'ce84c652e4ed135e8d789c19aa2f6d57170642ff2b59dc57251485ae5da16d19')
script = verified(levels / 'cpscr028.dat', '4590b31dec6abf71273d37e20d66c3a445f18377e20f1c8c5dca8d9436b0c40e')
assert list(header[88:91]) == [3, 28, 28]
records = [struct.unpack_from('<BBBHH', level, i) for i in range(0x14043, min(len(level)-6, 0x14043+55*2000), 55)]
people = [r for r in records if r[1:3] == (1, 2)]
assert [r[0] for r in people] == [7] + [2]*6
origin = (people[0][3] >> 8 & 254) | (people[0][4] & 0xFE00)
assert origin == 0x5046

# Source only the browser's startup grid, masks and tree layout. Check both
# inputs independently before passing either to the original routines.
data = subprocess.check_output(['node', '--experimental-strip-types', '--input-type=module', '-e', """
import { createGameStore } from './app/game-store.ts'
import { nativePosition } from './app/world-terrain-runtime.ts'
const store = createGameStore()
store.startMission(9)
const w = store.getWorld(), grid = Buffer.alloc(16384 * 16)
if (w.tribeCount !== 3 || w.outcome.alliances[2]) throw Error('Expected three unallied tribes')
for (let i = 0; i < 16384; i++) {
  grid.writeUInt32LE(w.land.flags[i], i * 16)
  grid[i * 16 + 12] = w.land.categories[i]
  grid[i * 16 + 15] = w.land.regions?.[i] ?? 0
}
process.stdout.write(Buffer.concat([grid, ...w.land.walkMasks]))
console.log(JSON.stringify(w.trees.map(t => {
  const { x, y } = nativePosition(w,t)
  return [t.id, t.model, x & 65535, y & 65535]
})))
"""], cwd=Path(__file__).resolve().parents[1])
terrain, stock = data[:278528], data[278528:]
assert hashlib.sha256(terrain).hexdigest() == '2eab2a2bd28542dbfb3d367863dcd89f90c1408562bbe32c3ddf4826597c548d'
assert hashlib.sha256(stock).hexdigest() == 'dd9d6cc33286bfac42e21e89609e529c084016ef95ed398066e104185321adb3'
trees = json.loads(stock)
assert len(trees) == 86 and [147, 1, 20736, 23808] in trees
assert all(any((m, kind, x, y) == (model, 5, tx, ty) for m, kind, _, x, y in records)
           for _, model, tx, ty in trees)
verified(levels / 'constant.dat', 'e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24')
frames = list(struct.iter_unpack('<HBBBBH', verified(exe.parent / 'data/vfra-0.ani',
    'c91720da3c636fb74cb749c5f8747ae884c1d76dbeed4b845f5a199ef1a55258')))
starts = verified(exe.parent / 'data/vstart-0.ani', '64a8975f234aa67eafc4d4d9edd7cc4aeba9f5743d028d8203e0c67ca199a1aa')
objects = verified(exe.parent / 'data/aniob0-0.dat', '28401a8c1036bbb6cfad18809303b9df87c38f1a958d8a65993942816bce0888')


def replay(roster):
    cpu, _ = native_cpu(exe)
    configure_native_constants(cpu, exe)
    program, stack, stop = 0x2000000, 0x205D000, 0x205E000
    cpu.mem_map(program, 0x60000)
    ai = 0x89D1C8 + 2 * 0xC65

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))

    def read(address, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]

    def call(address, *args):
        write(stack, 'I' * (1 + len(args)), stop, *args)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=2000000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop
        return cpu.reg_read(UC_X86_REG_EAX)

    def task(slot):
        b = ai + slot * 82
        return tuple(read(b + offset, fmt) for offset, fmt in (
            (0x85, 'B'), (0x74, 'I'), (0x68, 'i'), (0x6C, 'i'), (0x70, 'i'), (0x78, 'H'), (0x42, 'B')))

    startup, visits, selected, orders = [], [], [], []

    def observe(_cpu, addr, _size, _data):
        sp = cpu.reg_read(UC_X86_REG_ESP)
        if addr == 0x48CC60:
            ptr = read(program + 0x3104)
            startup.append(((ptr - program) // 2, read(ptr + 2, 'H')))
        elif addr == 0x4F3A20:
            selected.append((turn, read(read(sp + 4) + 0x24, 'H')))
        elif addr == 0x435730:
            orders.append((turn, *(read(sp + 4*i) for i in range(2, 6))))
        elif turn:
            visits.append((turn, addr))

    turn = 0
    for addr in (0x48CC60, 0x4E5810, 0x4C7A60, 0x4F89D0, 0x4F3A20, 0x435730):
        cpu.hook_add(UC_HOOK_CODE, observe, begin=addr, end=addr)

    cpu.mem_write(ai, bytes(0xC65))
    write(ai + 0xC22, 'B', 2)
    call(0x461D70, ai)
    write(ai + 0x5A2, 'H', origin)
    cpu.mem_write(program, script)
    cpu.mem_write(0x683B70, bytes(0x680))
    write(0x6841E7, 'b', -1)
    write(0x89C6D1, 'I', 480)
    write(0x89C669, 'I', 0)
    write(0x89D188, 'I', 0)
    write(0x89D178, 'I', 0x87654321)
    write(0x89BC72, 'I', 0x12345678)
    call(0x48C6B0, ai, program)
    assert startup[7:9] == [(49, 1165), (52, 1166)]
    assert (read(ai + 0x596), read(ai + 0x59A)) == (0x20560, 0x1F8FEF)
    assert (read(ai + 0x5AE, 'H'), read(ai + 0x5BB, 'B'), read(ai + 0x5BC, 'B')) == (0, 5, 40)

    if roster is None:
        snapshot = bytes(cpu.mem_read(ai, 0xC65))
        for enabled, state, active, expected in (
                (False, True, 0, 0), (True, False, 0, 0), (True, True, 0, 1),
                (True, True, 1, 1), (True, True, 2, 0)):
            cpu.mem_write(ai, snapshot)
            if not enabled:
                write(ai + 0x596, 'I', read(ai + 0x596) & ~0x20000)
            if not state:
                write(ai + 0x59A, 'I', read(ai + 0x59A) & ~2)
            for k in range(active):
                assert call(0x4E5810, ai, k) == 1
            assert call(0x4E5810, ai, active) == expected
        cpu.mem_write(ai, snapshot)
        assert call(0x4E5810, ai, 0) == 1
        for visit in range(1, 163):
            call(0x4623E0, ai)
            assert bool(task(0)[1] & 1) == (visit < 162)
            assert read(ai + 0x38, 'H') == min(6480, 80 + visit * 40)
        assert not orders
        return {'gates': 5, 'noTargetRelease': visit}

    counts = 0x2006000
    write(0x59DF44, 'I', counts)
    for i, (start, _) in enumerate(struct.iter_unpack('<HH', starts)):
        at, seen = start, set()
        while at and at not in seen:
            seen.add(at)
            at = frames[at][-1]
        assert at in (0, start)
        write(counts + i * 6 + 1, 'B', len(seen) & 255)
    cpu.mem_write(0x5AA118, objects)

    # The concurrent response task consumes one visit per enemy tribe.
    write(0x96EAC0, 'B', 3)
    write(0x9608B6, '4B', 1, 2, 4, 8)
    write(0x96AA74, 'I', 0x96AABA)
    cpu.mem_write(0x8A03E4, terrain[:16384*16])
    cpu.mem_write(0x96AABA, terrain[16384*16:])
    for index, (num, model, x, y) in enumerate(trees):
        item = 0x2030000 + 256*index
        tile = 0x8A03E4 + 16*((y >> 9)*128 + (x >> 9))
        write(item + 0x20, 'H', read(tile + 6, 'H'))
        write(0x890390 + 4*num, 'I', item)
        write(item + 0x24, 'H', num)
        write(item + 0x2A, 'BB', 5, model)
        write(item + 0x3D, 'HH', x, y)
        write(tile + 6, 'H', num)

    link = ai + 0x881
    for num in roster:
        p = 0x2021000 + (num-8)*256
        _, _, owner, x, y = people[num-7]
        write(link, 'I', p)
        link = p + 8
        write(p + 0x24, 'H', num)
        write(0x890390 + 4*num, 'I', p)
        write(p + 0x2A, 'BBB', 1, 2, 19)
        write(p + 0x2F, 'B', owner)
        write(p + 0x3D, 'HH', x, y)
        write(p + 0x14, 'I', 1)
    write(link, 'I', 0)

    phases = {}
    for turn in range(1, 144):
        call(0x461F90, ai)
        if (turn + 2) % 64 == 0:
            call(0x4625E0, ai)
        elif (turn + 14) % 64:
            call(0x4623E0, ai)
        if turn == 62:
            assert task(0)[0] == 9 and task(1)[0] == (3 if roster else 1)
        if turn == 126:
            assert task(0)[0] == 9 and task(1) == (1, 1, origin, 80, 6479, 0, 1)
        if turn in (128, 130):
            assert read(ai + 82 + 0x38, 'H') == (120 if turn == 128 else 132)
            if turn == 130:
                assert read(ai + 82 + 0x36, 'H') == 0x5C50
        if visits and visits[-1][0] == turn and turn > 126:
            phases[turn] = task(1)[5] if task(1)[1] & 1 else None
    assert (126, 0x4E5810) in visits
    assert [t for t, addr in visits if addr == 0x4F89D0 and t > 126] == [128, 130]
    assert selected == [(134, num) for num in roster[:2]]
    expected = {128: 2, 130: 4, 132: 7}
    if roster:
        issue = 138 if len(roster) == 1 else 140
        if issue == 140:
            expected[134] = 7
        expected.update({issue-4: 6, issue-2: 8, issue: 3, issue+2: None})
        assert orders == [(issue, 7, 0, 0x5C50, 0), (issue, 3, 0, origin, 0), (issue, 9, 0, origin, 0)]
    else:
        expected.update({134: 3, 136: None})
        assert not orders
    assert phases == expected, phases
    return {'roster': roster, 'selected': selected, 'orders': orders, 'phases': phases}


print(json.dumps([replay(r) for r in (None, list(range(8, 14)), list(range(13, 7, -1)), [8], [])]))
