"""Exercise the original Boat House completion and terrain paths through effect 83.

Run from the root with the documented native environment and d3dpoptb.exe.
Supply a registered building, terrain, one primary free slot and processor visits.
Observe requests at presentation, world notification and retirement boundaries.
"""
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
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, load_native_shapes, native_cpu

exe = Path(sys.argv[1])
inputs = {
    "data/vfra-0.ani": "c91720da3c636fb74cb749c5f8747ae884c1d76dbeed4b845f5a199ef1a55258",
    "data/vstart-0.ani": "64a8975f234aa67eafc4d4d9edd7cc4aeba9f5743d028d8203e0c67ca199a1aa",
    "levels/levl2020.dat": "3867a5c04d706dabad555e912db007ef9a74e99ffb0982227b5bcebfbef7f781",
    "levels/constant.dat": "e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24",
    "objects/objs0-2.dat": "e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d",
    "objects/shapes.dat": "ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849",
}
for path, digest in inputs.items():
    assert hashlib.sha256((exe.parent / path).read_bytes()).hexdigest() == digest, path

digest = "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
shapes = json.loads((Path(__file__).resolve().parents[1] / "app/original-shapes.json").read_text())
grid, registry = 0x8A03E4, 0x890390
slot, house, neighbor, stack, stop = 0x2000200, 0x2001000, 0x2001400, 0x200D000, 0x200E000
# Object setter, completion bookkeeping, sound, landscape updates and removal.
leaves = {0x4EE700, 0x493770, 0x40AFD0, 0x403A00, 0x48A050, 0x44DDF0, 0x44DF40, 0x44F2F0, 0x4EDCF0}
trace = {0x40B860, 0x4ED8A0, 0x509C10, 0x50A750, 0x515710, 0x44FDE0}


