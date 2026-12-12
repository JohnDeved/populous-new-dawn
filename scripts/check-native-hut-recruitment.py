"""Compare ordinary Hut recruitment gates, search area and first success.
Usage: python -B scripts/check-native-hut-recruitment.py path/to/d3dpoptb.exe
"""
import hashlib
from pathlib import Path
import json
import struct
import subprocess
import sys
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_EAX, UC_X86_REG_EBX, UC_X86_REG_EBP, UC_X86_REG_EDI
from decomp import native_cpu

if len(sys.argv) != 2 or not __debug__:
    raise SystemExit(__doc__)
cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu.mem_map(0x2000000, 0x10000)
hut, stack, stop = 0x2000000, 0x200d000, 0x200e000


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


# Stop at the first admitted instruction, before geometry, search or orders.
gate = cpu.hook_add(UC_HOOK_CODE, lambda machine, *_: machine.emu_stop(), begin=0x405658, end=0x405658)


def eligible(model, counter, turn, flags, flags3, inside, pending):
    write(0x89d17c, "I", flags)
    write(0x89d188, "I", turn)
    write(hut + 0x14, "I", flags3)
    write(hut + 0x2a, "5B", 2, model, 2, 0, counter)
    write(hut + 0xa6, "B", inside)
    write(hut + 0xad, "B", pending)
    write(stack, "II", stop, hut)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x4055f0, stop, count=1500)
    ip = cpu.reg_read(UC_X86_REG_EIP)
    assert ip in (stop, 0x405658), hex(ip)
    return ip == 0x405658


outcomes = []
for model in range(1, 4):
    capacity = cpu.mem_read(0x5a7248 + model*76, 1)[0]
    assert capacity == model + 2
    for counter in range(256):
        for turn, flags, flags3 in ((144, 64, 0), (145, 64, 0), (144, 72, 0), (145, 64, 64)):
            for pending in (0, 1, 255):
                expected = not (flags & 8 or flags3 & 64 or counter & 15 or pending == 1)
                assert eligible(model, counter, turn, flags, flags3, capacity-1, pending) == expected
                outcomes.append(int(expected))
gate_compare = """
import {hutRecruitmentDue} from './app/hut-birth.ts'
const outcomes=[]
for(let capacity=3; capacity<=5; capacity++)
  for(let counter=0; counter<256; counter++)
    for(const [gameFlags,flags3] of [[64,0],[64,0],[72,0],[64,64]])
      for(const entering of [0,1,255])
        outcomes.push(+hutRecruitmentDue({counter,flags3,inside:capacity-1,entering},gameFlags,capacity))
console.log(JSON.stringify(outcomes))
"""
root = Path(__file__).resolve().parents[1]
node = ["node", "--experimental-strip-types", "--input-type=module", "-e"]
assert json.loads(subprocess.check_output(node + [gate_compare], cwd=root)) == outcomes
print(f"PASS: {len(outcomes)} original/port gate comparisons across three models, all counters, both vetoes and capacity")

# Enter at the nine-cell scan with two ordinary idle Braves on the first cell.
# Supply eligibility and order outcomes, then let the original loops decide
# whether a second order is attempted. Geometry and route execution are excluded.
attempts = []


def outcome(machine, address, size, data):
    sp = machine.reg_read(UC_X86_REG_ESP)
    result = 1
    if address == 0x43b180:
        person, building = struct.unpack("<II", machine.mem_read(sp + 4, 8))
        assert building == hut
        attempts.append(person)
        result = int(len(attempts) > failures)
    machine.reg_write(UC_X86_REG_EAX, result)
    machine.reg_write(UC_X86_REG_EIP, struct.unpack("<I", machine.mem_read(sp, 4))[0])
    machine.reg_write(UC_X86_REG_ESP, sp + 4)


eligibility_hook = cpu.hook_add(UC_HOOK_CODE, outcome, begin=0x4f25b0, end=0x4f25b0)
cpu.hook_add(UC_HOOK_CODE, outcome, begin=0x43b180, end=0x43b180)
for index in range(9):
    write(stack + 0x18 + 8*index, "I", 0x8a03e4 + 16*index)
    write(0x8a03e4 + 16*index + 6, "H", int(index == 0))
