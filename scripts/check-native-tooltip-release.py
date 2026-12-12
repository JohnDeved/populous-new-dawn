"""Exercise right release from original input lookup through tooltip reset.

Usage: python -B scripts/check-native-tooltip-release.py EXE
Supplies a tree, mode, flags and empty keyboard character table. Intercepts
node allocation, 004fca00 UI feedback, formatting and first-display feedback.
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
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_EAX, UC_X86_REG_ECX
from decomp import native_cpu


cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
tree, stack, stop = 0x2000000, 0x202d000, 0x202f000
cpu.mem_map(tree, 0x30000)
route = (0x4ace71, 0x4b9150, 0x4ba5d0, 0x47a550, 0x4b9150, 0x4ba5d0, 0x44b100)
events, strings = [], []


def read(addr, fmt="I"):
    fmt = "<" + fmt
    return struct.unpack(fmt, cpu.mem_read(addr, struct.calcsize(fmt)))[0]


def write(addr, fmt, *values):
    cpu.mem_write(addr, struct.pack("<" + fmt, *values))


def call(addr, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ECX, owner)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(addr, stop, count=200000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return cpu.reg_read(UC_X86_REG_EAX)


def observe(machine, addr, size, data):
    if addr != 0x4fca00:
        events.append(addr)
    if addr in route:
        return
    sp = machine.reg_read(UC_X86_REG_ESP)
    if addr == 0x55b5c0:
        strings.append(read(sp + 12))
        write(0x68b6a1, "HH", 65, 0)
    machine.reg_write(UC_X86_REG_EAX, 1)
    machine.reg_write(UC_X86_REG_EIP, read(sp))
    machine.reg_write(UC_X86_REG_ESP, sp + 4)


def reset_fields():
    return dict(category=read(0x68c6a1), key=read(0x68c6a5, "H"),
                dwell=read(0x68c6af), text=read(0x68b6a1, "H"),
                flags=read(0x68c6c0, "B"), target=read(0x68c6bb, "H"),
                remaining=read(0x68c6bd, "H"), fixed=read(0x68c6bf, "B"))


def retained():
    return dict(draw=read(0x68b69d), owner=read(0x98db48, "H"),
                hold=read(0x68c6b3), scroll=read(0x68c6b7), rate=read(0x5ca850))


def hover():
    samples = []
    for i in range(14):
        write(0x68b69d, "I", 0)  # supplied visit prelude
        call(0x44d0c0, tree)
        f = reset_fields()
        assert (f["category"], f["key"], f["dwell"]) == (4, 36, i)
        assert read(0x68b69d) == int(i == 13)
        samples.append([i, read(0x68b69d)])
    assert events == [0x55b5c0, 0x508fe0]
    events.clear()
    return samples


for address in (*set(route), 0x4fca00, 0x55b5c0, 0x508fe0):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)
for index in range(1000):
    write(0x972ba8 + 4 * index, "I", index)
write(tree + 0x24, "H", 36)
write(tree + 0x2a, "BB", 5, 1)
write(tree + 0x2f, "B", 255)
write(0x684218, "I", 1)
write(0x5ca850, "I", 12)
write(0x5cae90, "I", 0)


# Construct the actual default binding list. Only operator new is supplied here.
owner, translation, heap = 0x2001000, 0x2002000, 0x2003000
allocations = []


def allocate(machine, addr, size, data):
    sp = machine.reg_read(UC_X86_REG_ESP)
    assert read(sp + 4) == 15
    pointer = heap + len(allocations) * 16
    assert pointer < heap + 4096
    allocations.append(pointer)
    machine.reg_write(UC_X86_REG_EAX, pointer)
    machine.reg_write(UC_X86_REG_EIP, read(sp))
    machine.reg_write(UC_X86_REG_ESP, sp + 4)


write(0x5f0550, "I", translation)
hook = cpu.hook_add(UC_HOOK_CODE, allocate, begin=0x55aca0, end=0x55aca0)
assert call(0x489300, 0x5d5de8) == owner
cpu.hook_del(hook)
assert len(allocations) == 188


def release(mode, latch=0x40, modifiers=0):
    write(0x89c6e7, "B", mode)
    write(0x98e908, "H", latch)
    write(0x89c661, "I", 0)
    write(0x894cf5, "I", 0)
    write(0x894cff, "I", 0)
    write(0x89d17c, "B", 0)
    write(0x87cabc, "B", 1 if mode == 13 else 0)
    return call(0x489470, 0xf1, modifiers, 4)

assert release(0, latch=0) == 0
assert all(release(7, modifiers=m) == 0x7c for m in range(8))
initial = hover()
# Also exercise the forced fields that are zero during ordinary tree hover.
write(0x68c6c0, "B", 77)
write(0x68c6bb, "HHB", 45, 30, 1)
write(0x68c6b3, "II", 7, 8)
before, keep = reset_fields(), retained()
assert all(before.values()) and all(keep.values())
call(0x4aab80, 0)
assert not events and reset_fields() == before and retained() == keep
for mode, action, expected in ((0, 0x73, []), (13, 0x6c, [0x47a550])):
    mapped = release(mode)
    assert mapped == action
    call(0x4aab80, mapped)
    assert events == expected and reset_fields() == before and retained() == keep
    events.clear()

mapped = release(7)
assert mapped == 0x7c
call(0x4aab80, mapped)
assert read(0x89c6e7, "B") == 0
assert tuple(events) == route
events.clear()
after = reset_fields()
assert not any(after.values()) and retained() == keep
repeat = hover()
assert repeat == initial and strings == [835, 835]
print(json.dumps(dict(identity=identity["sha256"], route=list(map(hex, route)),
                      mapped=mapped, before=before, after=after, retained=keep,
                      strings=strings, reacquisition=repeat)))
