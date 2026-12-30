"""Compares message box and tooltip with the original's for every text of the game.

    python tests/original/texts.py .tools/game

The original draws each text as a message box and as a tooltip; tests/original/texts.ts lays out the same and
compares places, frames and lines.
"""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

from names import FUNCTION, address
from picture import Picture

BEGIN, END = (0x52260D, 0x522633), (0x522B20, 0x522B8C)  # first and last lines of drawing a picture
TEXTS, MODES = 1318, 3  # OK; OK, Save and Exit; OK and Delete


def play(picture):
    """What the original draws: number of the text, mode of the box or None for the tooltip, items."""
    o, listed, cases = picture.o, picture.list, []

    def draw(function, number, mode):
        before = len(listed.items)
        o.run(*BEGIN)
        o.call(FUNCTION[function])
        o.run(*END)
        for item in listed.items[before:]:
            item['case'] = len(cases)
        cases.append(dict(text=number, mode=mode, draws=[]))

    def everything():
        for number in range(1, TEXTS):
            at, text = o.u32(address('texts') + 4 * number), b''
            while at and (letter := o.read(at + len(text), 2)) != b'\0\0':
                text += letter
            if not text:
                continue
            o.call(FUNCTION['show_message_box'], number % MODES, number)
            draw('some_text_rendering_2', number, number % MODES)
            o.write(address('tooltip_text'), text + b'\0\0')
            o.set_u32(address('tooltip_shown'), 1)
            draw('draw_tooltip', number, None)
    for item in listed.record(everything):
        cases[item.pop('case')]['draws'].append(item)
    return cases


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', help='folder with d3dpoptb.exe')
    picture = Picture(parser.parse_args().game)
    picture.do('mission 1; intro; point 320 240; frames 2')
    with tempfile.TemporaryDirectory() as folder:
        folder = Path(folder)
        (folder / 'memory').write_bytes(picture.memory())
        (folder / 'cases.json').write_text(json.dumps(play(picture)))
        raise SystemExit(subprocess.run(['node', Path(__file__).with_name('texts.ts'), folder]).returncode)


if __name__ == '__main__':
    main()
