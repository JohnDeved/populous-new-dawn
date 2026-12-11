"""Run from the repo root: python -B THIS.py EXE --trace NEW.json.

Enter the original state-10 orders dispatcher on the last work countdown of
Mission 10's second tree order. The first order is already gone. Compare the
last queued slot against a subsequent valid waypoint. The original delivery
selector receives a supplied, empty helper; no mission-wide search is implied.
"""
import argparse
import ctypes
import hashlib
import json
import struct
import sys
from pathlib import Path

if sys.platform == 'darwin':
    value = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(value))
    status = ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b'hw.cachelinesize', ctypes.byref(value), ctypes.byref(size), None, 0)
    if status or not value.value:
        raise SystemExit('Native probe blocked: hw.cachelinesize unavailable to this Python process')

sys.path.insert(0, str(Path.cwd() / 'scripts'))
from decomp import configure_native_constants, native_cpu
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('exe', type=Path)
parser.add_argument('--trace', type=Path, required=True)
args = parser.parse_args()
exe = args.exe.resolve()
inputs = {
    'd3dpoptb.exe': '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f',
    'levels/constant.dat': 'e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24',
    'levels/levl2010.dat': '0b0e073e0214597db814d3b69ba565127ea3df58cf5f46e6796466b7059c9f5d',
    'levels/levl2010.hdr': '2576ff6cddb23ff12afe86c9fc5b8680a035947f1f1e583568c95ea8be4f7bbb',
    'objects/objs0-2.dat': 'e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d',
}
for path, digest in inputs.items():
    source = exe if path == 'd3dpoptb.exe' else exe.parent / path
    assert hashlib.sha256(source.read_bytes()).hexdigest() == digest, path
level = (exe.parent / 'levels/levl2010.dat').read_bytes()
# 0040c670 maps Mission 10's requested bank 0 to object bank 2.
assert (exe.parent / 'levels/levl2010.hdr').read_bytes()[97] == 0
record = struct.unpack_from('<BBBHH', level, 0x14043 + 161 * 55)
assert record == (2, 5, 255, 7936, 3328), record
model, scenery, neutral, x, y = record
rules = json.loads(Path('app/original-rules.json').read_text())
assert rules['sceneryWood'][model] == 400 and rules['sceneryObjects'][model] == 14

P, TREE, HELPER, OBJECTS = 0x2000000, 0x2001000, 0x2002000, 0x2010000
STACK, STOP, ORDER_POOL, THING_POOL = 0x203d000, 0x203e000, 0x938830, 0x890390
SECOND, THIRD = 11, 12
ENTRY = 0x40000000
# In the original order type 7 the high-byte coordinates use +0x80 centers.
order_point = ((x & 0xff00) + 128, (y & 0xff00) + 128)
assert order_point == (8064, 3456)

