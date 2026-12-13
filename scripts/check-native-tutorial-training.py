"""Run Tutorial mana, knowledge and training-marker commands in the original EXE.

Usage: python -B scripts/check-native-tutorial-training.py /path/to/d3dpoptb.exe
The caller supplies the command cursor, initial masks and the trigger cell.
Marker commands stop before cloning. Region checks stop at person removal. The bounded script test intercepts commands
to check the timings of the cameras, triggers and messages after training and combat.
"""
import hashlib
from pathlib import Path
import struct
import sys

from unicorn import UC_HOOK_CODE, UC_HOOK_MEM_READ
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

# 00491570 revokes the permanent bit and clears the whole stock byte.
# v30=9 bypasses word 513, leaving Blast unchanged.
for mask in (0, 12, 0x80000004, 0xFFFFFFFF):
    for stock in (0, 4, 0xF0, 0xFF):
        for keep_blast in (False, True):
            expected = bytearray(header[:112])
            struct.pack_into("<I", expected, 0, mask)
            expected[22:24] = bytes([stock, stock])
            cpu.mem_write(0x96070A, bytes(expected))
            if not keep_blast:
                command(513, 1163, 517)
                expected[22] = 0
            command(519, 1163, 523)
            expected[23] = 0
            struct.pack_into("<I", expected, 0, mask & ~(8 if keep_blast else 12))
            assert bytes(cpu.mem_read(0x96070A, 112)) == expected
print("PASS: 32 return mask and stock cases")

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

