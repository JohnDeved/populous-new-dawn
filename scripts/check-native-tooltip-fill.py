"""Original 00516a00, ordinary M1 Tree and Blast tooltips; place alongside scripts/decomp.py.
Usage: python scripts/check-native-tooltip-fill.py /path/to/data-only-extracted/game
Needs D3DPopTB.exe and data/{f00t3-0.dat,f00t4-0.dat,pal0-c.dat}. Never records fixtures.
"""
import hashlib, importlib.util, json, struct, sys
from pathlib import Path
from decomp import ROOT, native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

game = Path(sys.argv[1])
cpu, identity = native_cpu(game / 'D3DPopTB.exe')
arena, texture, stack, stop = 0x2000000, 0x2100000, 0x2ffd000, 0x2ffe000
cpu.mem_map(arena, 0x1000000)
def put(addr, fmt, *values): cpu.mem_write(addr, struct.pack('<' + fmt, *values))
def get(addr, fmt): return struct.unpack('<' + fmt, cpu.mem_read(addr, struct.calcsize('<' + fmt)))
spec = importlib.util.spec_from_file_location('assets', ROOT / 'scripts/import-original.py')
assets = importlib.util.module_from_spec(spec); spec.loader.exec_module(assets)
hud = json.loads((ROOT / 'app/original-hud.json').read_text())
meta = json.loads((ROOT / 'app/original-tooltips.json').read_text())
pal = (game / 'data/pal0-c.dat').read_bytes()
assert hashlib.sha256(pal).hexdigest() == meta['paletteSha256']
assert list(pal[4*152:4*152+3]) == meta['background'] == [191,111,23]
cpu.mem_write(0xd05528, pal)
for font in (3,4):
    name = f'data/f00t{font}-0.dat'
    raw = (game / name).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == hud['sha256'][name]
    base = arena + font * 0x1000
    put(0x87cbd0 + font*4, 'I', base)
    for i,(w,h,_) in enumerate(assets.sprites(raw,pal)): put(base+i*8,'IHH',0,w,h)
put(0x5ce0bc,'I',texture); put(0x684218,'I',1)
put(0x5da078,'I',0); put(0x5da074,'I',0); put(0x89bc6a,'B',0)
def tap(cpu, address, size, user):
    sp, = (cpu.reg_read(UC_X86_REG_ESP),)
    ret, = get(sp,'I')
    if address == 0x4a24c0:
        windows.append(get(sp+4,'5i')); return  # Do not intercept original Window composer.
    if address == 0x516a00:
        leaves.append((ret,get(0x5da078,'I')[0],get(0x5da074,'I')[0])); return
    if address == 0x47d980:
        *ptrs,tex,flags = get(sp+4,'6I')
        assert (ret,tex,flags) == (0x516b6e,0,0)
        quads.append([(*get(p,'2f'),get(p+16,'I')[0]) for p in ptrs])
    elif address == 0x516170:
        entry,out_bank,out_index = get(sp+4,'3I')
        bank = (entry-arena)//0x1000
        index = (entry-arena-bank*0x1000)//8
        assert bank in (3,4) and 0 <= index < 224
        put(out_bank,'I',bank); put(out_index,'I',index)
    elif address == 0x47dc50: glyphs.append(1)
    else: assert address == 0x4a1f50  # Border after fill is outside the check.
    cpu.reg_write(UC_X86_REG_EAX,0); cpu.reg_write(UC_X86_REG_EIP,ret)
    cpu.reg_write(UC_X86_REG_ESP,sp+(28 if address in (0x47dc50,0x47d980) else 4))
for a in (0x4a24c0,0x516a00,0x47d980,0x516170,0x47dc50,0x4a1f50):
    cpu.hook_add(UC_HOOK_CODE,tap,begin=a,end=a)
assert identity['sha256'] == meta['executableSha256']
cases = [(835, width, height, width//2, height//2, expected, 49)
         for width,height,expected in [(640,480,(150,20)),(1080,800,(260,38))]]
# English 814 after ordinary HUD acquisition. Include the font switch and edge clamps.
for width,height,w,h,n in [
    (640,480,180,10,33), (800,600,180,10,33), (800,601,170,38,32),
    (1024,768,168,38,32), (1280,720,170,38,32), (1366,768,170,38,32),
    (1440,1000,180,38,32), (1920,1080,310,19,33),
]:
    for mx,my in [(0,0), (1,1), (27,351), (100,351), (width//2,height//2), (width-1,height-1)]:
        cases.append((814,width,height,mx,my,(w,h),n))
for message,width,height,mx,my,expected,count in cases:
    windows=[]; leaves=[]; quads=[]; glyphs=[]
    put(0x89c6cf,'HH',width,height); put(0x68b69d,'I',1); put(0x68c6c0,'B',0)
    put(0x684208,'ii',mx,my)
    cpu.mem_write(0x68b6a1,(meta['strings'][str(message)]+'\0').encode('utf-16le'))
    put(stack,'I',stop); cpu.reg_write(UC_X86_REG_ESP,stack); cpu.emu_start(0x44a2f0,stop,count=5000000)
    assert cpu.reg_read(UC_X86_REG_EIP)==stop and len(windows)==1
    x,y,w,h,index=windows[0]
    assert (w,h)==expected and index&255==152 and len(glyphs)==count
    assert (x,y)==(min(width-w,max(0,mx+8-w//2)),min(height-h,my+20))
    assert leaves==[(0x4a2512,0,0)]
    points=[(x-4,y-4),(x+w+3,y-4),(x+w+3,y+h+3),(x-4,y+h+3)]
    assert quads==[[(xx,yy,0xffbf6f17) for xx,yy in points]]
    print(json.dumps({'message':message,'pointer':[mx,my],'screen':[width,height],'content':[w,h],'quad':quads[0],'glyphs':len(glyphs)}))
