"""Generate a separate base-color atlas from locally owned Populous data (standard library only)."""
import argparse
import hashlib
import binascii
import zlib
import struct
from pathlib import Path

SPECS = [
    (7, 2, 20, 15, 126, "2a6411deb1d2f3f5d342e9a278bb8587b0c83a43b5189ff1b7cebcbc7b3e8a02"),
    (8, 3, 25, 22, 264, "2cbe2c12ad6b90c22d0998e7ebbf0bce894f5e7d04bafbad8a3409cf02373241"),
]


def decode(data, palette, frame):
    w, h, start = struct.unpack_from("<HHI", data, 8 + 8 * frame)
    end = struct.unpack_from("<HHI", data, 16 + 8 * frame)[2]
    buf = memoryview(data)[start:end]
    out = bytearray(w * h * 4)
    pos = 0
    for y in range(h):
        x = 0
        while True:
            cmd = struct.unpack_from("b", buf, pos)[0]
            pos += 1
            if cmd == 0:
                break
            if x + abs(cmd) > w:
                raise ValueError("span outside frame")
            if cmd > 0:
                for dx in range(cmd):
                    index = buf[pos + dx] * 4
                    pixel = (y * w + x + dx) * 4
                    out[pixel:pixel + 4] = palette[index:index + 3] + b"\xff"
                pos += cmd
            x += abs(cmd)
    if bytes(buf[pos:]) != b"\x7f":
        raise ValueError("unexpected frame terminator")
    return w, h, out


def canonical_png(atlas):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", binascii.crc32(tag + data))
    rows = b"".join(b"\0" + atlas[y:y + 256] for y in range(0, 8192, 256))
    # RFC 1950 wrapper around a single final RFC 1951 stored block. No compressor.
    deflate = b"\x78\x01\x01" + struct.pack("<HH", len(rows), len(rows) ^ 0xffff)
    deflate += rows + struct.pack(">I", zlib.adler32(rows))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 64, 32, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", deflate) + chunk(b"IEND", b""))


def generate(data_dir):
    digest = lambda b: hashlib.sha256(b).hexdigest()
    def read_exact(name, size):
        with (data_dir / name).open("rb") as source:
            data = source.read(size + 1)
        if len(data) != size:
            raise ValueError(f"unsupported {name} size")
        return data

    data = read_exact("hfx0-0.dat", 1094550)
    palette = read_exact("pal0-0.dat", 1024)
    if digest(data) != "681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf":
        raise ValueError("unsupported hfx0-0.dat")
    if digest(palette) != "a558ecae83bc0c794ff8c929ecea0cc7405b7fb8eb3c793ca44cd05835db5d0c" or struct.unpack_from("<4sI", data) != (b"PSFB", 1615):
        raise ValueError("unsupported palette or sprite bank")
    atlas = bytearray(8192)
    for model, frame, w, h, opaque, expected in SPECS:
        width, height, rgba = decode(data, palette, frame)
        if (width, height) != (w, h) or rgba[3::4].count(255) != opaque or digest(rgba) != expected:
            raise ValueError(f"unexpected RGBA for model {model}")
        for y in range(h):
            offset = ((y + 1) * 64 + 1 + 32 * (model - 7)) * 4
            atlas[offset:offset + w * 4] = rgba[y * w * 4:(y + 1) * w * 4]
    if digest(atlas) != "6619354d44926ca7f242f152581cedb187aef4aba5245ea6428280101bf2bd56":
        raise ValueError("unexpected atlas RGBA")
    return canonical_png(bytes(atlas))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("data", type=Path, help="directory containing locally owned hfx0-0.dat and pal0-0.dat")
    p.add_argument("output", type=Path, help="destination PNG, must not already exist")
    args = p.parse_args()
    result = generate(args.data)
    with args.output.open("xb") as file:
        file.write(result)
