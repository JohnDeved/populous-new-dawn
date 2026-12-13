"""Append the four large Volcano flight frames. Run with GAME_ROOT [--check]."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAME = "volcanoLarge"
OLD_HEIGHT = 7680
OLD_METADATA = "1a3ccf25beedad8eda3b5c243a7db95e57bf70d111dd814adb777be54d1a78a3"
OLD_PIXELS = "ea8ed1bbabfa7dd486462a254ccc68e2863fdc3e90fb4bf6cbc4690ffd2e8925"

def sha(data):
    return hashlib.sha256(data).hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    spec = importlib.util.spec_from_file_location("original_decoder", ROOT / "scripts/import-original.py")
    decoder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(decoder)
    metadata_path = ROOT / "app/original-effects.json"
    atlas_path = ROOT / "public/original/effects.png"
    metadata = json.loads(metadata_path.read_text())
    width, height, pixels = decoder.read_owned_rgba_png(atlas_path)
    assert width == 2048 and (width, height) == (metadata["width"], metadata["height"])
    assert height == OLD_HEIGHT + (256 if args.check else 0)
    assert (NAME in metadata["animations"]) == args.check
    baseline = json.loads(metadata_path.read_text())
    baseline["height"] = OLD_HEIGHT
    baseline["animations"].pop(NAME, None)
    assert sha(json.dumps(baseline, separators=(",", ":")).encode()) == OLD_METADATA
    old = pixels[:width * OLD_HEIGHT * 4]
    assert sha(old) == OLD_PIXELS

    # 004bc500 selects draw 29, starting at HFX1248. Only four objects cycle.
    rules = json.loads((ROOT / "app/original-rules.json").read_text())
    draw = rules["animationDescriptors"][29]
    assert (draw["mode"], draw["hold"], draw["step"]) == (1, 4, 4)
    provenance = json.loads((ROOT / "public/original/provenance.json").read_text())["sha256"]
    def original(name):
        data = (args.game / "data" / name).read_bytes()
        assert sha(data) == provenance["data/" + name], name
        return data
    alpha, palette = original("al0-c.dat"), original("pal0-c.dat")
    colors = b"".join(palette[alpha[(v | 15) * 256] * 4:alpha[(v | 15) * 256] * 4 + 3]
                      + bytes([(v & 15) * 17]) for v in range(256))
    sprites = decoder.sprites(original("hfx0-0.dat"), colors, alpha=True)
    expected = bytearray(old) + bytearray(width * 256 * 4)
    frames = []
    for n, source in enumerate(range(1248, 1252)):
        w, h, rgba = sprites[source]
        assert (w, h) == (100, 100)
        for row in range(h):
            start = ((OLD_HEIGHT + row) * width + n * 256) * 4
            expected[start:start+w*4] = rgba[row*w*4:(row+1)*w*4]
        frames.append({"index": OLD_HEIGHT // 256 * 8 + n, "w": w, "h": h, "source": source})
    if args.check:
        assert metadata["animations"][NAME] == frames and pixels == expected
    else:
        metadata["height"] = OLD_HEIGHT + 256
        metadata["animations"][NAME] = frames
        decoder.png(atlas_path, width, metadata["height"], expected)
        metadata_path.write_text(json.dumps(metadata, separators=(",", ":")))
    print("PASS HFX1248–1251 with unchanged prefix and transparent padding", sha(expected))

if __name__ == "__main__":
    main()
