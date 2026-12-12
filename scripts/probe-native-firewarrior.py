"""Probe native firewarrior launch/impact with supplied allocation and world state.
Usage: python scripts/probe-native-firewarrior.py /path/to/d3dpoptb.exe
Add --firing for command 28 with supplied substate and adjacent data/*.ani.
Add --direct OUTPUT to read the two check-browser-firewarrior-shooting captures.
Add --wait OUTPUT to compare the replacement attack after the first checkpoint.
Requires adjacent levels/constant.dat. Reports damage observations, not browser parity.
See decomp/research/firewarrior.md for intercepted leaves and untested boundaries.
"""
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

sys.path.insert(0, str(Path(__file__).resolve().parent))
from decomp import configure_native_constants, native_cpu


exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x50000)

base, stack, stop, thunk = 0x2000000, 0x204D000, 0x204E000, 0x2040000
source, target, shots = base, base + 0x100, [base + 0x200, base + 0x300]
write = lambda address, fmt, *values: cpu.mem_write(address, struct.pack("<" + fmt, *values))
read = lambda address, fmt: struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]
events = []
capacity = 2


def ret(value=0):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    cpu.reg_write(UC_X86_REG_EAX, value)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


def alloc(index, cls, model, tribe, point):
    p = shots[index]
    cpu.mem_write(p, bytes(256))
    object_id = 3 + index
    write(0x890390 + object_id * 4, "I", p)
    write(p + 0x24, "H", object_id)
    write(p + 0x2A, "BBB", cls, model, 1)
    write(p + 0x2F, "B", tribe)
    cpu.mem_write(p + 0x3D, bytes(cpu.mem_read(point, 6)))
    write(p + 0x0C, "I", 0x400)
    old = read(0x890324, "I")
    write(p, "II", 0, old)
    if old:
        write(old, "I", p)
    write(0x890324, "I", p)
    return p


def hook(c, address, size, user):
    global capacity, thunk
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x4ED8A0:
        cls, model, tribe = [read(sp + offset, "I") & 0xFF for offset in (4, 8, 12)]
        point = read(sp + 16, "I")
        events.append(("allocate", cls, model, tribe))
        if (cls, model) != (8, 6) or capacity == 0:
            ret()
            return
        index = 2 - capacity
        capacity -= 1
        p = alloc(index, cls, model, tribe, point)
        code = (
            b"\x68" + struct.pack("<I", p)
            + b"\xb8" + struct.pack("<I", 0x4ED580)
            + b"\xff\xd0\x83\xc4\x04\xb8" + struct.pack("<I", p) + b"\xc3"
        )
        c.mem_write(thunk, code)
        c.reg_write(UC_X86_REG_EIP, thunk)
        thunk += 32
        return
    if address == 0x48A050:
        events.append(("sound", read(sp + 8, "I")))
        ret()
        return
    if address == 0x4EE700:
        if read(sp + 4, "I") == source + 0x33:
            return  # Run the person setter. Only projectile artwork is intercepted.
        events.append(("animation", read(sp + 8, "I"), read(sp + 12, "I")))
        ret()
        return
    if address == 0x4010B0:
        events.append(("sunlight",))
        ret()
        return
    if address == 0x4EDCF0:
        events.append(("delete", read(read(sp + 4, "I") + 0x24, "H")))
    if address in (0x520610, 0x4DE570):
        ret()


for address in (0x4ED8A0, 0x48A050, 0x4EE700, 0x4010B0, 0x4EDCF0, 0x520610, 0x4DE570):
    cpu.hook_add(UC_HOOK_CODE, hook, begin=address, end=address)


def call(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=1_000_000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))
    return cpu.reg_read(UC_X86_REG_EAX)


# Flat land, two people, deterministic allocation context and identity tables.
land = bytearray(16384 * 16)
for i in range(16384):
    struct.pack_into("<Ih", land, i * 16, 8, 128)
