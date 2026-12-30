"""Lets the original decode pictures and sound of its films, and compares them with ours.

python tests/original/films.py GAME_FOLDER [--film outro] [--pictures 10] [--out FOLDER]

Every picture is put together by the program's own function for one square of 16 x 16, with the
colours of a 32-bit screen. --out keeps them as PNG. Our half is tests/original/films.ts.
"""
import argparse
import json
import struct
import subprocess
from pathlib import Path

import numpy as np
from unicorn import UcError
from unicorn.x86_const import UC_X86_REG_ECX, UC_X86_REG_EDX

from host import Halt, Original

COLOUR_TABLES, FACTORS, SQUARE, SOUND = 0x57BB80, 0x57C670, 0x5813BB, 0x57D9F0
SQUARE_SIZE = 16


def pieces(film):
    at = 0
    while at < len(film):
        name, length = struct.unpack_from('<4sI', film, at)
        yield name, film[at + 8:at + length]
        at += length


class Decoder:
    def __init__(self, game):
        self.o = o = Original(game)
        self.pixels = o.allocate(1024 * 512 * 4)
        self.file = o.allocate(0x10000)
        self.numbers = o.allocate(0x1000)
        config, player = o.allocate(0x100), o.allocate(0x10)
        o.set_u32(player, config)
        o.set_u32(config + 0x78, 100)  # brightness
        colours = o.allocate(0x40)  # bits and places of red, green and blue, and bits of a pixel
        o.write(colours, struct.pack('<8I', 8, 8, 8, 16, 8, 0, 0, 32))
        o.cpu.reg_write(UC_X86_REG_ECX, colours)
        o.cpu.reg_write(UC_X86_REG_EDX, player)
        o.call(COLOUR_TABLES)

    def picture(self, piece):
        o, numbers = self.o, self.numbers
        width, height = struct.unpack_from('<2H', piece)
        o.write(self.file, piece[8:] + bytes(64))
        o.call(FACTORS, numbers, piece[4])
        o.write(numbers + 0x100, bytes(12))
        o.set_u32(numbers + 0x200, self.file)
        o.set_u32(numbers + 0x204, 0)
        for y in range(0, height, SQUARE_SIZE):
            for x in range(0, width, SQUARE_SIZE):
                o.call(SQUARE, self.pixels + 4 * (y * width + x), 4 * width, numbers)
        found = np.frombuffer(o.read(self.pixels, 4 * width * height), np.uint8)
        return found.reshape(height, width, 4)[:, :, 2::-1]

    def sound(self, piece):
        o, at = self.o, self.numbers + 0x800
        count, left, left_before, right, right_before = struct.unpack_from('<I4h', piece)
        o.write(self.file, piece[12:])
        o.write(at, struct.pack('<5i', 0, left, left_before, right, right_before))
        o.set_u32(at + 24, self.pixels)
        done, *before = (at + 4 * i for i in range(5))
        o.call(SOUND, count, done, before[0], before[1], before[2], before[3], self.file, at + 24)
        return np.frombuffer(o.read(self.pixels, 4 * count), np.int16).reshape(count, 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--film', nargs='+', default=['blogo', 'p3intro1', 'outro', 'pop3mask', 'trailer'])
    parser.add_argument('--pictures', type=int, default=10)
    parser.add_argument('--out', type=Path)
    given = parser.parse_args()
    decoder = Decoder(given.game)
    wrong = 0
    for film in given.film:
        path = given.game / f'fmv/{film}.tgq'
        found = {b'pIQT': [], b'SCDl': []}
        for name, piece in pieces(path.read_bytes()):
            if name in found:
                found[name].append(piece)
        pictures, sounds = found.values()
        chosen = [(i + 1) * len(pictures) // (given.pictures + 1) for i in range(given.pictures)]
        heard = [i * len(sounds) // 40 for i in range(40)]
        ours = subprocess.run(['node', Path(__file__).with_name('films.ts'), path, json.dumps([chosen, heard])],
                              capture_output=True, check=True).stdout
        at = 0
        differ = most = 0
        for i in chosen:
            theirs = decoder.picture(pictures[i])
            size = theirs.shape[0] * theirs.shape[1] * 4
            mine = np.frombuffer(ours[at:at + size], np.uint8).reshape(*theirs.shape[:2], 4)[:, :, :3]
            at += size
            gap = np.abs(mine.astype(int) - theirs)
            differ += np.count_nonzero(gap)
            most = max(most, gap.max())
            if given.out:
                from PIL import Image
                given.out.mkdir(parents=True, exist_ok=True)
                Image.fromarray(np.vstack([theirs, mine])).save(given.out / f'{film}-{i}.png')
        apart = 0
        for i in heard:
            theirs = decoder.sound(sounds[i])
            mine = np.frombuffer(ours[at:at + theirs.size * 2], np.int16).reshape(theirs.shape)
            at += theirs.size * 2
            apart += np.count_nonzero(mine != theirs)
        print(f'{film}: {len(pictures)} pictures, {len(sounds)} pieces of sound. Compared pictures {chosen}: '
              f'{differ} values differ, by {most} at most. {len(heard)} pieces of sound: {apart} samples differ')
        wrong += differ + apart
    raise SystemExit(int(wrong > 0))


if __name__ == '__main__':
    main()
