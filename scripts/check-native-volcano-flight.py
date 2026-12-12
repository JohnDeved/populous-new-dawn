"""Compare Volcano motion and airborne trail requests to the original D3D routines.

Supply a verified D3D executable. Run 004bab10 and 004bae30 on a prepared
class-8 record. Tile insertion, state callbacks, renderer, sound, height,
cell relinking, allocation, wave setup and removal are service boundaries.
Copy movement into the record and capture all calls, including allocation
failure. This does not execute the natural launcher, scene or allocator.
"""
from pathlib import Path
import json, struct, subprocess, sys
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, native_cpu

cpu, identity = native_cpu(Path(sys.argv[1]))
assert identity["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
unit, stack, stop = 0x2000000, 0x204e000, 0x204f000
cpu.mem_map(unit, 0x50000)
def put(p, fmt, *values):
    cpu.mem_write(p, struct.pack("<" + fmt, *values))
def get(p, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(p, struct.calcsize("<" + fmt)))
def value(p, fmt="I"):
    return get(p, fmt)[0]

sine=json.loads((ROOT / "app/original-rules.json").read_text())["sine"]

assert list(get(0x5ddde8, "2560i")) == [sine[i%2048] for i in range(2560)]
def service(c, address, size, data):
    sp=c.reg_read(UC_X86_REG_ESP)
    a,b,d,e=get(sp+4,'IIII')
    result=0
    if address == 0x44e940:
        result=ground
    elif address == 0x4ee580:
        assert a==unit
        cpu.mem_write(a+0x3d,bytes(cpu.mem_read(b,6)))
    elif address == 0x4ed8a0:
        slot=unit+256*(1+len(children))
        cpu.mem_write(slot,bytes(256))
        put(slot+0x6c,"H",16)
        pos=get(e,"HHh")
        children.append([a&255,b&255,d&255,pos])
        if not fail:
            result=slot
    elif address == 0x4edcf0:
        events.append("released")
    elif address == 0x48a050:
        events.append(["sound",b&65535,d&255])
    elif address == 0x4ee700:
        events.append(["animation",b&65535,d&65535])
    elif address == 0x50b6f0:
        events.append(["impact",list(get(sp+8,"7I"))])
    c.reg_write(UC_X86_REG_EAX,result)
    c.reg_write(UC_X86_REG_EIP,value(sp))
    c.reg_write(UC_X86_REG_ESP,sp+4)

for address in (0x4ee470,0x4ed6f0,0x4ed640,0x4ee700,0x48a050,0x44e940,0x4ee580,0x4ed8a0,0x4edcf0,0x50b6f0):
    cpu.hook_add(UC_HOOK_CODE,service,begin=address,end=address)
def call(address):
    put(stack,"II",stop,unit)
    cpu.reg_write(UC_X86_REG_ESP,stack)
    try:
        cpu.emu_start(address,stop,count=30000)
    finally:
        if cpu.reg_read(UC_X86_REG_EIP)!=stop:print("stopped at",hex(cpu.reg_read(UC_X86_REG_EIP)))
    assert cpu.reg_read(UC_X86_REG_EIP)==stop

cases=[]
visits=0
for model in (7,8):
    for seed in (0,1,325,0xffffffff,0xdeadbeef,0x12345678,0x77777777,0x88888888):
        for fail in (False,True):
            ground=200
            cpu.mem_write(unit,bytes(256))
            put(unit+0x2a,"BB",8,model)
            put(unit+0x2f,"B",2)
            put(unit+0x3d,"HHh",65512,5,205)
            put(0x89d178,"I",seed)
            children,events=[],[]
            call(0x4bab10)
            # 0050e48b adds 100 only after successful model 8 allocation.
            if model==8:put(unit+0x41,"h",305)
            assert events==[["animation",29,1120 if model==7 else 1248],["sound",188,0]]
            assert value(unit+0x2c,"B")==7
            case=dict(model=model,seed=seed,advanced=value(0x89d178),
                      velocity=get(unit+0x49,"hhh"),steps=[])
            cases.append(case)
            for i in range(40):
                children,events=[],[]
                call(0x4bae30)
                visits+=1
                state=value(unit+0x2d,"B")
                point=get(unit+0x3d,"HHh")
                trail=[]
                alive="released" not in events
                if not alive:
                    assert state==2 and not children
                elif state==2:
                    assert point[2]==ground
                    assert children==[[7,5,0,point],[7,3 if model==7 else 66,0,point],
                                      [7,1,2,point],[7,62 if model==7 else 63,0,point]]
                    assert events==([] if fail else [["impact",[3,2,5,98,140,1,1]]])
                else:
                    assert state==1 and len(children)==4 and not events
                    for frame,(cls,effect,owner,position) in enumerate(children):
                        assert (cls,effect,owner)==(7,3 if model==7 else 66,2)
                        trail.append(position)
                        if not fail:
                            slot=unit+256*(1+frame)
                            assert value(slot+0x6c,"H")==0
                            assert value(slot+0x14)&0x100
                            if model==8:assert value(slot+0x33,"H")==4*frame
                case["steps"].append([point,value(unit+0x4b,"h"),state==2,alive,trail])
                if not alive:break
            else:raise AssertionError("did not release")

compare="""
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launchVolcanoChild, visitVolcanoChild } from './app/volcano-flight.ts'
for(const {model,seed,advanced,velocity,steps} of JSON.parse(readFileSync(0,'utf8'))) {
  const game={randomState:seed}, large=model===8
  const p=launchVolcanoChild(game,{x:65512,y:5,h:large?305:205},large)
  assert.deepEqual([p.model,game.randomState,p.dx,p.dh,p.dy],[model,advanced,...velocity])
  let contacts=0
  for(const expected of steps) {
    const trails=[]
    const alive=visitVolcanoChild(p,()=>200,({x,y,h},frame)=>{
      assert.equal(frame,trails.length)
      trails.push([x,y,h])
    },()=>contacts++)
    assert.deepEqual([[p.x,p.y,p.h],p.dh,p.landed,alive,trails],expected)
  }
  assert.equal(contacts,1)
}
"""
subprocess.run(["node","--experimental-strip-types","--input-type=module","-e",compare],
               cwd=ROOT,check=True,input=json.dumps(cases),text=True)
print(json.dumps(dict(executable=identity["sha256"],cases=len(cases),visits=visits)))

