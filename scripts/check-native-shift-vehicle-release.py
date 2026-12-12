"""Default vehicle Shift release through the real binding, action and tribe command.

Reuses check-native-vehicle-unload.py, including its 96 outcome comparisons,
supplied exit point and animation setter. The hit and binding list are inputs.
"""
import runpy
import struct
from pathlib import Path
from unicorn.x86_const import UC_X86_REG_ECX

oracle = runpy.run_path(str(Path(__file__).with_name('check-native-vehicle-unload.py')))
cpu, write, read, call, vehicle, people, tribe, events = (
    oracle[k] for k in ('cpu', 'write', 'read', 'call', 'building', 'people', 'tribe', 'events')
)
table, entry, packet = 0x2031000, 0x2032000, 0x897997
scan, action, edge, modifiers, gates, predicate = struct.unpack('<BIBBBI', cpu.mem_read(0x5d658c, 12))
assert (scan, action, edge, modifiers, gates, predicate) == (240, 0x75, 12, 1, 0, 0x4ff1d0)
write(entry, 'IBBIBI', action, edge, modifiers, predicate, gates, 0)
write(table + scan * 4, 'I', entry)


def setup(model=1, count=2):
    cpu.mem_write(vehicle, bytes(256))
    write(vehicle + 0x24, 'H', 2)
    write(vehicle + 0x2a, 'BBB', 4, model, 1)
    write(vehicle + 0x3d, 'HHh', 0x4100, 0x4100, 128)
    write(vehicle + 0x9e, 'B', count)
    for i in range(count):
        person = people + i * 256
        cpu.mem_write(person, bytes(256))
        write(0x890390 + (10 + i) * 4, 'I', person)
        write(person + 0x24, 'H', 10 + i)
        write(person + 0x2a, 'BBB', 1, 2, 10)
        write(person + 0x3d, 'HHh', 0x4100, 0x4100, 128)
        write(person + 0xc, 'II', 0x08024000, 0x02000200)
        write(person + 0x6e, 'h', 1000)
        write(person + 0x9f, 'HH', 2, 99)
        write(vehicle + 0x7a + i * 2, 'H', 10 + i)
    write(0x87cace, 'H', 2)
    write(0x89c6f0, 'B', 0)
    write(0x89c661, 'I', 0)
    write(0x89bc1e, 'I', 0)
    cpu.mem_write(packet, bytes(15))
    events.clear()


def binding(mode=0, mask=1, edge=4):
    write(0x89c6e7, 'B', mode)
    cpu.reg_write(UC_X86_REG_ECX, table)
    return call(0x489470, scan, mask, edge)


setup()
for mode in range(18):
    for mask in range(8):
        for event in (1, 4):
            expected = action if mode in (0, 12) and mask == 1 and event == 4 else 0
            assert binding(mode, mask, event) == expected, (mode, mask, event)
for address, fmt, value in (
    (0x87cace, 'H', 0), (vehicle + 12, 'I', 1), (vehicle + 0x2a, 'B', 2),
    (vehicle + 0x2f, 'B', 1), (vehicle + 0x9e, 'B', 0), (people + 0x7a, 'B', 128),
):
    setup()
    write(address, fmt, value)
    assert binding() == 0, hex(address)

for model in range(1, 5):
    for found in (False, True):
        setup(model)
        oracle['supplied'].__globals__['exit_valid'] = found
        selected = binding()
        assert selected == action
        call(0x4aab80, selected, 0, 0)
        assert events == [['sound', 106]], events
        assert read(0x89bc1e, 'B') == 5 and read(0x89bc20, 'H') == 2
        assert (read(packet + 12, 'B'), read(packet + 4, 'I'), read(packet + 8, 'I')) == (0x60, 2, 0)
        call(0x43e8e0, tribe, packet)
        assert read(vehicle + 0x9e, 'B') == 2 - found
        assert read(people + 0x9f, 'H') == (0 if found else 2)
        assert read(people + 0xa1, 'H') == 0
        assert read(people + 256 + 0x9f, 'H') == 2
        assert read(people + 256 + 0xa1, 'H') == 99
print('PASS: 288 binding controls, six invalid targets and eight two-seat releases with supplied exits')
