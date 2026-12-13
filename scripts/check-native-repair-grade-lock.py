"""Compare the complete terrain array around 004092a0 → 0040b230.

Supply building and plan records. Run the work change, grade walk and writes.
Intercept the plan lookup, object callbacks, smoke/debris, notifications, sound
and the subsequent terrain dispatch. No ordinary scheduling or pixels.
"""
import ctypes
import hashlib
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

from decomp import configure_native_constants, load_native_shapes, native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
for name, expected in {
    "levels/constant.dat": "e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24",
    "objects/objs0-2.dat": "e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d",
    "objects/shapes.dat": "ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849",
}.items():
    assert hashlib.sha256((exe.parent/name).read_bytes()).hexdigest() == expected
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x50000)
load_native_shapes(cpu, exe, 0x2000000, 0x2004000)
base, plan, stack, stop = 0x2010000, 0x2010100, 0x204d000, 0x204e000
grid = 0x8a03e4

def write(ptr, fmt, *values):
    cpu.mem_write(ptr, struct.pack('<'+fmt, *values))

def read(ptr, fmt):
    return struct.unpack('<'+fmt, cpu.mem_read(ptr, struct.calcsize('<'+fmt)))[0]

def leaf(c, a, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if a == 0x40b230:
        assert read(sp+4,'I') == plan
        events.append("terminal")
        return
    if a == 0x4509d0:
        events.append("map")
    c.reg_write(UC_X86_REG_EIP,read(sp,'I'))
    c.reg_write(UC_X86_REG_ESP,sp+4)
    c.reg_write(UC_X86_REG_EAX,0)

for a in [0x498140,0x403a00,0x4ed6f0,0x4ed640,0x40b320,0x407860,0x40b230,0x41b550,0x48a050,0x51fed0,0x4f0f60,0x499d90,0x4509d0]:
    cpu.hook_add(UC_HOOK_CODE,leaf,begin=a,end=a)

data=json.loads(Path("app/original-shapes.json").read_text())
# Seed every flag word and cliff so a write to the wrong field is observable.
initial=b''.join(struct.pack('<I6xB5x',0x80000000+i,1+i%53) for i in range(16384))
# Model, shape, packed origin. M1 Red Hut, seam control, M5 buildings 61/62/63/96.
for model, shape, origin in [
    (1, 39, 0x1400), (1, 25, 0xfefe), (5, 55, 0xf8ac),
    (7, 11, 0xf0a6), (4, 1, 0xf4b0), (4, 1, 0x12d8),
]:
    s=data['shapes'][shape]
    cells=[(((origin & 255)//2+x)&127)+128*((((origin>>8)//2)+y)&127)
           for y in range(s['height']) for x in range(s['width'])
           if data['cells'][s['offset']+y*s['width']+x]&2]
    for remaining in [101,100]:
        events=[]
        cpu.mem_write(grid,initial)
        cpu.mem_write(base,bytes(512))
        cpu.mem_write(0x89d1c8,bytes(4*0xc65))
        write(0x890394,'II',base,plan)
        write(0x96eabf,'B',2)
        write(base+0x24,'H',1)
        write(base+0x2a,'BBB',2,model,1)
        write(base+0x2e,'BB',1,1)
        write(base+0x78,'B',1)
        write(base+0x82,'H',2)
        # Damage over threshold. Subtract one structural log.
        write(base+0x9e,'h',4000)
        write(plan+0x24,'H',2)
        write(plan+0x2a,'BB',9,model)
        write(plan+0x2f,'B',1)
        write(plan+0x68,'H',origin)
        write(plan+0x92,'H',1)
        write(plan+0x96,'h',remaining)
        write(plan+0x9b,'B',shape)
        write(stack,'II',stop,base)
        cpu.reg_write(UC_X86_REG_ESP,stack)
        cpu.emu_start(0x4092a0,stop,count=100000)
        assert cpu.reg_read(UC_X86_REG_EIP)==stop
        expect=bytearray(initial)
        if remaining == 100:
            for i in cells:
                expect[i*16+3] |= 4
                expect[i*16+10] = 127
        actual=cpu.mem_read(grid,len(initial))
        changed=[i for i in range(16384) if actual[i*16+10]==127]
        print(json.dumps([shape,origin,remaining,read(plan+0x96,'h'),events,changed]))
        assert actual==expect, cells
        assert read(plan+0x96,'h')==remaining-100
        assert events==(['terminal','map'] if remaining==100 else [])
