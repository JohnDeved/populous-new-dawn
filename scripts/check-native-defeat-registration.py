"""Check the registered lifetime of an electrocuted follower in Mission 13.

Run with the project oracle and d3dpoptb.exe. Supply linked people, flat ground,
a free pool and selected visits in 004ec6f0 order. The original allocates both
Lightning effects and the corpse. Only sound is intercepted. No output files.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import ROOT, configure_native_constants, native_cpu

EXE = Path(sys.argv[1])
YELLOW = 2


def level_data(name, digest):
    data = (EXE.parent / "levels" / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    return data


objectives = level_data("objectiv.dat", "95fae3bdba8c7c61f1412b8f70e1035505b9ecf8e7741d258011f923690d2208")
rewards = level_data("levlspc2.dat", "28649cf28a49aeef9980b7481d2b9d836fe633d89c8c0a7f9641c604eb90608b")
lengths = json.loads((ROOT / "app/original-units.json").read_text())["frameCounts"]
assert hashlib.sha256(bytes(lengths)).hexdigest() == (
    "608e09881a12aa927f2c4830d300648957d794e1a180d8ec9e0f2176d296ce2e"
)


def tribe(owner):
    return 0x89D1C8 + owner * 0xC65


def check(model, first_visit, survivor=False, repeat=False):
    cpu, _ = native_cpu(EXE)
    configure_native_constants(cpu, EXE)
    person, point, pool, counts = 0x2000000, 0x2001000, 0x2004000, 0x2008000
    stack, stop = 0x203E000, 0x203F000
    cpu.mem_map(person, 0x40000)

    def read(address, fmt="I"):
        return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack("<" + fmt, *values))

    def call(address, *args):
        write(stack, "I" * (len(args) + 1), stop, *args)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=500000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop
        return cpu.reg_read(UC_X86_REG_EAX)

    def mute(cpu, address, size, data):
        sp = cpu.reg_read(UC_X86_REG_ESP)
        cpu.reg_write(UC_X86_REG_EAX, 0)
        cpu.reg_write(UC_X86_REG_EIP, read(sp))
        cpu.reg_write(UC_X86_REG_ESP, sp + 4)

    cpu.hook_add(UC_HOOK_CODE, mute, begin=0x48A050, end=0x48A050)
    cpu.mem_write(0x89917B, objectives)
    cpu.mem_write(0x9606FE, rewards[0x160:0x16C])
    cpu.mem_write(0x8A03E4, struct.pack("<Ih10x", 1, 128) * 16384)
    write(0x59DF44, "I", counts)
    for i, length in enumerate(lengths):
        write(counts + 6 * i + 1, "B", length)
    write(0x892443, "I", 0x2038000)  # Allocation parameters.
    write(0x89031C, "I", pool)
    for i in range(8):
        p = pool + 256 * i
        write(p, "II", p - 256 if i else 0, p + 256 if i < 7 else 0)
        write(p + 0x24, "H", 640 + i)
        write(0x890390 + 4 * (640 + i), "I", p)

    # Only the victim occupies cell zero. Keep Blue and Green alive in cell one.
    actors = [(YELLOW, model), (0, 2), (3, 2)]
    if survivor:
        actors.append((YELLOW, 2))
    write(0x890324, "I", person)
    write(0x8A03EA, "H", 1)
    write(0x8A03FA, "H", 2)
    for i, (owner, kind) in enumerate(actors):
        p = person + 256 * i
        after = i + 1 < len(actors)
        write(0x890390 + 4 * (i + 1), "I", p)
        write(p, "II", p - 256 if i else 0, p + 256 if after else 0)
        write(p + 0xC, "II", 0x20000, 0x20000000)
        write(p + 0x20, "HHH", i + 2 if i and after else 0, i if i > 1 else 0, i + 1)
        write(p + 0x2A, "6B", 1, kind, 19, 5, first_visit - 1, owner)
        write(p + 0x3D, "HHh", 768 if i else 256, 256, 128)
        write(p + 0x6C, "hhh", 1000, 1000, 50)
        write(p + 0xB0, "B", 255)
    write(0x89C6DD, "H", 13)
    write(0x96EAC0, "B", 4)
    for i in range(4):
        write(tribe(i) + 0xC20, "B", 1)
        write(tribe(i) + 0xC22, "B", i)
    write(tribe(1) + 0x949, "I", 97)  # Red already defeated.
    write(tribe(YELLOW) + 0x93D, "I", 0x10000)  # Omit reveal.

    def rebuild(expected):
        write(0x89D17C, "I", 32)  # Count-only rebuild.
        write(0x89C6F0, "B", 1)
        call(0x4ECAC0)
        write(0x89D17C, "I", 0)
        write(0x89C6F0, "B", 0)
        assert read(tribe(YELLOW) + 0x91D) == expected
        if not survivor:
            assert read(tribe(YELLOW) + 0x881) == (person if expected else 0)

    rebuild(len(actors) - 2)
    removal = first_visit + 18
    credit = 48 if removal < 48 else 64
    for turn in range(first_visit, 81):
        write(0x89D188, "I", turn)
        call(0x418E30)
        call(0x4E4F40)
        defeated = not survivor and turn >= credit
        assert read(tribe(YELLOW) + 0x949) == (1 + 16 * ((turn - credit) // 16) if defeated else 0)
        assert read(0x969DCE) == int(defeated)
        assert bool(read(0x96070E) & (1 << 15)) == defeated

        if turn == first_visit:
            write(point, "HHh", 768, 256, 128)
            bolt = call(0x4ED8A0, 7, 17, 0, point)
            assert bolt == pool
            write(bolt + 0x57, "HHh", 256, 256, 128)
            call(0x4ED700, bolt)  # 0050a750 → 00511f70.
            assert read(person + 0x2C, "H") == 44 and read(person + 0x6E, "h") == 0
        if repeat and turn == removal:
            bolt = call(0x4ED8A0, 7, 17, 3, point)
            assert bolt
            write(bolt + 0x57, "HHh", 256, 256, 128)
            call(0x4ED700, bolt)
            assert read(person + 0x2C, "H") == 3 and read(person + 0xB0, "B") == 3
        if turn == removal - 1:
            if repeat:
                write(person + 0x6E, "h", -200)  # Supply additional damage before state 3.
            seed = read(0x89D178)
            if repeat:
                assert seed == 0x26F80001
        if turn <= removal:
            write(person + 0x2E, "B", turn)
            call(0x4ED700, person)

        # Visit 18 initializes state 3. The next visit creates the body,
        # credits the kill and unlinks the person before the next rebuild.
        for attacker in (0, 3):
            kills = read(0x89DBE7 + attacker * 0xC65 + YELLOW * 2, "H")
            assert kills == int(turn >= removal and attacker == (3 if repeat else 0))
        if turn < removal:
            assert read(person + 0x2A, "B") == 1 and read(0x8A03EA, "H") == 1
            if turn == removal - 1:
                assert read(person + 0x2C, "H") == 3 and read(person + 0x7D, "B") == 44
                assert read(person + 0xC) & 0x110000 == 0x110000
                assert read(person + 0x6E, "h") == read(person + 0x5F, "h") == 0
                assert read(person + 0x70, "I") == 0
                draw = (seed * 0x24A1 + 0x24DF) & 0xFFFFFFFF
                assert read(0x89D178) == (draw >> 13 | draw << 19) & 0xFFFFFFFF
            else:
                assert read(person + 0x2C, "B") == 44
                assert read(person + 0x2D, "B") == turn - first_visit + 1
        elif turn == removal:
            body = read(0x890324)
            assert read(body + 0x2A, "B") == 10 and read(body + 0x2B, "B") == 12
            assert read(body + 0x74, "B") == model
            assert read(person + 0x2A, "B") == 0 and not read(person + 0xC) & 0x20000
            assert read(0x8A03EA, "H") != 1
        rebuild(int(turn < removal) + int(survivor))


for model in range(2, 7):
    for first in (29, 30, 31):
        check(model, first)
    check(model, 30, survivor=True)
    check(model, 30, repeat=True)
print("PASS: 25 original electrocution, registration, kill and Mission 13 defeat/objective cases")