# Markers 4 and 5 affect the terrain. Marker 70 supplies people, including
# on the retry. Check the original dispatcher with and without a head.
for slot, x, y, indices in (
    (111, 32, 66, (834, 861)), (3, 26, 64, (837, 864, 697)), (9, 32, 62, (743,)),
    (5, 38, 114, (523,)),
):
    start = 0x14043 + slot * 55
    assert level[start:start + 2] == bytes((6, 6))
    put(0x890390 + (slot + 1) * 4, trigger)
    cell = 0x8A03EA + 16 * (x // 2 + 128 * (y // 2))
    for index in indices:
        for occupant, flags in ((0, 1), (slot + 1, 3)):
            put(trigger + 0x6D, 1, 1)
            put(cell, occupant, 2)
            command(index, 1151, index + 3)
            assert get(trigger + 0x6D, 1) == flags


# Word 717 goes through 00490a10, 004f1e00 and the class dispatcher.
# Leave unlinking, command cancellation and other 004d4b50 effects outside
# this control. Break the current link to test the saved successor.
def remove_person(_cpu, _pc, _size, _user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    assert get(sp) == 0x4EF1D3
    p = get(sp + 4)
    removed.append(get(p + 0x24, 2))
    put(p + 0x20, 0, 2)
    cpu.reg_write(UC_X86_REG_EIP, get(sp))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


def read_cell(_cpu, _access, address, size, _value, _user):
    assert size == 2 and (address - 0x8A03EA) % 16 == 0
    cell = (address - 0x8A03EA) // 16
    cells.append((cell % 128 * 2, cell // 128 * 2))


def install(x, y, chain):
    put(0x8A03EA + 16 * (x // 2 + 128 * (y // 2)), chain[0][0], 2)
    for i, (ident, kind, model, owner) in enumerate(chain):
        p = program + 0x8000 + ident * 256
        put(0x890390 + 4 * ident, p)
        put(p + 0x20, chain[i + 1][0] if i + 1 < len(chain) else 0, 2)
        put(p + 0x24, ident, 2)
        put(p + 0x2A, kind, 1)
        put(p + 0x2B, model, 1)
        put(p + 0x2F, owner, 1)
        put(p + 0x3D, x * 256, 2)
        put(p + 0x41, y * 256, 2)


removed, cells = [], []
person_hook = cpu.hook_add(UC_HOOK_CODE, remove_person, begin=0x4D4B50, end=0x4D4B50)
cell_hook = cpu.hook_add(UC_HOOK_MEM_READ, read_cell, begin=0x8A03E4, end=0x8E03E3)
cpu.ctl_flush_tb()
cpu.mem_write(0x890390, bytes(4096))
cpu.mem_write(0x8A03E4, bytes(16384 * 16))
edges = [(22, 70), (42, 70), (22, 90), (42, 90), (20, 80), (44, 80), (32, 68), (32, 92)]
for i, (x, y) in enumerate(edges):
    install(x, y, [(i + 1, 1, 2, i % 4)])
install(32, 80, [(9, 1, 3, 1), (10, 2, 1, 0), (11, 1, 4, 0),
                 (12, 1, 7, 3), (13, 7, 23, 1), (14, 1, 5, 2)])
command(717, 1216, 722)
assert cells == [(x, y) for y in range(70, 91, 2) for x in range(22, 43, 2)]
assert removed == [1, 2, 9, 11, 12, 14, 3, 4]
removed.clear()
cpu.mem_write(0x8A03E4, bytes(16384 * 16))
for slot in range(106, 110):
    start = 0x14043 + slot * 55
    model, kind, owner, x, y = struct.unpack_from("<BBBHH", level, start)
    install(x >> 8, y >> 8, [(slot + 1, kind, model, owner)])
command(717, 1216, 722)
assert removed == [110, 107, 108, 109]
cpu.hook_del(cell_hook)
cpu.hook_del(person_hook)
print("PASS: markers 4, 70, 5 and 156, 121 cell visits and mixed and authored removal requests")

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
arity = {1205: 0, 1206: 0, 1209: 4, 1210: 3, 1211: 3, 1151: 1, 1176: 1, 1177: 4, 1180: 0, 1187: 0,
         1111: 3, 1143: 1, 1216: 3, 1163: 2, 1131: 3, 1217: 0, 1141: 0}
trace = []


settlement_return = False


def intercept(_cpu, _address, _size, _user):
    cursor = get(program + 0x3104)
    opcode = get(cursor + 2, 2)
    if opcode in (1028, 1136, 1140, 1144, 1155, 1156, 1160) or (
        settlement_return and opcode in (1068, 1077, 1115, 1131, 1132, 1138, 1151, 1170)
    ):
        # Keep the actual grants, counters and assignment flag.
        trace.append([opcode])
        return
    if opcode == 1142:
        mode = get(cursor + 6, 2)
        assert mode in (1022, 1023)
        args = [fields[get(cursor + 4, 2)], (0, mode)]
        count = 2
    else:
        count = arity[opcode]
        args = [fields[get(cursor + 4 + 2 * i, 2)] for i in range(count)]
    if opcode == 1131:
        assert args == [(0, 32), (0, 104), (1, 22)]
        put(program + 0x3058, int(turn < consumed))
    elif opcode == 1163:
        assert args[0] == (0, 0) and args[1] in ((2, 1185), (2, 1186))
    else:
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

# Supply counts for the two Warrior outcomes, both holds and the
# Preacher win/retry. No native combat or clone processing in this VM run.
fragment = [12, 1003, *codes[340:343], *codes[556:881], 1004, 1004, 1019]
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
tour = [[1205], [1209, 32, 80, 1, 30], [1211, -20, 1, 15],
        [1210, 2016, 1, 30], [1211, 0, 16, 14], [1206]]
for warriors, braves, message in ((3, 0, 46), (1, 0, 46), (0, 1, 120), (0, 0, 0), (2, 1, 0)):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3004, 3)
    put(program + 0x305C, 2)
    put(program + 0x30E4, 3)
    put(0x89DBF5, warriors, 2)
    put(0x89DBF7, 0, 2)
    put(tribe + 0xA2B, braves, 2)
    put(tribe + 0xA2D, 0, 2)
    events = {
        2255: [[1151, 4], [1151, 70], [1176, message], [1187], [1180]],
        2271: tour,
        2319: [[1176, 47], [1187]],
    } if message else {}
    for turn in range(2240, 2320):
        if message and turn == 2256:
            put(tribe + 0xA2D, 3, 2)
            put(0x89DBF7, 1, 2)
        visit(turn)
        assert trace == events.get(turn, []), (turn, trace)
    assert get(program + 0x3004) == (4 if message else 3)
    if not message:
        continue
    prompt = bytes(cpu.mem_read(program, len(blob)))
    for blue, red, expected in (
        (1, 3, {}), (0, 0, {}),
        (1, 0, {2335: [[1151, 5], [1176, 48], [1187], [1180]]}),
        (0, 3, {2335: [[1216, 32, 80, 5], [1176, 121], [1187], [1180]],
                2351: [[1151, 70]],
                2367: [[1176, 47], [1187], [1180], [1111, 32, 80, 2016]]}),
    ):
        cpu.mem_write(program, prompt)
        put(0x89DBF7, blue, 2)
        put(tribe + 0xA2D, red, 2)
        for turn in range(2320, 2401):
            if not blue and red:
                if turn == 2336:
                    put(tribe + 0xA2D, 0, 2)
                if turn == 2352:
                    put(tribe + 0xA2D, 3, 2)
                    put(0x89DBF7, 1, 2)
            visit(turn)
            assert trace == expected.get(turn, []), (blue, red, turn, trace)
        assert get(program + 0x3004) == (5 if blue and not red else 4)
print("PASS: five Warrior schedules with all four Preacher outcomes after each release")

# Keep the original order of the v1=7, 6 and 5 blocks. The query result
# is supplied here. Real worship and Teleport are tested in the game.
fragment = [12, 1003, *codes[340:343], *codes[411:556], 1004, 1004, 1019]
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
for spells, consumed in ((0, 3135), (9, 3135), (0, 3039), (0, 3199)):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3004, 5)
    put(program + 0x3078, spells)
    intro = [] if spells == 9 else [[1163, 0, 1185]]
    intro += [[1163, 0, 1186], [1151, 156], [1205], [1209, 32, 104, 1, 30],
              [1211, -20, 1, 15], [1210, 1744, 1, 30], [1211, 0, 16, 14], [1206]]
    for turn in range(3008, 3185):
        expected = intro if turn == 3023 else []
        if 3039 <= turn <= consumed and turn % 16 == 15:
            expected = [[1176, 49], [1187]] if turn == 3087 else []
            expected.append([1131, 32, 104, 22])
            if turn == consumed:
                expected += [[1205], [1209, 228, 36, 1, 30], [1210, 120, 1, 30],
                             [1211, -40, 1, 15], [1211, 0, 16, 15], [1206], [1217], [1141]]
        visit(turn)
        assert trace == expected, (turn, trace)
        state = 5 if turn < 3023 else 6 if turn < consumed else 7 if turn < consumed + 16 else 8
        assert get(program + 0x3004) == state
    assert get(program + 0x30EC) == (1 if consumed == 3039 else 9)
print("PASS: return cameras, message 49, early and pending Obelisk controls")

# Restore the original EVERY 31 + 1 and v12 gate. Supply the active plan
# list, skipping the earlier release and later construction lessons.
fragment = [12, 1003, *codes[1154:1163], *codes[1476:1643], 1004, 1019]
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
for owner, link, arrival, accepted in (
    (0, 0, 3008, 3166), (0, 0, 3180, 3198),
    (1, 0, 3008, None), (0, 1, 3008, None), (0, 256, 3008, None),
):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    put(program + 0x3004, 8)
    put(program + 0x3030, 1)
    put(0x96070A, 0)
    put(0x89D1C8 + 0xC22, 0, 1)
    cpu.mem_write(trigger, bytes(512))
    put(trigger + 0x2A, 9, 1)
    put(trigger + 0x2B, 1, 1)
    put(trigger + 0x2F, owner, 1)
    put(trigger + 0x92, link, 2)
    for turn in range(3008, 3240):
        put(0x890324, trigger if turn >= arrival else 0)
        visit(turn)
        expected = []
        if turn == 3102:
            expected = [[1111, 190, 108, 1769]]
        elif turn == 3134:
            expected = [[1143, 0], [1142, 0, 1022], [1144], [1144], [1176, 33], [1187]]
        elif turn >= 3166 and turn % 32 == 30 and (accepted is None or turn <= accepted):
            expected = [[1155]]
            if turn == accepted:
                expected += [[1176, 34], [1187]]
        assert trace == expected, (turn, trace)
        assert get(0x96070A) == (12 if turn >= 3134 else 0)
    assert get(program + 0x3034) == (3 if accepted else 2)
    assert get(program + 0x3044) == int(accepted is not None)
    assert get(program + 0x3048) == (accepted + 300 if accepted else 0)
print("PASS: settlement camera, grants, first plan, late arrival, owner and linked building controls")

# Rebuild the tribe counters from the supplied allocated list. Stop before
# the secondary list, then run the authored settlement tests on those counters.
fragment = [12, 1003, *codes[1154:1163], *codes[1322:1643], 1004, 1019]
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)


def count_huts(records, active=True):
    put(0x890324, trigger)
    put(0x89C6F0, 0, 1)
    for i, (kind, model, state, owner, link) in enumerate(records):
        p = trigger + i * 512
        cpu.mem_write(p, bytes(512))
        put(p + 4, p + 512 if i + 1 < len(records) else 0)
        put(p + 0x13, 32 if active else 0, 1)
        put(p + 0x2A, kind, 1)
        put(p + 0x2B, model, 1)
        put(p + 0x2C, state, 1)
        put(p + 0x2F, owner, 1)
        put(p + 0x92, link, 2)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x4ECAC0, 0x4ED3AD, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == 0x4ED3AD
    return [sum(get(base + 2 * i, 2) for i in range(3)) for base in (0x89DD47, 0x89DD79)]


def settlement(phase):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    put(program + 0x3004, 8)
    put(program + 0x3030, 1)
    put(program + 0x3034, phase)


hut = (2, 1, 2, 0, 0)
assert count_huts([hut, hut], False) == [0, 0]
for extra, complete, allocated in (
    ((9, 1, 0, 0, 0), 2, 2), ((9, 1, 0, 0, 8), 2, 2), ((2, 1, 1, 0, 0), 2, 3),
    ((2, 1, 2, 1, 0), 2, 2), (hut, 3, 3), ((2, 2, 2, 0, 0), 3, 3), ((2, 3, 2, 0, 0), 3, 3),
):
    assert count_huts([hut, hut, extra]) == [complete, allocated]
    settlement(3)
    visit(3038)
    assert trace == ([] if extra == hut else [[1176, 40], [1187]])
    assert get(program + 0x3034) == 4
    visit(3070)
    assert trace == [[1136]] * 3 + ([[1176, 36], [1187]] if allocated < 3 else [])
    assert get(program + 0x30FC) == allocated and get(program + 0x3034) == 5
    visit(3102)
    assert get(program + 0x30FC) == complete
    assert trace == ([[1142, 0, 1023], [1176, 37], [1187]] if complete == 3 else [])
    assert get(program + 0x3034) == (6 if complete == 3 else 5)
    assert get(program + 0x3040) == (3358 if complete == 3 else 0)
print("PASS: class 9, incomplete and completed Huts, owner, higher models and three visits")

# 004f25f0 reads the current order, including immediate command precedence.
blue = 0x89D1C8
assert count_huts([hut]) == [1, 1]
for state, queued, flags, immediate, expected in (
    (10, 6, 0, 0, 1), (33, 6, 0, 0, 1), (17, 6, 0, 0, 0), (10, 6, 1, 0, 0),
    (10, 6, 2, 0, 1), (10, 8, 0, 0, 0), (10, 6, 0, 8, 0), (10, 8, 0, 6, 1),
):
    settlement(3)
    put(program + 0x3048, 3038)
    put(0x89D17C, 12)
    put(blue + 0x881, trigger)
    cpu.mem_write(trigger, bytes(512))
    put(trigger + 0x2C, state, 1)
    put(trigger + 0xA6, 3, 1)
    put(trigger + 0x91, 1, 2)
    put(trigger + 0x9B, 2 if immediate else 0, 2)
    put(0x938830 + 10, queued | flags << 8, 2)
    put(0x938830 + 20, immediate, 2)
    visit(3038)
    assert trace == [[1160]] and get(program + 0x3054) == expected
    visit(3070)
    assert trace == [[1160]] + ([] if expected else [[1176, 35], [1187], [1180], [1140]])
    assert get(program + 0x3050) == 1 - expected and get(0x89D17C) == (12 if expected else 8)
    visit(3102)
    assert trace == [[1160]]
print("PASS: current builder orders, strict reminder deadline, one-shot flag and release")

# Controlled Red class 9, class 2 under construction and class 2 complete.
mission = verified("cpscr010.dat", "cf694564b0a4a8debbd488b79c0921abf72d9ab9df33e1dc51ce15edf2536901")
red_words = struct.unpack_from("<4096H", mission)
red_fragment = [12, 1003, *red_words[531:564], 1004, 1019]
red_blob = bytearray(mission)
red_blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(red_fragment)}H", red_blob, 0, *red_fragment)
tutorial_tribe = tribe
tribe = blue + 0xC65
attributes = 0x9607EA + 48
for kind, state in ((9, 0), (2, 1), (2, 2)):
    count_huts([(kind, 1, state, 1, 0)])
    cpu.mem_write(program, bytes(red_blob))
    put(tribe + 0xC22, 1, 1)
    put(tribe + 0x596, 0)
    put(tribe + 0x59A, 1)
    put(attributes + 9, 1, 1)
    put(attributes + 10, 3, 1)
    for t in (114, 115, 116):
        visit(t)
        closed = kind == 2 and t >= 115
        commands = [[1136], [1028]] if closed else [[1136]]
        assert trace == (commands if t == 115 else [])
        assert get(program + 0x3010) == int(closed)
        assert get(tribe + 0x59A) == int(not closed)
        assert get(attributes + 9, 2) == (0 if closed else 0x301)
tribe = tutorial_tribe
print("PASS: Mission 1 Red 1136 self read closes construction at allocation only")

# CPSCR057 settlement through the return camera. Keep the actual 1156
# person list, 1131 remaining-use read and 1151 force calls. Supply the
# cell records and model the later worship visit separately.
settlement_return = True
fragment = [12, 1003, *codes[1154:1643], 1004, 1019]
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
building = trigger + 8192
put(0x890390 + 4 * 1023, building)
for offset, (slot, x, y) in enumerate(((6, 216, 122), (118, 212, 132), (61, 216, 108)), 1):
    record = building + 512 * offset
    assert level[0x14043 + slot * 55:0x14045 + slot * 55] == bytes((6, 6))
    put(0x890390 + (slot + 1) * 4, record)
    put(0x8A03EA + 16 * (x // 2 + 128 * (y // 2)), slot + 1, 2)
    put(record + 0x2A, 0x606, 2)
reveal, retire, obelisk = [get(0x890390 + (slot + 1) * 4) for slot in (6, 118, 61)]
for count, model, kind, last_inside, expected in (
    (4, 1, 2, True, 4), (5, 1, 2, True, 5), (5, 2, 2, True, 5),
    (5, 3, 2, True, 5), (5, 4, 2, True, 0), (5, 12, 2, True, 5),
    (5, 5, 2, True, 0), (5, 1, 9, True, 0), (5, 1, 2, False, 4),
):
    settlement(6)
    put(program + 0x3038, 1)  # CPSCR057 initializes v14 to one.
    put(program + 0x3040, 3038)
    put(blue + 0x881, trigger)
    put(building + 0x2A, kind, 1)
    put(building + 0x2B, model, 1)
    put(reveal + 0x6D, 1, 1)
    put(retire + 0x6D, 1, 1)
    put(obelisk + 0x6B, 1, 1)
    for i in range(count):
        person = trigger + i * 512
        cpu.mem_write(person, bytes(512))
        put(person + 8, person + 512 if i + 1 < count else 0)
        put(person + 12, 0x800000 if i < 4 or last_inside else 0)
        put(person + 0x3D, ((2 * i + 1) << 8) + 15, 2)
        put(person + 0x3F, 0x300, 2)
        put(0x8A03EC + (128 + i) * 16, 0x83FF, 2)
    visit(3038)
    assert get(program + 0x303C) == expected
    if expected < 5:
        assert trace == [[1156]] and get(program + 0x3034) == 6
        visit(3070)
        assert trace == [[1156], [1176, 39], [1187], [1180]]
        assert get(program + 0x3040) == 3550
        visit(3550)
        assert trace == [[1156]]
        if not last_inside:
            put(person + 12, 0x800000)
            visit(3582)
            assert trace == [[1156], [1176, 119], [1187]]
            assert get(program + 0x3040) == 3550
        else:
            visit(3582)
            assert trace == [[1156], [1176, 39], [1187], [1180]]
            assert get(program + 0x3040) == 4062
        continue
    assert trace == [[1156], [1176, 119], [1187]] and get(program + 0x3034) == 7
    visit(3070)
    assert trace == [[1177, 38, 190, 108, 1769], [1187]]
    assert get(program + 0x3034) == 8
    visit(3102)
    assert trace == [[1176, 41], [1187], [1151], [1111, 216, 108, 415],
                     [1163, 0, 1185], [1163, 0, 1186]]
    assert get(program + 0x3034) == 9 and get(reveal + 0x6D, 1) == 3
    visit(3134)
    assert trace == [[1131]] and get(program + 0x3038) == 1
    assert get(retire + 0x6D, 1) == 1
    put(obelisk + 0x6B, 0, 1)
    visit(3166)
    assert trace == [[1131], [1151], [1143, 2], [1142, 0, 1023], [1205],
                     [1209, 228, 36, 1, 30], [1210, 120, 1, 30], [1211, -40, 1, 15],
                     [1211, 0, 16, 15], [1206], [1217], [1141]]
    assert get(retire + 0x6D, 1) == 3
    assert [get(program + 0x3000 + 4 * i) for i in (12, 13, 14)] == [2, 10, 0]
    visit(3198)
    assert not trace
print("PASS: resident cells, repeat interval, fifth arrival, markers 157 and 159 and return camera")

# CPSCR057 [2438,2542) under its original EVERY header. Supply the
# authored Stone Head cell and change its remaining use between polls.
# 1131 and the interpreter run in the EXE. The camera and messages stop
# at dispatch, before presentation.
fragment = [12, 1003, *codes[1643:1647], *codes[2438:2542], 1004, 1019]
blob = bytearray(script)
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
assert level[0x14043 + 55 * 76:0x14045 + 55 * 76] == bytes((6, 6))
stone = building + 2048
put(0x890390 + 4 * 77, stone)
put(0x8A03EA + 16 * (25 + 128 * 108), 77, 2)
put(stone + 0x2A, 0x606, 2)
for spent, first in ((1140, 1144), (1145, 1160), (5440, 5448), (5451, 5464)):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    put(program + 0x3078, 1)
    put(program + 0x3088, 1)
    for t in range(first - 16, first + 49):
        put(stone + 0x6B, int(t < spent), 1)
        visit(t)
        expected = [[1131]] if t in (first - 16, first, first + 16, first + 32) else []
        if t == first + 32:
            expected.extend([[1111, 14, 238, 778], [1176, 27], [1187]])
        assert trace == expected, (spent, t, trace)
        assert [get(program + 0x3000 + 4 * i) for i in (30, 34, 46)] == [
            1 + int(t >= first + 32), int(t < first), int(t >= first) + int(t >= first + 16)
        ]
print("PASS: Stone Head remaining use, third zero visit, Tower camera and message 27")

# CPSCR057: keep the Tower and Preacher reads, stock query, grant
# and marker command live. Supply the gift, cast, enemy losses and
# Totem use. Presentation and linked object creation remain outside.
fragment = [12, 1003, *codes[1643:1647], *codes[2297:2542], 1004, 1019]
blob = bytearray(script)
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
for i, (slot, x, y) in enumerate(((7, 32, 248), (70, 42, 238)), 1):
    record = stone + i * 512
    assert level[0x14043 + 55 * slot:0x14045 + 55 * slot] == bytes((6, 6))
    put(0x890390 + 4 * (slot + 1), record)
    put(0x8A03EA + 16 * (x // 2 + 128 * (y // 2)), slot + 1, 2)
    put(record + 0x2A, 0x606, 2)
root, totem = stone + 512, stone + 1024
put(stone + 0x6B, 0, 1)
for preacher, tower, refill in (
    (1341, 1458, True), (1336, 1458, False), (1325, 1458, False),
    (1458, 1336, False), (1458, 1341, True),
):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    for index in (30, 33, 34):
        put(program + 0x3000 + 4 * index, 1)
    put(root + 0x6D, 1, 1)
    put(0x960721, 0, 1)
    for t in range(1144, 1561):
        if t in (1218, 1321):
            put(0x960721, int(t == 1218), 1)
        put(tribe + 0xB7D + 8, int(t < tower), 2)
        put(tribe + 0xA2F, int(t < preacher), 2)
        put(totem + 0x6B, int(t < 1544), 1)
        visit(t)
        if t & 15 != 8:
            assert not trace
            continue
        if t <= 1176:
            continue
        expected = [[1077]]
        if t == 1336 and refill:
            expected.extend([[1115], [1176, 114], [1187], [1180]])
        if t >= 1464:
            expected = {
                1464: [[1176, 113], [1187], [1180], [1151]],
                1496: [[1176, 115], [1111, 42, 238, 249], [1187]],
                1512: [[1131]], 1528: [[1131]],
                1544: [[1131], [1176, 116], [1187]],
            }.get(t, [])
        assert trace == expected, (preacher, tower, t, trace)
        assert get(0x960721, 1) == int(1218 <= t < 1321 or (t >= 1336 and refill))
        assert get(root + 0x6D, 1) == (3 if t >= 1464 else 1)
        counter = 0 if t >= 1336 and refill else min(2, 1 + (t - 1192) // 16)
        assert get(program + 0x3000 + 4 * 47) == counter
        assert get(program + 0x3000 + 4 * 30) == 2 + (t >= 1464) + (t >= 1496) + (t >= 1544)
        assert get(program + 0x3000 + 4 * 58) == (t >= 1480) + (t >= 1496)
print("PASS: five enemy schedules, Lightning stock, marker 146, Totem and Vault prompts")

# CPSCR057 [2241,2297) runs before the Totem read. Supply slot 74
# and Blue stock, leaving worship, the separate flying gift and UI outside.
fragment = [12, 1003, *codes[1643:1647], *codes[2241:2542], 1004, 1019]
blob = bytearray(script)
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
vault = stone + 1536
assert level[0x14043 + 55 * 74:0x14045 + 55 * 74] == bytes((6, 6))
put(0x890390 + 4 * 75, vault)
put(0x8A03EA + 16 * (26 + 128 * 127), 75, 2)
put(vault + 0x2A, 0x606, 2)
for count in (0, 1, 3, 4, 0x10, 0x15):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    put(program + 0x3078, 5)
    put(program + 0x3080, 1)
    put(0x960720, count, 1)
    for t in range(1768, 1849):
        put(vault + 0x6B, int(t < 1784), 1)
        visit(t)
        expected = [[1131]] if t & 15 == 8 and t <= 1816 else []
        if t == 1816:
            expected.extend([[1176, 117], [1115], [1115], [1115], [1187]])
        assert trace == expected, (count, t, trace)
        assert get(program + 0x3078) == 5 + (t >= 1816)
        assert get(program + 0x3080) == int(t < 1784)
        assert get(program + 0x30B4) == (t >= 1784) + (t >= 1800)
        grants = min(3, max(0, 4 - (count & 15))) if t >= 1816 else 0
        assert get(0x960720, 1) == count + grants, (count, t, get(0x960720, 1))
print("PASS: Vault use, two silent polls, message 117 and six capped Blast schedules")

# Use the original EVERY and [2024,2542). Supply the island occupants,
# Blue Shaman, stock and trigger. Observe the orders before any travel.
fragment = [12, 1003, *codes[1643:1647], *codes[2024:2542], 1004, 1019]
blob = bytearray(script)
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
unit, island, pool = program + 0x11400, program + 0x11900, 0x938830
for scenario in ("ordered", "middle-first", "spent", "refill", "empty"):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    put(program + 0x3078, 6)
    cpu.mem_write(unit, bytes(512))
    put(unit + 0x2A, 0x701, 2)
    put(unit + 0x2C, 19, 1)
    put(blue + 0x89D, unit)
    put(0x96AA78, 1, 2)
    put(0x96AA7A, 0, 2)
    cpu.mem_write(pool, bytes(8000))
    put(0x890390 + 4 * 2, island)
    put(island + 0x2A, 0x606, 2)
    put(island + 0x6D, 1, 1)
    order = [80, 79, 81] if scenario == "middle-first" else [79, 80, 81]
    depleted = scenario in ("spent", "refill")
    cleared = moved = advanced = reminded = False
    for k in range(10):
        stock = int(scenario == "refill" and k >= 6) if depleted else 4
        put(0x960720, stock, 1)
        cpu.mem_write(0x8A03E4, bytes(16384 * 16))
        put(0x8A03EA + 16 * (21 + 128 * 25), 2, 2)
        slots = order if depleted else order[k // 2:]
        if scenario == "empty":
            slots = []
        for slot in slots:
            start = 0x14043 + 55 * slot
            model, kind, owner, x, y = struct.unpack_from("<BBBHH", level, start)
            install(x >> 8, y >> 8, [(slot + 1, kind, model, owner)])
        visit(2072 + 16 * k)
        expected = [[1077]] if reminded else []
        if not cleared:
            expected.extend([[1068]] * 4 + [[1077]])
        if scenario == "ordered" and k == 2:
            moved = True
            expected.append([1132])
        if scenario in ("ordered", "middle-first") and k == 4:
            advanced = True
            expected.append([1132])
        if not slots and not cleared:
            cleared = True
            expected.extend([[1151], [1176, 29], [1187]])
        if depleted and k == 5:
            expected.extend([[1176, 28], [1187], [1180]])
        assert trace == expected, (scenario, k, trace)
        polls = 0 if stock else k + 1
        reminded = polls >= 6
        sample = [get(program + 0x3000 + 4 * i) for i in
                  (25, 26, 27, 28, 29, 30, 31, 42, 51, 60, 61, 62)]
        assert sample == [79 in slots, 80 in slots, 81 in slots, 0, len(slots),
                          6 + cleared, stock, polls // 3, polls % 3,
                          moved, reminded, advanced], (scenario, k, sample)
        assert get(island + 0x6D, 1) == (3 if cleared else 1)
        index = int(moved) + int(advanced)
        assert struct.unpack("<9H", cpu.mem_read(unit + 0x8B, 18)) == (index,) + (0,) * 8
        assert get(0x96AA7A, 2) == int(index > 0)
        if index:
            point = (14080, 4864) if advanced else (12544, 3328)
            assert get(unit + 0x2C, 1) == 19 and get(unit + 0xC) == 0x10
            assert struct.unpack("<BB4H", cpu.mem_read(pool + 10 * index, 10)) == (3, 0, 1, 0, *point)
print("PASS: island counts, Shaman orders, stock reminder, refill and marker 230")

# Fourth Brave and return. Supply the occupants, stock and trigger
# lifetimes. The interpreter issues presentation and camera commands
# to the intercept above. It reads the actual areas, stock and head.
fragment = [12, 1003, *codes[1643:1647], *codes[1840:2542], 1004, 1019]
blob = bytearray(script)
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
for scenario in ("clear", "spent", "refill"):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    put(program + 0x3078, 7)
    put(program + 0x3010, 1)
    put(program + 0x30F0, 1)
    put(program + 0x30F8, 1)
    cpu.mem_write(0x8A03E4, bytes(16384 * 16))
    for k in range(10):
        if k in (0, 4, 6):
            cpu.mem_write(0x8A03E4, bytes(16384 * 16))
            for slot in (4, 15, 82):
                if (slot == 82 and k >= 4) or (slot == 15 and k < 6):
                    continue
                start = 0x14043 + 55 * slot
                model, kind, owner, x, y = struct.unpack_from("<BBBHH", level, start)
                install(x >> 8, y >> 8, [(slot + 1, kind, model, owner)])
        root = get(0x890390 + 4 * 5)
        if k == 0:
            put(root + 0x6B, 1, 1)
            put(root + 0x6D, 1, 1)
        if k >= 6:
            exit_head = get(0x890390 + 4 * 16)
            put(exit_head + 0x6B, int(k < 8), 1)
            put(exit_head + 0x6D, 1, 1)
        stock = int((scenario == "clear" and k < 4) or (scenario == "refill" and k in (2, 3)))
        put(0x960720, stock, 1)
        visit(2760 + 16 * k)
        if k < 4:
            expected = [[1068]] * 4 + [[1077]]
            if scenario != "clear" and k == 1:
                expected.extend([[1176, 28], [1180], [1187]])
            if (scenario == "spent" and k >= 1) or (scenario == "refill" and k in (1, 2)):
                expected.append([1077])
        elif k == 4:
            expected = [[1068]] * 4 + [[1176, 30], [1187], [1180]]
        elif k == 5:
            expected = [[1176, 31], [1151], [1111, 70, 22, 472], [1187]]
        else:
            expected = [[1131]]
            if k == 8:
                expected.extend([[1143, 2], [1205], [1209, 228, 36, 1, 30],
                                 [1210, 120, 1, 30], [1211, -40, 1, 15],
                                 [1211, 0, 16, 15], [1206], [1217], [1141]])
        assert trace == expected, (scenario, k, trace)
        assert get(root + 0x6D, 1) == (3 if k >= 5 else 1)
        empty = min(4, k + 1) if scenario == "spent" else 0
        if scenario == "refill" and k < 2:
            empty = k + 1
        # The victory visit does not sample the spent shot again.
        sample = [get(program + 0x3000 + 4 * i) for i in
                  (4, 25, 26, 27, 28, 29, 30, 31, 40, 42, 61)]
        assert sample == [k < 8, 0, 0, 0, k < 4, k < 4, 7 + (k >= 4) + (k >= 5),
                          not empty, k >= 8, empty, empty >= 2], (scenario, k, sample)
print("PASS: fourth Brave, second empty poll, refill, marker 158 and one return camera")

# Run the complete EVERY 15 block through the mana grant and the
# ending. Supply prior lesson states and slot 15, intercept presentation.
fragment = [12, 1003, *codes[340:411], 1004, 1004, 1019]
blob = bytearray(script)
blob[:8192] = bytes(8192)
struct.pack_into(f"<{len(fragment)}H", blob, 0, *fragment)
wins = []


def win_call(_cpu, _address, _size, _user):
    wins.append(get(0x89D188))


win_hook = cpu.hook_add(UC_HOOK_CODE, win_call, begin=0x49A1C0, end=0x49A1C0)
cpu.ctl_flush_tb()
for scenario in ("complete", "combat", "housing", "spells", "camera", "unspent", "late"):
    cpu.mem_write(program, bytes(blob))
    put(program + 0x3100, program + 8192)
    for index, value, missing in ((1, 8, "combat"), (13, 10, "housing"),
                                  (30, 9, "spells"), (40, 1, "camera")):
        put(program + 0x3000 + 4 * index, value - int(scenario == missing))
    put(blue + 0x93D, 0x80)
    put(0x89DB1D, 0)
    cpu.mem_write(0x8A03E4, bytes(16384 * 16))
    install(72, 22, [(16, 6, 6, 0)])
    uses = get(0x890390 + 4 * 16) + 0x6B
    put(uses, int(scenario in ("unspent", "late")), 1)
    eligible = scenario in ("complete", "unspent", "late")
    wins.clear()
    for t in range(7312, 7393):
        if t == 7360 and scenario == "late":
            put(uses, 0, 1)
        visit(t)
        count = (t - 7311) // 16
        expected = []
        if t & 15 == 15:
            expected.append([1138])
            if eligible and (scenario != "complete" or count <= 3):
                expected.append([1131])
                if count == 1:
                    expected.extend([[1176, 141], [1187]])
                if count == 3 and scenario == "complete":
                    expected.append([1170])
        assert trace == expected, (scenario, t, trace)
        assert get(0x89DB1D) == 500 * count
        won = scenario == "complete" and count >= 3
        assert wins == ([7359] if won else [])
        assert get(blue + 0x93D) == (0x40080 if won else 0x80)
        assert get(program + 0x3004) == (10 if won else 8 - int(scenario == "combat"))
        assert get(program + 0x30B0) == (2 if won else count if eligible else 0)
        assert get(program + 0x30C0) == int(eligible and count > 0)
cpu.hook_del(win_hook)
print("PASS: completion announcement, mana, single force-win call and six controls")

# Check the idle-person branch separately. Supply a nearby Hut plan and
# intercept the order request, without assuming later allocation succeeds.
brave, site = trigger, trigger + 512


def request_order(c, ip, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    assert [get(sp + x) for x in (0, 4, 8)] == [0x4D9DD9, brave, site]
    c.emu_stop()


cpu.hook_add(UC_HOOK_CODE, request_order, begin=0x43B3C0, end=0x43B3C0)
cpu.hook_add(UC_HOOK_CODE, lambda c, *args: c.emu_stop(), begin=stop, end=stop)
cpu.mem_write(program, script)
put(program + 0x3100, program + 8192)
put(0x89D17C, 8)
put(blue + 0xC1F, 2, 1)
for word, person, owner, workers, idle, x, order in (
    (331, 2, 0, 0, 256, 0, False), (1460, 2, 0, 0, 256, 0, True),
    (1460, 3, 0, 0, 256, 0, False), (1460, 2, 1, 0, 256, 0, False),
    (1460, 2, 0, 4, 256, 0, False), (1460, 2, 0, 3, 256, 0, True),
    (1460, 2, 0, 0, 255, 0, False), (1460, 2, 0, 0, 256, 32, True),
    (1460, 2, 0, 0, 256, 34, False), (1460, 2, 0, 0, 256, 224, True),
):
    command(word, 1140, word + 3)
    assert get(0x89D17C) == (12 if word == 331 else 8)
    cpu.mem_write(brave, bytes(1024))
    put(0x890324, site)
    put(stack, stop)
    put(stack + 4, brave)
    put(brave + 0x2A, 1, 1)
    put(brave + 0x2B, person, 1)
    put(brave + 0x2C, 19, 1)
    put(brave + 0x87, idle, 2)
    put(site + 0x2A, 9, 1)
    put(site + 0x2F, owner, 1)
    put(site + 0x3D, x << 8, 2)
    put(site + 0x9E, 1, 1)
    put(site + 0x9A, workers, 1)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x4D9BD0, 0x4D9DDC, count=10000)
    assert cpu.reg_read(UC_X86_REG_EIP) == (0x43B3C0 if order else stop if idle < 256 else 0x4D9DDC)
print("PASS: automatic construction startup, release, owner, idle, workers and wrapped radius")
