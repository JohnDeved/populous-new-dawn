"""Trace the Guard Post from the M12 profile through the native HUD on a mapped PE.

Usage: python -B scripts/check-native-m12-guard-post-hud.py /path/to/d3dpoptb.exe
Reads the adjacent base-game data and writes a JSON report to stdout.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import native_cpu

INPUTS = {
    'levels/levl2012.hdr': 'd9d72fb5ee6e8bfbf1a19a6396e8d44b3caea928346622c2b398073c138a2184',
    'levels/cpatr060.dat': 'd6559472b849f7329313bbfe92d015b3328be2c995bf8acda45d759f3a2416f0',
    'levels/cpatr061.dat': 'cf80ad6729a2eb452c296c32789000f23152ee463aaaf54e4e12cd260f0723cc',
    'levels/cpatr062.dat': 'f3929e16dd3eeaf484dd0c81f97d041654405691f69e1c763c3d2d98f1e7745c',
    'data/hfx0-0.dat': '681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf',
}
# The root, minimap, spell, follower and tab painters are outside the building
# icon submission. Their input and refresh callbacks still execute.
OTHER_PAINTERS = (
    0x49d070, 0x49d1d0, 0x49d2a0, 0x49daf0, 0x49e8b0, 0x49fe70, 0x4a0050,
    0x4a0510, 0x4a0800, 0x4a1720, 0x4a18c0, 0x4a1a30, 0x4a1be0, 0x4a1c60,
)


def run_case(executable, inputs, case):
    cpu, identity = native_cpu(executable)
    cpu.mem_map(0x2000000, 0x20000)
    atlas, stack, stop = 0x2000000, 0x201e000, 0x201f000

    def read(address, fmt='I'):
        return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]

    def write(address, fmt, *values):
        cpu.mem_write(address, struct.pack('<' + fmt, *values))

    def call(address):
        write(stack, 'I', stop)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, stop, count=500000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop, hex(address)

    def args(count):
        sp = cpu.reg_read(UC_X86_REG_ESP)
        return struct.unpack('<' + 'I' * count, cpu.mem_read(sp + 4, count * 4))

    sprites, models, commands = [], [], []
    post_paints, post_presses = [], []

    def boundary(machine, address, size, data):
        if address in (0x49d690, 0x49d9b0):
            control = args(1)[0]
            if read(control + 0x63) == 17:
                calls = post_paints if address == 0x49d690 else post_presses
                calls.append(read(control + 0x20, 'H'))
            return
        if address == 0x40aaa0:
            models.append(args(1)[0])
            return
        if address == 0x479cf0:
            owner, command, a, b = args(4)
            commands.append([owner & 255, command, a, b])
            return
        if address == 0x516430:
            x, y, entry, width, height = args(5)
            sprites.append([(entry - atlas) // 8, x, y, width, height])
        sp = machine.reg_read(UC_X86_REG_ESP)
        machine.reg_write(UC_X86_REG_EAX, 0)
        machine.reg_write(UC_X86_REG_EIP, read(sp))
        machine.reg_write(UC_X86_REG_ESP, sp + 4)

    # Time import, border submission, sprite submission and cursor screen update.
    for address in (*OTHER_PAINTERS, 0x527b70, 0x4a1f50, 0x516430, 0x4fca00,
                    0x49d690, 0x49d9b0, 0x40aaa0, 0x479cf0):
        cpu.hook_add(UC_HOOK_CODE, boundary, begin=address, end=address)

    header = inputs['levels/levl2012.hdr']
    assert header[88:92] == bytes((4, 60, 61, 62))
    # Supply the buffers after file I/O. 00485660 clears HDR bytes 20..51
    # and the first 48 bytes of each 144-byte CPATR before profile replay.
    cpu.mem_write(0x89b741, header[:20] + bytes(32) + header[52:])
    for index, number in enumerate(header[89:92]):
        profile = inputs[f'levels/cpatr{number:03d}.dat']
        cpu.mem_write(0x89b9a9 + 144 * index, bytes(48) + profile[48:])
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x42c7a6, 0x42c7f7, count=50000)
    assert cpu.reg_read(UC_X86_REG_EIP) == 0x42c7f7
    assert read(0x96eac0, 'B') == 4

    def masks():
        return [read(0x96070e + 56 * tribe) for tribe in range(4)]

    before = masks()
    assert before[0] == 0xfffc21b3
    if case != 'profile-only':
        call(0x42ca00)
        assert all(mask & (1 << 17) for mask in masks())
    after = masks()
    if case == 'tutorial-bit':
        # Isolate the explicit model-17 gate at 0040ab5b after the normal grant.
        write(0x89c665, 'I', read(0x89c665) | 0x04000000)

    raw = inputs['data/hfx0-0.dat']
    for index in range(struct.unpack_from('<I', raw, 4)[0]):
        width, height, pixels = struct.unpack_from('<HHI', raw, 8 + 8 * index)
        write(atlas + 8 * index, 'IHH', pixels, width, height)
    write(0x59df14, 'I', atlas)
    write(0x89c6cf, 'HH', 640, 480)
    call(0x44a280)

    def pointer(x, y, down):
        write(0x684208, 'II', x, y)
        write(0x59cd80, 'I', down)
        call(0x44b130)
        return read(0x98db0c, 'H')

    # Two HUD paints settle the initial panels. Hit-test both presses in screen
    # coordinates. No writes to the panel, control, selected-model or hit records.
    for _ in range(2):
        call(0x44ac00)
    assert not sprites and not post_paints
    for down in (0, 1, 0):
        pointer(14, 94, down)
    call(0x44ac00)
    first_draw = list(sprites)
    assert len(post_paints) == 1
    eligible = case not in ('tutorial-bit', 'profile-only')
    assert [s[0] for s in first_draw] == ([1036] if eligible else []) + [
        1034, 1031, 1032, 1030, 1029, 1028]
    if eligible:
        assert first_draw[0] == [1036, 8, 427, 35, 43]

    # The hover visit resolves the actual control. A blank hit is a separate
    # input case so a manually chosen runtime control cannot activate the post.
    x = 75 if case == 'outside' else 25
    hit = pointer(x, 448, 0)
    if case != 'outside':
        control = 0x68452c + hit * 0x71
        assert hit == post_paints[0] and read(control + 0x63) == 17
        assert read(control + 0x53) == 0x49d690 and read(control + 0x4f) == 1036
        assert read(control + 8) == int(eligible) and read(control + 0x10) == 1
        assert read(control + 0x5f) == int(eligible)
    else:
        assert hit == 0
    assert not models and not commands and read(0x89c6e7, 'B') == 0
    if case == 'shift':
        write(0x98e909, 'B', read(0x98e909, 'B') | 4)
    pointer(x, 448, 1)
    activated = case == 'granted'
    assert post_presses == ([hit] if case in ('granted', 'shift') else [])
    assert models == ([17] if activated else [])
    assert commands == ([[0, 0x7a, 0, 0]] if activated else [])
    assert read(0x89c6e7, 'B') == (7 if activated else 0)
    pointer(x, 448, 0)
    assert len(models) == len(commands) == int(activated)
    return dict(case=case, executable=identity['sha256'], before=before, after=after,
                firstDraw=first_draw, hit=hit, postPresses=post_presses, selected=models, mode=read(0x89c6e7, 'B'),
                commandRequests=commands)


def main():
    if len(sys.argv) != 2 or not __debug__:
        raise SystemExit(__doc__)
    executable = Path(sys.argv[1])
    inputs = {name: (executable.parent / name).read_bytes() for name in INPUTS}
    for name, data in inputs.items():
        assert hashlib.sha256(data).hexdigest() == INPUTS[name], name
    cases = [run_case(executable, inputs, case)
             for case in ('granted', 'outside', 'profile-only', 'tutorial-bit', 'shift')]
    print(json.dumps(dict(inputs=INPUTS, cases=cases), indent=2))


if __name__ == '__main__':
    main()
