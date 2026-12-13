"""Run Tutorial mana, knowledge and training-marker commands in the original EXE.

Usage: python -B scripts/check-native-tutorial-training.py /path/to/d3dpoptb.exe
The caller supplies the command cursor, initial masks and the trigger cell.
Direct commands stop before cloning. The bounded script test intercepts commands
to check the timings of the cameras, triggers and messages after training and combat.
"""
import hashlib
from pathlib import Path
import struct
import sys

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"


def verified(name, digest):
    data = (exe.parent / "levels" / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    return data


header = verified("levl2079.hdr", "58a80720a75c6c7018e4e8e95c1e1e3d87de1038e524b8a712a1bc905a40f641")
script = verified("cpscr057.dat", "cdb5d7abd327933ac22e7824aebae70a60faa504049d05d8ff32dedc730d3603")
level = verified("levl2079.dat", "22bd7ec9aa287245d8a41f42f40f468f06f09663304b87c8ccf75e15101068d8")
program, trigger, stack, stop = 0x2000000, 0x2010000, 0x201E000, 0x201F000
cpu.mem_map(program, 0x20000)
cpu.mem_write(program, script)
cpu.mem_write(0x89B741, header)


def put(address, value, width=4):
    cpu.mem_write(address, value.to_bytes(width, "little"))


def get(address, width=4):
    return int.from_bytes(cpu.mem_read(address, width), "little")


def command(index, opcode, following):
    address = program + 2 * index
    assert (get(address, 2), get(address + 2, 2)) == (1006, opcode)
    put(program + 0x3104, address)
    cpu.mem_write(stack, struct.pack("<III", stop, 1, program))
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x48CC60, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    assert get(program + 0x3104) == program + 2 * following


put(program + 0x3100, program + 8192)
put(0x89DB1D, 0)
for expected in (500, 1000, 1500):
    command(343, 1138, 347)
    assert get(0x89DB1D) == expected

for seed in (int.from_bytes(header[:4], "little"), 0, 0x80000004, 0xFFFFFFFF):
    cpu.mem_write(0x96070A, header[:112])
    put(0x96070A, seed)
    for index, bits in ((1053, 4), (1057, 12), (1053, 12), (1057, 12)):
        command(index, 1144, index + 4)
        assert get(0x96070A) == seed | bits
        assert bytes(cpu.mem_read(0x96070E, 108)) == header[4:112]

# 004fbf40 follows the slot table at the marker's coarse cell.
start = 0x14043 + 112 * 55
assert level[start:start + 2] == bytes((6, 6))
put(trigger + 0x2A, 0x606, 2)
put(trigger + 0x6D, 1, 1)
put(0x890390 + 113 * 4, trigger)
cell = 0x8A03EA + 16 * (125 + 128 * 51)
for occupant, flags in ((0, 1), (113, 3)):
    put(cell, occupant, 2)
    command(1061, 1151, 1064)
    assert get(trigger + 0x6D, 1) == flags
print("PASS: three mana credits, 16 permanent-mask writes and empty/occupied marker 1")

# Marker 2 follows the same dispatcher. Supply the live trigger in the
# authored cell independently of the VM timing test below.
start = 0x14043 + 113 * 55
assert level[start:start + 2] == bytes((6, 6))
put(0x890390 + 113 * 4, 0)
put(0x890390 + 114 * 4, trigger)
put(trigger + 0x6D, 1, 1)
cell = 0x8A03EA + 16 * (17 + 128 * 69)
for occupant, flags in ((0, 1), (114, 3)):
    put(cell, occupant, 2)
    command(987, 1151, 990)
    assert get(trigger + 0x6D, 1) == flags

# Marker 3 occurs on opposite sides of the two Brave result messages.
start = 0x14043 + 110 * 55
assert level[start:start + 2] == bytes((6, 6))
put(0x890390 + 114 * 4, 0)
put(0x890390 + 111 * 4, trigger)
cell = 0x8A03EA + 16 * (35 + 128 * 52)
for index in (895, 929):
    for occupant, flags in ((0, 1), (111, 3)):
        put(trigger + 0x6D, 1, 1)
        put(cell, occupant, 2)
        command(index, 1151, index + 3)
        assert get(trigger + 0x6D, 1) == flags

# Preserve the original EVERY header and full field table. Run only the
# Warrior/Hut branch, with a supplied computer tribe and Blue counters.
codes = struct.unpack_from("<4096H", script)
fields = list(struct.iter_unpack("<Ii", script[8192:12288]))
fragment = [12, 1003, *codes[340:343], *codes[936:1017], 1004, 1004, 1019]
blob = bytearray(script)
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
tribe = 0x2015000
put(tribe + 0xC22, 1, 1)
arity = {1205: 0, 1206: 0, 1209: 4, 1210: 3, 1211: 3, 1151: 1, 1176: 1, 1180: 0, 1187: 0}
trace = []


def intercept(_cpu, _address, _size, _user):
    cursor = get(program + 0x3104)
    opcode = get(cursor + 2, 2)
    count = arity[opcode]
    args = [fields[get(cursor + 4 + 2 * i, 2)] for i in range(count)]
    assert all(kind == 0 for kind, _ in args)
    trace.append([opcode, *[value for _, value in args]])
    put(program + 0x3104, cursor + 4 + 2 * count)
    sp = cpu.reg_read(UC_X86_REG_ESP)
    cpu.reg_write(UC_X86_REG_EIP, get(sp))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)
    cpu.reg_write(UC_X86_REG_EAX, 1)


