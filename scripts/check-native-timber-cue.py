"""From repo root: python -B THIS.py EXE --trace NEW.json.
Run native harvest phase 3 through cue enqueue, frame gating and playback request.
Supply a reached tree, animation list, UI/audio settings, listener and device replies.
Arrival controls start at the phase 2 goal with 100 timber and intercept footprint writes.
The scheduler order is supplied, as are the initial frames and counters.
Supply the listed alternative frames, object changes and owner invalidation separately.
No Windows, physical device, real-time cadence, route solver or full world loop.
"""
import argparse
import ctypes
import hashlib
import json
import struct
import sys
from pathlib import Path

if sys.platform == 'darwin':
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b'hw.cachelinesize', ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit('Native probe blocked: hw.cachelinesize unavailable to this Python process')

sys.path.insert(0, str(Path.cwd() / 'scripts'))
import unicorn
from decomp import configure_native_constants, native_cpu
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_ECX

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('exe', type=Path)
parser.add_argument('--trace', type=Path, required=True)
args = parser.parse_args()
exe = args.exe.resolve()
inputs = {
    'd3dpoptb.exe': '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f',
    'levels/constant.dat': 'e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24',
    'data/vstart-0.ani': '64a8975f234aa67eafc4d4d9edd7cc4aeba9f5743d028d8203e0c67ca199a1aa',
    'data/vfra-0.ani': 'c91720da3c636fb74cb749c5f8747ae884c1d76dbeed4b845f5a199ef1a55258',
}
for path, digest in inputs.items():
    source = exe if path == 'd3dpoptb.exe' else exe.parent / path
    assert hashlib.sha256(source.read_bytes()).hexdigest() == digest, path

P, TREE, ORDER, DEVICE = 0x2000000, 0x2001000, 0x938830 + 110, 0x2006000
VT, STUB, COUNTS, STACK, STOP = 0x2006100, 0x2007000, 0x2008000, 0x203d000, 0x203e000
HEAD, CUE, TRIBE = 0x89ce6d, 0x5acf6c, 0x89d1c8
starts = struct.iter_unpack('<HH', (exe.parent / 'data/vstart-0.ani').read_bytes())
frames = list(struct.iter_unpack('<HBBBBH', (exe.parent / 'data/vfra-0.ani').read_bytes()))
counts = []
for start, _ in starts:
    frame, seen = start, set()
    while frame and frame not in seen:
        seen.add(frame)
        frame = frames[frame][-1]
    assert frame in (0, start)
    counts.append(len(seen) & 255)