def run(case, direction=0):
    cpu, identity = native_cpu(exe)
    assert identity["sha256"] == digest
    configure_native_constants(cpu, exe)
    cpu.mem_map(0x2000000, 0x30000)
    load_native_shapes(cpu, exe, 0x2010000, 0x2014000)
    events, writes, regions = [], [], []

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack("<" + fmt, *values))

    def read(address, fmt):
        return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]

    def observe(c, address, _size, _user):
        sp = c.reg_read(UC_X86_REG_ESP)
        events.append(address)
        if address == 0x4ED8A0:
            assert [read(sp + offset, "B") for offset in (4, 8, 12)] == [7, 83, 2]
            assert read(sp + 16, "I") == house + 0x3D
        elif address == 0x48A050:
            assert read(sp + 8, "I") == 215
        elif address == 0x44FDE0:
            index = (read(sp + 4, "I") - grid) // 16
            assert (read(sp + 8, "h"), read(sp + 12, "h")) == (0, 8)
            writes.append((index, read(sp + 16, "B")))
        elif address == 0x44DDF0:
            regions.append((read(sp + 4, "H"), read(sp + 8, "I")))
        elif address == 0x4EDCF0:
            assert read(sp + 4, "I") == slot
        if address in leaves:
            c.reg_write(UC_X86_REG_EIP, read(sp, "I"))
            c.reg_write(UC_X86_REG_ESP, sp + 4)

    def call(address, arg):
        events.clear()
        write(stack, "II", stop, arg)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=50000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop

    for address in leaves | trace:
        cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)
    for address in (0x89031C, 0x890320, 0x890324, 0x89032C, 0x890330, 0x89C651, 0x89C659, 0x89C655):
        write(address, "I", 0)
    write(0x89C661, "I", 0)
    write(0x89243A, "B", 0)
    write(0x89CE37, "B", 0)
    write(0x96EAC8, "B", 37)
    write(0x89BC72, "I", 123)
    write(0x89D178, "I", 0xAABBCCDD)
    write(slot + 0x24, "H", 900)
    write(registry + 900 * 4, "I", slot)
    if case != "exhausted":
        write(0x89031C, "I", slot)
    cpu.mem_write(grid, bytes(16384 * 16))
    write(registry, "I", 0)
    write(registry + 42 * 4, "I", house)
    write(house + 12, "I", 4)
    write(house + 0x24, "HH", 42, direction * 512)
    write(house + 0x2A, "BBBBBB", 2, 4 if case == "non-dock" else 13, 2, 0, case == "skipped", 2)
    model_object = 85 if case == "m18" else 83
    write(house + 0x33, "H", model_object)
    write(house + 0x63, "H", model_object)
    ax, ay = (62976, 7680) if case == "m20" else ((0, 0) if direction >= 2 else (32768, 32768))
    if case == "east":
        ax, ay = 1536, 4096
    if case == "m18":
        ax, ay = 62464, 30208
    write(house + 0x7A, "HH", ax, ay)
    write(house + 0x3D, "HHh", ax + 256, ay + 256, 1)

    def index(x, y):
        return (y % 128) * 128 + x % 128

    # Only the input footprint is supplied. Both lane scans use original data.
    shape = shapes["shapes"][shapes["objects"][model_object][direction]]
    for i in range(shape["width"] * shape["height"]):
        mask = shapes["cells"][shape["offset"] + i]
        if mask & 2:
            x = (ax // 256 - shape["x"]) // 2 + i % shape["width"]
            y = (ay // 256 - shape["y"]) // 2 + i // shape["width"]
            vertex = grid + 16 * index(x, y)
            write(vertex, "Ih", 0x20000, 0 if mask & 128 else 1)
            if mask & 1:
                write(vertex + 8, "H", 42)
    center = grid + 16 * index(ax // 512, ay // 512)
    write(center + 8, "H", 42)
    dx, dy = ((0, 1), (1, 0), (0, -1), (-1, 0))[direction]
    rock = index(ax // 512 + 3 * dx, ay // 512 + 3 * dy)
    if case == "m20":
        # Two measured post-construction heights, not a loaded native campaign.
        write(grid + 16 * 2301 + 4, "h", 1)
        write(grid + 16 * 2302 + 4, "h", 2)
    elif case == "east":
        for i, h in zip((901, 773, 902, 774, 775), (1, 135, 23, 73, 11)):
            write(grid + 16 * i + 4, "h", h)
    elif case == "m18":
        # Yellow dock at turn 1044. Isolate the first edge and the vertex
        # shared with an unfinished Hut, without simulating the adjacent plan.
        write(grid + 16 * 7673 + 4, "h", 1)
        write(grid + 16 * 7925 + 4, "h", 42)
    elif case != "clear":
        write(grid + 16 * rock, "Ih", 0x4000000, 128)
        write(grid + 16 * rock + 10, "B", 17)
    if case in ("neighbor", "flooded", "duplicate"):
        write(registry + 43 * 4, "I", neighbor)
        if case == "duplicate":
            write(center + 6, "H", 43)
            write(neighbor + 0x2A, "BB", 7, 83)
        else:
            cpu.mem_write(neighbor, bytes(cpu.mem_read(house, 256)))
            write(neighbor + 0x24, "H", 43)
            write(grid + 16 * index(61, 66) + 8, "H", 43)
            # Supplied outside terrain category after the intercepted refresh.
            write(grid + 16 * index(64, 62) + 12, "B", int(case == "flooded"))

    completion = case in ("m18", "m20", "east", "clear", "exhausted", "non-dock", "completion")
    call(0x4049D0 if completion else 0x408080, house)
    assert (0x48A050 in events) == (completion and case != "non-dock")
    assert (0x40B860 in events) == (case not in ("duplicate", "skipped", "non-dock"))
    requested = case not in ("clear", "non-dock", "skipped", "duplicate")
    assert (0x4ED8A0 in events) == requested
    if requested and completion:
        assert events.index(0x4ED8A0) < events.index(0x48A050)
    if not requested or case == "exhausted":
        assert 0x509C10 not in events and read(slot + 0x2A, "B") == 0
        return {"requested": requested, "allocated": False}
    assert 0x509C10 in events
    assert list(cpu.mem_read(slot + 0x2A, 3)) == [7, 83, 69]
    assert (read(slot + 0x6C, "h"), read(slot + 0x70, "h")) == (0, 64)
    if case == "removed":
        write(center + 8, "H", 0)
    if case == "collapsed":
        write(house + 0x2C, "B", 3)
    samples = []
    for visit in range(1, 33):
        call(0x4ED700, slot)
        assert events.index(0x50A750) < events.index(0x515710)
        if case == "m18":
            samples.append([read(grid + 16 * i + 4, "h") for i in (7673, 7925)])
        elif case == "m20":
            samples.append([read(grid + 16 * i + 4, "h") for i in (2301, 2302)])
        elif case == "east":
            samples.append([read(grid + 16 * i + 4, "h") for i in (901, 773, 902, 774, 775)])
        else:
            samples.append(read(grid + 16 * rock + 4, "h"))
        if 0x4EDCF0 in events:
            break
    assert 0x4EDCF0 in events
    if case in ("removed", "collapsed"):
        assert not writes and not regions and samples == [128]
        return samples
    assert read(slot + 0x6C, "h") == visit * 64 + 48 * visit * (visit - 1)
    assert read(slot + 0x70, "h") == 64 + visit * 96
    assert read(0x89C661, "I") & 128
    assert regions[-1] == ((ay >> 8) * 256 + (ax >> 8), 6)
    if case == "m20":
        assert samples == [[1, 2]] * 5 + [[0, 0]]
    elif case == "m18":
        assert samples == [[1, 42]] * 4 + [[0, 42]] * 4 + [[0, 26], [0, 10], [0, 0]], samples
    elif case == "east":
        assert len(samples) == 22
        assert samples[:5] == [[1, 135, 23, 73, 11]] * 5
        assert samples[5:8] == [[0, 127, 23, 73, 11], [0, 119, 7, 65, 11], [0, 111, 0, 57, 3]]
        assert samples[-2:] == [[0, 7, 0, 0, 0], [0, 0, 0, 0, 0]]
    else:
        assert samples == [128] * (5 if direction == 0 else 6) + [104, 80, 56, 32, 8, 0]
        assert read(grid + 16 * rock, "I") & 0x4000000 == 0
        assert read(grid + 16 * rock + 10, "B") == 0
        assert [flag for i, flag in writes if i == rock] == [int(case not in ("neighbor", "flooded"))] * 18
    assert (0x44F2F0 in events) == (case not in ("neighbor", "flooded"))
    if case in ("neighbor", "flooded"):
        assert (read(neighbor + 0x9C, "B"), read(neighbor + 0x9E, "h")) == (
            (64, 1872) if case == "flooded" else (0, 0)
        )
    return samples


cases = {name: run(name) for name in (
    "clear", "skipped", "non-dock", "duplicate", "exhausted", "removed", "collapsed",
    "completion", "neighbor", "flooded", "m20",
)}
cases["m18"] = run("m18", 3)
cases["east"] = run("east", 1)
cases["terrain"] = [run("terrain", direction) for direction in range(4)]
print(json.dumps({"executable": digest, "cases": cases}, sort_keys=True))