cpu.mem_write(0x8A03E4, bytes(land))
cpu.mem_write(0x890390, bytes(4096))
cpu.mem_write(0x2031000, bytes(1024))
write(0x892443, "I", 0x2031000)
write(0x89243A, "B", 0)
write(0x890324, "I", source)
write(0x890390 + 4, "I", source)
write(0x890390 + 8, "I", target)

for p, object_id, model, tribe, x in ((source, 1, 6, 0, 0x2200), (target, 2, 2, 1, 0x2600)):
    cpu.mem_write(p, bytes(256))
    write(p + 0x24, "H", object_id)
    write(p + 0x2A, "BBB", 1, model, 1)
    write(p + 0x2F, "B", tribe)
    write(p + 0x3D, "HHh", x, 0x2400, 128)
    write(p + 0x1C, "h", 64)
    write(p + 0x5D, "h", 0)
    write(p + 0x6E, "h", 1000)
write(source, "II", 0, target)
write(target, "II", source, 0)

cell = (0x2400 >> 9) * 128 + (0x2600 >> 9)
write(0x8A03E4 + cell * 16 + 6, "H", 2)
write(target + 0x20, "H", 0)
write(source + 0xB2, "b", 0)


def load_frame_counts():
    counts = base + 0x8000
    data = exe.parent / "data"
    write(0x59DF44, "I", counts)
    frames = list(struct.iter_unpack("<HBBBBH", (data / "vfra-0.ani").read_bytes()))
    for index, (start, _) in enumerate(struct.iter_unpack("<HH", (data / "vstart-0.ani").read_bytes())):
        frame, seen = start, set()
        while frame and frame not in seen:
            seen.add(frame)
            frame = frames[frame][-1]
        assert frame in (0, start)
        write(counts + 6 * index + 1, "B", len(seen) & 255)
    assert read(counts + 6 * 56 + 1, "B") == 5


def load_direct_sample(sample):
    assert sample["gameFlags"] == 0
    assert len(sample["heights"]) == len(sample["flags"]) == 16384
    terrain = bytearray(16384 * 16)
    for i, (flags, height) in enumerate(zip(sample["flags"], sample["heights"])):
        struct.pack_into("<Ih", terrain, i * 16, flags & 0xFFFFFFFF, height)
    cpu.mem_write(0x8A03E4, bytes(terrain))
    for p, actor, slot in ((source, sample["source"], 1), (target, sample["target"], 2)):
        cpu.mem_write(p, bytes(256))
        write(p + 0x24, "H", slot)
        write(p + 0x2A, "BBB", 1, actor["model"], actor["state"])
        write(p + 0x2E, "BB", actor["counter"], actor["tribe"])
        write(p + 0x3D, "HHh", actor["x"] & 65535, actor["y"] & 65535, actor["h"])
        write(p + 0x0C, "III", actor["flags2"], actor["flags4"], 0x40000)
        write(p + 0x5F, "h", actor["speed"])
        write(p + 0x6E, "h", 1000)
    write(source + 0x30, "B", 17)
    write(source + 0x33, "HHhBB", 40, 0, 0, 0, 18)
    write(source + 0xA7, "B", 28)


