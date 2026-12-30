"""Compares the painted ground of single cells with what the original paints from the same memory.

    python tests/original/tiles.py .tools/game m1 fog 'spell-*' [--cells 1000]

It takes scenes of .tools/reference and calls the original's four functions for cells of 32 and 16
pixels, with and without fog: every cell with footprints, and others by chance. Every pixel must
be equal. tests/original/tiles.ts is the other half.
"""
import argparse
import gzip
import json
import random
import subprocess
import sys
import tempfile
from pathlib import Path

import host

host.HEAP = 0x05000000  # where the saved memories have it
from host import Original  # noqa: E402
from names import FUNCTION, address  # noqa: E402

REFERENCE = Path('.tools/reference')
CELLS, FOG = 128 * 128, 4
HEAP_SIZE = 0x04000000
PAINT = {(32, False): 'build_land_tile_32', (32, True): 'build_land_tile_32',
         (16, False): 'build_land_tile_16', (16, True): 'build_land_tile_16_fog'}


def restore(o, name):
    """Write a saved memory into the emulator."""
    head, content = gzip.decompress((REFERENCE / f'{name}.memory').read_bytes()).split(b'\n', 1)
    for at, size in json.loads(head)['parts']:
        o.write(at, content[:size])
        content = content[size:]


def marked(o):
    """Cells with footprints."""
    lists = o.u32(address('res_array_6'))
    return [cell for cell in range(CELLS) if o.u16(lists + 10 * cell + 8)]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game')
    parser.add_argument('scenes', nargs='+')
    parser.add_argument('--cells', type=int, default=1000, help='cells by chance per scene')
    given = parser.parse_args()
    bad = 0
    for name in sorted({file.name[:-7] for one in given.scenes for file in REFERENCE.glob(f'{one}.memory')}):
        o = Original(given.game)
        o.allocate(HEAP_SIZE)
        out = o.allocate(32 * 32)
        restore(o, name)
        fog = bool(o.u32(address('level_flags')) & FOG)
        steps = marked(o)
        cells = steps + random.Random(name).sample(range(CELLS), given.cells)
        with tempfile.TemporaryDirectory() as folder:
            subprocess.run(['node', Path(__file__).with_name('tiles.ts'), REFERENCE / f'{name}.memory', folder],
                           check=True)
            for pixels in 32, 16:
                ours, size = (Path(folder) / str(pixels)).read_bytes(), pixels ** 2
                wrong = []
                for cell in cells:
                    o.call(FUNCTION[PAINT[pixels, fog]], cell % 128 * 2 | cell // 128 * 2 << 8, out)
                    if o.read(out, size) != ours[cell * size:(cell + 1) * size]:
                        wrong.append(cell)
                bad += len(wrong)
                print(f'{"BAD " if wrong else "    "}{name}, {pixels} pixels{", fog" * fog}: {len(cells)} cells, '
                      f'{len(steps)} with footprints, {len(wrong)} differ', *wrong[:5])
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
