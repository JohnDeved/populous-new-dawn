"""Compare native message allocation and campaign branches.
Usage: python scripts/check-native-messages.py /path/to/d3dpoptb.exe [/path/to/cpscr010.dat]
Sound playback is intercepted; original allocation, list ordering and RNG execute.
"""
import hashlib, importlib.util, json, random, struct, subprocess, sys, tempfile
from pathlib import Path
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_EIP
from decomp import native_cpu
root=Path(__file__).resolve().parents[1];cpu,_=native_cpu(Path(sys.argv[1]))
cpu.mem_map(0x2000000,0x20000)
program,tribe,stack,stop=0x2000000,0x2008000,0x201d000,0x201e000
base=0x683b92

def write(p,fmt,*values):cpu.mem_write(p,struct.pack(fmt,*values))
def read(p,fmt):return struct.unpack(fmt,cpu.mem_read(p,struct.calcsize(fmt)))[0]
def call(address,*args):
    write(stack,'<'+'I'*(len(args)+1),stop,*args);cpu.reg_write(UC_X86_REG_ESP,stack)
    cpu.emu_start(address,stop,timeout=100000,count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP)==stop
sounds=[]
def sound(cpu,address,size,user):
    sp=cpu.reg_read(UC_X86_REG_ESP);sounds.append(read(sp+8,'<I'))
    cpu.reg_write(UC_X86_REG_EIP,read(sp,'<I'));cpu.reg_write(UC_X86_REG_ESP,sp+4)
cpu.hook_add(UC_HOOK_CODE,sound,begin=0x48a050,end=0x48a050)

def browser(js,cases):
    r=subprocess.run(['node','--input-type=module','-e',js],input=json.dumps(cases),text=True,capture_output=True,cwd=root)
    assert r.returncode==0,r.stderr
    return json.loads(r.stdout)

def reset(seed,serial=0):
    cpu.mem_write(0x683b70,bytes(0x680));write(0x89bc72,'<I',seed)
    write(0x6841e8,'<H',serial);write(0x89c669,'<I',0)

def snapshot():
    result=[]
    for i in range(32):
        p=base+i*45
        if read(p+32,'<B')==0:
            result.append(None);continue
        flags=read(p+33,'<I')
        message=dict(age=read(p,'<i'),position=read(p+4,'<i'),serial=read(p+28,'<H'),stringId=read(p+18,'<H'),flags=flags,height=read(p+8,'<i'),speed=read(p+12,'<i'),lifetime=read(p+16,'<h'))
        if flags&0x20:message['view']=dict(cell=read(p+20,'<H'),payload=read(p+22,'<H'))
        result.append(message)
    return dict(slots=result,nextSerial=read(0x6841e8,'<H'))

native=json.loads((root/'app/original-messages.json').read_text());source=Path(sys.argv[1]).parent
assert read(0x5ae310+102*2,'<H')==native['messages']['102']['stringId']==641
assert read(0x5ae310+103*2,'<H')==native['messages']['103']['stringId']==642
assert read(0x5ae310+130*2,'<H')==native['messages']['130']['stringId']==662
assert read(0x5ae310+60*2,'<H')==native['messages']['60']['stringId']==684
assert read(0x5ae310+147*2,'<H')==native['messages']['147']['stringId']==1227
language=(source/'language/lang00.dat').read_bytes()
assert hashlib.sha256(language).hexdigest()==native['sha256']['language/lang00.dat']
assert language.decode('utf-16le').split('\0')[642]==native['messages']['103']['text']
assert language.decode('utf-16le').split('\0')[662]==native['messages']['130']['text']
assert language.decode('utf-16le').split('\0')[684]==native['messages']['60']['text']
assert language.decode('utf-16le').split('\0')[1227]==native['messages']['147']['text']
mission_eleven=json.loads((root/'app/original-script-eleven.json').read_text())['tribes']
for tribe_id in ('1','2','3'):
    script=mission_eleven[tribe_id]
    assert hashlib.sha256((source/'levels'/script['source']).read_bytes()).hexdigest()==script['sha256']
