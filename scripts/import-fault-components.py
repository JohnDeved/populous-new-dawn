"""Extract only the Mission 21 marker sprites from the verified original files."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("game", type=Path)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
spec = importlib.util.spec_from_file_location("decoder", ROOT / "scripts/import-original.py")
decoder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(decoder)
provenance = json.loads((ROOT / "public/original/provenance.json").read_text())["sha256"]


def original(name):
    data = (args.game / "data" / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == provenance["data/" + name], name
    return data


alpha, palette = original("al0-c.dat"), original("pal0-c.dat")
colors = b"".join(palette[alpha[(v | 15) * 256] * 4:alpha[(v | 15) * 256] * 4 + 3]
                  + bytes([(v & 15) * 17]) for v in range(256))
sprites = decoder.sprites(original("hfx0-0.dat"), colors, alpha=True)
# Model 75 already uses the 1385..1400 sequence in the effects atlas.
# Keep the separate M21 texture small and retain native sprite dimensions.
atlas = ROOT / "public/original/fault-components.png"
width, height = 1024, 144
pixels = bytearray(width * height * 4)
for first, count, y, stride in [(1369, 16, 0, 32), (1574, 10, 80, 100)]:
    for frame in range(count):
        w, h, rgba = sprites[first + frame]
        expected = (32, 80) if not y else (96 if frame == 5 else 97, 57)
        assert (w, h) == expected
        for row in range(h):
            start = ((y + row) * width + frame * stride) * 4
            pixels[start:start+w*4] = rgba[row*w*4:(row+1)*w*4]
if args.check:
    assert decoder.read_owned_rgba_png(atlas) == (width, height, pixels)
else:
    decoder.png(atlas, width, height, pixels)
print("PASS Mission 21 HFX1369–1384 and 1574–1583", hashlib.sha256(pixels).hexdigest())
