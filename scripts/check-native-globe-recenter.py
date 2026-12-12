"""Run the original globe release, pick, scheduling and draw-loop camera updates.

Usage: python -B scripts/check-native-globe-recenter.py path/to/d3dpoptb.exe [trace.json]
The viewport and center are from a stock Mission 1 browser run. The native
input transport and drawing boundaries are supplied, not a campaign launch.
"""
import ctypes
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
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_ECX, UC_X86_REG_FPCW
from decomp import native_cpu

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu.mem_map(0x2000000, 0x20000)
stack, stop, ctx = 0x201d000, 0x201e000, 0x5fe2f0
modes = []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt="i"):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def leaf(c, address, size, user):
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x47a930:
        modes.append(read(sp + 4))
    c.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    c.reg_write(UC_X86_REG_ESP, sp + (8 if address == 0x42d7e0 else 4))


# Skip overlay rendering and record the draw-mode notification.
for address in (0x41d730, 0x41e5b0, 0x42d7e0, 0x47a930):
    cpu.hook_add(UC_HOOK_CODE, leaf, begin=address, end=address)


def call(address, *args, end=stop):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.reg_write(UC_X86_REG_ECX, ctx)
    cpu.reg_write(UC_X86_REG_FPCW, 0x27f)
    cpu.emu_start(address, end, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == end


def trial(x=731, y=290, *, center=(7771, 56242), key=0xf1, held=0, mode=2, pending=0, flags=0):
    modes.clear()
    width, height = 1240, 1000
    cpu.mem_write(ctx, bytes(0x150))
    call(0x41ce00)
    write(ctx + 8, "4i", width, height, width // 2, height // 2)
    write(ctx + 0x18, "2i", *center)
    call(0x42d180, width // 2, height // 2, height * 4 // 10, 20480)
    call(0x42d140, 0, 0x41d1e0)
    write(0x89c6cf, "HH", width, height)
    write(0x89c6c1, "H", mode)
    write(0x89c6f0, "B", 0)
    write(0x74a350, "I", 0x89d1c8)
    write(0x984580, "2i", x, y)
    write(0x87ca1c, "I", 0)
    write(0x89c661, "I", flags)
    write(0x89bbfb, "H", pending)
    write(0x5ca850, "i", 24)
    write(0x895da8, "I", 0)
    cpu.mem_write(0x984560, bytes(24))
    call(0x41ecc0)
    # Use the original event decoder up to its menu early return. Supply
    # normal gameplay context again before dispatching the cached pick.
    write(0x89bb81, "B", 3)
    call(0x4aa1c0, key, held, x, y)
    write(0x89bb81, "B", 0)
    call(0x41ce30)
    pick = list(cpu.mem_read(0x87cab8, 2)) if read(0x87ca1c, "B") & 4 else None

    def snapshot():
        return [read(ctx + 24), read(ctx + 28), read(0x5fe434), read(0x5fe400)]

    rows = [snapshot()]
    for _ in range(40):
        if not read(0x5fe434) and not read(0x5fe420):
            break
        # Run the movement and morph section of draw_globe. Exclude its
        # stack probe, viewport setup and subsequent rendering.
        call(0x41cef1, end=0x41d05b)
        rows.append(snapshot())
    return pick, rows, modes.copy()


blends = [0] * 10 + [28, 56, 85, 113, 142, 170, 199, 227, 256]
for center, point, expected, dx, dy in (
    ((7771, 56242), (731, 290), [42, 242], 170, 341),
    ((65500, 65530), (731, 290), [12, 23], 199, 355),
    ((200, 90), (509, 710), [244, 233], -170, -327),
    ((256, 768), (620, 500), [1, 3], 14, 14),
):
    pick, rows, events = trial(*point, center=center)
    assert pick == expected and events == [0]
    assert rows == [[center[0] + i*dx, center[1] + i*dy, 18-i, blend]
                    for i, blend in enumerate(blends)], rows
    print(json.dumps(dict(point=point, pick=pick, rows=rows, modes=events)))

for control in (dict(x=111, y=160), dict(mode=0), dict(flags=2), dict(pending=1),
                dict(held=1), dict(key=0xf2)):
    pick, rows, events = trial(**control)
    assert pick == (None if "x" in control else [42, 242])
    assert rows == [[7771, 56242, 0, 0]] and events == [], control
print("PASS", identity["sha256"], "four camera paths and six negative controls")

# Optional exact replay of the captured center. The opening flyby can be
# skipped on different ticks; no tolerance is applied to any camera sample.
if len(sys.argv) == 3:
    trace = json.loads(Path(sys.argv[2]).read_text())
    release = trace["inputs"][2]
    before = trace["rows"][release["at"] - 1]["center"]
    center = (before["x"], before["y"])
    pick, path, events = trial(*release["pointer"], center=center)
    assert events == [0] and pick == [(release["hit"][k] >> 8) & 255 for k in ("x", "y")]
    samples = trace["rows"][release["at"]:]
    tick = 0
    for sample in samples:
        while tick < 18 and path[tick][0] != sample["camera"]["x"]:
            tick += 1
        x, y, _, blend = path[tick]
        assert sample["camera"] == sample["center"] == {"x": x, "y": y}, sample
        assert sample["blend"] == blend and sample["mode"] == (2 if tick < 18 else 0)
    assert tick == 18 and not samples[-1]["active"] and not samples[-1]["stage"]
    print("MATCH", center, pick, path[-1], len(samples), "rendered samples")