def visit(turn):
    trace.clear()
    put(0x89D188, turn)
    cpu.mem_write(stack, struct.pack("<III", stop, tribe, program))
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x48C6B0, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    assert cpu.reg_read(UC_X86_REG_EAX) == 1


cpu.hook_add(UC_HOOK_CODE, intercept, begin=0x48CC60, end=0x48CC60)
# Earlier direct calls already translated the dispatcher without this hook.
cpu.ctl_flush_tb()
tour = [[1205], [1209, 34, 128, 1, 30], [1211, -20, 1, 15],
        [1210, 960, 1, 30], [1211, 0, 16, 14], [1206]]
for warriors, schools, state, eligible in (
    (0, 1, 0, False), (1, 1, 0, False), (1, 2, 0, False),
    (2, 0, 0, False), (2, 1, 2, False), (0xFFFF, 1, 0, False),
    (2, 1, 0, True), (3, 1, 0, True),
):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3004, state)
    put(0x89DBF5, warriors, 2)
    put(0x89DD53, schools, 2)
    events = {1471: tour, 1519: [[1151, 2]], 1535: [[1176, 42], [1187]]} if eligible else {}
    for turn in range(1440, 1569):
        visit(turn)
        assert trace == events.get(turn, []), (turn, trace)
        assert get(program + 0x3004) == (2 if eligible and turn >= 1535 else state)
        assert get(program + 0x3090) == (min(5, (turn - 1439) // 16) if eligible else 0)
print("PASS: empty/occupied marker 2 and eight Tutorial Warrior/Hut schedules")

# Keep the subsequent Warrior outcome conditions in the native fragment.
# Supply the marker's population update after the VM requests the release.
fragment = [12, 1003, *codes[340:343], *codes[760:936], 1004, 1004, 1019]
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
tour = [[1205], [1209, 58, 106, 1, 30], [1211, -20, 1, 15],
        [1210, 1456, 1, 30], [1211, 0, 16, 14], [1206]]
for blue, red, result in (
    (1, 1, []), (0, 0, []),
    (1, 0, [[1151, 3], [1176, 43], [1187], [1180]]),
    (0, 1, [[1176, 44], [1187], [1180], [1151, 3]]),
):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3004, 2)
    put(0x89DBF3, blue, 2)
    put(tribe + 0xA2B, red, 2)
    put(0x89DBF5, 1, 2)
    events = {1935: result, 1951: tour, 1999: [[1176, 45], [1187]]} if result else {}
    for turn in range(1920, 2017):
        if result and turn == 1936:
            put(tribe + 0xA2B, red + 3, 2)
        visit(turn)
        assert trace == events.get(turn, []), (blue, red, turn, trace)
        assert get(program + 0x3004) == (3 if result and turn >= 1935 else 2)
        assert get(program + 0x305C) == (0 if not result or turn < 1951 else 1 if turn < 1999 else 2)
        assert get(program + 0x30E4) == (min(3, max(0, (turn - 1951) // 16)) if result else 0)
print("PASS: both marker 3 sites and four Brave schedules through the Warrior prompt")