palette=(source/'data/pal0-c.dat').read_bytes();hfx=(source/'data/hfx0-0.dat').read_bytes()
assert hashlib.sha256(palette).hexdigest()==native['sha256']['data/pal0-c.dat']
assert hashlib.sha256(hfx).hexdigest()==native['sha256']['data/hfx0-0.dat']
spec=importlib.util.spec_from_file_location('assets',root/'scripts/import-original.py')
assets=importlib.util.module_from_spec(spec);spec.loader.exec_module(assets)
w,h,pixels=assets.sprites(hfx,palette)[native['type1']['icon']]
with tempfile.TemporaryDirectory() as temporary:
    rendered=Path(temporary)/'message-type1.png';assets.png(rendered,w,h,pixels)
    assert rendered.read_bytes()==(root/'public/original/message-type1.png').read_bytes()

rng=random.Random(1176);cases=[];expected=[]
for filled in [0,1,15,31,32]:
    for trial in range(32):
        seed=rng.getrandbits(32);serial=rng.choice([0,1,32767,65535]);reset(seed,serial)
        # 480px reference normalization, including its native odd-height correction.
        write(0x89c6d1,'<I',480)
        slots=[None]*32
        for i in range(filled):
            age=rng.randrange(1,1000);p=base+i*45
            write(p,'<i',age);write(p+32,'<B',3);write(p+33,'<I',0xd1)
            slots[i]=dict(age=age,position=0,serial=0,stringId=0,flags=0xd1,height=0,speed=0,lifetime=0)
        write(0x683b8b,'<B',filled);write(0x6841e3,'<B',filled)
        string_id=rng.choice([615,616,619,1220]);sounds.clear();call(0x48eae0,string_id)
        expected.append(dict(state=snapshot(),randomState=read(0x89bc72,'<I'),slot=read(0x6841e7,'<b'),sounds=list(sounds)))
        cases.append(dict(state=dict(slots=slots,nextSerial=serial),seed=seed,stringId=string_id))
js="""import {addMessage} from './app/messages.ts';import {audioRandom} from './app/audio.ts';
let s='';for await(const c of process.stdin)s+=c;console.log(JSON.stringify(JSON.parse(s).map(c=>{
 let rng=c.seed;const slot=addMessage(c.state,c.stringId,()=>rng=audioRandom(rng));
 return {state:c.state,randomState:rng,slot,sounds:[0xe3]};})));"""
actual=browser(js,cases);assert len(actual)==len(expected)
for c,want,got in zip(cases,expected,actual):assert want==got,(c,want,got)
print(f'PASS: {len(cases)} native message allocations, slot eviction, text binding and RNG')

# Mission 2 command 1174 resolves message number 102, then type-1 cap replacement
# retains the free slot chosen before the prior type-1 message is removed.
seed=0x12345678;reset(seed);write(0x89c6d1,'<I',480);sounds.clear()
call(0x48ea80,641);write(base,'<i',1);call(0x48ea80,641)
expected=dict(state=snapshot(),randomState=read(0x89bc72,'<I'),slot=read(0x6841e7,'<b'),sounds=list(sounds))
actual=browser("""import {addMessage,messageStringId} from './app/messages.ts';import {audioRandom} from './app/audio.ts';
let s='';for await(const c of process.stdin)s+=c;const c=JSON.parse(s);let rng=c.seed;
addMessage(c.state,messageStringId(102),()=>rng=audioRandom(rng),480,1);c.state.slots[0].age=1;
const slot=addMessage(c.state,messageStringId(102),()=>rng=audioRandom(rng),480,1);
console.log(JSON.stringify({state:c.state,randomState:rng,slot,sounds:[0xe3,0xe3]}));""",dict(state=dict(slots=[None]*32,nextSerial=0),seed=seed))
assert expected==actual,(expected,actual)
print('PASS: native Mission 2 type-1 allocation, cap replacement, text binding and RNG')

seed=0xabcdef01;reset(seed,7);write(0x89c6d1,'<I',480);slots=[]
for i in range(32):
    kind=1 if i==5 else 3;age=200 if kind==1 else i+1;p=base+i*45
    write(p,'<i',age);write(p+32,'<B',kind);write(p+33,'<I',0x50 if kind==1 else 0xd1)
    slots.append(dict(age=age,position=0,serial=0,stringId=0,flags=0x50 if kind==1 else 0xd1,height=0,speed=0,lifetime=0))
