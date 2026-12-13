"""Check Tutorial Lightning and Blast approaches from the original action 0x6d branch.

Usage: python -B scripts/check-native-tutorial-lightning.py /path/to/d3dpoptb.exe
Supply the mouse target, option, key state and person visits. Feed the local
slot directly to the command processor. No ring, walking or projectile is
simulated here. The store and browser exercise movement and projectile behavior.
"""
import hashlib
from pathlib import Path
import struct
import sys

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
balance = (exe.parent / "levels" / "constant.dat").read_bytes()
assert hashlib.sha256(balance).hexdigest() == "e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24"
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x20000)
person, stack, stop = 0x2000000, 0x201D000, 0x201E000
slot, blue = 0x897997, 0x89D1C8


def put(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def get(address, fmt="I"):
    size = struct.calcsize("<" + fmt)
    return struct.unpack("<" + fmt, cpu.mem_read(address, size))[0]


def run(address, end):
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, end, timeout=1000000, count=250000)
    assert cpu.reg_read(UC_X86_REG_EIP) == end


def call(address, *args):
    put(stack, "I" * (len(args) + 1), stop, *args)
    run(address, stop)
    return cpu.reg_read(UC_X86_REG_EAX)


def intercept(c, address, _size, _user):
    sp = c.reg_read(UC_X86_REG_ESP)
    hits.add(address)
    if address == 0x4ED8A0:
        # 004dfa25–004dfa4d clears the entire allocation record, including
        # any previous person identity. An approach retains only the point.
        assert get(0x892443) == person + 0x1014
        assert bytes(cpu.mem_read(person + 0x1000, 20)) == bytes(20)
        kind, model, owner, point = struct.unpack("<4I", c.mem_read(sp + 4, 16))
        created.append((kind, model, owner & 255, get(point, "H"), get(point + 2, "H")))
    c.reg_write(UC_X86_REG_EAX, 0)
    c.reg_write(UC_X86_REG_EIP, get(sp))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


# Stop at order startup, terrain height at allocation, the animation setter,
# motion release and allocation. Keep the actual stock and range queries.
hits = set()
for leaf in (0x432260, 0x44E940, 0x4D4040, 0x4EA460, 0x4ED8A0):
    cpu.hook_add(UC_HOOK_CODE, intercept, begin=leaf, end=leaf)


def approach(model, preference, alt, stock):
    global created
    auto = preference ^ alt
    counter_byte = 0x96071E + model
    if model == 3:
        origin, aim, near, cell = (13056, 56000), (3883, 61191), (17 * 256, 239 * 256), (3840, 61184)
    else:
        origin, aim, near, cell = (11518, 65280), (8491, 1799), (35 * 256, 7 * 256), (8448, 1792)
    created = []
    cpu.mem_write(person, bytes(512))
    cpu.mem_write(blue, bytes(0xC65))
    cpu.mem_write(0x96070A, bytes(56))
    put(0x89D17C, "I", 0)
    put(0x892443, "I", person + 0x1000)
    cpu.mem_write(person + 0x1000, bytes([0xaa]) * 20)
    put(blue + 0x89D, "I", person)
    put(blue + 0xC1F, "B", 2)
    put(person + 0x2A, "7B", 1, 7, 19, 0, 0, 0, 18)
    put(person + 0x3D, "HHh", *origin, 256)
    put(counter_byte, "B", stock)
    put(0x89C6C1, "H", 0)
    put(0x89C6F0, "B", 0)
    put(0x89C662, "B", 0)
    put(0x89CE81, "B", model)
    put(0x98E909, "B", 8 * alt)
    put(0x87CAE2, "HH", *aim)
    put(0x89C6E7, "B", 13)
    for mask in (0, 1):
        put(0x87CABC, "B", mask)
        assert call(0x4FF090) == mask
    put(person + 0x828, "I", preference)
    call(0x4C4F20, person + 0x800)
    assert bool(call(0x499A70)) == bool(preference)
    cpu.mem_write(slot, bytes(15))
    run(0x4AC45B, 0x4AC4CF)  # Stop after 00479cf0, before the marker and sound.
    target = (aim[1] << 16) | aim[0]
    assert get(slot + 12, "B") == 0x6E
    assert get(slot + 4) == model + 128 * auto and get(slot + 8) == target
    call(0x43E8E0, blue, slot)
    assert get(person + 0x2C, "B") == 38 and get(person + 0x4F) == target
    assert get(person + 0xA8, "B") == model + 128 * auto

    # Range becomes positive at counter 1. The next sample is counter 4,
    # followed by allocation or stopping on the next visit.
    paid = stock - 1 - (16 if stock >= 16 else 0) if stock else 0
    for counter in range(6 if auto else 5):
        put(person + 0x2E, "B", counter)
        if counter == 1:
            put(person + 0x3D, "HH", *near)
        call(0x4DF670, person)
        assert get(person + 0x53) == target
        assert get(person + 0x2D, "B") == (0 if counter < 4 else 1 + auto)
        assert get(counter_byte, "B") == (paid if counter == 5 else stock)
        assert created == ([(11, model, 0, *cell)] if stock and counter == 5 else [])
    if auto and stock:
        return
    for counter in range(6, 14) if auto else [5]:
        put(person + 0x2E, "B", counter)
        call(0x4DF670, person)
    assert get(person + 0x2C, "B") == 10 and get(person + 0x5F, "H") == 0
    assert get(person + 0x53) == get(person + 0x3D)
    assert get(counter_byte, "B") == stock and not created


for spell in (3, 2):
    for settings in ((0, 0, 1), (0, 1, 1), (1, 0, 1), (1, 1, 1), (1, 0, 0)):
        approach(spell, *settings)
for initial in (0x14, 4, 0x13, 0x21, 0x11):
    approach(2, 1, 0, initial)
approach(2, 1, 1, 0x14)
assert hits == {0x432260, 0x44E940, 0x4D4040, 0x4EA460, 0x4ED8A0}
print("PASS: Autocast, Alt, approach, range sampling, Lightning and Blast allocation requests, stock and stop")
