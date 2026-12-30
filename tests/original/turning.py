"""Turns the camera around models and lets the original queue their triangles, for tests/original/turning.ts.

    python tests/original/turning.py .tools/game work/turning                       one model of each kind and stage
    python tests/original/turning.py .tools/game work/turning --only 5.9 --all      every Stone Head of every scene
    python tests/original/turning.py .tools/game work/turning --only 2.18 --scenes 'vault*' --views 3 --angles 72
    python tests/original/turning.py .tools/game work/turning --only 5.9 --sunk 0 200 400       on its way into the ground
    python tests/original/turning.py .tools/game work/turning --slope 0 80 --angles 24          and on a slope

It starts from the saved memories in .tools/reference, without a graphics card. `--only` takes class and
model of the objects, or * for all. The model stands under the camera, and only the land within some cells
of it is drawn, which is fast. `--sunk` lowers it as a Stone Head sinks, and `--slope` raises the ground by so
much for each cell to the right on the map. Written is NAME.json: for each picture the values that the camera has changed
in the memory, and the triangles of land and models from back to front: number of the object, 0 for land,
then the three corners.
"""
import argparse
import gzip
import json
import struct
from fnmatch import fnmatch
from itertools import product
from pathlib import Path

import host
from names import FUNCTION, address, offset, size
from pointed import BUCKETS, HEIGHT, PROGRAM_DATA, WIDTH, original

REFERENCE = Path('.tools/reference')
# How objects are drawn: whole models, those in stages, and those with light from below.
MODELS = 3, 4, 15
LAND, MODEL = 0, 6  # kinds of commands
VIEW, ROWS = address('current_view'), address('mesh_render_bounds_related_array')
MIDDLE, NEAR = 110, 9  # the camera's place in the window of cells, and how far from it land is drawn
CHANGED = 0x80  # bit of `render_state_flags`: the drawn part of the map has to be found again
AT = {name: offset('object', name) for name in
      ('class', 'model', 'sprite', 'draw_stage', 'draw_type', 'render_flags', 'flags3', 'x', 'y', 'height', 'id',
       'cell_next')}
HIDDEN = 0x10
SINKS = 0x400000  # bit of `flags3` for a Stone Head on its way


