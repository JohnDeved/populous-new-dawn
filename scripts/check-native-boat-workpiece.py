"""Boat House workpiece from the original allocator through the staged polygon queue.

Run with the verified D3D executable in the native environment. The Mission 15
pose, flat footprint cell, worker records, deposits and visit order are supplied.
Reuse the building gauge fixture's bank-2 data, projection and normal boundaries.
No allocation, update or launch call is replaced. No raster or travel claim.
"""
import contextlib
import hashlib
import io
import json
from pathlib import Path
import runpy
import struct

with contextlib.redirect_stdout(io.StringIO()):
    fixture = runpy.run_path(str(Path(__file__).with_name("check-native-building-gauge.py")))

from unicorn import UC_HOOK_CODE
from decomp import configure_native_constants, load_native_shapes

cpu, read, write, call, exe, polygons = (
    fixture[k] for k in ("cpu", "read", "write", "call", "exe", "polygons")
)
digest = fixture["identity"]["sha256"]
assert digest == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
inputs = {
    **fixture["asset_hashes"],
    "objects/shapes.dat": "ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849",
    "levels/constant.dat": "e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24",
    "data/vfra-0.ani": "c91720da3c636fb74cb749c5f8747ae884c1d76dbeed4b845f5a199ef1a55258",
    "data/vstart-0.ani": "64a8975f234aa67eafc4d4d9edd7cc4aeba9f5743d028d8203e0c67ca199a1aa",
    "data/aniob0-0.dat": "28401a8c1036bbb6cfad18809303b9df87c38f1a958d8a65993942816bce0888",
}
for path, expected in inputs.items():
    assert hashlib.sha256((exe.parent / path).read_bytes()).hexdigest() == expected, path

configure_native_constants(cpu, exe)
load_native_shapes(cpu, exe, 0x2700000, 0x2710000)
write(0x895EC1, "I", fixture["objects"])  # retain relocated point and face pointers
# The launch boards a real passenger and reads the loaded animation frame counts.
frames = list(struct.iter_unpack("<HBBBBH", (exe.parent / "data/vfra-0.ani").read_bytes()))
counts = 0x2730000
write(0x59DF44, "I", counts)
for i, (start, _) in enumerate(struct.iter_unpack("<HH", (exe.parent / "data/vstart-0.ani").read_bytes())):
    at, seen = start, set()
    while at and at not in seen:
        seen.add(at)
        at = frames[at][-1]
    assert at in (0, start)
    write(counts + i * 6 + 1, "B", len(seen) & 255)
cpu.mem_write(0x5AA118, (exe.parent / "data/aniob0-0.dat").read_bytes())

visits = []


def observe(_, address, size, data):
    visits.append(address)


for address in (0x4ED8A0, 0x4FA530, 0x4FC200, 0x4FC090, 0x471C40, 0x4EF180, 0x4657D0):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)
for address in (0x4ED820, 0x4ED880, 0x4EE300):
    call(address)

house = 0x2600000
write(0x892443, "I", 0x2603000)
write(0x89D1C8 + 0xC1F, "B", 2)
write(0x890390 + 4 * 120, "I", house)
write(house + 0x24, "HH", 120, 1536)
write(house + 0x2A, "BBB", 2, 13, 2)
write(house + 0x33, "H", 83)
write(house + 0x7A, "HH", 53248, 5632)
write(house + 0x9C, "H", 8)
for worker, person in ((0x2601000, 71), (0x2601100, 76)):
    write(0x890390 + 4 * person, "I", worker)
    write(worker + 0x24, "H", person)
    write(worker + 0x2A, "BBBB", 1, 2, 10, 11)
    write(worker + 0x89, "H", 120)
tile = 0x8A03E4 + ((5888 >> 9) * 128 + (52992 >> 9)) * 16
write(tile, "I", 512)
write(tile + 8, "H", 120)


def produce(residents, stock):
    write(house + 0x86, "HH", 71 if residents else 0, 76 if residents == 2 else 0)
    write(house + 0xA6, "B", residents)
    write(house + 0xA4, "h", stock)
    visits.clear()
    call(0x406600, house)
    return read(house + 0x84, "H")


def triangles():
    cpu.mem_write(0x75D50C, bytes(0xE01 * 4))
    write(0x75D508, "I", polygons)
    write(0x74A2F0, "B", 0)
    write(0x74A33C, "B", 0)
    write(marker + 0x35, "H", read(marker + 0x35, "H") & ~1)
    visits.clear()
    call(0x46EC80, tile)
    assert visits == [0x471C40]
    seen = set()
    for bucket in range(0xE01):
        pointer = read(0x75D50C + bucket * 4, "I")
        while pointer:
            assert polygons <= pointer < polygons + 0x10000 and pointer not in seen
            seen.add(pointer)
            assert read(pointer, "B") == 6
            pointer = read(pointer + 2, "I")
    return len(seen)


assert produce(1, 100) == 0 and not visits
assert produce(2, 0) == 0 and not visits
for worker in (0x2601000, 0x2601100):
    write(worker + 0xA9, "B", 1)
assert produce(2, 100) == 0 and not visits  # both away fetching timber
for worker in (0x2601000, 0x2601100):
    write(worker + 0xA9, "B", 0)
write(0x96EAC7, "B", 3)  # supplied direct-record contribution, excludes nested allocations
marker_id = produce(2, 100)
assert marker_id and read(tile + 6, "H") == marker_id
assert visits == [0x4ED8A0, 0x4FA530, 0x4FC200]
marker = read(0x890390 + marker_id * 4, "I")
assert [read(marker + i, "B") for i in (0x2A, 0x2B, 0x2C, 0x2F, 0x3A)] == [6, 7, 6, 255, 10]
assert [read(marker + i, "H") for i in (0x26, 0x33, 0x3D, 0x3F, 0x41)] == [0, 143, 52992, 5888, 70]
assert read(marker + 0x2E, "B") == 3 and read(0x96EAC7, "B") == 4
assert read(marker + 0x78, "B") == 0
for residents in (1, 0, 2):
    assert produce(residents, 100) == marker_id and not visits

stages = []
for stock in range(401):
    write(house + 0xA4, "h", stock)
    previous = read(marker + 0x78, "B")
    for counter in range(1, 9):
        write(marker + 0x2E, "B", counter)
        visits.clear()
        call(0x4FA8F0, marker)
        assert visits == [0x4FC090]
        stage = read(marker + 0x78, "B")
        assert stage == (previous if counter < 8 else min(3, stock // 100))
    if stock in (0, 100, 200, 300):
        stages.append(triangles())
assert stages == [24, 34, 50, 56]
assert produce(2, 400) == 0
assert visits == [0x4ED8A0, 0x4EF180, 0x4657D0]
assert read(marker + 0x2A, "B") == 0 and read(marker + 0xC, "I") & 1
assert read(house + 0xA4, "h") == 0 and read(house + 0xA6, "B") == 1
assert read(house + 0x86, "H") == 0 and read(house + 0x88, "H") == 76

# Without a footprint the workpiece is retired on its next eighth visit.
write(tile, "I", 0)
missing = produce(2, 100)
assert missing
orphan = read(0x890390 + missing * 4, "I")
for counter in (7, 8):
    write(orphan + 0x2E, "B", counter)
    call(0x4FA8F0, orphan)
    assert read(orphan + 0x2A, "B") == (6 if counter == 7 else 0)
print(json.dumps(dict(executable=digest, inputs=inputs, stages=stages, visits=401 * 8,
                      supplied=["worker and building records", "flat footprint", "stock and visit order",
                                "0046de00 projection", "0040cd00 normal"])))
