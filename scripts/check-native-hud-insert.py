"""Run Mission 1's HUD with the original keyboard callback and default key table.

Usage: python -B scripts/check-native-hud-insert.py /path/to/d3dpoptb.exe
Reads the adjacent base-game data and prints the trace to stdout.
"""
import ctypes
import hashlib
import json
from pathlib import Path
import struct
import sys

if sys.platform == "darwin":
    line = ctypes.c_size_t()
    size = ctypes.c_size_t(ctypes.sizeof(line))
    if ctypes.CDLL(None, use_errno=True).sysctlbyname(
        b"hw.cachelinesize", ctypes.byref(line), ctypes.byref(size), None, 0
    ) or not line.value:
        raise SystemExit("Native probe blocked: hw.cachelinesize unavailable to this Python process")

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

INPUTS = {
    'levels/levl2001.dat': '97cdb6e170f68b462b5b36c42c99a598b0466e0131a105f30612f50d7f16e40c',
    'levels/levl2001.hdr': '4b89ef6d64e4010bb3ec3b5985d0edc8e710504e8b1bc75a6ae688bd6eb070a6',
    'levels/cpatr010.dat': 'a17eb4655c2c24c8c49ec5dcba1d162670f7e6dc7af74ecabac6f1cf7af14124',
    'data/hfx0-0.dat': '681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf',
}
# Run the tab, spell and building painters. Skip unrelated drawing and stop
# at borders, sprite/fill/color submission, clock, cursor and exit registration.
STUBS = (
    0x49d070, 0x49d1d0, 0x49d2a0, 0x49e8b0, 0x49fe70, 0x4a0050, 0x4a0510,
    0x4a0800, 0x4a1720, 0x4a1a30, 0x4a1be0, 0x4a1c60, 0x4a1f50, 0x516430,
    0x516890, 0x4525d0, 0x415f70, 0x527b70, 0x4fca00, 0x55bbc0,
)


BUILDING_MODELS = (4, 7, 5, 6, 8, 13, 15)


