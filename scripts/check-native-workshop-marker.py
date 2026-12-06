"""Non-recording isolated original workshop producer/constructor boundary probe. Supply D3DPopTB.exe with its matching objects directory."""
import contextlib
import io
import json
from pathlib import Path
import runpy

# Use the shipped fixture's verified PE, real descriptors and documented supplied leaves.
with contextlib.redirect_stdout(io.StringIO()):
    fixture = runpy.run_path(str(Path(__file__).with_name("check-native-boat-house.py")))
run, call, read, write = (fixture[key] for key in ("run", "call", "read", "write"))
cpu = fixture["cpu"]
cases = []
for residents in (0, 1, 2):
    for work in (0, 1, 100, 599):
        r = run("prelaunch", work, occupant_count=residents)
        calls = [e[1:4] for e in r["events"] if e[0] == "allocate"]
        assert calls == ([[6, 7, 2]] if residents == 2 and work else [])
        cases.append([residents, work, calls])

# Separate constructor probes. These supply an allocated header and its vehicle context,
# not a successful live allocator or a naturally built balloon. No original file is written.
constructed = []
for vehicle, expected_object in ((1, 143), (3, 144)):
    marker, ctx = 0x2015000, 0x2013000
    cpu.mem_write(marker, bytes(256))
    write(marker + 0x24, "H", 49)
    write(marker + 0x2a, "BBB", 6, 7, 0)
    write(marker + 0x2f, "B", 2)
    write(marker + 0xc, "I", 0x400)
    write(marker + 0x14, "I", 16)
    write(marker + 0x3d, "HHh", 0x4000, 0x6000, 0)
    write(0x892443, "I", ctx + 20)
    write(ctx, "I", vehicle)
    call(0x4fa530, marker)
    actual = [read(marker + off, fmt) for off, fmt in (
        (0x2c,"B"), (0x2f,"B"), (0x33,"H"), (0x3a,"B"), (0x14,"I"), (0x35,"H"))]
    assert actual[:5] == [6, 255, expected_object, 10, 0x04000010]
    assert actual[5] & 0x80 == 0
    constructed.append([vehicle, actual])
print(json.dumps({"prelaunch": cases, "constructors": constructed}))
