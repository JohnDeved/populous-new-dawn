"""Execute the stock notice branch, pack, and restore with an earned port head-query input."""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

if len(sys.argv) != 3:
    raise SystemExit("usage: check-native-mission2-notice-checkpoint.py GAME/d3dpoptb.exe browser-save-receipt.json")
from decomp import native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
script = bytearray((exe.parent / "levels/cpscr074.dat").read_bytes())
assert hashlib.sha256(script).hexdigest() == "03931ad1bc69860177c0a0d7d850db46b268683bf95b274926e18fe1f8a5d9db"
receipt = json.loads(Path(sys.argv[2]).read_text())
assert receipt["status"] == "passed" and receipt["result"]["phase"] == "save"
earned = receipt["result"]["earnedPoll"]
assert earned["turn"] % 64 == 49 and earned["variables"][11] == 0 and earned["remaining"] == 2
cpu.mem_map(0x2000000, 0x20000)
var11 = 0x969af6
program = var11 - 0x3000 - 11 * 4
tribe, head, stack, stop = 0x2008000, 0x2009000, 0x201d000, 0x201e000
live, packed = 0x683b92, 0x96a1bf

def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))

def read(address, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(address, struct.calcsize("<" + fmt)))[0]

def call(address, *args):
    write(stack, "I" * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop

def sound(cpu, address, size, data):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)

cpu.hook_add(UC_HOOK_CODE, sound, begin=0x48a050, end=0x48a050)
words = struct.unpack_from("<42H", script, 400 * 2)
codes = [12, 1003, *words, 1004, 1019]
script[:8192] = bytes(8192)
struct.pack_into("<" + "H" * len(codes), script, 0, *codes)
struct.pack_into("<64i", script, 0x3000, *earned["variables"])
cpu.mem_write(program, bytes(script))
write(tribe + 0xc22, "B", 3)
write(head + 0x2a, "BB", 6, 6)
write(head + 0x6b, "b", earned["remaining"])
write(0x890394, "I", head)
write(0x8a03ea + ((96//2)*128 + 204//2)*16, "H", 1)
write(0x89bc72, "I", earned["randomState"])
write(0x6841e8, "H", earned["nextSerial"])
write(0x89c6d1, "I", 480)
write(0x89d188, "I", earned["turn"])
assert read(var11, "i") == 0
call(0x48c6b0, tribe, program)
assert read(var11, "i") == 1
def live_rows():
    return [i for i in range(32) if read(live + i*45 + 32, "B") == 3 and read(live + i*45 + 18, "H") == 642]
assert live_rows() == [0]
call(0x431970)
blob = bytes(cpu.mem_read(packed, 768))
row = next(blob[i:i+24] for i in range(0,len(blob),24) if blob[i+22] == 3 and int.from_bytes(blob[i+10:i+12],"little") == 642)
assert struct.unpack_from("<IiHH", row) == (0x2d1, 0, 0, 642)
print("packed", row.hex(), "flags/age/lifetime/text", struct.unpack_from("<IiHH", row), "type", row[22], "var11", read(var11,"i"))
# Ordinary full-snapshot I/O is outside this probe. Preserve the input row verbatim.
call(0x4319e0)
print("after helper", "packed empty", bytes(cpu.mem_read(packed,768)) == bytes(768), "live 642", live_rows(), "var11", read(var11,"i"))
assert bytes(cpu.mem_read(packed,768)) == bytes(768) and not live_rows() and read(var11,"i") == 1
for offset in (64,128):
    write(0x89d188, "I", earned["turn"] + offset)
    call(0x48c6b0, tribe, program)
    print("post poll", earned["turn"] + offset, "live 642", live_rows(), "var11", read(var11,"i"))
    assert not live_rows() and read(var11,"i") == 1