def probe(name, initial=0, seed=123):
    cpu, _ = native_cpu(exe)
    configure_native_constants(cpu, exe)
    cpu.mem_map(P, 0x40000)
    cpu.mem_map(0, 0x1000)  # Win32 SEH fs:[0]
    def write(a, fmt, *values):
        cpu.mem_write(a, struct.pack('<' + fmt, *values))
    def read(a, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(a, struct.calcsize('<' + fmt)))[0]
    def call(a, *params):
        write(STACK, 'I' * (1 + len(params)), STOP, *params)
        cpu.reg_write(UC_X86_REG_ESP, STACK)
        try:
            cpu.emu_start(a, STOP, count=100000)
        except Exception:
            print(name, hex(a), hex(cpu.reg_read(UC_X86_REG_EIP)), steps[-2:], events)
            raise
        assert cpu.reg_read(UC_X86_REG_EIP) == STOP
    steps, events, allocated = [], [], {}
    # Observe original calls in place. Footprints, allocator, clock and device calls return early.
    observers = {0x4d50d0:0, 0x4d4040:2, 0x4ee700:3, 0x48a050:3,
                 0x48abb0:0, 0x48b100:0, 0x48ae00:1, 0x48ad50:1, 0x48c0c0:0,
                 0x48be50:0, 0x4ee7b0:1}
    slots = {0x14:2, 0x18:2, 0x1c:2, 0x20:1}
    def hook(c, a, size, data):
        sp = c.reg_read(UC_X86_REG_ESP)
        def params(n):
            return [read(sp + 4*(i+1)) for i in range(n)]
        if a in observers:
            events.append([hex(a)] + params(observers[a]))
            return
        result, pop = 0, 0
        if a == 0x4bf630:
            events.append(['footprint',params(1)[0]])
        elif a == 0x55aca0:
            length, = params(1)
            result = 0x2010000 + 0x100 * len(allocated)
            assert length <= 256
            allocated[result] = length
            events.append(['new', length, result])
        elif a == 0x55ad50:
            addr, = params(1)
            assert addr in allocated
            events.append(['free', addr])
        elif a == STUB:
            result = 1000
            events.append(['GetTickCount', result])
        else:
            offset = a - STUB
            assert c.reg_read(UC_X86_REG_ECX) == DEVICE
            pop = slots[offset]*4
            if offset == 0x18:
                result = 12345
            if name == "reject" and offset == 0x20:
                result = 1
            event = ["device+" + hex(offset), params(slots[offset]), result]
            if offset in (0x18, 0x1c):
                param = params(2)[1]
                assert read(param + 0x84) == read(HEAD)
                assert read(param + 0x8c) == read(read(HEAD) + 0x1c)
                assert read(param) == read(read(HEAD) + 14, 'H')
                event.append(dict(sample=read(param), voice=read(param+0x84), callback=read(param+0x8c)))
            events.append(event)
        c.reg_write(UC_X86_REG_EAX, result)
        c.reg_write(UC_X86_REG_EIP, read(sp))
        c.reg_write(UC_X86_REG_ESP, sp + 4 + pop)
    for a in [*observers, 0x4bf630, 0x55aca0, 0x55ad50, STUB, *(STUB+i for i in slots)]:
        cpu.hook_add(unicorn.UC_HOOK_CODE, hook, begin=a, end=a)
    write(0xd0c784, 'I', STUB)
    write(0x89ce71, 'I', DEVICE)
    write(DEVICE, 'I', VT)
    for offset in slots:
        write(VT+offset, 'I', STUB+offset)
    # Supply the same loaded frame counts as scripts/check-native-animation.py.
    write(0x59df44, 'I', COUNTS)
    for i, count in enumerate(counts):
        write(COUNTS + 6*i + 1, 'B', count)
    write(0x890324, 'I', P)
    write(0x890330, 'I', 0)
    write(0x890390 + 4*120, 'I', P)
    write(0x890390 + 4*109, 'I', TREE)
    write(P+0x24, 'H', 120)
    write(P+0x2a, 'BBBBBBB', 1,2,10,3,10,0,2)
    write(P+0x39, 'B', initial)
    write(P+0x3d, 'HHh', 7936,3328,0)
    write(P+0xc, 'I', 0x40000000)
    write(P+0x72, 'H', 109)
    write(P+0x78, 'h', 100)
    write(ORDER, 'BBHHHH', 7,0x84,1,0,8064,3456)
    write(TREE+0x24, 'H', 109)
    write(TREE+0x2a, 'BBBBBB', 5,2,1,0,0,255)
    write(TREE+0x84, 'h', 400)
    # Synthetic interface, sound switches and listener near the worker.
    write(0xafc2f4, 'I', 0x2005000)
    write(0x5cdc40, 'I', 1)
    write(0x895daf, 'BB', 1,1)
    write(0x895db2, 'B', int(name != 'disabled'))
    write(0x89c661, 'B', 0)
    write(0x89c6c1, 'H', 0)
    write(0x89ce36, 'B', 0)
    write(0x89c6f0, 'B', 0)
    write(0x74a350, 'I', TRIBE)
    write(TRIBE+0x24, 'HHh', 7936,7424,0)
    write(TRIBE+0x32, 'H', 0)
    write(0x89bc72, 'I', seed)
    write(0x89d178, 'I', 789)
    write(HEAD, 'I', 0)
    assert cpu.mem_read(CUE, 12).hex() == '100010000105058000007f00'
    def snap(label):
        v = read(HEAD)
        frame = dict(op=label, obj=read(P+0x33,'H'), f1=read(P+0x37,'H'), f2=read(P+0x39,'B'),
                     timer=read(P+0x70,'h'), ownerFlag=read(P+0x10)&16, count=read(CUE+9,'B'),
                     rng=[read(0x89bc72),read(0x89d178)], events=list(events))
        if v:
            frame.update(owner=read(v+12,'H'), sample=read(v+14,'H'), cue=read(v+16,'H'),
                         flags=hex(read(v+24,'H')), bound=read(v+26,'H'), handle=read(v+8))
        steps.append(frame)
        events.clear()
        return frame
    def rng(value):
        t = (value * 0x24a1 + 0x24df) & 0xffffffff
        return (t >> 13) | ((t << 19) & 0xffffffff)
    def advance():
        call(0x4ee770)
        s = snap('animation')
        assert s['events'] == [['0x4ee7b0', P]]
        return s
    def pump(expected):
        before = steps[-1]
        call(0x48a900)
        s = snap('audio')
        names = [e[0] for e in s['events']]
        wanted = {
            'wait': [],
            'play': ['0x48ae00','new','0x48c0c0','0x48be50','device+0x1c','device+0x18','device+0x20'],
            'cancel': ['0x48ad50','free'],
            'retire': ['0x48ad50','free','free'],
            'rearm': ['free'],
            'playing': ['0x48b100','device+0x14'],
        }
        wanted['reject'] = wanted['play'] + wanted['retire']
        assert names == wanted[expected], (name, expected, s)
        if expected in ('play','reject'):
            r = rng(before['rng'][0])
            assert s['events'][5][3]['sample'] == 16 + r % 5
        else:
            r = before['rng'][0]
        assert s['rng'] == [r,saved_game_rng]
        if expected in ('cancel','retire','reject'):
            assert 'cue' not in s and s['count'] == 0 and not read(HEAD)
            if name not in ('owner-dead','owner-empty'):
                assert not s['ownerFlag']
        else:
            assert s['count'] == 1 and s['ownerFlag'] == 16 and s['bound'] == 88
            if expected in ('play','playing'):
                assert s['flags'] == '0x110' and s['handle'] == 12345
            else:
                assert s['flags'] == '0x118'
        return s

    # A reached carry route advances once between the arrival and work visits.
    # The movement initializer consumes one game RNG draw before audio begins.
    if name.startswith('arrival'):
        write(P+0x2d,'BB',2,10)
        write(P+0xc,'I',0)
        write(P+0x4f,'HH',7936,3328)
        call(0x4d4f40,P)
        first = snap('carry')
        assert first['obj'] == 72 and first['f2'] == initial, first
        call(0x4340a0,P,ORDER)
        assert read(P+0x2d,'B')==3 and read(P+0xc)&0x40000000
        assert not read(HEAD)
        snap('at tree')
        call(0x48a900)
        call(0x4ee770)
        mid=snap('between visits')
        assert mid['events']==[['0x4ee7b0',P],['footprint',P]], mid
        initial=(initial+1)%4
        assert mid['f2']==initial and mid['obj']==72,mid
        write(P+0x2e,'B',11)
    snap('supplied')
    call(0x4340a0, P, ORDER)
    s = snap('harvest')
    saved_game_rng = rng(789) if name.startswith('arrival') else 789
    assert s['timer'] == 19 and s['obj'] == 88 and s['f2'] == initial, s
    assert ['0x48a050', P, 1, 16] in s['events']
    assert s["events"][:4] == [["0x4d50d0"],["0x4d4040",P,27],["0x4ee700",P+0x33,14,88],["0x48a050",P,1,16]]
    if name == 'disabled':
        assert not read(HEAD) and s['count'] == s['ownerFlag'] == 0 and s['rng'] == [seed,789]
        return steps
    assert (s['owner'],s['cue'],s['bound'],s['flags']) == (120,1,88,'0x118')
    assert s['rng'] == [rng(seed),saved_game_rng] and s['sample'] == 16 + rng(seed) % 5
    # 004a4960 invokes audio before conditional animation. Drive both explicitly.
    assert counts[88] == 4
    if name in ('owner-dead','owner-empty'):
        if name == 'owner-dead':
            write(P+12, 'I', read(P+12) | 1)
        else:
            write(P+0x2a, 'B', 0)
        snap('supply-' + name)
        pump('cancel')
    elif name in ('changed','restore'):
        write(P+0x33, 'H', 96)
        snap('supply-object96')
        pump('wait')
        assert advance()['f2'] == 1
        if name == 'restore':
            write(P+0x33, 'H', 88)
            snap('supply-object88')
            pump('play')
        else:
            pump('cancel')
    else:
        for i in range((1 - initial) % 4):
            pump('wait')
            assert advance()['f2'] == (initial+i+1) % 4
        assert read(P+0x39, 'B') == 1
        pump('reject' if name == 'reject' else 'play')
        if name in ('repeat','finished-changed'):
            if name == 'finished-changed':
                write(P+0x33, 'H', 96)
                snap('supply-object96')
            pump('playing')
            v = read(HEAD)
            cb = read(v+0x1c)
            # Fire the callback from the object the device received. Timing is supplied.
            end = read(read(cb)+4)
            assert end == 0x48c080
            cpu.reg_write(UC_X86_REG_ECX, cb)
            call(end, read(v+8), v)
            assert snap('supplied-end-callback')['flags'] == '0x130'
            if name == 'finished-changed':
                pump('retire')
            else:
                advance()
                pump('rearm')
                assert read(v+0x1c) == 0
                for f in (3,0,1):
                    pump('wait')
                    assert advance()['f2'] == f
                pump('play')
    return steps

cases = {'frame'+str(i):probe('frame'+str(i), initial=i) for i in range(4)}
for i in range(4):
    cases['arrival'+str(i)] = probe('arrival'+str(i), initial=i)
for key in ('disabled','owner-dead','owner-empty','changed','restore','reject','repeat','finished-changed'):
    cases[key] = probe(key)
for seed in (0,1,3,5,11):
    cases['seed'+str(seed)] = probe('seed'+str(seed), initial=1, seed=seed)
samples = sorted({s['sample'] for steps in cases.values() for s in steps
                  if s.get('flags') == '0x110'})
assert samples == [16,17,18,19,20]
print('cases',len(cases),'samples',samples)
data = dict(inputs=inputs, python=sys.version.split()[0], unicorn=unicorn.__version__,
            cacheLine=line.value if sys.platform == 'darwin' else None,
            workFrameCount=counts[88], samples=samples, cases=cases)
with args.trace.open('x') as out:
    json.dump(data, out, indent=2)
    out.write('\n')
