"""From repo root: python -B THIS.py EXE --trace NEW.json.

Mission 10 legal placement parameters and completed second-harvest state are
supplied. Execute placement through class-9 initialization, then supply that
single plan's tribe-chain membership. Command 7 builds the real delivery
helper, selects a candidate and requests a route. No route solver is executed.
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
from decomp import configure_native_constants, load_native_shapes, native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('exe', type=Path)
parser.add_argument('--trace', type=Path, required=True)
args = parser.parse_args()
exe = args.exe.resolve()
inputs = {
    'd3dpoptb.exe': '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f',
    'levels/levl2010.dat': '0b0e073e0214597db814d3b69ba565127ea3df58cf5f46e6796466b7059c9f5d',
    'levels/levl2010.hdr': '2576ff6cddb23ff12afe86c9fc5b8680a035947f1f1e583568c95ea8be4f7bbb',
    'levels/constant.dat': 'e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24',
    'objects/objs0-2.dat': 'e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d',
    'objects/shapes.dat': 'ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849',
}
for path, digest in inputs.items():
    source = exe if path == 'd3dpoptb.exe' else exe.parent / path
    assert hashlib.sha256(source.read_bytes()).hexdigest() == digest, path
level = (exe.parent / 'levels/levl2010.dat').read_bytes()
assert (exe.parent / 'levels/levl2010.hdr').read_bytes()[97] == 0  # 0040c670 resolves to bank 2.
tree = struct.unpack_from('<BBBHH', level, 0x14043 + 161 * 55)
assert tree == (2, 5, 255, 7936, 3328)
OBJECTS, SHAPES, P, ORDER = 0x2000000, 0x2004000, 0x2008000, 0x2008100
PARAMS, POINT, STACK, STOP = 0x2008200, 0x2008300, 0x203d000, 0x203e000
TRIBES, POOL, LAND = 0x89d1c8, 0x890390, 0x8a03e4
ANCHOR, ORIGIN, CLASS9_CENTER, ENTRANCE = 0xec26, 0xe822, (9984, 60672), (9984, 59776)
ORDER_POINT = (8064, 3456)

def run(tribe):
    cpu, identity = native_cpu(exe)
    assert identity['sha256'] == inputs['d3dpoptb.exe']
    configure_native_constants(cpu, exe)
    cpu.mem_map(OBJECTS, 0x40000)
    load_native_shapes(cpu, exe, OBJECTS, SHAPES)
    def write(a, fmt, *values):
        cpu.mem_write(a, struct.pack('<' + fmt, *values))
    def read(a, fmt):
        return struct.unpack('<' + fmt, cpu.mem_read(a, struct.calcsize('<' + fmt)))[0]
    def xy(a):
        return struct.unpack('<HH', cpu.mem_read(a, 4))
    def rows(helper):
        count = read(helper + 0x61, 'h')
        assert 0 <= count <= 16, count
        return [struct.unpack('<Hbb', cpu.mem_read(helper + 0x68 + i * 4, 4)) for i in range(count)]
    def call(pc, *values, until=STOP):
        write(STACK, 'I' * (1 + len(values)), STOP, *values)
        cpu.reg_write(UC_X86_REG_ESP, STACK)
        try:
            cpu.emu_start(pc, until, count=2000000, timeout=3000000)
            assert cpu.reg_read(UC_X86_REG_EIP) == until
        except Exception as error:
            raise RuntimeError((hex(pc), hex(cpu.reg_read(UC_X86_REG_EIP)), tribe, events)) from error
        return cpu.reg_read(UC_X86_REG_EAX)

    events = []
    leaves = {0x4ba7a0: 'placement overlay', 0x4d4040: 'person animation',
              0x4e9d80: 'route request'}
    entries = {0x4ed8a0, 0x4b8070, 0x4b8220, 0x4b9fc0, 0x500a30, 0x5032a0,
               0x503316, 0x40b4f0, 0x50333d, 0x4a77d0, 0x5034e0, 0x434418}
    def watch(c, pc, size, data):
        sp = c.reg_read(UC_X86_REG_ESP)
        def arg(n):
            return read(sp + 4 * n, 'I')
        event = dict(pc=f'{pc:08x}')
        if pc == 0x4ed8a0:
            event.update(caller=f'{read(sp, "I") - 5:08x}', unitClass=arg(1)&255,
                         model=arg(2)&255, tribe=arg(3)&255, position=xy(arg(4)))
        elif pc == 0x5032a0:
            event.update(helper=read(arg(1) + 0x24, 'H'), position=xy(arg(1) + 0x3d))
        elif pc == 0x503316:
            event.update(distance=c.reg_read(UC_X86_REG_EAX))
        elif pc == 0x40b4f0:
            event.update(candidate=read(arg(1) + 0x24,'H'), capacityOut=arg(2), workOut=arg(3),
                         entranceOut=arg(4), weightOut=arg(5))
        elif pc == 0x50333d:
            prev = next(e for e in reversed(events) if e['pc'] == '0040b4f0')
            event.update(deficit=c.reg_read(UC_X86_REG_EAX), capacity=read(prev['capacityOut'], 'I'),
                         work=read(prev['workOut'], 'i'), entranceWood=read(prev['entranceOut'], 'i'),
                         weight=read(prev['weightOut'], 'B'))
        elif pc == 0x4a77d0:
            event.update(point=xy(arg(1)))
        elif pc == 0x5034e0:
            event.update(slots=rows(arg(1)), helper=read(arg(1) + 0x24, 'H'))
        elif pc == 0x434418:
            selected = c.reg_read(UC_X86_REG_EAX)
            event.update(selected=read(selected + 0x24,'H') if selected else None)
        elif pc == 0x4e9d80:
            assert read(sp,'I') == 0x434458
            event.update(person=read(arg(1) + 0x24,'H'), point=xy(arg(2)))
        if pc in leaves:
            event['intercept'] = leaves[pc]
            c.reg_write(UC_X86_REG_EAX, 0)
            c.reg_write(UC_X86_REG_EIP, read(sp,'I'))
            c.reg_write(UC_X86_REG_ESP, sp+4)
        events.append(event)

    for pc in entries | set(leaves):
        cpu.hook_add(UC_HOOK_CODE, watch, begin=pc, end=pc)
    for pc in (0x4ed820, 0x4ed880, 0x4ee300):
        call(pc)
    terrain = bytearray(16*16384)
    for i, value in enumerate(struct.unpack_from('<16384h', level)):
        struct.pack_into('<h', terrain, i*16+4, value)
    cpu.mem_write(LAND, bytes(terrain))
    assert read(0x5a7228 + 76, 'H') == 107 and read(OBJECTS + 107*54 + 44, 'B') == 39
    write(0x892443, 'I', PARAMS)
    # Stop on the return from the actual allocator, before flags, plan UI and map publication.
    plan = call(0x4b9190, ANCHOR, 1, 0, tribe, 2, until=0x4b935e)
    assert plan and xy(plan + 0x3d) == CLASS9_CENTER, (hex(plan), xy(plan + 0x3d), events)
    slot = read(plan + 0x24, 'H')
    assert (read(plan + 0x2a, 'B'), read(plan + 0x2c, 'B'), read(plan + 0x2f, 'B'),
            read(plan + 0x68, 'H'), read(plan + 0x9b, 'B'), read(plan + 0x9e, 'B'),
            read(plan + 0x96, 'h')) == (9, 1, tribe, ORIGIN, 39, 1, 0)
    assert (read(plan + 0x49,'H'),read(plan + 0x4d,'H')) == (9728, 60416)
    call(0x4b9fc0, plan, POINT)
    assert xy(POINT) == ENTRANCE, xy(POINT)
    # Explicit fixture boundary: one owner's shape chain, without other mission objects.
    head = TRIBES + tribe*0xc65 + 0x889
    old_head = read(head,'I')
    assert old_head in (0, plan)
    write(head,'I',plan)
    write(plan+8,'I',0)
    placement = list(events)
    events.clear()

    # Start on the post-transfer visit demonstrated by the separate four-case trace.
    write(P+0x24, 'H', 120)
    write(P+0x2a, 'BBBBBB', 1,2,10,4,11,0)
    write(P+0x30, 'B', 2)
    write(P+0x3d, 'HHh', *tree[3:], 0)
    write(P+0xc, 'I', 0x40000000)
    write(P+0x78, 'h', 100)
    write(P+0x72, 'H', 109)
    write(ORDER, 'BBHHHH', 7,0x84,1,0,*ORDER_POINT)
    result = call(0x4340a0, P, ORDER) & 255
    helper_id = read(ORDER+4, 'H')
    helper = read(POOL+helper_id*4, 'I')
    assert helper_id and (read(helper+0x2a,'B'),read(helper+0x2b,'B'),read(helper+0x2f,'B')) == (10,18,0)
    assert xy(helper+0x3d) == ORDER_POINT
    return dict(planTribe=tribe, nativeSlot=slot, authoredTree=tree, helperSlot=helper_id,
                nativePlanPosition=xy(plan+0x3d), entrance=xy(POINT), priorShapeChainHead=old_head,
                placement=placement, events=list(events), result=result, finalSlots=rows(helper),
                currentTarget=read(P+0x72,'H'), phase=read(P+0x2d,'B'), cargo=read(P+0x78,'h'))

cases = [run(t) for t in (0,1)]
with args.trace.open('x') as out:
    json.dump(dict(inputs=inputs, browserPlanId=1023, browserMeshCenter=[9964,60656],
                   browserPlacementTurn=148, cases=cases), out)
    out.write('\n')
for case in cases:
    own = case['planTribe'] == 0
    calls = case['events']
    def at(pc):
        return [e for e in calls if e['pc'] == pc]
    assert len(at('005032a0')) == len(at('005034e0')) == 1
    assert at('004ed8a0')[0]['caller'] == '004343d7'
    assert at('00434418')[0]['selected'] == (case['nativeSlot'] if own else None)
    assert case['cargo'] == 100 and case['phase'] == 4 and case['result'] == (0 if own else 1)
    if own:
        assert len(at('00503316')) == 1 and at('00503316')[0]['distance'] <= 0x2800
        assert at('0050333d') == [dict(pc='0050333d',deficit=300,capacity=300,work=0,entranceWood=0,weight=1)]
        assert at('004a77d0')[0]['point'] == ENTRANCE
        before = at('005034e0')[0]['slots']
        assert len(before) == 1 and before[0][0] == case['nativeSlot']
        assert case['finalSlots'] == [(before[0][0], before[0][1], before[0][2]+1)]
        assert case['currentTarget'] == case['nativeSlot'] and at('004e9d80')[0]['point'] == ENTRANCE
    else:
        assert not at('00503316') and not at('0050333d') and not at('004e9d80')
        assert not at('005034e0')[0]['slots'] and not case['finalSlots']
print('PASS: original phase-4 helper selected the Blue Hut plan and requested its entrance; rival plan excluded')
