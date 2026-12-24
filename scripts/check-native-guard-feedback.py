"""Check G through the original packet and guard command, without a renderer.

Usage: python -B scripts/check-native-guard-feedback.py GAME/d3dpoptb.exe
Supply one follower and the Shaman. Exercise fresh and pending orders,
adoption, release and replacement. The keyboard mapping is outside the probe.
"""
import json
import struct
import sys
from itertools import product
from pathlib import Path

from unicorn import UC_HOOK_CODE, UC_HOOK_MEM_WRITE
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, configure_native_constants, load_native_shapes, native_cpu

exe = Path(sys.argv[1])
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x100000)
load_native_shapes(cpu, exe, 0x2020000, 0x2030000)
p, shaman = 0x2000000, 0x2000100
tribe, pool, packet = 0x89d1c8, 0x938830, 0x897997
stack, stop = 0x201d000, 0x201e000
slots, length = 0x683b92, 45 * 32
people = json.loads((ROOT / 'app/original-rules.json').read_text())['personModels']
events = []


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(address, *args):
    write(stack, 'I' * (len(args) + 1), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=300000, timeout=1000000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(cpu.reg_read(UC_X86_REG_EIP))


def observe(cpu, address, size, user):
    events.append(address)


def reject_message(cpu, access, address, size, value, user):
    raise AssertionError(('notification slot write', hex(address), hex(cpu.reg_read(UC_X86_REG_EIP))))


submit = [0x4999d0, 0x479cf0, 0x443b40]
assign = [0x436c20, 0x436ca0, 0x436d00]
release = [0x433490, 0x436ca0]
messages = [0x499d90, 0x430bd0, 0x430e40, 0x430e60, 0x430f30, 0x4af440, 0x4af630]
feedback = [0x48a050, 0x47a550, 0x4edbd0, 0x4fca00]
for entry in set(submit + assign + release + messages + feedback):
    cpu.hook_add(UC_HOOK_CODE, observe, begin=entry, end=entry)
cpu.hook_add(UC_HOOK_MEM_WRITE, reject_message, begin=slots, end=slots + length - 1)


# Adoption visits the original animation setter. Supply its frame counts.
starts = struct.iter_unpack('<HH', (exe.parent / 'data/vstart-0.ani').read_bytes())
frames = list(struct.iter_unpack('<HBBBBH', (exe.parent / 'data/vfra-0.ani').read_bytes()))
counts = 0x2008000
write(0x59df44, 'I', counts)
for index, (first, _) in enumerate(starts):
    frame, seen = first, set()
    while frame and frame not in seen:
        seen.add(frame)
        frame = frames[frame][-1]
    assert frame in (0, first)
    write(counts + index * 6 + 1, 'B', len(seen) & 255)


def fixture(model, retain):
    cpu.mem_write(p, bytes(512))
    cpu.mem_write(tribe, bytes(4 * 0xc65))
    cpu.mem_write(pool, bytes(8000))
    cpu.mem_write(0x890390, bytes(4096))
    cpu.mem_write(0x8a03e4, bytes(16384 * 16))
    write(0x96aa74, 'I', 0x96aaba)
    cpu.mem_write(0x96aaba, b'\xff' * 8192)
    write(0x96aa78, 'HH', 1, 0)
    write(0x89c6f0, 'B', 0)
    write(0x89d17c, 'I', 0)
    write(0x895da4, 'I', 0x50000)  # isolate from formation and footprint effects
    write(0x895da8, 'I', 0x10040 if retain else 0x110040)
    write(0x89d178, 'I', 0x11223344)
    write(0x89c661, 'I', 0)
    write(tribe + 0x881, 'I', p)
    write(tribe + 0x89d, 'I', shaman)
    for ptr, index, kind in ((p, 1, model), (shaman, 73, 7)):
        write(ptr + 0x24, 'H', index)
        write(ptr + 0x2a, 'BBB', 1, kind, 19)
        write(ptr + 0x30, 'B', people[kind]['physics'])
        write(ptr + 0x3d, 'HH', 4096 if ptr == p else 4196, 4096)
        write(0x890390 + index * 4, 'I', ptr)
    write(p + 8, 'I', shaman)
    write(p + 0x14, 'I', 0x40000)
    write(p + 0x33, 'HHhBB', 48, 0x100, 1, 3, 18)
    write(p + 0x4f, 'HH', 4096, 4096)
    write(p + 0x68, 'HH', 4096, 4096)
    cpu.mem_write(slots, bytes(length))
    write(0x89bc1e, 'HH', 0, 0)


def press(selected, retain, expected, first):
    events.clear()
    write(0x897981, 'I', 0)
    cpu.mem_write(packet, bytes(64))
    write(p + 0x7a, 'B', 128 if selected == p else 0)
    write(shaman + 0x7a, 'B', 128 if selected == shaman else 0)
    call(0x4aab80, 0xc1, 0, 0)
    assert struct.unpack('<IIB', cpu.mem_read(packet + 4, 9)) == (retain, 0, 0x82)
    call(0x43e8e0, tribe, packet)
    assert events == submit + expected, [hex(a) for a in events]
    assert read(p + 0x7a, 'B') & 128 == (128 if selected == p and retain else 0)
    assert read(p + 0xa7, 'B') == 0
    assert struct.unpack('<9H', cpu.mem_read(p + 0x8b, 18)) == (first,) + (0,) * 8
    if first:
        assert struct.unpack('<BB4H', cpu.mem_read(pool + 10 * first, 10)) == (30, 0, 1, 0, 73, 0)


for model, retain, selected in product(range(2, 7), (0, 1), (None, shaman)):
    fixture(model, retain)
    press(selected, retain, [], 0)
    press(p, retain, assign, 1)
    press(selected, retain, [], 1)
    call(0x4d42a0, p)
    assert read(p + 0x2c, 'B') == 10 and read(p + 0xa7, 'B') == 30
    press(selected, retain, release, 0)
    assert read(pool + 12, 'H') == 0

for model, retain in product(range(2, 7), (0, 1)):
    fixture(model, retain)
    press(p, retain, assign, 1)
    call(0x4d42a0, p)
    assert read(p + 0x2c, 'B') == 10 and read(p + 0xa7, 'B') == 30
    press(p, retain, assign, 2)
    assert read(pool + 12, 'H') == 0

print('PASS 100 G packets, models 2–6, both retention modes, empty and Shaman-only,')
print('assignment, pending, adopted release and replacement, no immediate feedback or notice writes')
