"""Exercise the Mission 17 preparation, owner clocks and reincarnation stone descent.

Run with the verified D3D executable. The fixture supplies a phase-zero arena,
tribes, standing stones, flat terrain and an allocation pool. The original loop,
owner filter, type 77 and 51 allocation and initialization, dispatch and stone
height updates run. Other world processors, arena reshaping, land notifications,
art, audio and removal are intercepted. No save files or recording.
"""
import struct
import sys
from pathlib import Path

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x200000)
arena = 0x2000100
tribes = 0x89d1c8
stack, stop = 0x21ed000, 0x21ef000


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def invoke(address):
    write(stack, 'I', stop)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=2000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


# Use the original newest-first walk including the cached next pointer and the
# increment before dispatch. Supply unrelated engine work at loop call sites.
outer = 0x4ec6f0
outer_calls = {int(i.op_str, 16) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(
    bytes(cpu.mem_read(outer, 0x390)), outer) if i.mnemonic == 'call'}
removed, requests, cues, starts = set(), [], [], []


def hook(_, address, size, data):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    p = read(sp + 4, 'I')
    result = 0
    if address == 0x4ed700:
        if p not in removed:
            if p == arena:
                cpu.reg_write(UC_X86_REG_EIP, 0x4772e0)
                return
            if read(p + 0x2a, 'B') == 7:
                cpu.reg_write(UC_X86_REG_EIP, 0x50a750)
                return
            assert read(p + 0x2a, 'B') == 5
            if read(p + 0x2d, 'B') == 2 and read(p + 0xc, 'I') & 0x40000000:
                starts.append((turn, read(p + 0x24, 'H')))
            cpu.reg_write(UC_X86_REG_EIP, 0x4a6480)
            return
    elif address == 0x4ed8a0:
        model, owner = read(sp + 8, 'B'), read(sp + 12, 'B')
        assert p == 7 and model in (51, 77)
        requests.append((turn, model, owner))
        return
    elif address == 0x48a050:
        cues.append((turn, read(p + 0x24, 'H'), read(sp + 8, 'I')))
    elif address in (0x4edcf0, 0x4ef180):
        removed.add(p)
    elif address == 0x4ee580:
        cpu.mem_write(p + 0x3d, bytes(cpu.mem_read(read(sp + 8, 'I'), 6)))
    cpu.reg_write(UC_X86_REG_EAX, result)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


for leaf in outer_calls | {0x477d50, 0x44ff80, 0x4ed8a0, 0x4ee580, 0x4ee470, 0x4ee700,
                           0x4010b0, 0x48a050, 0x4edcf0, 0x4ef180}:
    cpu.hook_add(UC_HOOK_CODE, hook, begin=leaf, end=leaf)


def setup(seed, states):
    removed.clear()
    requests.clear()
    starts.clear()
    cues.clear()
    cpu.mem_write(0x2000000, bytes(0x30000))
    cpu.mem_write(tribes, bytes(4 * 0xc65))
    cpu.mem_write(0x890390, bytes(0x2000))
    cpu.mem_write(0x8a03e4, struct.pack('<IhH8x', 0, 384, 0) * 16384)
    for a in (0x890328, 0x890330, 0x890358, 0x89035c, 0x890360, 0x895dbb,
              0x89c651, 0x89c659, 0x89c661, 0x895da4, 0x969e8a):
        write(a, 'I', 0)
    cpu.mem_write(0x96eabf, bytes(18))
    write(0x96eac0, 'B', len(states))
    write(0x96eac8, 'B', seed)
    write(0x892443, 'I', 0x2020000)
    write(0x890324, 'I', arena)
    write(arena + 0x24, 'H', 1)
    write(arena + 0x2a, 'BBB', 7, 86, 71)
    write(arena + 0xc, 'I', 0x40000000)
    prev = arena
    for owner, (active, timer, flags) in enumerate(states):
        tribe = tribes + owner * 0xc65
        write(tribe + 0xc20, 'B', active)
        write(tribe + 0x949, 'i', timer)
        write(tribe + 0x93d, 'I', flags)
        for slot in range(8):
            uid = 10 + owner * 8 + slot
            p = 0x2000000 + uid * 256
            write(tribe + 0xa0d + slot * 2, 'H', uid)
            write(0x890390 + uid * 4, 'I', p)
            write(p + 0x24, 'H', uid)
            write(p + 0x2a, 'BBBBBB', 5, 12, 6, 0, 0, owner)
            write(p + 0x3d, 'HHh', 4096 + slot * 512, 4096 + owner * 512, 384)
            write(prev + 4, 'I', p)
            write(p, 'I', prev)
            prev = p
    for i in range(64):
        p = 0x2010000 + i * 256
        write(p, 'II', p - 256 if i else 0, p + 256 if i < 63 else 0)
        write(p + 0x24, 'H', 640 + i)
        write(0x890390 + (640 + i) * 4, 'I', p)
    write(0x89031c, 'II', 0x2010000, 0)

normal = (1, 0, 0)
active = [normal] * 4
# Index 7 first, one slot every eight class visits, affected by the allocator
# byte and each preceding successful request. Wrap 255 to zero.
for seed, states, eligible in (
    (19, active, [0, 1, 2, 3]),
    (255, active, [0, 1, 2, 3]),
    (0, [(1, 0, 0x10000), (1, -1, 0), (1, 96, 0), (1, 97, 0)], [1, 2]),
    (4, [(0, 0, 0), normal, (1, 0, 0x10000), normal], [1, 3]),
):
    setup(seed, states)
    expected = {}
    for offset, tribe in enumerate(eligible):
        first = 9 - ((seed + offset) & 7)
        for i in range(8):
            expected[10 + tribe * 8 + 7 - i] = first + i * 8
    for turn in range(1, 106):
        invoke(outer)
        if turn == 1:
            assert requests == [(1, 77, owner) for owner in eligible]
            for i, owner in enumerate(eligible):
                fx = 0x2010000 + i * 256
                assert read(fx + 0x2c, 'B') == 63
                assert read(fx + 0x2d, 'B') == owner
                assert read(fx + 0x70, 'h') == 7
        if requests and requests[-1][0] == turn and requests[-1][1] == 51:
            dust = read(0x890324, 'I')
            assert read(dust + 0x6c, 'h') == 40
            assert read(dust + 0x41, 'h') == 272
        for uid, start in expected.items():
            stone = 0x2000000 + uid * 256
            visits = min(32, max(0, turn - start + 1))
            assert read(stone + 0x41, 'h') == 384 - visits * 8, (turn, uid, visits)
            assert (stone in removed) == (visits == 32)
    assert starts == sorted((t, uid) for uid, t in expected.items())
    assert cues == [(t, uid, 197) for t, uid in starts]
    assert requests[len(eligible):] == [(t, 51, (uid - 10) // 8) for t, uid in starts]
    assert len(removed) == len(eligible) * 17
    print('PASS: seed', seed, 'owners', eligible, 'stone descents', len(starts))
print('EXE SHA256', identity['sha256'])

# Missing, pending-deletion and empty records consume slots without cues.
setup(7, [normal])
write(tribes + 0xa0d + 7 * 2, 'H', 0)
write(0x2001000 + 0xc, 'I', 1)
write(0x2000f00 + 0x2a, 'B', 0)
write(0x2000f00 + 0x2c, 'B', 0)
for turn in range(1, 27):
    invoke(outer)
assert starts == [(26, 14)] and cues == [(26, 14, 197)]
print('PASS: missing, retiring and empty slots preserve the fourth deadline')