def building_center(slot):
    i = slot - 23
    return 24 + 46 * (i % 2), 231 + 54 * (i // 2)


def check_building_focus(cpu, read, write, pointer):
    """Use the allocated Buildings panel. Supply lists and intercept panel and side effects."""
    events = []

    def observe(machine, address, size, data):
        sp = machine.reg_read(UC_X86_REG_ESP)
        if address == 0x417ca0:
            point = read(sp + 4)
            events.append(('camera', read(sp), read(point, 'H'), read(point + 2, 'H'),
                           read(sp + 8, 'h'), read(sp + 12, 'B')))
            return  # run the original planner
        if address == 0x504590:
            events.append(('panel', read(sp), read(read(sp + 4) + 0x24, 'H')))
        machine.reg_write(UC_X86_REG_EAX, 0)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp + 4)

    for address in (0x417ca0, 0x504590, 0x448fa0, 0x41ef80, 0x48a050):
        cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)

    def press(slot, expected=None):
        for phase, down in enumerate((0, 1, 1, 0)):
            events.clear()
            write(0x59cd84, 'I', down)
            assert pointer(*building_center(slot), 0) == slot
            if phase != 1 or expected is None:
                assert not events, events
                continue
            obj = read(0x890390 + 4 * expected)
            assert events == [
                ('camera', 0x40afba, read(obj + 0x3d, 'H'), read(obj + 0x3f, 'H'), -1, 0),
                ('panel', 0x40afc5, expected),
            ], events

    def obj(index):
        return 0x2025000 + 256 * (index % 1840 + (3 if index > 1840 else 0))

    def add(index, kind, model, state, x, y):
        p = obj(index)
        write(0x890390 + 4 * index, 'I', p)
        write(p + 0x24, 'H', index)
        write(p + 0x2a, 'BBB', kind, model, state)
        write(p + 0x2f, 'B', 0)
        write(p + 0x10, 'I', 0x20000000)
        write(p + 0x3d, 'HH', x, y)
        return p

    write(0x89d1ec, 'HH', 256, 256)
    write(0x89d1fa, 'H', 128)
    press(23)
    press(31)
    for i in (1, 2, 3):
        hut = add(i, 2, i, 2, 1024 * i + 256, 2048 * i + 256)
        write(hut + 8, 'I', obj(i - 1) if i > 1 else 0)
        post = add(1840 + i, 10, 16, 15, 1024 * i + 256, 2048 * i + 256)
        write(post, 'II', obj(1840 + i - 1) if i > 1 else 0, obj(1840 + i + 1) if i < 3 else 0)
        write(post + 0x70, 'H', 0)
    write(0x89da4d, 'I', obj(3))  # 3 → 2 → 1
    write(0x890330, 'I', obj(1841))
    write(0x89c65d, 'I', 3)
    press(31)
    press(23, 1)  # nearest, not the list head
    write(0x89d1ec, 'HH', 3328, 6400)
    write(obj(1842) + 0x70, 'H', 1)
    write(obj(1843) + 0x70, 'H', 1)
    press(31, 1842)  # 1843 is closer but 1842 is first with nonzero age
    for x, slot in ((47, 4), (16, 5)):
        for down in (0, 1, 0):
            assert pointer(x, 98, down) == slot
    press(23, 3)
    press(31, 1843)
    press(23, 2)
    press(31, 1841)  # age zero is eligible on wrap
    press(23, 1)

    # Supplied interleaved class-2 list. Each kind has its own cursor.
    for slot in range(24, 31):
        press(slot)  # No matching building yet.
    head = obj(3)
    for j in (1, 2, 3):
        for i, model in enumerate(BUILDING_MODELS, 1):
            head_new = add(10 * i + j, 2, model, 2, 1024 * j + 256, 2048 * j + 256)
            write(head_new + 8, 'I', head)
            head = head_new
    write(0x89da4d, 'I', head)
    for target in (1, 3, 2, 1):
        for i in range(1, 8):
            write(0x89d1ec, 'HH', 256, 256)
            press(23 + i, 10 * i + target)

    # Invalidate the cached tower before unlinking it. Supply the new camera
    # position at tower 12. This tests reacquisition, not destruction.
    tower_cursor = 0x5f0828 + 4 * 2
    assert read(tower_cursor, 'H') == 11
    write(obj(11) + 0x0c, 'I', read(obj(11) + 0x0c) | 1)
    write(obj(21) + 8, 'I', obj(3))
    write(0x89d1ec, 'HH', 2304, 4352)
    press(24, 12)
    assert read(tower_cursor, 'H') == 12


def discover_rewards(raw, read, write, call):
    # Supply only the live-list fields consumed by 0042cbc0, from stock M1.
    rewards = []
    for index in range(2000):
        offset = 0x14043 + index * 55
        record = raw[offset:offset + 55]
        if record[:2] == bytes((2, 6)) and record[7] == 11:
            rewards.append((index, record[8], record[9]))
    assert rewards == [(29, 3, 3), (31, 12, 3)]
    base = 0x2011000
    write(0x890324, 'I', base)
    for i, (_, model, amount) in enumerate(rewards):
        obj = base + 256 * i
        write(obj + 4, 'I', obj + 256 if i + 1 < len(rewards) else 0)
        write(obj + 0x2a, 'BB', 6, 2)
        write(obj + 0x7c, 'B', 11)
        write(obj + 0x74, 'B', model)
        write(obj + 0x80, 'B', amount)
    call(0x42cbc0, 0)
    assert read(0x96aa82) == (1 << 3) | (1 << 12)


