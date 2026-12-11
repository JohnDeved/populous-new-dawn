"""Original allocated-list Earthquake and tree visits, then end-of-list terrain flush.

Run from repository root with the same EXE and --trace NEW.json arguments as
scripts/check-native-submerged-tree.py. Supply the destructive tick's timing
and use the verified M14 aim cell and orientation from the stock player route.
"""
import json
import runpy
import sys
import tempfile
from collections import Counter
from pathlib import Path

output = Path(sys.argv[sys.argv.index('--trace') + 1])
with tempfile.TemporaryDirectory(dir=output.parent) as temp:
    sys.argv[sys.argv.index('--trace') + 1] = str(Path(temp) / 'base.json')
    base = runpy.run_path('scripts/check-native-submerged-tree.py', run_name='__main__')

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

cpu, call, read, write, snap = (base[key] for key in ('cpu', 'call', 'read', 'write', 'snap'))
unit, tile, land, stack = (base[key] for key in ('unit', 'tile', 'LAND', 'STACK'))
cpu.mem_write(base['data_start'], base['checkpoint'])
for key in base['counts']:
    base['counts'][key] = 0

def raw():
    return dict(state=read(unit + 0x2c, 'B'), dirty=bool(read(unit + 0xc, 'I') & 4),
                h=read(unit + 0x41, 'h'), category=read(land + tile * 16 + 12, 'B') & 15,
                corners=[read(land + (tile + n) * 16 + 4, 'h') for n in (0, 1, 128, 129)])

events = []
intercepts = Counter()
active = False

def hook(c, addr, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    if addr in (0x56e070, 0x56d200, 0x48a050) or (active and addr == 0x4ed8a0):
        name = f'{addr:08x}'
        if addr == 0x4ed8a0:
            name += f"-class{read(sp + 4, 'I')}-model{read(sp + 8, 'I')}"
        intercepts[name] += 1
        c.reg_write(UC_X86_REG_EAX, 0)
        c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
        c.reg_write(UC_X86_REG_ESP, sp + (8 if addr == 0x56d200 else 4))
    elif active:
        event = dict(entry=f'{addr:08x}', tree=raw())
        if addr == 0x4ed700:
            target = read(sp + 4, 'I')
            event.update(unitClass=read(target + 0x2a, 'B'), model=read(target + 0x2b, 'B'),
                         counter=read(target + 0x2e, 'B'))
        events.append(event)

for entry in (0x56e070, 0x56d200, 0x48a050, 0x4ed8a0, 0x4ed700, 0x50d9a0, 0x4509d0,
              0x44ddf0, 0x44f2f0, 0x4a6f40, 0x4a80b0, 0x4a6fd0, 0x44df40):
    cpu.hook_add(UC_HOOK_CODE, hook, begin=entry, end=entry)

# Seed 1 selects orientation 2 in the actual 0050d910 constructor.
write(0x89d178, 'I', 1)
quake = call(0x4ed8a0, 7, 26, 0, base['POINT'])
assert read(0x890324, 'I') == quake and read(quake + 4, 'I') == unit and read(unit + 4, 'I') == 0
assert (read(quake + 0x2c, 'B'), read(quake + 0x6c, 'h'), read(quake + 0x72, 'H'),
        read(quake + 0x74, 'B')) == (15, 120, base['packed'], 2)
write(quake + 0x6c, 'h', 61)

def segment(start, end):
    cpu.reg_write(UC_X86_REG_ESP, stack)
    try:
        cpu.emu_start(start, end, timeout=3000000, count=2000000)
    except Exception as error:
        raise RuntimeError(f'{start:08x} stopped at {cpu.reg_read(UC_X86_REG_EIP):08x}') from error
    assert cpu.reg_read(UC_X86_REG_EIP) == end

turns = []
for number in range(3):
    events.clear()
    active = True
    segment(0x4ec898, 0x4ec8cb)
    active = False
    before_flush = snap()
    active = True
    segment(0x4ec9f5, 0x4ec9fa)
    active = False
    after_flush = snap()
    dispatch = [(e['unitClass'], e['model']) for e in events if 'unitClass' in e]
    assert dispatch == [(7, 26), (5, 3)], dispatch
    turns.append(dict(relativeTurn=number, remaining=read(quake + 0x6c, 'h'), events=list(events),
                      beforeFlush=before_flush, afterFlush=after_flush))
report = dict(executableSha256=base['identity']['sha256'], inputs=base['inputs'],
              authoredSlot=44, packed=base['packed'], orientation=2, seed=1,
              constructorCountdown=120, suppliedCountdown=61, intercepts=dict(intercepts),
              terrainIntercepts=base['counts'], turns=turns)
with output.open('x') as out:
    json.dump(report, out)
    out.write('\n')
print([(t['beforeFlush']['state'], t['beforeFlush']['h'], t['beforeFlush']['support'],
        t['afterFlush']['support']) for t in turns])
expected = [(1, 0, 1, 0), (2, 0, 0, 0), (2, -16, 0, 0)]
assert [(t['beforeFlush']['state'], t['beforeFlush']['h'], int(bool(t['beforeFlush']['support'])),
         int(bool(t['afterFlush']['support']))) for t in turns] == expected
assert [e['entry'] for e in turns[0]['events']] == [
    '004ed700', '0050d9a0', '004509d0', '0044ddf0', '0044f2f0',
    '004ed700', '004a6f40', '004a80b0', '0044df40']
notified_tree = turns[0]['events'][5]['tree']
assert notified_tree == dict(state=1, dirty=True, h=23, category=0, corners=[0, 0, 0, 0])
assert turns[0]['afterFlush']['category'] == 1
assert turns[1]['events'][3]['tree']['dirty'] is False
assert turns[1]['events'][4]['tree']['dirty'] is True
assert turns[2]['beforeFlush']['tilt'] == 16 and turns[2]['beforeFlush']['roll'] == 0
