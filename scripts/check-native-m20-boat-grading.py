"""Mission 20 dock controls for 004b8470 and 00497030. No campaign emulation.

Run from the root with the documented native environment and d3dpoptb.exe.
The plan, assigned crew and phase entry are supplied. Measure the scheduler's
allocation request, a fresh worker scan and the successful height copy with
a supplied building. This does not measure the duration of a work cycle.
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
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, load_native_shapes, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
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
level = (exe.parent / "levels/levl2020.dat").read_bytes()
assert struct.unpack_from("<h", level, 2301 * 2)[0] == 2
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x50000)
load_native_shapes(cpu, exe, 0x2000000, 0x2004000)
plan, first, scratch, stack, stop = 0x2008000, 0x2010000, 0x2025000, 0x204D000, 0x204E000
grid = 0x8A03E4
shape = 43  # object 83, orientation 0, anchor (62976, 7680), offset (4, 4)
origin = (246 - 4) | ((30 - 4) << 8)
workers = [first + i * 256 for i in range(6)]
events = []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def call(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return cpu.reg_read(UC_X86_REG_EAX) & 255


allocated = 0x2035000
accept = False


def supplied(c, address, _size, _user):
    sp = c.reg_read(UC_X86_REG_ESP)
    events.append(hex(address))
    if address == 0x4ED8A0:
        assert read(sp + 4, "B") == 2 and read(sp + 8, "B") == 13
        c.reg_write(UC_X86_REG_EAX, allocated if accept else 0)
    else:
        assert accept and read(sp + 4, "I") in (plan, allocated)
        if read(sp + 4, "I") == allocated:
            assert read(allocated + 0x41, "h") == 0
            events.append("initialized at zero")
    c.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


# Animation counts for original movement recovery after choosing a vertex.
frames = list(struct.iter_unpack("<HBBBBH", (exe.parent / "data/vfra-0.ani").read_bytes()))
starts = struct.iter_unpack("<HH", (exe.parent / "data/vstart-0.ani").read_bytes())
counts = 0x2020000
write(0x59DF44, "I", counts)
for i, (start, _) in enumerate(starts):
    frame, seen = start, set()
    while frame and frame not in seen:
        seen.add(frame)
        frame = frames[frame][-1]
    assert frame in (0, start)
    write(counts + i * 6 + 1, "B", len(seen) & 255)
write(0x89C6F0, "B", 0)
write(0x89D17C, "I", 0)
write(0x89D178 + 0xCD8F8, "I", 0)
for i in range(4):
    write(0x89D1C8 + i * 0xC65 + 0x93D, "I", 0)
    write(0x89D1C8 + i * 0xC65 + 0xC1F, "B", 0)


cpu.hook_add(UC_HOOK_CODE, supplied, begin=0x4ED8A0, end=0x4ED8A0)
call(0x4B9E20, shape, origin, scratch, scratch + 0x800)
vertices = [((read(scratch + 8*i, "I") - grid) // 16, read(scratch + 8*i + 6, "B"))
            for i in range(read(scratch + 0x800, "I"))]
assert (2301, 134) in vertices and (2170, 11) in vertices, vertices
assert len(vertices) == 14
edge = vertices.index((2301, 134))


def setup(h, leaving=False, wild=False):
    events.clear()
    cpu.mem_write(grid, bytes(16384 * 16))
    cpu.mem_write(plan, bytes(256))
    write(0x89D178, "I", 123)
    write(0x890390, "I", 0)
    write(0x890390 + 42 * 4, "I", plan)
    write(0x892443, "I", scratch + 0x1000)
    write(plan + 0x24, "H", 42)
    write(plan + 0x2A, "BBBBBB", 9, 1, 1, 0, 16, 0)
    write(plan + 0x41, "h", 1)
    write(plan + 0x68, "H", origin)
    write(plan + 0x96, "h", 100)
    write(plan + 0x9A, "BBBBBB", 6, shape, 1, 0, 13, 0)
    # Post-grading heights in the live trace. Vary only the eastern shore point.
    for index, mask in vertices:
        height = h if index == 2301 else 0 if mask & 128 else 2 if index in (2042, 2170) else 1
        write(grid + index * 16 + 4, "h", height)
    for i, p in enumerate(workers, start=1):
        cpu.mem_write(p, bytes(256))
        write(0x890390 + i * 4, "I", p)
        write(plan + 0x6A + (i - 1) * 2, "H", i)
        write(p + 0x24, "H", i)
        write(p + 0x2A, "BBBB", 1, 2, 10, 9 if leaving else 2)
        write(p + 0x6E, "h", 400)
        write(p + 0x89, "H", 42)
        write(p + 0xA8, "B", 6 if leaving else 4)
    if wild:
        # The authored Wildman at (-17, -41) occupies cell (123, 16).
        other = first + 6 * 256
        cpu.mem_write(other, bytes(256))
        write(0x890390 + 242 * 4, "I", other)
        write(other + 0x24, "H", 242)
        write(other + 0x2A, "BB", 1, 1)
        write(other + 0x2F, "B", 255)
        write(other + 0x6E, "h", 400)
        write(grid + 2171 * 16 + 6, "H", 242)
    call(0x4B8470, plan)
    return [read(p + 0x2D, "B") for p in workers]


def compare(h):
    tasks = setup(h)
    assert tasks == ([8] * 6 if h > 1 else [2] * 6), tasks
    results = []
    for p, task in zip(workers, tasks):
        if task != 8:
            continue
        # Supply phase-7 entry after the initial wait. No path is followed.
        write(p + 0xC, "I", 0)
        write(p + 0x76, "H", 16)
        write(p + 0xA8, "B", 7)
        write(p + 0x5F, "h", 32)
        try:
            result = call(0x497030, p)
        except Exception as error:
            raise RuntimeError((h, hex(cpu.reg_read(UC_X86_REG_EIP)), events)) from error
        chosen = read(p + 0xAA, "B") if result != 2 else None
        assert result == (2 if h == 2 else 0), (h, result)
        if chosen is not None:
            assert chosen == edge
        results.append([result, chosen])
    leave_tasks = setup(h, True)
    allocation = "0x4ed8a0" in events
    assert allocation == (h <= 1)
    with_wild = setup(h, wild=True)
    assert with_wild == ([8] * 6 if h > 1 else [5, 2, 2, 2, 2, 2]), with_wild
    setup(h, True, wild=True)
    assert "0x4ed8a0" not in events
    return dict(height=h, tasks=tasks, scans=results, leaveTasks=leave_tasks,
                allocation=allocation, wildTasks=with_wild)


original = [compare(h) for h in (0, 1, 2, 3)]
# Follow the successful allocation arm separately. Supply a building at zero
# height and intercept both class initializers. The scheduler copies the plan
# height only after the building's initialization call.
accept = True
cpu.hook_add(UC_HOOK_CODE, supplied, begin=0x4ED640, end=0x4ED640)
write(allocated + 0x24, "H", 43)
write(allocated + 0x2A, "BB", 2, 13)
write(allocated + 0x41, "h", 0)
setup(1, True)
assert events == ["0x4ed8a0", "0x4ed640", "0x4ed640", "initialized at zero"]
assert read(plan + 0x92, "H") == 43
assert read(allocated + 0x41, "h") == read(plan + 0x41, "h") == 1

print(json.dumps(dict(executable=identity, inputs=inputs, vertices=vertices,
                      cases=original, buildingHeightAfterInit=read(allocated + 0x41, "h"),
                      supplied=["six workers, no scenery, empty footprint or Wildman 242, 100 work, height 1",
                                "phase 7 scan or phase 6 departure", "allocation refused in the matrix",
                                "success control supplies slot 43 at height zero and intercepts both initializers"])))
