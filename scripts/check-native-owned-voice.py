"""Run 0048a900 and 0048b100 with a supplied playing voice and listener.
Intercept device submission. Compare gain with the browser's distance curve
at the equivalent listener position. Native pan and screen pan differ.
"""
import json
import struct
import subprocess
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_ECX
from decomp import ROOT, native_cpu

cpu, identity = native_cpu(Path(sys.argv[1]))
cpu.mem_map(0x2000000, 0x40000)
cpu.mem_map(0, 0x1000)
person, voice, device, table = 0x2000000, 0x2001000, 0x2002000, 0x2003000
submit, stack, stop, tribe = 0x2004000, 0x203D000, 0x203E000, 0x89D1C8


def write(a, fmt, *values):
    cpu.mem_write(a, struct.pack("<" + fmt, *values))


def read(a, fmt="I"):
    return struct.unpack("<" + fmt, cpu.mem_read(a, struct.calcsize("<" + fmt)))[0]


def observe(c, addr, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if addr == 0x48B100:
        assert read(sp + 4) == voice and read(sp + 8, "B") == 1
        calls.append("refresh")
        return
    assert c.reg_read(UC_X86_REG_ECX) == device and read(sp + 4) == 12345
    calls.append("submit")
    c.reg_write(UC_X86_REG_EAX, 0)
    c.reg_write(UC_X86_REG_EIP, read(sp))
    c.reg_write(UC_X86_REG_ESP, sp + 12)


for addr in (0x48B100, submit):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=addr, end=addr)

write(0x89CE71, "I", device)
write(device, "I", table)
write(table + 0x14, "I", submit)
write(0x74A350, "I", tribe)
write(0x890390 + 4 * 120, "I", person)
write(person + 0x2A, "BB", 1, 2)
write(0x89CE6D, "I", voice)
write(voice + 8, "IHHH", 12345, 120, 0, 54)
write(voice + 0x18, "H", 0)
write(tribe + 0x32, "H", 0)
cases, expected = [], []
for volume in (1, 63, 94, 127):
    write(voice + 0x14, "B", volume)
    for x, y in ((0, 0), (65535, 65535), (9872, 18340)):
        write(person + 0x3D, "HHh", x, y, 0)
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (4096, 0), (-4096, 0),
                       (1024, 1024), (-1024, -1024), (0, 4096), (0, -4096),
                       (12287, 0), (0, 12288), (0, 0)):
            write(tribe + 0x24, "HHh", (x + dx) & 65535, (y + dy + 4096) & 65535, 0)
            calls = []
            write(stack, "I", stop)
            cpu.reg_write(UC_X86_REG_ESP, stack)
            cpu.emu_start(0x48A900, stop, count=100000)
            assert cpu.reg_read(UC_X86_REG_EIP) == stop
            assert calls == ["refresh", "submit"], (dx, dy, calls)
            assert read(voice + 8) == 12345
            cases.append([dx, dy, volume])
            expected.append([read(voice + 0x16, "B"), read(voice + 0x15, "B")])

js = """import {soundAttenuation} from './app/audio.ts'
let input = ''
for await (const chunk of process.stdin) input += chunk
console.log(JSON.stringify(JSON.parse(input).map(([dx,dy,v]) =>
  Math.floor(v*soundAttenuation(dx*dx+dy*dy)))))"""
run = subprocess.run(["node", "--input-type=module", "-e", js], cwd=ROOT, input=json.dumps(cases),
                     capture_output=True, text=True, check=True)
actual = json.loads(run.stdout)
assert len(actual) == len(expected)
for case, got, (gain, pan) in zip(cases, actual, expected):
    assert got == gain and 0 <= pan <= 127, (case, got, gain, pan)
assert expected[3][1] != expected[4][1]
print(f"PASS: {len(cases)} owned voice refreshes, pan bytes {expected[3][1]}/{expected[4][1]}, {identity['sha256']}")
