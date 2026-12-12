"""Run bookmark actions, queue, recall and camera movement on ground and globe.

Usage: python -B scripts/check-native-overview-bookmark.py d3dpoptb.exe
Supply a settled camera state, original action IDs and a stock Mission 1 camera.
Only sound submission is intercepted. No native OS input or campaign replay.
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
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import native_cpu

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu.mem_map(0x2000000, 0x20000)
stack, stop, chunk, globe = 0x201d000, 0x201e000, 0x89798d, 0x5fe2f0
sounds = []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def sound(c, address, size, user):
    sp = c.reg_read(UC_X86_REG_ESP)
    sounds.append(tuple(read(sp + i, "I") for i in (4, 8, 12)))
    c.reg_write(UC_X86_REG_EAX, 0)
    c.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


cpu.hook_add(UC_HOOK_CODE, sound, begin=0x48a050, end=0x48a050)


def call(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


def state():
    return [read(0x89d1ec, "H"), read(0x89d1ee, "H"), read(0x89d1fa, "h"),
            read(0x89c6c1, "h"), read(0x89bc17, "B"), read(globe + 24, "i"),
            read(globe + 28, "i"), read(0x5fe434, "i"), read(0x5fe420, "i")]


for mode, pause in ((0, 0), (2, 0), (2, 4)):
    write(0x89c661, 'I', pause)
    sounds.clear()
    write(0x89c6f0, "b", 0)
    write(0x89db09, "B", 0)
    write(0x89c6c1, "h", 0)
    write(0x89d1ec, "HH", 5371, 55602)
    write(0x89d1fa, "h", 1442)
    cpu.mem_write(chunk, bytes(10))
    call(0x4aab80, 0x1e, 0, 0)
    assert read(0x89db09, "B") == 4 and sounds == [(0, 221, 1)]
    write(0x89d1ec, "HH", 8571, 56562)
    write(0x89d1fa, "h", 0)
    write(0x89c6c1, "h", mode)
    write(globe + 24, "ii", 8571, 56562)
    cpu.mem_write(0x89bbff, bytes(31))
    before = state()
    call(0x4aab80, 0x23, 0, 0)
    assert read(chunk, "B") == 0 and state() == before
    call(0x4aab80, 0x22, 0, 0)
    assert tuple(struct.unpack("<BxII", cpu.mem_read(chunk, 10))) == (0x16, 55316, 1442)
    call(0x43de90, chunk)
    assert sounds == [(0, 221, 1), (0, 222, 0)]
    assert state() == [8571, 56562, 0, mode, 1, 8571, 56562, 0, 0]
    for step in range(1, 41):
        # Settled view, zoom and heading controllers precede movement in 004a4960.
        for address in (0x418950, 0x417510, 0x417b70, 0x418270, 0x417c40):
            call(address)
        if not read(0x89bc17, "B"):
            break
    assert step == (1 if mode == 2 else 24), step
    assert state() == [5376, 55552, 1442, mode, 0, 5376, -9984, 0, 0], state()
    assert read(0x89ce36, "B") == 0
    assert read(0x89c661, "I") & 4 == pause
    print(json.dumps(dict(mode=mode, pause=pause, steps=step, state=state(), sounds=sounds)))