class Scene:
    def __init__(self, o, file):
        self.o, head = o, None
        head, self.contents = gzip.decompress(file.read_bytes()).split(b'\n', 1)
        self.parts = json.loads(head)['parts']
        self.restore()
        self.cells = address('game_state') + offset('game_state', 'cells')
        self.tribe = (address('game_state') + offset('game_state', 'tribes')
                      + size('tribe') * o.u8(address('player_tribe')))

    def restore(self):
        self.o.write(PROGRAM_DATA[0], bytes(PROGRAM_DATA[1] - PROGRAM_DATA[0]))
        start = 0
        for at, length in self.parts:
            self.o.write(at, self.contents[start:start + length])
            start += length

    def on_ground(self):
        return self.o.u16(address('draw_mode')) == 0 and self.o.u8(address('interface_state')) == 2

    def models(self):
        """Address of every model that stands on the map."""
        o, types = self.o, address('draw_types')
        table = struct.unpack('<2000I', o.read(address('object_by_id'), 8000))
        for cell in range(128 * 128):
            one = o.u16(self.cells + 16 * cell + offset('cell', 'first_object'))
            while one and table[one]:
                at = table[one]
                if o.u8(types + 11 * o.u8(at + AT['draw_type'])) in MODELS and not o.u16(at + AT['render_flags']) & HIDDEN:
                    yield at
                one = o.u16(at + AT['cell_next'])

    def raise_ground(self, at, slope):
        """Make the ground around a model a slope, and put the model on it."""
        o = self.o
        x, y = o.u16(at + AT['x']), o.u16(at + AT['y'])
        for row in range(-NEAR - 2, NEAR + 3):
            for column in range(-NEAR - 2, NEAR + 3):
                height = self.cells + 16 * (((y >> 9) + row & 127) * 128 + ((x >> 9) + column & 127)) + 4
                o.set_u16(height, max(o.u16(height) + slope * (column + NEAR + 2), 0))
                yield height, 2
        stands = o.call(FUNCTION['calc_point_height'], x, y)
        o.set_u16(at + AT['height'], stands & 0xFFFF)

    def turn(self, at, view, angle, slope, sunk):
        """Look at a model. The queued triangles, and what is different in the memory."""
        o = self.o
        self.restore()
        places = [(at + AT['flags3'], 4), (at + AT['height'], 2)]
        if slope:
            places += self.raise_ground(at, slope)
        if sunk:
            o.set_u32(at + AT['flags3'], o.u32(at + AT['flags3']) | SINKS)
            o.set_u16(at + AT['height'], o.u16(at + AT['height']) - sunk & 0xFFFF)
        o.write(address('vconfig_index_start'), struct.pack('<B', view))
        o.write(self.tribe + offset('tribe', 'camera_x'), o.read(at + AT['x'], 4))
        o.set_u16(self.tribe + offset('tribe', 'camera_angle'), angle)
        o.set_u32(address('tribe_ptr'), self.tribe)
        o.call(FUNCTION['apply_view_preset'])
        o.call(FUNCTION['set_land_view'], VIEW)
        rows = b''.join(struct.pack('<2h', *(MIDDLE - NEAR, MIDDLE + NEAR + 1) if abs(row - MIDDLE) <= NEAR else (0, 0))
                        for row in range(222))
        o.write(ROWS, rows)
        places += [(self.tribe, 0x40), (VIEW, size('view_settings')), (ROWS, len(rows)),
                   (address('vconfig_index_start'), 1)]
        changed = [[place, o.read(place, length).hex()] for place, length in places]
        o.call(FUNCTION['draw_land'])
        return dict(changed=changed, triangles=list(self.triangles()))

    def triangles(self):
        o = self.o
        for start in reversed(struct.unpack(f'<{BUCKETS}I', o.read(address('polygons_to_draw'), 4 * BUCKETS))):
            while start:
                command = o.read(start, 0x46)
                # Faces without a mode are only there for the pointer
                if command[0] == LAND or command[0] == MODEL and command[0x45]:
                    number = struct.unpack_from('<H', command, 0x42)[0] if command[0] == MODEL else 0
                    yield [number, *(round(v, 4) for at in (6, 0x1A, 0x2E) for v in struct.unpack_from('<2f', command, at))]
                start, = struct.unpack_from('<I', command, 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('--only', nargs='*', default=['*'], metavar='CLASS.MODEL')
    parser.add_argument('--scenes', nargs='*', default=['*'])
    parser.add_argument('--views', nargs='*', type=int, default=[0])
    parser.add_argument('--slope', nargs='*', type=int, default=[0])
    parser.add_argument('--sunk', nargs='*', type=int, default=[0])
    parser.add_argument('--angles', type=int, default=16, help='pictures around each model')
    parser.add_argument('--all', action='store_true', help='all models, not only one of each kind')
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    o, known = original(options.game), set()
    # Pieces that fly away are triangles too, but they do not say of whom
    for name in 'draw_polygons', 'queue_debris':
        o.write(FUNCTION[name], b'\xc3')
    for file in sorted(REFERENCE.glob('*.memory')):
        if not any(fnmatch(file.stem, pattern) for pattern in options.scenes):
            continue
        if json.loads(file.with_suffix('.json').read_text())['size'] != [WIDTH, HEIGHT]:
            continue
        scene = Scene(o, file)
        if not scene.on_ground():
            continue
        found = []
        for at in list(scene.models()):
            kind = f'{o.u8(at + AT["class"])}.{o.u8(at + AT["model"])}'
            looks = kind, o.u16(at + AT['sprite']), o.u8(at + AT['draw_stage']) if kind[0] == '2' else 0
            # The same Stone Head is in many scenes of a mission
            place = o.read(at + AT['x'], 6), o.u16(address('level_number')) if options.all else 0
            if (looks if not options.all else (looks, place)) in known or not any(fnmatch(kind, one) for one in options.only):
                continue
            known.add((looks, place) if options.all else looks)
            found.append((at, kind, o.u16(at + AT['id']), *looks[1:]))
        pictures = []
        for at, kind, number, sprite, stage in found:
            for view, slope, sunk, i in product(options.views, options.slope, options.sunk, range(options.angles)):
                camera = dict(view=view, slope=slope, sunk=sunk, angle=2048 * i // options.angles)
                pictures.append(dict(kind=kind, id=number, sprite=sprite, stage=stage, **camera,
                                     **scene.turn(at, **camera)))
            scene.restore()
        if pictures:
            (options.out / f'{file.stem}.json').write_text(json.dumps(pictures))
            print(f'{file.stem}: {len(found)} models, {len(pictures)} pictures', flush=True)


if __name__ == '__main__':
    main()
