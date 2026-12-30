"""Asks the original which marks it lays on the world, for tests/original/marks.ts.

    python tests/original/marks.py .tools/game work/marks              all scenes in .tools/reference
    python tests/original/marks.py .tools/game work/marks 'select-*'   these scenes

It queues a scene from its saved memory, and writes the commands to NAME.json, also if there are
none. The world view has no marks and gets no file. A triangle is: tile, bucket, 1 if it is red, and
x, y, u, v of each corner. A strip of light: 23 for an edge or 31 for a corner, bucket, which one,
x and y of its ends. Brackets: only how many.
Parts of the box that it sees from behind are queued, too, but it does not paint them.
"""
import json
import struct

from names import address
from pointed import BUCKETS, Scene, chosen, original

OVERLAY, BRACKETS, FILL, LIGHT = 8, 0x17, 0x1B, 0x1C
EDGE, CORNER, RED = 23, 31, 0xFFFF2020


def marks(o):
    found = dict(triangles=[], strips=[], brackets=0)
    for bucket, at in enumerate(struct.unpack(f'<{BUCKETS}I', o.read(address('polygons_to_draw'), 4 * BUCKETS))):
        while at:
            kind, _, following = struct.unpack('<BBI', o.read(at, 6))
            if kind == OVERLAY or kind == FILL and not o.u8(at + 0x43):
                corners = [int(o.u32(at + 0x16) == RED)]
                for start in (at + 6, at + 0x1A, at + 0x2E):
                    x, y, u, v = struct.unpack('<2f2I', o.read(start, 16))
                    corners += x, y, round(u / 0x200000), round(v / 0x200000)
                found['triangles'].append([o.u8(at + 0x42), bucket, *corners])
            elif kind == LIGHT:
                number, corner = o.read(at + 0x2E, 2)
                ends = [struct.unpack('<2f', o.read(start, 8)) for start in (at + 6, at + 0x1A)[:1 if corner else 2]]
                found['strips'].append([CORNER if corner else EDGE, bucket, number, *sum(ends, ())])
            found['brackets'] += kind == BRACKETS
            at = following
    return found


def main():
    options, files = chosen(__doc__)
    o = original(options.game)
    for file in files:
        if Scene(o, file).globe:
            continue
        found = marks(o)
        (options.out / f'{file.stem}.json').write_text(json.dumps(found))
        if any(found.values()):
            print(f'{file.stem}: {len(found["triangles"])} triangles, {len(found["strips"])} strips, '
                  f'{found["brackets"]} brackets', flush=True)


if __name__ == '__main__':
    main()
