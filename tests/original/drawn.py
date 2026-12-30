"""Compares what the original changes in the game while it draws land and models with what our engine does.

python tests/original/drawn.py GAME_FOLDER [--only boat-sails ...] [--frames 6] [--do STEPS]

Build first with engine/build.py wasm; needs node 24. The original plays its pictures of a scene of
scenes.txt. Before and after each draw_land (00467130) its state is kept, and tests/original/drawn.ts runs our
draw_land on the first. After it the whole state of the game and the points of the models must be the
same: splashes, dust, the wobble after a blast, morphs, random numbers. Few things splash or shake at a
time, so each scene is also played with all models doing so.
"""
import argparse
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

from unicorn import UC_HOOK_CODE

from names import address, offset, size
from original import STATE, STATE_SIZE
from picture import FUNCTION, Picture, all_steps, copy

SCENES = 'boat-sails', 'spell-blast', 'balloons', 'spell-earthquake-late', 'build-site-2', 'view-high-10', 'worship'
SPLASHES, DUST = 0x200000, 0x400000  # bits of flags3
MODELS = 3, 4  # draw_type.kind


def stir(o):
    """Let all models make splashes or dust, and every third shake."""
    kinds = o.read(address('draw_types'), 53 * size('draw_type'))[::size('draw_type')]
    for number, at in enumerate(struct.unpack('<2000I', o.read(address('object_by_id'), 8000))):
        if at and kinds[o.u8(at + offset('object', 'draw_type'))] in MODELS:
            flags = at + offset('object', 'flags3')
            o.set_u32(flags, o.u32(flags) | (DUST if number % 2 else SPLASHES))
            if number % 3 == 0:
                o.set_u8(at + offset('object', 'recovery_counter'), 1)


def watch(picture, folder, name, frames):
    """Keep the memory before and the state after each drawing."""
    o, count = picture.o, 0

    def before(*_): (folder / f'{name}-{count:03}.memory').write_bytes(picture.memory())
    def after(*_):
        start, end = (o.u32(address(point)) for point in ('pnts0_mem', 'pnts0_mem_end'))
        points = o.read(start, end - start)  # of all models: a morph writes into them
        (folder / f'{name}-{count:03}.after').write_bytes(o.read(STATE, STATE_SIZE) + points)
    for at, hook in ('draw_land', before), ('resolve_pointer_target', after):
        o.cpu.hook_add(UC_HOOK_CODE, hook, begin=FUNCTION[at], end=FUNCTION[at])
    o.cpu.ctl_flush_tb()
    for count in range(2 * frames):
        if count == frames:
            stir(o)
        picture.frame()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game')
    parser.add_argument('--only', nargs='+', default=SCENES)
    parser.add_argument('--do', default='', help='more steps before the pictures, as in picture.py')
    parser.add_argument('--frames', type=int, default=6)
    options = parser.parse_args()
    picture = Picture(options.game)
    with tempfile.TemporaryDirectory() as folder:
        for name in options.only:
            def play():
                picture.do(f'{all_steps(name)}; {options.do}')
                watch(picture, Path(folder), name, options.frames)
            copy(play)
        sys.exit(subprocess.run(['node', Path(__file__).with_suffix('.ts'), folder]).returncode)


if __name__ == '__main__':
    main()