def check_wait(directory):
    sample = json.loads((directory / "wait-input.json").read_text())
    actor = sample["source"]
    assert (actor["model"], actor["state"], actor["substate"], actor["object"], actor["draw"]) == (6, 10, 0, 40, 18)
    assert (sample["cooldown"], actor["counter"] & 3, actor["f1"], actor["f2"]) == (10, 2, 0, 0)
    load_direct_sample(sample)
    order = base + 0x500
    write(order, "BBHHHH", 28, 128, 1, 0, 2, 0)
    write(source + 0xB2, "B", sample["cooldown"])
    assert call(0x438AF0, source, order) & 255 == 1
    assert call(0x51F990, source, target, 0) & 255 == 1

    # Perturb the incoming walk counters on the same captured approach.
    # Run the person prologue, command dispatcher and stamped animation pass.
    initial = bytes(cpu.mem_read(source, 256))
    for f1 in (0, 1):
        for frame in range(4):
            cpu.mem_write(source, initial)
            write(source + 0x37, "hB", f1, frame)
            call(0x4D42A0, source)
            call(0x51FCE0, source, order)
            assert struct.unpack("<H2xhBB", cpu.mem_read(source + 0x33, 8)) == (48, 0, frame, 18)
    assert not events

    cpu.mem_write(source, initial)
    poses = []
    for i in range(15):
        stamp = sample["turn"] + i + 1
        write(source + 0x2E, "B", (actor["counter"] + i + 1) & 255)
        write(0x897981, "I", stamp)
        write(source + 0x18, "I", stamp)
        call(0x4D42A0, source)
        call(0x51FCE0, source, order)
        obj, f1, f2, draw = struct.unpack("<H2xhBB", cpu.mem_read(source + 0x33, 8))
        poses.append((obj, draw, f2))
        if i < 10:
            assert read(source + 0xA8, "B") == 45 and not events
            assert read(source + 0xB2, "B") == 9 - i
            assert f1 == i % 2 and read(source + 0x5F, "h") == 0
        else:
            assert events.count(("allocate", 8, 6, 0)) == 2
        call(0x4EE7B0, source)
    assert poses == ([(48, 18, f) for f in (0, 1, 1, 2, 2, 3, 3, 4, 4, 5)] +
                     [(56, 13, f) for f in (0, 0, 1, 2, 3)]), poses
    print(f"PASS: command 28 approach, ten wait visits and launch {poses} ({identity['sha256']})")


if len(sys.argv) == 4 and sys.argv[2] == "--wait":
    load_frame_counts()
    check_wait(Path(sys.argv[3]))
    raise SystemExit(0)


def check_direct(directory):
    # The browser supplies the signed position words, terrain and person state.
    # Remap the two live IDs to slots 1 and 2. No native level load or travel.
    order = base + 0x500
    write(order, "BBHHHH", 28, 128, 1, 0, 2, 0)
    # Synthetic axis limits at height 128. Compare signed endpoints across
    # the seam, and distinguish an in-range target hidden behind a ridge.
    for x, y, within, ready in ((2359, 2359, 1, 1), (2360, 0, 0, 0), (0, -2360, 0, 0)):
        write(target + 0x3D, "HH", 0x2200 + x, 0x2400 + y)
        assert call(0x438AF0, source, order) & 255 == within
        assert call(0x51F990, source, target, 0) & 255 == ready
    write(source + 0x3D, "H", 32760)
    write(target + 0x3D, "HH", 32776, 0x2400)
    assert call(0x438AF0, source, order) & 255 == 0
    assert call(0x51F990, source, target, 0) & 255 == 0
    write(source + 0x3D, "H", 0x2200)
    write(target + 0x3D, "H", 0x2A00)
    for row in range(128):
        write(0x8A03E4 + (row * 128 + 19) * 16 + 4, "h", 500)
    assert call(0x438AF0, source, order) & 255 == 1
    assert call(0x51F990, source, target, 0) & 255 == 0
    print("PASS: direct axis limits, signed seam and ridge controls")
    for name, circle, expected in (("bank", 9, 0), ("bridge", 11, 1)):
        sample = json.loads((directory / f"{name}-input.json").read_text())
        load_direct_sample(sample)
        # Compare admission with cooldown expired, including the negative case.
        actual = (call(0x5200F0, source) & 255, call(0x438AF0, source, order) & 255,
                  call(0x51F990, source, target, 0) & 255)
        assert actual == (circle, expected, expected), (name, actual)
        events.clear()
        call(0x51FCE0, source, order)
        allocations = events.count(("allocate", 8, 6, 0))
        assert allocations == expected * 2
        assert read(source + 0x33, "H") == (56 if expected else 40)
        print(f"PASS: {name} turn {sample['turn']} gates {actual} allocations {allocations}")


