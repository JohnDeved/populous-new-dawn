"""Asks the original what lies under the pointer, for tests/original/pointed.ts.

    python tests/original/pointed.py .tools/game work/pointed          all scenes in .tools/reference
    python tests/original/pointed.py .tools/game work/pointed m1 'view-*'

The original finds it while it paints. So a scene is queued once from its saved memory, and then
painted again for each place of the pointer, without a graphics card. Written is NAME.json: 200
places anywhere in the view, and 200 on people and things. Each is a list: x, y, person, thing,
1 if there is ground, its point x and y, its cell, and the cell and point of the target.
"""
import argparse
import gzip
import json
import random
import struct
import time
from fnmatch import fnmatch
from pathlib import Path

import host
from names import FUNCTION, address, offset, size

host.HEAP = 0x05000000  # where tests/original/picture.py has it, too

PROGRAM_DATA = 0x580000, 0xD0D000
PLACES, WIDTH, HEIGHT = 200, 640, 480
BUCKETS = 0xE01
GLOBE = 2
MARK_ON_GLOBE = 0x42D7E0  # paints the middle of the globe, and takes 4 bytes
VIEW = address('current_view')
# What only paints, and how many bytes of arguments each removes itself.
PAINTERS = dict(
    add_polygon_triangle_texture_80=0x18, add_vertex_1=0x14, add_sprite_to_texture_cache=8,
    add_sprite_to_landscape_storage=0x10, set_palette_color=4, draw_sprite=0, draw_sprite_scaled=0,
    draw_person_layers=0, draw_person_layers_tribe=0, draw_person_layers_class=0, draw_person_health_bar=0,
    set_sprite_tint=0, draw_line=0, draw_wide_line=0, draw_lightning_branches=0, draw_insect=0,
    draw_pointer_brackets=0, draw_ring_sprite=0, draw_open_info_panel=0, fill_or_outline_rect=0,
    update_land_tile_cache=0, draw_globe_ranges_and_icons=0,
    draw_globe_queues=0, render_text_unicode=0, render_text_unicode_2=0, play_sound=0, stop_object_sound=0)
# Kinds of commands with the place of a person or effect, and of a box around a model.
SPRITES, BOX = (1, 0xD, 0x12, 0x1A), 0x15


class Scene:
    def __init__(self, o, file):
        self.o = o
        head, contents = gzip.decompress(file.read_bytes()).split(b'\n', 1)
        o.write(PROGRAM_DATA[0], bytes(PROGRAM_DATA[1] - PROGRAM_DATA[0]))
        for at, length in json.loads(head)['parts']:
            o.write(at, contents[:length])
            contents = contents[length:]
        self.paint = FUNCTION['draw_polygons']
        self.globe = o.u16(address('draw_mode')) == GLOBE
        if self.globe:
            return
        o.set_u32(address('tribe_ptr'), address('game_state') + offset('game_state', 'tribes')
                  + size('tribe') * o.u8(address('player_tribe')))
        o.call(FUNCTION['set_land_view'], VIEW)
        code = o.read(self.paint, 1)
        self.patch(b'\xc3')
        o.call(FUNCTION['draw_land'])
        self.patch(code)

    def patch(self, code):
        self.o.write(self.paint, code)
        self.o.cpu.ctl_flush_tb()

    @property
    def left(self): return self.o.u16(address('minimap_interpolation_adj_1')) if not self.globe else 100

    def things(self):
        """Places on people and things, from the queued commands."""
        o = self.o
        for start in struct.unpack(f'<{BUCKETS}I', o.read(address('polygons_to_draw'), 4 * BUCKETS)):
            while start:
                kind, _, following = struct.unpack('<BBI', o.read(start, 6))
                if kind in SPRITES:
                    x, y = struct.unpack('<2h', o.read(start + (0xE if kind == 0x12 else 0xA), 4))
                    yield x - 12, y - 30, x + 12, y + 2
                elif kind == BOX:
                    yield struct.unpack('<4h', o.read(start + 10, 8))
                start = following

    def places(self, chance):
        left = self.left
        for _ in range(PLACES):
            yield chance.randrange(left, WIDTH), chance.randrange(HEIGHT)
        if self.globe:
            return
        seen = [(max(a, 0), max(b, 0), min(c, WIDTH - left - 1), min(d, HEIGHT - 1)) for a, b, c, d in self.things()]
        if seen := [box for box in seen if box[0] < box[2] and box[1] < box[3]]:
            for _ in range(PLACES):
                a, b, c, d = chance.choice(seen)
                yield left + chance.randint(a, c), chance.randint(b, d)

    def pointed(self, x, y):
        o = self.o
        o.write(address('screen_coord_3_x'), struct.pack('<2i', x, y))
        flags = address('render_state_flags')
        o.set_u32(flags, o.u32(flags) & 0xFFFFFEFB)
        if self.globe:
            o.call(FUNCTION['draw_globe_contents'])
        else:
            o.write(address('pointer_x'), struct.pack('<2h', x - self.left, y))
            o.write(address('minimap_ref_1'), struct.pack('<2h', x, y))
            o.call(self.paint)
            person, thing = o.u16(address('hovered_person')), o.u16(address('hovered_model'))
        ground = o.u32(flags) >> 2 & 1
        if self.globe:
            return [x, y, 0, 0, ground, 0, 0, o.u16(address('pointer_cell_x'))]
        o.call(FUNCTION['resolve_pointer_target'])
        return [x, y, person, thing, ground, *struct.unpack('<2H', o.read(address('pointer_point'), 4)),
                o.u16(address('ground_cell')), o.u16(address('target_cell_x')),
                *struct.unpack('<2H', o.read(address('target_point'), 4))]


def chosen(about):
    """The words of the command, and the files of the scenes in them that show the world."""
    parser = argparse.ArgumentParser(description=about, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('names', nargs='*', default=['*'])
    parser.add_argument('--from', type=Path, default='.tools/reference', dest='folder')
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    files = []
    for file in sorted(options.folder.glob('*.memory')):
        drawn = json.loads(file.with_suffix('.json').read_text())
        if (any(fnmatch(file.stem, pattern) for pattern in options.names) and drawn['size'] == [WIDTH, HEIGHT]
                and any(item.get('layer') == 'world' for item in drawn['draws'])):
            files.append(file)
    return options, files


def original(game):
    """The program, painting nothing."""
    o = host.Original(game)
    for name, bytes_ in PAINTERS.items():
        o.write(FUNCTION[name], b'\xc2' + struct.pack('<H', bytes_))
    return o


def main():
    options, files = chosen(__doc__)
    o = original(options.game)
    o.write(MARK_ON_GLOBE, b'\xc2\4\0')
    for file in files:
        name, began = file.stem, time.time()
        scene = Scene(o, file)
        found = [scene.pointed(*place) for place in [*scene.places(random.Random(name))]]
        (options.out / f'{name}.json').write_text(json.dumps(found))
        print(f'{name}: {len(found)} places, {sum(f[2] > 0 for f in found)} people, {sum(f[3] > 0 for f in found)} '
              f'things, {time.time() - began:.0f} s', flush=True)


if __name__ == '__main__':
    main()