def run(cargo, third):
    cpu, identity = native_cpu(exe)
    assert identity['sha256'] == inputs['d3dpoptb.exe']
    configure_native_constants(cpu, exe)
    cpu.mem_map(P, 0x40000)
    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))
    def read(address, fmt):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]
    def order(n):
        return ORDER_POOL + 10 * n
    def snap():
        cursor = read(P + 0xa6, 'B')
        return dict(phase=read(P + 0x2d, 'B'), counter=read(P + 0x2e, 'B'),
                    entry=bool(read(P + 0xc, 'I') & ENTRY), timer=read(P + 0x70, 'h'),
                    stock=read(TREE + 0x84, 'h'), cargo=read(P + 0x78, 'h'),
                    current=read(P + 0x8b + 2 * cursor, 'H'), cursor=cursor,
                    secondRef=read(order(SECOND) + 2, 'H'), thirdRef=read(order(THIRD) + 2, 'H'),
                    helper=read(order(SECOND) + 4, 'H'))

    cpu.mem_write(OBJECTS, (exe.parent / 'objects/objs0-2.dat').read_bytes())
    write(0x895ec1, 'I', OBJECTS)
    write(THING_POOL + 4 * 109, 'I', TREE)
    write(THING_POOL + 4 * 120, 'I', P)
    write(P + 0x24, 'H', 120)
    write(P + 0x2a, 'BBBBBB', 1, 2, 10, 3, 10, 0)
    write(P + 0x30, 'B', 2)
    write(P + 0x3d, 'HHh', x, y, 0)
    write(P + 0x70, 'hH', 1, 109)
    write(P + 0x78, 'h', cargo)
    write(P + 0xa6, 'BB', 1, 7)
    write(P + 0x8b, 'HHH', 0, SECOND, THIRD if third else 0)
    write(order(SECOND), 'BBHHHH', 7, 0x84, 1, 0, *order_point)
    if third:
        write(order(THIRD), 'BBHHHH', 3, 0, 1, 0, x + 2176, y + 2176)
    write(0x96aa7a, 'H', 1 + int(third))
    write(TREE + 0x24, 'H', 109)
    write(TREE + 0x2a, 'BBBBBB', scenery, model, 1, 0, 0, neutral)
    write(TREE + 0x3d, 'HHh', x, y, 0)
    write(TREE + 0x33, 'H', 14)
    write(TREE + 0x84, 'h', 400)
    write(0x89d178, 'I', 12345)

    addresses = {
        0x4340a0: 'gather', 0x43276d: 'gather-return', 0x4a7860: 'transfer',
        0x4a79f0: 'change-tree-stock', 0x5034e0: 'select-delivery',
        0x4364d0: 'remove-order', 0x4366b0: 'advance-order', 0x432df0: 'configure-next',
        0x4336c0: 'waypoint', 0x43273f: 'waypoint-return',
    }
    # The helper's candidate array is empty. Execute its real 005034e0 selector
    # and the full outer command cleanup. Omit route construction and presentation.
    intercepted = {0x4ed8a0: 'allocate-empty-helper', 0x4ef180: 'release-helper',
                   0x4e9d80: 'waypoint-destination', 0x4d4040: 'set-animation'}
    events = []
    def hook(c, address, size, data):
        sp = c.reg_read(UC_X86_REG_ESP)
        def arg(n):
            return read(sp + 4 * n, 'I')
        name = addresses.get(address, intercepted.get(address))
        event = dict(name=name, pc=f'{address:08x}')
        if name.endswith('-return'):
            event.update(result=c.reg_read(UC_X86_REG_EAX) & 255, state=snap())
        elif name == 'transfer':
            assert (arg(1), arg(2), arg(3)) == (TREE, P, 100)
            event.update(request=arg(3), state=snap())
        elif name == 'select-delivery':
            assert (arg(1), arg(2)) == (HELPER, P)
            event.update(candidateCount=read(HELPER + 0x61, 'h'))
        elif name == 'remove-order':
            event.update(slot=arg(2) & 255)
        events.append(event)
        if address not in intercepted:
            return
        result = 0
        if name == 'allocate-empty-helper':
            assert (arg(1), arg(2), arg(3)) == (10, 18, 0)
            point = struct.unpack('<HHh', c.mem_read(arg(4), 6))
            assert point == (*order_point, 0), point
            event.update(point=point, candidateCount=0)
            write(HELPER + 0x24, 'H', 121)
            write(HELPER + 0x2a, 'BBB', 10, 18, 17)
            write(THING_POOL + 4 * 121, 'I', HELPER)
            result = HELPER
        elif name == 'release-helper':
            assert arg(1) == HELPER
        c.reg_write(UC_X86_REG_EAX, result)
        c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
        c.reg_write(UC_X86_REG_ESP, sp + 4)

    for address in [*addresses, *intercepted]:
        cpu.hook_add(UC_HOOK_CODE, hook, begin=address, end=address)
    visits = []
    for counter in (10, 11):
        write(P + 0x2e, 'B', counter)
        before = snap()
        events.clear()
        write(STACK, 'II', STOP, P)
        cpu.reg_write(UC_X86_REG_ESP, STACK)
        try:
            cpu.emu_start(0x432590, STOP, timeout=3000000, count=200000)
            assert cpu.reg_read(UC_X86_REG_EIP) == STOP
        except Exception as error:
            raise RuntimeError((cargo, third, counter, hex(cpu.reg_read(UC_X86_REG_EIP)), events)) from error
        visits.append(dict(before=before, events=list(events), after=snap(),
                           dispatcherResult=cpu.reg_read(UC_X86_REG_EAX) & 255))
    return dict(initialCargo=cargo, thirdWaypoint=third, visits=visits)

cases = [run(cargo, third) for cargo in (100, 40) for third in (False, True)]
with args.trace.open('x') as out:
    json.dump(dict(inputs=inputs, authoredTreeSlot=161, authoredRecord=record, cases=cases), out)
    out.write('\n')
for case in cases:
    third, cargo = case['thirdWaypoint'], case['initialCargo']
    first, following = case['visits']
    names = lambda visit: [e['name'] for e in visit['events']]
    event = lambda visit, name: next(e for e in visit['events'] if e['name'] == name)
    for visit in (first, following):
        assert (visit['after']['stock'], visit['after']['cargo']) == (300 + cargo, 100), case
    assert names(first).count('transfer') == 1 and 'transfer' not in names(following), case
    assert ('change-tree-stock' in names(first)) == (cargo == 40), case
    at_return = event(first, 'gather-return')
    assert at_return['result'] == int(third)
    assert (at_return['state']['phase'], at_return['state']['entry']) == ((3, False) if third else (4, True))
    assert at_return['state']['timer'] == 0 and at_return['state']['secondRef'] == 1
    assert first['after']['current'] == (THIRD if third else SECOND)
    assert first['after']['secondRef'] == int(not third)
    assert 'allocate-empty-helper' not in names(first)
    if third:
        assert 'remove-order' in names(first) and 'configure-next' in names(first)
        assert names(following) == ['waypoint', 'waypoint-return'], case
        assert event(following, 'waypoint-return')['result'] == 0 and following['after']['thirdRef'] == 1
    else:
        assert names(following) == ['gather', 'allocate-empty-helper', 'select-delivery',
                                   'gather-return', 'remove-order', 'release-helper', 'advance-order'], case
        assert event(following, 'select-delivery')['candidateCount'] == 0
        assert event(following, 'gather-return')['result'] == 1
        assert following['after']['current'] == 0 and following['after']['secondRef'] == 0
print('PASS: last-slot and third-waypoint command 7 transfer and following visit, cargo 100 and 40')
