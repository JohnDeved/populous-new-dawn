"""Check model-1 initialization and supplied flight animation visits for #214.

Run with the verified D3D executable beside levels/constant.dat and data/.
Supplies a zeroed allocation, the loaded frame counts and animation tables,
then a flight pose and processor stamps. No intercepted initializer calls.
"""
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu


exe = Path(sys.argv[1])
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x40000)
person, counts, stack, stop = 0x2001000, 0x2008000, 0x203D000, 0x203E000


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]


def call(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, timeout=1_000_000, count=100_000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop


# Same loaded data boundary as check-native-animation.py.
data = exe.parent / "data"
frames = list(struct.iter_unpack("<HBBBBH", (data / "vfra-0.ani").read_bytes()))
write(0x59DF44, "I", counts)
for index, (start, _) in enumerate(struct.iter_unpack("<HH", (data / "vstart-0.ani").read_bytes())):
    frame, seen = start, set()
    while frame and frame not in seen:
        seen.add(frame)
        frame = frames[frame][-1]
    assert frame in (0, start)
    write(counts + 6 * index + 1, "B", len(seen) & 255)
cpu.mem_write(0x5AA118, (data / "aniob0-0.dat").read_bytes())
assert read(counts + 6 * 248 + 1, "B") == 4

visited = set()


def observe(cpu, address, size, user):
    visited.add(address)


for address in (0x4D23ED, 0x4D2417, 0x4D5920, 0x4D2740, 0x4D26D1):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)

for seed in range(16):
    cpu.mem_write(person, bytes(256))
    write(person + 0x2A, "BBB", 1, 1, 0)
    write(person + 0x2F, "b", -1)
    write(person + 0x14, "I", (seed & 3) << 19)
    write(person + 0x18, "I", seed)
    visited.clear()
    call(0x4D23D0, person)
    assert len(visited) == 5, visited
    flags = read(person + 0x14, "I")
    assert flags & 0x40000
    assert read(person + 0x2C, "B") == 8

    # The flight object's selection and the stamp producer are separate.
    call(0x4EE700, person + 0x33, 13, 248)
    write(person + 0x37, "hB", 0, seed % 4)
    for gated in (True, False):
        write(person + 0x14, "I", flags if gated else flags & ~0x40000)
        expected = read(person + 0x39, "B")
        for visit in range(24):
            write(0x897981, "I", seed + visit)
            if visit % 2 == 0:
                write(person + 0x18, "I", seed + visit)
            call(0x4EE7B0, person)
            if not gated or visit % 2 == 0:
                expected = (expected + 1) % 4
            assert read(person + 0x39, "B") == expected, (seed, gated, visit)

print("PASS: 16 full wild person initializations and 768 supplied flight visits including clear-bit controls")