write(0x683b89,'<B',1);write(0x683b8b,'<B',31);write(0x6841e3,'<B',32);sounds.clear();call(0x48ea80,641)
expected=dict(state=snapshot(),randomState=read(0x89bc72,'<I'),slot=read(0x6841e7,'<b'),sounds=list(sounds))
actual=browser("""import {addMessage,messageStringId} from './app/messages.ts';import {audioRandom} from './app/audio.ts';
let s='';for await(const c of process.stdin)s+=c;const c=JSON.parse(s);let rng=c.seed;
const slot=addMessage(c.state,messageStringId(102),()=>rng=audioRandom(rng),480,1);
console.log(JSON.stringify({state:c.state,randomState:rng,slot,sounds:[0xe3]}));""",dict(state=dict(slots=slots,nextSerial=7),seed=seed))
assert expected==actual,(expected,actual)
print('PASS: native full-pool eviction precedes type-1 cap replacement')

# Mission 2 opcode 1177: original field resolution, allocation, positioned-message
# setter and flags execute; only sound dispatch is intercepted.
seed=0x12345678;reset(seed);write(0x89c6d1,'<I',480);write(0x89c6f0,'<b',0);write(0x89c66c,'<I',0)
write(0x89d1ec,'<HH',0x1234,0xabcd);write(0x89d1fa,'<H',0x555)
code,fields=program+0x4000,program+0x5000;write(program+0x3100,'<I',fields);write(program+0x3104,'<I',code)
write(code,'<HHHHH',1177,0,1,2,3)
for i,value in enumerate((68,204,96,308)):write(fields+i*8,'<ii',0,value)
sounds.clear();call(0x491040,tribe,program)
expected=dict(state=snapshot(),randomState=read(0x89bc72,'<I'),slot=read(0x6841e7,'<b'),sounds=list(sounds))
actual=browser("""import {createWorld,campaignCommand} from './app/model.ts';let s='';for await(const c of process.stdin)s+=c;
const c=JSON.parse(s),w=createWorld(2);w.randomState=c.seed;
campaignCommand(w,1177,[0,1,2,3],{fields:[[0,68],[0,204],[0,96],[0,308]]});
console.log(JSON.stringify({state:w.messages,randomState:w.randomState,slot:w.lastMessage,sounds:w.sounds.map(s=>s.cue)}));""",dict(seed=seed))
assert expected==actual,(expected,actual)
print('PASS: native Mission 2 positioned message binding, target, payload, lifetime, flags and RNG')

# Mission 4 opcode 1179 resolves its operand before presentation guards, then
# writes the low 16 bits only for the last type-3 message.
mission_four=(source/'levels/cpscr013.dat').read_bytes()
assert hashlib.sha256(mission_four).hexdigest()=='d0f72bd1d35fcc24f0529edce9d7d87df9ad96ae22607dbd64e11cad818f76fe'
assert [struct.unpack_from('<3H',mission_four,index*2) for index in (1152,1197,1235)]==[(1006,1179,165)]*3
def lifetime_case(*,last=0,level_flags=0,message_type=3,value=256):
    reset(1);cpu.mem_write(program,mission_four);cpu.mem_write(tribe,bytes(0xc65))
    write(base+0x10,'<h',999);write(base+0x20,'<b',message_type);write(0x6841e7,'<b',last)
    write(0x89c669,'<I',level_flags);write(program+0x3100,'<I',program+0x2000);write(program+0x3104,'<I',program+1152*2)
    write(program+0x2000+165*8+4,'<i',value);call(0x48cc60,tribe,program)
    return read(base+0x10,'<h'),(read(program+0x3104,'<I')-program)//2
