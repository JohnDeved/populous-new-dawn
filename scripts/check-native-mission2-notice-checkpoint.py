"""Run the stock Tornado notice producer, packing and restoration against an earned poll."""
import hashlib
import json
from pathlib import Path
import struct
import sys

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

if len(sys.argv) != 3:
    raise SystemExit('usage: check-native-mission2-notice-checkpoint.py GAME/d3dpoptb.exe browser-save-receipt.json')
exe = Path(sys.argv[1])
receipt = json.loads(Path(sys.argv[2]).read_text())
assert receipt['status'] == 'passed' and receipt['result']['phase'] == 'save'
earned = receipt['result']['earnedPoll']
saved = receipt['result']['saved']
assert earned['turn'] % 64 == 49 and earned['variables'][11] == 0 and earned['remaining'] == 2
assert saved['level'] == 2 and saved['speed'] == 1 and saved['latch'] == 1
notice, = saved['notices']
assert notice['stringId'] == 642 and notice['lifetime'] == 0 and notice['flags'] & ~0xc0000 == 0x2d1

cpu, identity = native_cpu(exe)
script = bytearray((exe.parent / 'levels/cpscr074.dat').read_bytes())
script_sha = hashlib.sha256(script).hexdigest()
assert script_sha == '03931ad1bc69860177c0a0d7d850db46b268683bf95b274926e18fe1f8a5d9db'
cpu.mem_map(0x2000000, 0x20000)
VAR11, LIVE, PACKED, TURN = 0x969AF6, 0x683B92, 0x96A1BF, 0x89D188
PROGRAM = VAR11 - 0x3000 - 11 * 4
TRIBE, HEAD, STACK, STOP = 0x2008000, 0x2009000, 0x201D000, 0x201E000


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(address, *args):
    write(STACK, 'I' * (1 + len(args)), STOP, *args)
    cpu.reg_write(UC_X86_REG_ESP, STACK)
    cpu.emu_start(address, STOP, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == STOP


def skip_sound(_, address, size, data):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


def live_instructions():
    slots = (LIVE + slot * 45 for slot in range(32))
    return [p for p in slots if read(p + 32, 'B') == 3 and read(p + 18, 'H') == 642]


def packed_instruction(flags, age):
    call(0x431970)
    data = bytes(cpu.mem_read(PACKED, 32 * 24))
    rows = [data[i:i + 24] for i in range(0, len(data), 24)]
    row, = [r for r in rows if r[22] == 3 and struct.unpack_from('<H', r, 10)[0] == 642]
    assert struct.unpack_from('<IiHH', row) == (flags, age, 0, 642)
    return row.hex()


cpu.hook_add(UC_HOOK_CODE, skip_sound, begin=0x48A050, end=0x48A050)
# Preserve the stock branch operands and field descriptors in a reduced script.
words = struct.unpack_from('<42H', script, 400 * 2)
codes = [12, 1003, *words, 1004, 1019]
script[:8192] = bytes(8192)
struct.pack_into('<' + 'H' * len(codes), script, 0, *codes)
struct.pack_into('<64i', script, 0x3000, *earned['variables'])
cpu.mem_write(PROGRAM, bytes(script))
write(TRIBE + 0xC22, 'B', 3)
write(HEAD + 0x2A, 'BB', 6, 6)
write(HEAD + 0x6B, 'b', earned['remaining'])
write(0x890394, 'I', HEAD)
write(0x8A03EA + ((96 // 2) * 128 + 204 // 2) * 16, 'H', 1)
write(0x89BC72, 'I', earned['randomState'])
write(0x6841E8, 'H', earned['nextSerial'])
write(0x89C6D1, 'I', 480)
write(TURN, 'I', earned['turn'])
call(0x48C6B0, TRIBE, PROGRAM)
assert read(VAR11, 'i') == 1 and live_instructions() == [LIVE]
created = packed_instruction(0x2d1, 0)

# Supply the two browser-observed presentation fields at ordinary Save. The
# original packer writes this second row, which is still in place at restore.
write(TURN, 'I', saved['turn'])
write(LIVE, 'i', notice['age'])
write(LIVE + 0x21, 'I', notice['flags'])
from_save = packed_instruction(notice['flags'], notice['age'])
call(0x4319E0)
assert bytes(cpu.mem_read(PACKED, 32 * 24)) == bytes(32 * 24)
assert not live_instructions() and read(VAR11, 'i') == 1
next_poll = saved['turn'] + (49 - saved['turn']) % 64
for old_turn in (next_poll, next_poll + 64):
    write(TURN, 'I', old_turn)
    call(0x48C6B0, TRIBE, PROGRAM)
    assert not live_instructions() and read(VAR11, 'i') == 1
print(json.dumps({
    'executableSha256': identity['sha256'], 'scriptSha256': script_sha,
    'earnedTurn': earned['turn'], 'createdRow': created, 'savedTurn': saved['turn'],
    'rowWithSuppliedBrowserAgeAndFlags': from_save, 'restoredLive642': len(live_instructions()),
    'oldPollTurns': [next_poll, next_poll + 64], 'var11': read(VAR11, 'i'),
}))
