"""Compares every page of the encyclopaedia with the original's: lines, places, links and pictures.

    python tests/original/book.py .tools/game [--mission 1 24]

The original draws each page from its top to its end, a pane at a time, and once more with the pointer
on a link. tests/original/book.ts lays out the same and compares all that was drawn, the link that was found,
and how far the page scrolls. The missions differ in what the player knows.
"""
import argparse
import json
import struct
import subprocess
import tempfile
from pathlib import Path

from names import FUNCTION, address, offset
from picture import POINTER, Picture, locate
from texts import BEGIN, END

FIRST, LAST = 983, 1070
PANE = 368  # height of the text's pane
LINKS, LINK = 'f00t10-0', offset('help_text', 'link')  # font, and the topic under the pointer
TEXT_HEIGHT, TURN = 0x749E0C, locate('game_state.order_turn')[0]
# Picture of the person, the turn it came in, and the shown tree
FRAME, FRAME_TURN, TREE = 0x59D868, 0x749ED4, 0x59D86C
SCROLL, SCROLL_END, TOPIC = map(address, ('help_scroll', 'help_scroll_end', 'help_topic'))
STATE = TOPIC, SCROLL, SCROLL_END, address('help_clicked'), FRAME, FRAME_TURN, TREE, TURN, POINTER, POINTER + 4


def play(picture):
    """Every page in every place: what the original finds in its memory before, and what it draws."""
    o, listed, cases = picture.o, picture.list, []
    listed.begins.add(FUNCTION['draw_encyclopaedia'])

    def point(x, y):
        picture.point(x, y)
        o.write(address('screen_coord_3_x'), struct.pack('<2I', x, y))

    def draw():
        before = len(listed.items)
        o.run(*BEGIN)
        o.call(FUNCTION['draw_encyclopaedia'])
        o.run(*END)
        return listed.items[before:]

    def case():
        memory = {at: o.u32(at) for at in STATE}
        items = draw()
        for item in items:
            item['case'] = len(cases)
        cases.append(dict(memory=memory, draws=[], end=o.u32(SCROLL_END),
                          links=[o.u32(address(name) + LINK) for name in ('help_contents', 'help_page')]))
        return items

    def everything():
        turn = o.u32(TURN)
        for topic in range(FIRST, LAST + 1):
            point(0, 0)
            o.set_u32(TOPIC, topic)
            o.set_u32(address('help_clicked'), 0)
            o.set_u32(TREE, topic % 6)
            draw()
            end, height = o.u32(SCROLL_END), o.u32(TEXT_HEIGHT)
            steps = max(1, -(-height // PANE) - 1)
            for step in range(steps + 1 if end else 1):
                o.set_u32(SCROLL, end * step // steps)
                o.set_u32(TURN, turn := turn + 5)
                items = case()
                links = [item for item in items if item['kind'] == 'text' and item['font'] == LINKS]
                if links and step == 0:
                    link = links[-1 if topic % 2 else 0]
                    point(link['x'] + 3, link['y'] + 3)
                    case()
                    point(0, 0)
    for item in listed.record(everything):
        if 'case' in item:
            cases[item.pop('case')]['draws'].append(item)
    return cases


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', help='folder with d3dpoptb.exe')
    parser.add_argument('--mission', type=int, nargs='*', default=(1, 24))
    options = parser.parse_args()
    picture, answer = Picture(options.game), 0
    for mission in options.mission:
        picture.do(f'mission {mission}; intro; point 320 240; frames 2; key f1; frames 3')
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            (folder / 'memory').write_bytes(picture.memory())
            (folder / 'cases.json').write_text(json.dumps(play(picture)))
            picture.do('key f1; frames 3')  # the next mission would find it open
            print(f'mission {mission}:', end=' ', flush=True)
            answer |= subprocess.run(['node', Path(__file__).with_name('book.ts'), folder]).returncode
    raise SystemExit(answer)


if __name__ == '__main__':
    main()
