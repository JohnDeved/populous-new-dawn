"""Buildings panel frames and pressed icons. See decomp/research/guard-posts.md.

python3 -B scripts/import-building-buttons.py GAME_ROOT [--check]
Only create missing outputs. Never overwrite existing files.
"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
HASHES = {
    'd3dpoptb.exe': '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f',
    'data/hfx0-0.dat': '681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf',
    'data/pal0-c.dat': '6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53',
}


def paste(pixels, width, x, y, tile):
    w, h, rgba = tile
    for row in range(h):
        start = ((y + row) * width + x) * 4
        pixels[start:start + w * 4] = rgba[row * w * 4:(row + 1) * w * 4]


def images(bank):
    # 004a1f50 stores corners, edges, then fill. CSS expects row order.
    for name, first in [('normal', 794), ('hover', 803), ('pressed', 812)]:
        pixels = bytearray(24 * 24 * 4)
        for i, index in enumerate((0, 4, 1, 6, 8, 7, 2, 5, 3)):
            tile = bank[first + index]
            if tile[:2] != (8, 8):
                raise ValueError(f'Unexpected frame piece {first + index}')
            paste(pixels, 24, 8 * (i % 3), 8 * (i // 3), tile)
        yield f'building-button-{name}.png', 24, 24, pixels

    # Preserve the eight normal crops. The separate Guard Post follows a gutter.
    normal = json.loads((ROOT / 'app/original-building-icons.json').read_text())
    width, height = normal['width'] + 1 + bank[1036][0], normal['height']
    pixels = bytearray(width * height * 4)
    for index in range(1028, 1037):
        x = normal['width'] + 1
        w, h = bank[index][:2]
        if index != 1036:
            icon = next(i for i in normal['icons'].values() if i['id'] == index)
            x = icon['x']
            if (icon['w'], icon['h'], icon['y']) != (w, h, 0):
                raise ValueError(f'Unexpected normal crop {index}')
        tile = bank[index + 18]
        if tile[:2] != (w, h) or x + w > width or h > height:
            raise ValueError(f'Unexpected pressed crop {index}')
        paste(pixels, width, x, 0, tile)
    yield 'building-icons-pressed.png', width, height, pixels


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    inputs = {}
    for name, digest in HASHES.items():
        inputs[name] = (args.game / name).read_bytes()
        if hashlib.sha256(inputs[name]).hexdigest() != digest:
            raise ValueError('Original input mismatch: ' + name)
    spec = importlib.util.spec_from_file_location('assets', ROOT / 'scripts/import-original.py')
    assets = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(assets)
    bank = assets.sprites(inputs['data/hfx0-0.dat'], inputs['data/pal0-c.dat'])
    for name, width, height, pixels in images(bank):
        output = ROOT / 'public/original' / name
        if not args.check and not output.exists():
            with TemporaryDirectory() as folder:
                path = Path(folder) / name
                assets.png(path, width, height, pixels)
                with output.open('xb') as f:
                    f.write(path.read_bytes())
        if assets.read_owned_rgba_png(output) != (width, height, pixels):
            raise ValueError('Generated image mismatch: ' + name)
        print(name, width, height, hashlib.sha256(pixels).hexdigest())


if __name__ == '__main__':
    main()
