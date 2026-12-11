"""Drop two loads of timber and visit their original scenery controllers on dry land."""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE, UcError
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
cpu.mem_map(0x2000000, 0x80000)
PERSON, OBJECTS, STACK, STOP = 0x2000000, 0x2010000, 0x207D000, 0x207E000
LAND, ACTIVE, RETIRED = 0x8A03E4, 0x890324, 0x890328


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


def call(entry, *args):
    write(STACK, 'I' * (1 + len(args)), STOP, *args)
    cpu.reg_write(UC_X86_REG_ESP, STACK)
    try:
        cpu.emu_start(entry, STOP, count=100000)
    except UcError as error:
        raise RuntimeError(f'{entry:08x} stopped at {cpu.reg_read(UC_X86_REG_EIP):08x}') from error
    assert cpu.reg_read(UC_X86_REG_EIP) == STOP, hex(cpu.reg_read(UC_X86_REG_EIP))
    return cpu.reg_read(UC_X86_REG_EAX)


def skip_sound(_, address, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    assert read(sp + 8, 'I') == 11
    cpu.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)


cpu.hook_add(UC_HOOK_CODE, skip_sound, begin=0x48A050, end=0x48A050)
objects = (exe.parent / 'objects/objs0-2.dat').read_bytes()
assert hashlib.sha256(objects).hexdigest() == 'e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d'
cpu.mem_write(OBJECTS, objects)
write(0x895EC1, 'I', OBJECTS)
search = (exe.parent / 'data/mwsearch.dat').read_bytes()
assert hashlib.sha256(search).hexdigest() == '0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0'
cpu.mem_write(0x8929CD, search)
# Uniform fully dry terrain. No fire, collection, terrain changes or other actors.
cpu.mem_write(LAND, struct.pack('<Ih10x', 0, 100) * 16384)
write(0x96AA74, 'I', 0x96AABA)
cpu.mem_write(0x96AABA, bytes([255]) * 8192)
for entry in (0x4ED820, 0x4ED880, 0x4EE300):
    call(entry)
write(PERSON + 0x3D, 'HHh', 0x1100, 0x1100, 100)


def drop():
    write(PERSON + 0x78, 'h', 100)
    call(0x4D58C0, PERSON, 0)
    log = read(ACTIVE, 'I')
    assert read(PERSON + 0x78, 'h') == 0
    assert list(cpu.mem_read(log + 0x2A, 3)) == [5, 11, 4]
    assert read(log + 0x84, 'h') == 100 and read(log + 0x99, 'i') == 0
    assert call(0x44F980, log + 0x3D) & 255
    return log


old = drop()
for _ in range(10799):
    call(0x4ED700, old)
assert read(old + 0x99, 'i') == 10799 and read(old + 0x2A, 'B') == 5
assert call(0x4A77D0, old + 0x3D) == 100
fresh = drop()
assert fresh != old and read(fresh + 4, 'I') == old
assert call(0x4A77D0, old + 0x3D) == 200
call(0x4ED700, fresh)
call(0x4ED700, old)
assert read(old + 0x99, 'i') == 10800 and read(old + 0x2A, 'B') == 0
assert read(RETIRED, 'I') == old and read(fresh + 4, 'I') == 0
assert read(fresh + 0x20, 'H') == 0 and read(fresh + 0x22, 'H') == 0
assert read(ACTIVE, 'I') == fresh and call(0x4A77D0, old + 0x3D) == 100
call(0x4ED700, fresh)
assert read(fresh + 0x99, 'i') == 2 and read(fresh + 0x2A, 'B') == 5
assert call(0x4A77D0, old + 0x3D) == 100
print(json.dumps({
    'executableSha256': identity['sha256'],
    'objectsSha256': hashlib.sha256(objects).hexdigest(),
    'searchSha256': hashlib.sha256(search).hexdigest(),
    'lastActiveVisit': 10799, 'retiredVisit': 10800, 'newerLogWood': 100,
    'supplied': 'flat dry terrain, carried timber, pool setup and controller visits',
    'intercepted': 'drop sound 0048a050',
}))