people = [hut + 0x1000, hut + 0x2000]
write(0x890390, "3I", 0, *people)
for index, person in enumerate(people):
    write(person + 0x2a, "BB", 1, 2)
    write(person + 0x87, "H", 17)
    write(person + 0x20, "H", 0 if index else 2)
for failures in (0, 1, 2):
    attempts.clear()
    write(stack + 0x60, "I", stop)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.reg_write(UC_X86_REG_EBX, stack + 0x18)
    cpu.reg_write(UC_X86_REG_EBP, hut)
    cpu.reg_write(UC_X86_REG_EDI, 0)
    cpu.emu_start(0x40595c, stop, count=1000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    assert attempts == people[:1 + failures]
print("PASS: one success ends the visit, failed recruitment keeps searching")

cpu.hook_del(gate)
base = Path(sys.argv[1]).parent / "objects"
for name, address, pointer, sha in (
    ("objs0-2.dat", 0x2003000, 0x895ec1, "e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d"),
    ("shapes.dat", 0x2006000, 0x59df3c, "ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849"),
):
    raw = (base / name).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == sha
    cpu.mem_write(address, raw)
    write(pointer, "I", address)

for i in range(9):
    write(0x8a03e4 + 16*i + 6, "H", 0)
failures = 0
# Exercise the full search from the original entry, varying only which map
# cell owns the candidate list. Include both Mission 1 anchors and seam cells.
centers = {1024: (-1, 2), 0: (1, -2), 512: (-2, -1), 1536: (2, 1)}
for model in range(1, 4):
    for angle, ax, ay in [(1024, 1024, 52736), (0, 64512, 54784),
                          (512, 0, 0), (1536, 65024, 65024)]:
        obj = 118 + model
        write(hut + 0x26, "H", angle)
        write(hut + 0x33, "h", obj)
        write(hut + 0x7a, "HH", ax, ay)
        accepted = []
        for dx in range(-4, 5):
            for dy in range(-4, 5):
                x = ((ax >> 9) + dx) & 127
                y = ((ay >> 9) + dy) & 127
                address = 0x8a03e4 + 16 * (y * 128 + x) + 6
                attempts.clear()
                write(address, "H", 1)
                eligible(model, 144, 144, 64, 0, 0, 0)
                if attempts:
                    assert attempts == people[:1]
                    accepted.append([dx, dy])
                write(address, "H", 0)
        assert len(accepted) == 9, (model, angle, accepted)
        cx, cy = centers[angle]
        assert accepted == [[cx + dx, cy + dy] for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
print("PASS: 972 original-only cells across three Hut models and four angles")

# Mission 23 Green Hut 312 at its first changed visit. Supply the pre-route
# browser state of Brave 35, including the port's incremented idle counter.
# Run real 004f25b0, intercept only the final order, vary one factor at a time.
cpu.hook_del(eligibility_hook)
person = people[0]
write(hut + 0x26, "H", 1536)
write(hut + 0x2f, "B", 3)
write(hut + 0x33, "h", 128)
write(hut + 0x7a, "HH", 37888, 44544)
write(person + 0x2c, "B", 19)
write(person + 0x2f, "B", 3)
write(person + 0x10, "I", 0x40020000)
write(person + 0x20, "H", 0)
write(0x8a03e4 + 16 * ((44800 >> 9) * 128 + (39680 >> 9)) + 6, "H", 1)
for turn, counter, idle, reserved, admit in [
    (993, 32, 17, 0, True), (1008, 47, 17, 0, False),
    (993, 32, 16, 0, False), (993, 32, 17, 1, False),
]:
    attempts.clear()
    write(person + 0x87, "H", idle)
    write(person + 0xaf, "B", reserved)
    eligible(1, counter, turn, 0, 0, 0, 0)
    assert attempts == ([person] if admit else []), (turn, counter, attempts)
print("PASS: supplied Mission 23 Green Hut 312 and Brave 35, local visit, idle and reservation controls")