lifetime_cases=[{},dict(last=-1),dict(level_flags=0x1000000),dict(message_type=1),dict(value=0x12345678)]
expected=[(256,1155),(999,1155),(999,1155),(999,1155),(0x5678,1155)]
actual=[lifetime_case(**case) for case in lifetime_cases]
assert actual==expected,(actual,expected)
browser_lifetimes=browser("""import {campaignCommand,createWorld} from './app/model.ts';let s='';for await(const c of process.stdin)s+=c;
console.log(JSON.stringify(JSON.parse(s).map(c=>{const w=createWorld(4);w.messages.slots[0]={age:0,position:0,serial:0,stringId:657,flags:c.message_type===3?0xd1:0x50,height:0,speed:0,lifetime:999};w.lastMessage=c.last;w.manaWorld.levelFlags=c.level_flags;campaignCommand(w,1179,[0],{fields:[[0,c.value]]});return [w.messages.slots[0].lifetime,1155]})));""",[dict(last=c.get('last',0),level_flags=c.get('level_flags',0),message_type=c.get('message_type',3),value=c.get('value',256)) for c in lifetime_cases])
assert browser_lifetimes==[list(value) for value in expected],(browser_lifetimes,expected)
print('PASS: native Mission 4 opcode 1179 lifetime, field width and presentation guards')

# Original oldest-first list rebuild and presentation motion. The browser retains
# only type-3 slots, so pointer links are reconstructed from age and slot order.
cases=[];expected=[]
profiles=[(1,1,False),(1,8,False),(3,1,False),(3,12,False),(3,40,False),(3,120,False),(3,12,True),(6,40,False),(6,120,True)]
for count,visits,equal_age in profiles:
    reset(100+count+visits+equal_age);write(0x89c6d1,'<I',480);write(0x683b80,'<I',0x10000)
    for i in range(count):
        call(0x48eae0,[615,616,619,1220][i%4]);write(base+i*45,'<i',7 if equal_age else (count-i)*7)
    before=snapshot();sounds.clear()
    for _ in range(visits):call(0x431a80);call(0x431c40)
    expected.append(dict(state=snapshot(),sounds=list(sounds)))
    cases.append(dict(state=before,visits=visits))
actual=browser("""import {stepMessages} from './app/messages.ts';let s='';for await(const c of process.stdin)s+=c;
console.log(JSON.stringify(JSON.parse(s).map(c=>{const sounds=[];for(let i=0;i<c.visits;i++)stepMessages(c.state,()=>sounds.push(0xe4));return {state:c.state,sounds};})));""",cases)
for c,want,got in zip(cases,expected,actual):assert want==got,(c,want,got)
print(f'PASS: {len(cases)} native message ordering, transient motion, collision and rebound sequences')

