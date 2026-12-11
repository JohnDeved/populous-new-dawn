"""Export the three rolling log poses selected by original scenery state 7."""
import argparse
import hashlib
import json
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    provenance = json.loads((ROOT / 'public/original/provenance.json').read_text())['sha256']
    raw = []
    for name in ('data/hfx0-0.dat', 'data/pal0-c.dat'):
        data = (args.game / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != provenance[name]:
            raise ValueError(f'Original input hash mismatch: {name}')
        raw.append(data)
    decoder = runpy.run_path(str(ROOT / 'scripts/import-original.py'))
    bank = decoder['sprites'](*raw)
    poses = range(24, 27)
    width = sum(bank[pose][0] for pose in poses)
    height = max(bank[pose][1] for pose in poses)
    pixels = bytearray(width * height * 4)
    frames, x = [], 0
    for pose in poses:
        w, h, rgba = bank[pose]
        for row in range(h):
            start = (row * width + x) * 4
            pixels[start:start + w * 4] = rgba[row * w * 4:(row + 1) * w * 4]
        frames.append(dict(source=pose, x=x, w=w, h=h))
        x += w
    with TemporaryDirectory() as directory:
        image = Path(directory) / 'loose-timber.png'
        decoder['png'](image, width, height, pixels)
        atlas = image.read_bytes()
    metadata = dict(width=width, height=height, frames=frames)
    outputs = {ROOT / 'public/original/loose-timber.png': atlas,
               ROOT / 'app/original-loose-timber.json': (json.dumps(metadata, indent=2) + '\n').encode()}
    for path, data in outputs.items():
        if args.check:
            if path.read_bytes() != data:
                raise ValueError(f'Generated loose timber differs: {path}')
        else:
            path.write_bytes(data)
    print(f'Verified HFX 24–26 in a {width} × {height} ordinary-palette atlas.')


if __name__ == '__main__':
    main()
