"""Default Shift-primary and first resident removal using the occupancy oracle."""
import runpy
import struct
from pathlib import Path
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

oracle = runpy.run_path(str(Path(__file__).with_name('check-native-occupants.py')))
cpu, read, write, call, addr, case, fixture = (oracle[k] for k in ('cpu','read','write','call','addr','case','fixture'))
sounds = []
def sound(machine, address, size, data):
    sp = machine.reg_read(UC_X86_REG_ESP)
    sounds.append(read(sp + 8, 'I'))
    machine.reg_write(UC_X86_REG_EIP, read(sp,'I'))
    machine.reg_write(UC_X86_REG_ESP, sp + 4)
cpu.hook_add(UC_HOOK_CODE, sound, begin=0x48a050, end=0x48a050)

def setup(slots):
    c=case()
    c['building'].update(model=3,tribe=0,object=109,anchorX=41472,anchorY=26624,occupants=slots,inside=sum(bool(i) for i in slots))
    for p in c['people']:
        p.update(flags2=0x804000, renderFlags=16, commands=[0]*8)
    fixture(c)
    write(0x89c6e7,'B',0)
    write(0x89c6f0,'B',0)
    write(0x89c661,'I',0)
    write(0x87caba,'HB',0x68a2,1)
    write(0x8a03e4 + 16*(52*128+81),'I4xH',512,100)
    cpu.mem_write(0x897997,bytes(15))
    sounds.clear()
table,entry=0x2031000,0x2032000
scan,action,event,modifiers,gates,predicate=struct.unpack('<BIBBBI',cpu.mem_read(0x5d6460,12))
assert (scan,action,event,modifiers,gates,predicate) == (240,0x74,9,1,0,0x4ff150)
write(entry,'IBBIBI',action,event,modifiers,predicate,gates,0)
write(table+scan*4,'I',entry)
def binding(mode,mask,event):
    write(0x89c6e7,'B',mode)
    cpu.reg_write(UC_X86_REG_ECX,table)
    return call(0x489470,240,mask,event)

# Isolate this default record. Other priority and rebinding paths are separate.
setup([0,5,0,3,2,0])
for mode in range(18):
    for mask in range(8):
        for edge in (1,4):
            expected = 0x74 if mode == 0 and mask == 1 and edge == 1 else 0
            assert binding(mode,mask,edge) == expected
for location,fmt,value in (
    (0x87cabc,'B',0), (0x89c6f0,'B',1), (addr(100)+12,'I',1),
    (addr(100)+0x2a,'B',0), (0x8a03e4 + 16*(52*128+81),'I',0),
    (0x8a03ec + 16*(52*128+81),'H',0),
):
    setup([5,0,0,0,0,0])
    write(location,fmt,value)
    assert binding(0,1,1)==0

# Dispatch the admitted action. Only the sound request is intercepted here.
# check-native-occupants supplies the world leaves for the removal routine.
for bits in range(64):
    slots=[6-i if bits & (1<<i) else 0 for i in range(6)]
    setup(slots)
    selected=binding(0,1,1)
    assert selected==0x74
    call(0x4aab80,selected,0,0)
    assert sounds==[106] and read(0x89bc1e,'B')==5 and read(0x89bc20,'H')==100
    assert (read(0x897997+12,'B'),read(0x897997+4,'I'),read(0x897997+8,'I'))==(0x2b,100,0)
    call(0x43e8e0,0x89d1c8,0x897997)
    first=next((v for v in slots if v),0)
    actions=fixture.__globals__['actions']
    if first:
        slots[slots.index(first)]=0
        assert actions==[['insert',first],['height',1000,2000],['indicator',100]]
        assert read(addr(first)+12,'I')&0x804010==16
    else:
        assert actions==[]
    assert read(addr(100)+0xab,'B')==(12 if first else 0)
    assert read(addr(100)+0xa6,'B')==sum(bool(v) for v in slots)
    assert [read(addr(100)+0x86+2*i,'H') for i in range(6)]==slots
print('PASS: 288 binding controls, 6 invalid targets and 64 slot masks through action 0x74 and command 0x2b')