if len(sys.argv) == 4 and sys.argv[2] == "--direct":
    load_frame_counts()
    check_direct(Path(sys.argv[3]))
    raise SystemExit(0)


def check_firing():
    # Supply the loaded frame counts and an admitted command 28 in substate 10.
    # Run readiness, paired launch, person setters and 004ee7b0. Keep the
    # tracked projectile alive so recovery runs all six visits.
    load_frame_counts()
    order = base + 0x500
    write(order, "BBHHHH", 28, 0, 1, 0, 2, 0)
    write(source + 0x2C, "BBB", 10, 10, 1)
    write(source + 0x30, "B", 17)
    write(source + 0x0C, "III", 0x40000000, 0x20000100, 0x40000)
    write(source + 0x89, "H", 2)
    write(source + 0xA7, "B", 28)
    write(source + 0x33, "HHhBB", 40, 0, 7, 3, 18)
    samples = []
    for visit in range(11):
        write(0x897981, "I", visit + 1)
        write(source + 0x18, "I", visit + 1)
        complete = call(0x51A2A0, source, order) & 255
        assert complete == int(visit == 10)
        # 004a4960 draws before its animation pass.
        obj, flags, f1, f2, draw = struct.unpack("<HHhBB", cpu.mem_read(source + 0x33, 8))
        samples.append((obj, draw, f2))
        if visit < 10:
            assert (obj, draw) == (56, 13)
            assert bool(flags & 2) == (visit >= 5)
            assert f1 == int(visit == 0 or visit >= 5)
        call(0x4EE7B0, source)
    assert samples == [(56, 13, f) for f in (0, 0, 1, 2, 3, 0, 0, 0, 0, 0)] + [(48, 18, 0)], samples
    assert events.count(("allocate", 8, 6, 0)) == 2
    assert read(source + 0xB2, "B") == 25
    print(f"PASS: command 28 firing, recovery and release {samples} ({identity['sha256']})")


if sys.argv[2:] == ["--firing"]:
    check_firing()
    raise SystemExit(0)

projectile_id = call(0x51FBF0, source, target, 0) & 0xFFFF
assert projectile_id == 4, projectile_id
assert read(source + 0xB2, "b") == 25
for p in shots:
    assert read(p + 0x2A, "BB") == 8
    assert read(p + 0x2B, "B") == 6
    assert read(p + 0x88, "H") == 1
    assert read(p + 0x8A, "H") == 2
    assert read(p + 0x5F, "h") == 0x200
assert events.count(("animation", 0x1D, 0x460)) == 2

before = read(target + 0x6E, "h")
for _ in range(64):
    if read(shots[1] + 0x2A, "B") == 0:
        break
    call(0x4BBF30, shots[1])
after = read(target + 0x6E, "h")
assert after < before, (before, after, events)
assert any(event[0] == "delete" and event[1] == 4 for event in events), events

damage = {}
for model in (2, 3, 4, 5, 6, 7, 8):
    write(target + 0x2A, "BBB", 1, model, 1)
    write(target + 0x6E, "h", 30000)
    write(target + 0x0C, "I", 0)
    write(target + 0x10, "I", 0)
    write(target + 0x14, "I", 0)
    write(shots[1] + 0x0C, "I", 0)
    write(shots[1] + 0x10, "I", 0)
    write(shots[1] + 0x14, "I", 0)
    write(shots[1] + 0x2A, "BBB", 8, 6, 1)
    write(shots[1] + 0x2F, "B", 0)
    write(shots[1] + 0x3D, "HHh", 0x2600, 0x2400, 128)
    write(shots[1] + 0x88, "HH", 1, 2)
    write(0x8A03E4 + cell * 16 + 6, "H", 2)
    call(0x514410, shots[1])
    damage[model] = 30000 - read(target + 0x6E, "h")
print(f"PASS: scoped native paired firewarrior launch, cooldown 25, object 0x460, speed 0x200, nonlethal impact and deletion ({identity['sha256']})")
print(f"OBSERVED damage by target model with supplied balance data: {damage}")