# Mission 2's Tornado-head branch runs the original query, message dispatch,
# allocator, RNG and one-shot script latch. Only sound playback is intercepted.
mission_two=json.loads((root/'app/original-script-two.json').read_text())
mission_two_bytes=(source/'levels/cpscr074.dat').read_bytes()
assert hashlib.sha256(mission_two_bytes).hexdigest()==mission_two['sha256']=='03931ad1bc69860177c0a0d7d850db46b268683bf95b274926e18fe1f8a5d9db'
branch=mission_two['codes'][400:442];codes=[12,1003,*branch,1004,1019]
blob=bytearray(mission_two_bytes);blob[:8192]=bytes(8192);struct.pack_into('<'+'H'*len(codes),blob,0,*codes)
variables=[0]*64;struct.pack_into('<64i',blob,0x3000,*variables)
head=program+0x9000;cpu.mem_write(tribe,bytes(0xc65));write(tribe+0xc22,'<B',3)
cpu.mem_write(head,bytes(256));cpu.mem_write(head+0x2a,b'\6\6');write(head+0x6b,'<b',2);write(0x890394,'<I',head)
cpu.mem_write(0x8a03e4,bytes(0x40000));write(0x8a03ea+((96//2)*128+204//2)*16,'<H',1)
seed=0x12345678;reset(seed);write(0x89c6d1,'<I',480);write(0x89d188,'<I',49);cpu.mem_write(program,bytes(blob));sounds.clear()
call(0x48c6b0,tribe,program);call(0x48c6b0,tribe,program)
expected=dict(variables=list(struct.unpack('<64i',cpu.mem_read(program+0x3000,256))),state=snapshot(),randomState=read(0x89bc72,'<I'),sounds=list(sounds))
actual=browser("""import {createWorld,campaignCommand,campaignInternal} from './app/model.ts';import {runScript} from './app/popscript.ts';import original from './app/original-script-two.json' with {type:'json'};
const script={...original,codes:[12,1003,...original.codes.slice(400,442),1004,1019]};let s='';for await(const c of process.stdin)s+=c;const c=JSON.parse(s),w=createWorld(2);w.turn=49;w.randomState=c.seed;w.shrines.find(h=>h.kind==='tornado').remaining=2;
for(let i=0;i<2;i++)runScript(script,w.ai,{turn:w.turn,tribe:3,readInternal:id=>campaignInternal(w,id),command:(op,args)=>campaignCommand(w,op,args)});console.log(JSON.stringify({variables:w.ai.variables,state:w.messages,randomState:w.randomState,sounds:w.sounds.map(s=>s.cue)}));""",dict(seed=seed))
assert expected==actual,(expected,actual)
print('PASS: native Mission 2 message 103 mapping, Tornado-head branch, type-3 allocation and one-shot latch')


# 00430bd0 applies 0044a210 once at allocation. The later motion
# functions consume the saved normalized heights even after a resize.
geometry_cases, motion = [], []
heights = [320, 400, 480, 576, 600, 640, 720, 768, 864, 900, 960, 1000, 1024, 1080, 1200, 1440, 1600, 2160]
for index, viewport in enumerate(heights):
    for first in (1, 3):
        seed = 0x21435000 + 4 * index + first
        reset(seed)
        write(0x683b80, '<I', 0x10000)
        sounds.clear()
        additions = []
        snapshots = []
        for slot, height in enumerate([viewport, 768 if viewport == 480 else 480, viewport]):
            kind, text = (first, 641 if first == 1 else 615) if slot == 0 else (3, 616 + slot)
            write(0x89c6d1, '<H', height)
            call(0x48ea80 if kind == 1 else 0x48eae0, text)
            write(base + slot * 45, '<i', 3 - slot)
            additions.append([kind, text, height])
            snapshots.append(snapshot())
        initial = [snapshots, read(0x89bc72, '<I')]
        # Allocation sounds are submitted above addMessage by the live producers.
        assert sounds == [0xe3] * 3
        sounds.clear()
        frames = []
        for visit in range(120):
            if visit == 7:
                write(0x89c6d1, '<H', 1000)
            call(0x431a80)
            call(0x431c40)
            state = snapshot()
            frames.append([[m['height'], m['position'], m['speed'], m['flags']] for m in state['slots'][:3]])
        geometry_cases.append([seed, additions])
        motion.append([initial, frames, sounds.copy()])
js="""import {createMessages,addMessage,stepMessages} from './app/messages.ts';
import {audioRandom} from './app/audio.ts';
let s='';for await (const chunk of process.stdin) s+=chunk;
console.log(JSON.stringify(JSON.parse(s).map(([seed,additions])=>{
 const messages=createMessages(), snapshots=[], sounds=[];
 for(const [type,id,height] of additions) {
   const slot=addMessage(messages,id,()=>seed=audioRandom(seed),height,type);
   messages.slots[slot].age=3-slot;
   snapshots.push(structuredClone(messages));
 }
 const frames=Array.from({length:120},()=>{
   stepMessages(messages,()=>sounds.push(0xe4));
   return messages.slots.slice(0,3).map(m=>[m.height,m.position,m.speed,m.flags]);
 });
 return [[snapshots,seed],frames,sounds];
})));"""
actual = browser(js, geometry_cases)
assert len(actual) == len(motion)
for case, want, got in zip(geometry_cases, motion, actual):
    assert want[0] == got[0], ('allocation', case, want[0], got[0])
    assert len(got[1]) == len(want[1])
    for visit, (a, b) in enumerate(zip(want[1], got[1])):
        assert a == b, ('motion', case, visit, a, b)
    assert want[2] == got[2], ('rebound', case, want[2], got[2])
print(f'PASS: {len(motion) * 3} native allocations across {len(heights)} heights and {len(motion) * 120} three-tab motion visits')

if len(sys.argv)<3:
    print('SKIP: campaign bytecode checks require cpscr010.dat')
    raise SystemExit

# The real original bytecode, head query, spell-stock query and message command.
# Only audio dispatch remains intercepted; no script command is intercepted.
import hashlib
source=Path(sys.argv[2]).read_bytes()
assert hashlib.sha256(source).hexdigest()=='cf694564b0a4a8debbd488b79c0921abf72d9ab9df33e1dc51ce15edf2536901'
original=list(struct.unpack_from('<4096H',source))
codes=[12,1003,*original[1242:1322],1004,1019]
blob=bytearray(source);blob[:8192]=bytes(8192)
struct.pack_into('<'+'H'*len(codes),blob,0,*codes)
cpu.mem_write(tribe,bytes(0xc65));write(tribe+0xc22,'<B',1)
head=0x2009000;cpu.mem_write(head,bytes(256));cpu.mem_write(head+0x2a,b'\6\6')
cpu.mem_write(0x8a03e4,bytes(0x40000));write(0x890394,'<I',head)
cell=(246//2)*128+18//2;write(0x8a03ea+cell*16,'<H',1)
cases=[];expected=[]
for turn in range(64):
    for remaining,stock,busy,lightning_done,bridge_done in [(4,0,0,0,0),(3,1,0,0,0),(0,0,0,0,0),(-1,15,1,0,0),(3,4,0,1,1)]:
        seed=rng.getrandbits(32);reset(seed);sounds.clear()
        write(0x89c6d1,'<I',480);write(0x89d188,'<I',turn)
        write(head+0x6b,'<b',remaining);write(0x96071e+12,'<B',stock)
        variables=[0]*64;variables[29]=busy;variables[38]=lightning_done;variables[43]=bridge_done
        cpu.mem_write(program,bytes(blob));cpu.mem_write(program+0x3000,struct.pack('<64i',*variables))
        call(0x48c6b0,tribe,program)
        expected.append(dict(variables=list(struct.unpack('<64i',cpu.mem_read(program+0x3000,256))),state=snapshot(),randomState=read(0x89bc72,'<I'),sounds=list(sounds)))
        cases.append(dict(turn=turn,remaining=remaining,stock=stock,seed=seed,variables=variables))
js="""import {createWorld,campaignCommand,campaignInternal} from './app/model.ts';
import {runScript} from './app/popscript.ts';import original from './app/original-script.json' with {type:'json'};
const script={...original,codes:[12,1003,...original.codes.slice(1242,1322),1004,1019]};
let input='';for await(const c of process.stdin)input+=c;
console.log(JSON.stringify(JSON.parse(input).map(c=>{
 const w=createWorld();w.ai.variables=c.variables;w.turn=c.turn;w.randomState=c.seed;
 w.shrines.find(s=>s.kind==='lightning').remaining=c.remaining;w.shots.bridge=c.stock;
 runScript(script,w.ai,{turn:w.turn,tribe:1,readInternal:id=>campaignInternal(w,id),command:(op,args)=>campaignCommand(w,op,args)});
 return {variables:w.ai.variables,state:w.messages,randomState:w.randomState,sounds:w.sounds.map(s=>s.cue)};
})));"""
actual=browser(js,cases);assert len(actual)==len(expected)
for c,want,got in zip(cases,expected,actual):assert want==got,(c,want,got)
print(f'PASS: {len(cases)} native discovery-script turns, actual queries, message command and RNG')

# Removal runs the original leaf and list rebuild with type-3 slots only.
reset(1);write(0x89c6d1,'<I',480)
for string_id in (615,616,619):call(0x48eae0,string_id)
before=snapshot();call(0x430fe0,1);expected=snapshot()
actual=browser("""import {removeMessage} from './app/messages.ts';let s='';for await(const c of process.stdin)s+=c;
const state=JSON.parse(s);removeMessage(state,1);console.log(JSON.stringify(state));""",before)
assert actual==expected
print('PASS: native message removal and surviving slots')

# Remaining settlement and vault tutorial branches. Original terrain block has
# its own oracle; skip only that block here, keeping tutorial command order.
level=json.loads((root/'app/level-one.ts').read_text().split('export default ',1)[1].rstrip(';\n'))
write(0x89b7a5,'<256H',*level['markers'])
codes=[12,1003,*original[1080:1370],*original[1470:1505],1004,1019]
blob=bytearray(source);blob[:8192]=bytes(8192);struct.pack_into('<'+'H'*len(codes),blob,0,*codes)
vault=head+256;cpu.mem_write(vault,bytes(256));cpu.mem_write(vault+0x2a,b'\6\6');write(0x890398,'<I',vault)
write(0x8a03ea+((250//2)*128+2//2)*16,'<H',2)
profiles=[([0,0,0,0],[0,0,0,0],4,1,0,0),([4,0,0,0],[0,0,0,0],3,1,1,0),
          ([1,0,0,0],[3,0,0,0],2,0,0,0),([1,1,1,1],[0,0,0,0],0,0,4,0),
          ([1,0,0,0],[0,1,0,1],3,0,1,0),([4,0,0,1],[0,0,0,0],0,0,4,1)]
cases=[];expected=[]
for turn in range(64):
    for complete,unfinished,lightning_remaining,vault_remaining,stock,busy in profiles:
        seed=rng.getrandbits(32);reset(seed);sounds.clear();write(0x89c6d1,'<I',480);write(0x89d188,'<I',turn)
        write(tribe+0x596,'<I',0);write(head+0x6b,'<b',lightning_remaining);write(vault+0x6b,'<b',vault_remaining)
        write(0x96071e+12,'<B',stock);write(0x89ddee+12,'<B',5)
        cpu.mem_write(0x89dd45,bytes(100))
        for model,c,u in zip([1,2,3,7],complete,unfinished):
            write(0x89dd45+model*2,'<h',c);write(0x89dd77+model*2,'<h',c+u)
        variables=[0]*64;variables[29]=busy
        cpu.mem_write(program,bytes(blob));cpu.mem_write(program+0x3000,struct.pack('<64i',*variables));call(0x48c6b0,tribe,program)
        expected.append(dict(variables=list(struct.unpack('<64i',cpu.mem_read(program+0x3000,256))),messages=snapshot(),randomState=read(0x89bc72,'<I'),partial=bool(read(tribe+0x596,'<I')&0x10000),sounds=list(sounds)))
        cases.append(dict(turn=turn,complete=complete,unfinished=unfinished,lightning=lightning_remaining,vault=vault_remaining,stock=stock,busy=busy,seed=seed))
js="""import {createWorld,campaignCommand,campaignInternal} from './app/model.ts';import {runScript} from './app/popscript.ts';
import original from './app/original-script.json' with {type:'json'};
const script={...original,codes:[12,1003,...original.codes.slice(1080,1370),...original.codes.slice(1470,1505),1004,1019]};
let input='';for await(const c of process.stdin)input+=c;
console.log(JSON.stringify(JSON.parse(input).map(c=>{
 const w=createWorld();w.ai.variables=Array(64).fill(0);w.ai.variables[29]=c.busy;w.turn=c.turn;w.randomState=c.seed;w.buildings=[];
 [1,2,3,7].forEach((model,i)=>{for(let n=0;n<c.complete[i]+c.unfinished[i];n++)w.buildings.push({team:'blue',kind:model===7?'camp':'hut',level:model===7?1:model,hp:100,progress:n<c.complete[i]?1:0});});
 w.shrines.find(s=>s.kind==='lightning').remaining=c.lightning;w.shrines.find(s=>s.kind==='vault').remaining=c.vault;w.shots.bridge=c.stock;w.spellCasts[0][12]=5;
 runScript(script,w.ai,{turn:w.turn,tribe:1,readInternal:id=>campaignInternal(w,id),command:(op,args)=>campaignCommand(w,op,args)});
 return {variables:w.ai.variables,messages:w.messages,randomState:w.randomState,partial:w.ai.includeIncompleteBuildings,sounds:w.sounds.map(s=>s.cue)};
})));"""
actual=browser(js,cases);assert len(actual)==len(expected)
for c,want,got in zip(cases,expected,actual):assert want==got,(c,want,got)
print(f'PASS: {len(cases)} native settlement/vault tutorial turns, actual counters, marker command and messages')
