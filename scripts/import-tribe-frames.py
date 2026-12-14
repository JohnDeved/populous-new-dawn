"""Import the three ordinary single-player tribe frames without touching the common atlas.

python -B scripts/import-tribe-frames.py GAME_ROOT [--check]
"""
import argparse
import hashlib
from pathlib import Path
import runpy

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'public/original/hud-tribes.png'
# First HFX, y relative to the first frame, rendered height at 640x480.
FRAMES = ((906, 0, 11), (933, 13, 10), (960, 24, 11))


def assemble(source):
    hud = runpy.run_path(str(ROOT / 'scripts/import-spell-hud-icons.py'))
    pieces = hud['original_frames'](source, [start + i for start, _, _ in FRAMES for i in range(9)])
    sheet = Image.new('RGBA', (20, 35))
    for start, y, height in FRAMES:
        # 004a1f50 repeats 4x4 pieces at unit texel scale. The middle row
        # consumes just the first 2 or 3 scanlines, without stretching.
        for row, offsets in enumerate(((0, 4, 4, 4, 1), (6, 8, 8, 8, 7), (2, 5, 5, 5, 3))):
            for col, offset in enumerate(offsets):
                tile = pieces[str(start + offset)]
                if tile.size != (4, 4):
                    raise ValueError(f'Unexpected dimensions for HFX{start + offset}')
                if row == 1:
                    tile = tile.crop((0, 0, 4, height - 8))
                sheet.paste(tile, (col * 4, y + (0, 4, height - 4)[row]))
    return sheet


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    expected = assemble(args.source)
    if not args.check and not OUTPUT.exists():
        with OUTPUT.open('xb') as stream:
            expected.save(stream, format='PNG', compress_level=9)
    with Image.open(OUTPUT) as installed:
        if installed.size != expected.size or installed.convert('RGBA').tobytes() != expected.tobytes():
            raise SystemExit('Installed tribe artwork differs from original HFX')
    print('Tribe frames RGBA SHA-256', hashlib.sha256(expected.tobytes()).hexdigest())
