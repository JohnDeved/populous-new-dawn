"""From repo root: python -B THIS.py EXE --trace NEW.json.

Mission 10 legal placement parameters and completed second-harvest state are
supplied. Execute placement through class-9 initialization, then supply that
single plan's tribe-chain membership. Command 7 builds the real delivery
helper, selects a candidate and requests a route. Supply the requested goals,
person positions and counters at the route boundary. The original dispatcher
runs through arrival, deposit, exit and order retirement. The failed-allocation
control forces the log allocator to return null. UI, animation and sound sinks
are intercepted. The competition controls independently supply three Blue
plan positions, chain order, completed work and six callers on one order.
They stop after the selected entrance requests.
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
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EDI, UC_X86_REG_EIP, UC_X86_REG_ESP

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
OBJECTS, SHAPES, P = 0x2000000, 0x2004000, 0x2008000
SECOND = 11
ORDER = 0x938830 + SECOND * 10
PARAMS, POINT, STACK, STOP = 0x2008200, 0x2008300, 0x203d000, 0x203e000
TRIBES, POOL, LAND = 0x89d1c8, 0x890390, 0x8a03e4
ANCHOR, ORIGIN, CLASS9_CENTER, ENTRANCE = 0xec26, 0xe822, (9984, 60672), (9984, 59776)
ORDER_POINT = (8064, 3456)

def run(tribe, fail_log=False, seed=0, competition=None):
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

    write(0x89d178, 'I', seed)
    events = []
    leaves = {0x4ba7a0: 'placement overlay', 0x4d4040: 'person animation',
              0x4e9d80: 'route request', 0x48a050: 'sound request'}
    entries = {0x4ed8a0, 0x4b8070, 0x4b8220, 0x4b9fc0, 0x500a30, 0x5032a0,
               0x503316, 0x40b4f0, 0x50333d, 0x4a77d0, 0x5034e0, 0x434418,
               0x4340a0, 0x43276d, 0x4d58c0, 0x4d58e8, 0x4d3ff0, 0x409dd0,
               0x4364d0, 0x4366b0, 0x4ef180, 0x4a6cc0, 0x4a8ce0, 0x4a6d00, 0x4a6d44}
    def watch(c, pc, size, data):
        sp = c.reg_read(UC_X86_REG_ESP)
        def arg(n):
            return read(sp + 4 * n, 'I')
        event = dict(pc=f'{pc:08x}')
        if pc == 0x4ed8a0:
            event.update(caller=f'{read(sp, "I") - 5:08x}', unitClass=arg(1)&255,
                         model=arg(2)&255, tribe=arg(3)&255, position=xy(arg(4)))
            if fail_log and event['unitClass'] == 5:
                assert event['model'] == 11 and arg(4) == P + 0x3d
                event['intercept'] = 'log allocation failure'
        elif pc in (0x4a6cc0, 0x4a8ce0, 0x4a6d00, 0x4a6d44):
            if pc == 0x4a6cc0:
                position = arg(1) + 0x3d
            elif pc == 0x4a8ce0:
                position = arg(1)
            else:
                position = c.reg_read(UC_X86_REG_EDI)
            event.update(position=xy(position), rng=read(0x89d178, 'I'))
        elif pc == 0x4d58c0:
            assert (arg(1), arg(2)) == (P, 0)
            event.update(cargo=read(P + 0x78, 'h'), position=xy(P + 0x3d))
        elif pc == 0x4d58e8:
            log = c.reg_read(UC_X86_REG_EAX)
            event.update(allocated=bool(log), rng=read(0x89d178, 'I'))
            if log:
                event.update(slot=read(log + 0x24, 'H'), position=xy(log + 0x3d),
                             model=read(log + 0x2b, 'B'), wood=read(log + 0x84, 'h'))
        elif pc == 0x4d3ff0:
            event.update(animation=arg(2) & 65535)
        elif pc == 0x48a050:
            event.update(cue=arg(2), flags=arg(3), person=read(arg(1) + 0x24, 'H'))
        elif pc == 0x43276d:
            event.update(result=c.reg_read(UC_X86_REG_EAX) & 255)
        elif pc == 0x4364d0:
            event.update(slot=arg(2) & 255)
        elif pc == 0x4ef180:
            event.update(retired=read(arg(1) + 0x24,'H'))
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
            helper = arg(1)
            assert (read(helper+0x2a,'B'),read(helper+0x2b,'B'),read(helper+0x2f,'B')) == (10,18,0)
            assert xy(helper+0x3d) == ORDER_POINT
            event.update(slots=rows(helper), helper=read(helper + 0x24, 'H'))
        elif pc == 0x434418:
            selected = c.reg_read(UC_X86_REG_EAX)
            helper = read(POOL + 4 * read(ORDER + 4, 'H'), 'I')
            event.update(selected=read(selected + 0x24,'H') if selected else None, slots=rows(helper))
        elif pc == 0x4e9d80:
            assert read(sp, 'I') in (0x434458, 0x4345ab)
            assert arg(1) == read(POOL + 4 * read(arg(1) + 0x24, 'H'), 'I')
            write(arg(1) + 0x4f, 'HH', *xy(arg(2)))
            event.update(person=read(arg(1) + 0x24,'H'), point=xy(arg(2)))
        if pc in leaves:
            event['intercept'] = leaves[pc]
        if 'intercept' in event:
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
    # Supply an all-standable walk mask for the scenery allocator's cell admission.
    write(0x96aa74, 'I', 0x96aaba)
    cpu.mem_write(0x96aaba, bytes([255]) * 8192)
    assert read(0x5a7228 + 76, 'H') == 107 and read(OBJECTS + 107*54 + 44, 'B') == 39
    write(0x892443, 'I', PARAMS)
    if competition:
        return compete(competition, call, read, write, xy, events)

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
    write(P + 0xa6, 'BB', 1, 7)
    write(P + 0x8b, 'HH', 0, SECOND)
    write(0x96aa7a, 'H', 1)
    write(POOL + 120*4, 'I', P)
    visits = []
    def visit(counter, pos):
        events.clear()
        write(P + 0x2e, 'B', counter)
        write(P + 0x3d, 'HH', *pos)
        rng = read(0x89d178, 'I')
        result = call(0x432590, P) & 255
        row = dict(rngBefore=rng, rngAfter=read(0x89d178, 'I'),
                   counter=counter, position=pos, goal=xy(P + 0x4f), result=result,
                   events=list(events), cargo=read(P + 0x78, 'h'), phase=read(P + 0x2d, 'B'),
                   entry=bool(read(P + 0xc,'I') & 0x40000000), order=read(P + 0x8d,'H'),
                   refs=read(ORDER + 2, 'H'), active=read(0x96aa7a, 'H'),
                   work=read(plan + 0x96,'h'))
        visits.append(row)
        return row

    visit(11, tree[3:])
    result = next(e['result'] for e in events if e['pc'] == '0043276d')
    helper_id = read(ORDER+4, 'H')
    helper = read(POOL+helper_id*4, 'I')
    assert helper_id == next(e['helper'] for e in events if e['pc'] == '005034e0')
    case = dict(seed=seed, planTribe=tribe, failLog=fail_log, visits=visits, nativeSlot=slot, authoredTree=tree, helperSlot=helper_id,
                nativePlanPosition=xy(plan+0x3d), entrance=xy(POINT), priorShapeChainHead=old_head,
                placement=placement, events=list(events), result=result,
                currentTarget=read(P+0x72,'H'), phase=read(P+0x2d,'B'), cargo=read(P+0x78,'h'))

    if tribe == 0:
        x, y = ENTRANCE
        visit(12, (x + 112, y))
        visit(13, ENTRANCE)
        visit(14, (x, y - 112))
        visit(15, ENTRANCE)
        near = (x + 111, y - 111)
        visit(16, near)
        drop = visit(17, near)
        case['entranceWood'] = call(0x4a77d0, POINT)
        exit_x, exit_y = drop['goal']
        visit(18, (exit_x, exit_y + 112))
        visit(19, drop['goal'])
        visit(20, (exit_x - 111, exit_y + 111))
    case['retiredHelperClass'] = read(helper + 0x2a, 'B')
    return case

# Test selection independently of ordinary travel. The three mode-2 allocations
# always use A,B,C order. Only chain order and completed work are supplied.
# A and B have exchanged offsets from the original command's centered position.
def compete(spec, call, read, write, xy, events):
    chain, deficits = spec
    plans = {}
    for key, anchor in zip('ABC', (0x0226, 0x1414, ANCHOR)):
        plan = call(0x4b9190, anchor, 1, 0, 0, 2, until=0x4b935e)
        assert plan and read(plan + 0x2a, 'B') == 9 and read(plan + 0x9e, 'B') == 1
        call(0x4b9fc0, plan, POINT)
        write(plan + 0x96, 'h', 300 - deficits[key])
        plans[key] = dict(address=plan, slot=read(plan + 0x24,'H'), position=xy(plan + 0x3d),
                          entrance=xy(POINT), deficit=deficits[key])
    assert len({p['slot'] for p in plans.values()}) == 3
    labels = {p['slot']: key for key, p in plans.items()}
    head = 0
    for key in reversed(chain):
        plan = plans[key]['address']
        write(plan + 8, 'I', head)
        head = plan
    write(TRIBES + 0x889, 'I', head)
    write(ORDER, 'BBHHHH', 7, 0x84, 6, 0, *ORDER_POINT)
    write(0x96aa7a, 'H', 1)

    visits = []
    # Each gatherer has a separate command owner. They share one order and helper.
    for person in range(120, 126):
        actor = 0x2010000 + (person - 120) * 0x100
        events.clear()
        write(actor + 0x24, 'H', person)
        write(actor + 0x2a, 'BBBBBB', 1, 2, 10, 4, 11, 0)
        write(actor + 0x30, 'B', 2)
        write(actor + 0x3d, 'HHh', *tree[3:], 0)
        write(actor + 0xc, 'I', 0x40000000)
        write(actor + 0x78, 'h', 100)
        write(actor + 0x72, 'H', 109)
        write(actor + 0xa6, 'BB', 1, 7)
        write(actor + 0x8b, 'HH', 0, SECOND)
        write(POOL + person*4, 'I', actor)
        assert call(0x432590, actor) & 255 == 0
        assert read(ORDER + 2, 'H') == 6 and read(actor + 0x2d, 'B') == 4
        selected = labels[read(actor + 0x72, 'H')]
        assert xy(actor + 0x4f) == plans[selected]['entrance']
        visits.append(dict(person=person, selected=selected, helper=read(ORDER+4, 'H'), events=list(events)))
    return dict(chain=chain, plans=plans, visits=visits)


cases = [run(0), run(1), run(0, True), run(0, seed=12345)]
competition = [run(0, competition=(chain, dict(zip('ABC', deficits))))
               for chain, deficits in [('ABC',(300,300,300)), ('BAC',(300,300,300)),
                                        ('CAB',(200,100,300)), ('CBA',(100,200,300)),
                                        ('CBA',(127,128,256)), ('ABC',(200,200,200)),
                                        ('ABC',(0,200,300)), ('ABC',(0,0,0)),
                                        ('ABC',(300,200,0))]]
with args.trace.open('x') as out:
    json.dump(dict(inputs=inputs, browserPlanId=1023, browserMeshCenter=[9964,60656],
                   browserPlacementTurn=148, cases=cases, competition=competition), out)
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
        assert at('00434418')[0]['slots'] == [(before[0][0], before[0][1], before[0][2]+1)]
        assert case['currentTarget'] == case['nativeSlot'] and at('004e9d80')[0]['point'] == ENTRANCE
    else:
        assert not at('00503316') and not at('0050333d') and not at('004e9d80')
        assert not at('005034e0')[0]['slots'] and not at('00434418')[0]['slots']
    visits = case['visits']
    for visit in visits[:-1]:
        assert (visit['order'], visit['refs'], visit['active'], visit['result']) == (SECOND, 1, 1, 0)
    final = visits[-1]
    assert (final['order'], final['refs'], final['active'], final['result']) == (0, 0, 0, 17)
    assert [e['pc'] for e in final['events'][-4:]] == ['0043276d','004364d0','004ef180','004366b0']
    assert final['events'][-4]['result'] == 1 and final['events'][-3]['slot'] == 1
    assert final['events'][-2]['retired'] == case['helperSlot'] and case['retiredHelperClass'] == 0
    assert all(v['work'] == 0 for v in visits)
    if not own:
        assert len(visits) == 1 and final['cargo'] == 100
        continue

    # 112 on either axis and odd visits exactly at the goal are excluded.
    assert all(v['phase'] == 4 and not v['entry'] for v in visits[:5])
    assert all(v['goal'] == ENTRANCE and v['cargo'] == 100 for v in visits[:6])
    assert visits[5]['phase'] == 5 and visits[5]['entry']
    assert all(v['phase'] == 5 and not v['entry'] and v['goal'] == (10496, 59776)
               for v in visits[6:])
    assert [v['counter'] for v in visits for e in v['events'] if e['pc'] == '004d58c0'] == [17]
    drop = visits[6]
    calls = drop['events']
    request, = at('004ed8a0')
    assert (request['caller'], request['unitClass'], request['model'], request['tribe'],
            request['position']) == ('004d58e3', 5, 11, 255, drop['position'])
    assert at('004e9d80')[0]['point'] == drop['goal'] and len(at('00409dd0')) == 1
    log, = at('004d58e8')
    if case['failLog']:
        assert not log['allocated'] and not at('0048a050') and case['entranceWood'] == 0
        assert drop['rngAfter'] == drop['rngBefore'] and at('004d3ff0')[0]['animation'] == 5
        assert all(v['cargo'] == 100 for v in visits)
    else:
        assert log['allocated'] and log['model'] == 11 and log['wood'] == case['entranceWood'] == 100
        assert all(v['cargo'] == 0 for v in visits[6:])
        assert at('0048a050') == [dict(pc='0048a050', cue=11, flags=0, person=120, intercept='sound request')]
        assert at('004d3ff0')[0]['animation'] == 1
        center = tuple((n & 0xfe00) + 256 for n in drop['position'])
        assert at('004a8ce0')[0]['position'] == at('004a6d00')[0]['position'] == center
        assert at('004a6cc0')[0]['rng'] == at('004a6d00')[0]['rng'] == drop['rngBefore']
        state = drop['rngBefore']
        expected = []
        for coordinate in center:
            value = (state * 0x24a1 + 0x24df) & 0xffffffff
            state = ((value >> 13) | (value << 19)) & 0xffffffff
            expected.append(coordinate + 32 - (state & 63))
            if len(expected) == 1:
                assert at('004a6d44')[0]['rng'] == state
        assert log['position'] == tuple(expected) and drop['rngAfter'] == log['rng'] == state
# Quotas are computed by narrowing the deficit to a signed byte before
# adding 99 and dividing by 100. In particular 200 becomes -56 and 300 is 44.
def shares(wood):
    return int((((wood + 128) & 255) - 128 + 99) / 100)


for case in competition:
    chain, plans, visits = case['chain'], case['plans'], case['visits']
    slots = {key: p['slot'] for key, p in plans.items()}
    distance = {'A': 3303, 'B': 3303, 'C': 8538}
    first = visits[0]['events']
    assert [e['candidate'] for e in first if e['pc'] == '0040b4f0'] == [slots[k] for k in chain]
    assert [e['distance'] for e in first if e['pc'] == '00503316'] == [distance[k] for k in chain]
    measured = [e for e in first if e['pc'] == '0050333d']
    assert [e['deficit'] for e in measured] == [plans[k]['deficit'] for k in chain]
    assert all(e['capacity'] == 300 and e['entranceWood'] == 0 and e['weight'] == 1 for e in measured)
    ranked = sorted(chain, key=distance.get)
    expected = [(slots[k], shares(plans[k]['deficit']), 0) for k in ranked if plans[k]['deficit']]
    # The second pass starts again at the head. Only the original count is visible.
    expected += [(slots[k], 0, shares(300 - plans[k]['deficit'])) for k in ranked]
    expected = expected[:len(chain)]
    assert len({v['helper'] for v in visits}) == 1
    assert sum(e['pc'] == '005032a0' for v in visits for e in v['events']) == 1
    for v in visits:
        before, = [e for e in v['events'] if e['pc'] == '005034e0']
        after, = [e for e in v['events'] if e['pc'] == '00434418']
        route, = [e for e in v['events'] if e['pc'] == '004e9d80']
        assert before['slots'] == expected and before['helper'] == v['helper']
        choice = next((i for i, (_, quota, used) in enumerate(expected) if quota > used), None)
        if choice is None:
            choice = min(range(len(expected)), key=lambda i: expected[i][2])
        slot, quota, used = expected[choice]
        assert after['selected'] == slot == slots[v['selected']]
        assert route['person'] == v['person'] and route['point'] == plans[v['selected']]['entrance']
        expected[choice] = (slot, quota, used + 1)
        assert after['slots'] == expected
assert [''.join(v['selected'] for v in c['visits']) for c in competition[:6]] == [
    'ABCABC', 'BACBAC', 'BCAABC', 'ACBBAC', 'AABCBC', 'ABCABC']
print('PASS: queued timber arrival, deposit, exit, release and shared selection with supplied routes')