def run(executable, inputs, case, *, balanced=False):
    cpu, identity = native_cpu(executable)
    assert identity['sha256'] == '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
    if balanced:
        configure_native_constants(cpu, executable)
    # Mana-cost order changes with constant.dat. The same Blast moves one slot.
    blast_slot, blast_x = (38, 48) if balanced else (37, 80)
    cpu.mem_map(0x2000000, 0x30000)
    atlas, stack, stop = 0x2000000, 0x201e000, 0x201f000
    owner, translation, heap = 0x2020000, 0x2021000, 0x2022000
    allocations, matches, actions, requests, painters, sprites = [], [], [], [], [], []

    blast_frames, question_frames = [], []
    layout = []
    rewards = [1056, 1056] if balanced else []

    def read(address, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))

    def call(address, *values):
        write(stack, 'I' * (len(values) + 1), stop, *values)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=500000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(address)
        return cpu.reg_read(UC_X86_REG_EAX)

    def observe(machine, address, size, data):
        sp = machine.reg_read(UC_X86_REG_ESP)
        first = read(sp + 4)
        if address == 0x489470:
            matches.append([read(sp + offset, 'B') for offset in (4, 8, 12)])
            return
        if address == 0x4aab80:
            actions.append(first)
            return
        if address == 0x44b130:
            if read(0x5cae8c):
                requests.append(read(0x5cae8c))
            return
        if address in (0x49daf0, 0x49d690):
            painters.append((address, read(first + 0x20, 'H')))
            return
        if balanced and address == 0x4a1f50 and painters and painters[-1][0] == 0x49daf0:
            if read(read(sp + 8), 'H') == 821:
                layout.append((painters[-1][1], *struct.unpack('<4i', cpu.mem_read(first, 16)),
                               bool(read(0x5da074) & 8)))
        if address == 0x4a1f50 and painters and painters[-1] == (0x49daf0, blast_slot):
            blast_frames.append(read(read(sp + 8), 'H'))
        if address == 0x4a1f50 and painters and painters[-1] in ((0x49daf0, 33), (0x49daf0, 32)):
            question_frames.append((painters[-1][1], read(read(sp + 8), 'H')))
        result = 0
        if address == 0x55aca0:
            assert first == 15 and len(allocations) < 188
            result = heap + 16 * len(allocations)
            allocations.append(result)
        if address == 0x516430:
            entry = read(sp + 12)
            assert atlas <= entry < stack and (entry - atlas) % 8 == 0
            sprites.append((entry - atlas) // 8)
            if balanced and sprites[-1] == 1056:
                assert read(0x5da074) & 8, 'The question mark sets its own ghost flag'
        machine.reg_write(UC_X86_REG_EAX, result)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp + (8 if address in (0x4525d0, 0x415f70) else 4))

    for address in (*STUBS, 0x489470, 0x4aab80, 0x44b130, 0x49daf0, 0x49d690, 0x55aca0):
        cpu.hook_add(UC_HOOK_CODE, observe, begin=address, end=address)

    # Real binding constructor, supplied object, translation storage and allocator.
    write(0x5f0550, 'I', translation)
    write(0x98ce6c, 'I', owner)
    cpu.reg_write(UC_X86_REG_ECX, owner)
    assert call(0x489300, 0x5d5de8) == owner and len(allocations) == 188

    # Post-I/O buffers as in check-native-m12-guard-post-hud.py. One AI in M1.
    header = inputs['levels/levl2001.hdr']
    assert header[88:90] == bytes((2, 10))
    cpu.mem_write(0x89b741, header[:20] + bytes(32) + header[52:])
    cpu.mem_write(0x89b9a9, bytes(48) + inputs['levels/cpatr010.dat'][48:])
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x42c7a6, 0x42c7f7, count=50000)
    assert cpu.reg_read(UC_X86_REG_EIP) == 0x42c7f7 and read(0x96eac0, 'B') == 2
    call(0x42ca00)
    if balanced:
        write(0x89c6dd, 'H', 1)
        discover_rewards(inputs['levels/levl2001.dat'], read, write, call)
        call(0x4c3200)
        assert read(0x5d4678) == 1
    raw = inputs['data/hfx0-0.dat']
    for index in range(struct.unpack_from('<I', raw, 4)[0]):
        width, height, pixels = struct.unpack_from('<HHI', raw, 8 + 8 * index)
        write(atlas + 8 * index, 'IHH', pixels, width, height)
    write(0x59df14, 'I', atlas)
    write(0x89c6cf, 'HH', 640, 480)
    call(0x44a280)

    def pointer(x, y, down):
        write(0xd0597c, 'II', x, y)
        write(0x684208, 'II', x, y)
        write(0x59cd80, 'I', down)
        call(0x44b130)
        return read(0x98db0c, 'H')

    def frame(buildings):
        painters.clear()
        sprites.clear()
        layout.clear()
        call(0x44ac00)
        painter, last = (0x49d690, 31) if buildings else (0x49daf0, 39)
        assert painters == [(painter, i) for i in range(last, 22, -1)], painters
        assert sprites == [680, 676, 678] + ([1036, 1028] if buildings else [55] * 4 + [355] + rewards), sprites
        return dict(panel='buildings' if buildings else 'spells', sprites=sprites.copy())

    call(0x44ac00)
    assert pointer(350, 200, 0) == 0
    before = frame(False)
    if balanced:
        expected = []
        for i in range(17):
            x = (1 + 32 * (i % 3)) if i < 15 else (17, 50)[i - 15]
            y = 431 - 44 * (i // 3)
            # Only Blast accepts input and submits an opaque frame on Mission 1.
            expected.append((39 - i, x, y, x + (30 if i == 16 else 31), y + 43, i != 1))
        assert layout == expected, layout
        assert list(cpu.mem_read(0x9fcfe0, 17)) == [
            0, 2, 17, 5, 6, 19, 12, 3, 7, 4, 11, 15, 14, 10, 8, 13, 16]
        before['slots'] = layout.copy()
    if case == 'click':
        for down in (0, 1, 0):
            assert pointer(14, 94, down) == 5
        assert read(0x68452c + 5 * 0x71) == 0x27
    else:
        for scan, down in case:
            call(0x4a9d90, scan, down)
    buildings = case == 'click' or (0xd2, 1) in case
    after = frame(buildings)
    pointer(350, 200, 0)
    assert frame(buildings) == after
    keyed = buildings and case != 'click'
    assert requests == ([0x27] if keyed else []), requests
    assert actions.count(0xcd) == int(keyed), actions
    assert read(0x98e91c, 'B') == 0
    # Reuse the allocated HUD in both the click (Buildings) and release-only
    # (Spells) cases. The formatter receives the numeric ID via a stand-in
    # language table. Layout and actual glyphs are a separate probe.
    tabs = []
    buildings_help = []
    followers_help = []
    shaman_help = []
    spells_help = []
    if balanced or case == 'click' or case == [(0xd2, 0)]:
        formatted = []

        def capture_text(machine, address, size, data):
            sp = machine.reg_read(UC_X86_REG_ESP)
            if address == 0x4539a0:
                assert read(sp) == 0x44d5d2
                assert (read(sp + 4), read(sp + 8)) == (0x68b6a1, 0x202c000)
                formatted.append((761, read(sp + 12), read(sp + 16)))
            else:
                assert read(sp) == 0x44d526
                formatted.append(read(sp + 12))
            write(0x68b6a1, 'HH', 65, 0)
            machine.reg_write(UC_X86_REG_EAX, 1)
            machine.reg_write(UC_X86_REG_EIP, read(sp))
            machine.reg_write(UC_X86_REG_ESP, sp + 4)

        cpu.hook_add(UC_HOOK_CODE, capture_text, begin=0x55b5c0, end=0x55b5c0)
        for index in range(1000):
            write(0x972ba8 + index * 4, 'I', index)
        write(0x684218, 'I', 1)
        write(0x5ca850, 'I', 12)
        write(0x5cae90, 'I', 0)

        def check_help(slot, x, y, text, *, held=0, hidden=False):
            formatted.clear()
            first_draw = 16 if text is None else max(0, 14 - held)
            for visit in range(16):
                write(0x68b69d, 'I', 0)
                assert pointer(x, y, 0) == slot
                assert (read(0x68c6a1), read(0x68c6a5, 'H')) == (1, slot)
                assert read(0x68c6af) == (0 if hidden else min(held + visit, 13))
                assert read(0x68b69d) == int(visit >= first_draw)
            assert formatted == [text] * (16 - first_draw), (slot, text, formatted)
            return dict(slot=slot, pointer=[x, y], text=text)

        # Start away from slot 5, which the Buildings click has already visited.
        controls = [(4, 47, 98, 755), (6, 79, 98, 756), (5, 16, 98, 754)]
        if case == 'click':
            controls.extend([(23, 24, 231, 768), (31, 24, 447, 776)])
        for slot, x, y, text in controls:
            results = tabs if y == 98 else buildings_help
            results.append(check_help(slot, x, y, text))
        if case == [(0xd2, 0)]:
            # Slots 2 and 3 share the model 7 count and visibility flag.
            count, flags = read(0x89dbef + 2 * 7, 'h'), read(0x89db05)
            for slot, x, y, text in ((2, 47, 130, 759), (3, 67, 135, 968)):
                control = 0x68452c + slot * 0x71
                assert read(control + 0x63) == 7
                # Keep the pointer stationary across changes. An empty control
                # still ages. A hidden control resets the counter every visit.
                for present, hidden, held in (
                    (False, False, 0), (True, False, 16),
                    (True, True, 0), (True, False, 1),
                ):
                    write(0x89dbef + 2 * 7, 'h', int(present))
                    write(0x89db05, 'I', (flags & ~0x80000) | (0x80000 if hidden else 0))
                    call(0x4a1170, control)
                    enabled = present and not hidden
                    assert read(control + 8) == int(enabled)
                    assert read(control + 0x10) == int(not hidden)
                    assert read(control + 0x57, 'H') == (text if present else 0)
                    row = check_help(slot, x, y, text if enabled else None, held=held, hidden=hidden)
                    shaman_help.append(dict(row, present=present, hidden=hidden, draws=len(formatted)))
                hide = slot == 3
                write(0x89db05, 'I', (flags & ~0x80000) | (0x80000 if hide else 0))
                shaman_help.append(dict(check_help(18, 38, 196, 966), hidden=hide))
            write(0x89dbef + 2 * 7, 'h', count)
            write(0x89db05, 'I', flags)
            followers_help.append(check_help(10, 17, 130, 758))
            for populated in (False, True):
                for index, model in enumerate((2, 3, 6, 4, 5)):
                    slot = 12 + index
                    control = 0x68452c + slot * 0x71
                    assert read(control + 0x63) == model
                    write(0x89dbef + 2 * model, 'h', int(populated))
                    call(0x4a1170, control)
                    assert read(control + 8) == int(populated)
                    text = 762 + index if populated else None
                    followers_help.append(check_help(slot, 23 + index * 16, 170, text))

            # The total checks the format string before calling the formatter.
            # Provide a real UTF-16 pointer for this ID and supply meter inputs.
            language = (executable.parent / 'language/lang00.dat').read_bytes()
            assert hashlib.sha256(language).hexdigest() == 'e826c478746d666a3ea9ea36cb7804d1d226d5f83084230987b1de293066cf7d'
            template = language.decode('utf-16le').split('\0')[761]
            cpu.mem_write(0x202c000, (template + '\0').encode('utf-16le'))
            write(0x972ba8 + 761 * 4, 'I', 0x202c000)
            cpu.hook_add(UC_HOOK_CODE, capture_text, begin=0x4539a0, end=0x4539a0)
            for current, capacity in ((7, 12), (1, 1), (0, 0), (14, 26), (16, 41)):
                pointer(17, 130, 0)
                write(0x5cae94, 'II', capacity, current)
                args = (761, max(0, current - 1), max(0, capacity - 1))
                followers_help.append(dict(check_help(11, 7, 170, args),
                                           current=current, capacity=capacity))
        if case == 'click':
            for slot in range(24, 31):
                buildings_help.append(check_help(slot, *building_center(slot), None))
            # Reopen the panel after supplying the seven missing knowledge bits.
            for x, slot in ((47, 4), (16, 5)):
                if slot == 5:
                    bits = sum(1 << model for model in BUILDING_MODELS)
                    write(0x96070e, 'I', read(0x96070e) | bits)
                for down in (0, 1, 0):
                    assert pointer(x, 98, down) == slot
                call(0x44ac00)
            for slot in range(23, 32):
                buildings_help.append(check_help(slot, *building_center(slot), 768 + slot - 23))
        if balanced:
            for slot, left, top, right, bottom, _ in before['slots']:
                text = {38: 814, 33: 834, 32: 834}.get(slot)
                spells_help.append(check_help(slot, (left + right) // 2, (top + bottom) // 2, text))
    if case == 'click':
        check_building_focus(cpu, read, write, pointer)
    feedback, questions = [], []
    if not case:
        # Mission 1, no key events. Hit Blast without writing the control flags.
        slot = 0x68452c + blast_slot * 0x71
        for button in (1, 2):
            for phase, over, down, held in (
                ('idle', False, 0, False), ('over', True, 0, False),
                ('down', True, button, True), ('hold', True, button, True),
                ('release', True, 0, False), ('away', False, 0, False),
                ('again', True, button, True), ('drag', False, button, False),
                ('return', True, button, False), ('up', True, 0, False),
            ):
                x, y = (blast_x, 450) if over else (350, 200)
                assert pointer(x, y, down) == (blast_slot if over else 0)
                painters.clear()
                sprites.clear()
                blast_frames.clear()
                call(0x44ac00)
                flags = [read(slot + offset) for offset in (12, 24, 28)]
                assert flags == [int(over), int(held), 0], (button, phase, flags)
                expected = [839] if held else [830 if over else 821, 1014]
                assert blast_frames == expected, (button, phase, blast_frames)
                assert sprites == [680, 676, 678] + ([68] * 4 + [391] if held else [55] * 4 + [355]) + rewards, sprites
                feedback.append(dict(button=button, phase=phase, flags=flags,
                                     frames=blast_frames.copy(), sprites=sprites[3:8]))
    if balanced:
        for index, x in ((33, 16), (32, 48)):
            slot = 0x68452c + index * 0x71
            for down in (0, 1, 1, 0, 2, 2, 0):
                assert pointer(x, 364, down) == index
                painters.clear()
                sprites.clear()
                question_frames.clear()
                call(0x44ac00)
                flags = [read(slot + offset) for offset in (12, 24, 28)]
                assert flags == [1, 0, 0], (index, down, flags)
                assert question_frames == [(i, 830 if i == index else 821) for i in (33, 32)], question_frames
                assert sprites == [680, 676, 678] + [55] * 4 + [355, 1056, 1056], sprites
                questions.append(dict(slot=index, down=down, flags=flags,
                                      frames=question_frames.copy(), sprites=sprites[-2:]))
        # Independently isolate the formatter for each model, including the
        # non-sequential special rewards. Supply slot 1's model and one shot.
        spell_slot = 0x68452c + 38 * 0x71
        write(0x96070a, 'I', 0)
        for model, text in enumerate((*range(814, 830), 832, 830, 833, 831), 2):
            assert pointer(47, 98, 0) == 4
            write(0x9fcfe1, 'B', model)
            write(0x96071e + model, 'B', 1)
            call(0x49e800, spell_slot)
            kind = read(spell_slot + 0x5a, 'B')
            assert kind == 3, (model, kind)
            spells_help.append(dict(model=model, **check_help(38, 48, 452, text)))
            write(0x96071e + model, 'B', 0)
    return dict(before=before, after=after, matches=matches, actions=actions, requests=requests,
                tabs=tabs, buildings_help=buildings_help, followers_help=followers_help,
                spells_help=spells_help, shaman_help=shaman_help,
                feedback=feedback, questions=questions)


def main():
    if len(sys.argv) != 2 or not __debug__:
        raise SystemExit(__doc__)
    executable = Path(sys.argv[1])
    inputs = {name: (executable.parent / name).read_bytes() for name in INPUTS}
    for name, data in inputs.items():
        assert hashlib.sha256(data).hexdigest() == INPUTS[name], name
    insert = [(0xd2, 1), (0xd2, 0)]
    cases = {'blast': [], 'plain': insert, 'shift': [(0x2a, 1), *insert, (0x2a, 0)],
             'rightShift': [(0x36, 1), *insert, (0x36, 0)], 'click': 'click',
             'release': [(0xd2, 0)], 'shiftOnly': [(0x2a, 1), (0x2a, 0)]}
    traces = {name: run(executable, inputs, case) for name, case in cases.items()}
    traces['blastBalanced'] = run(executable, inputs, [], balanced=True)
    assert traces['blastBalanced']['feedback'] == traces['blast']['feedback']
    for name in ('plain', 'shift', 'rightShift'):
        trace = traces[name]
        assert trace['after'] == traces['click']['after']
        assert [row for row in trace['matches'] if row[0] == 0xd2] == [
            [0xd2, int(name != 'plain'), phase] for phase in (1, 4)]
    balance = hashlib.sha256((executable.parent / 'levels/constant.dat').read_bytes()).hexdigest()
    print(json.dumps(dict(inputs=INPUTS, balanceSha256=balance, traces=traces), indent=2))


if __name__ == '__main__':
    main()
