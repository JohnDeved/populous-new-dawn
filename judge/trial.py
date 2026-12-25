"""Shows that the emulated original can judge the new game rules.

rules     1,000 turns of Mission 1 repeat exactly, with and without orders.
          One changed byte is found at its exact turn, object and field.
          Extra frames between turns change neither people nor random numbers.
missions  All 25 missions load and run 100 turns.
"""
import argparse
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from pathlib import Path

from names import offset, value
from original import OBJECTS, Mission, first_difference

SELECT, ORDER, MOVE = 0x2A, 0x57, 3
PERSON, BRAVE, SHAMAN, BLUE = 1, 2, 7, 0


def people(mission):
    """Yield (id, model, tribe, x, y, height) of each person."""
    for record in mission.objects():
        if value('object', 'class', record) == PERSON:
            yield tuple(value('person', f, record) for f in ('id', 'model', 'tribe', 'x', 'y', 'height'))


def play(game, orders=False, tamper=None, frames=0):
    mission = Mission(game, 1)
    shaman, x, y = next((p[0], *p[3:5]) for p in people(mission) if p[1:3] == (SHAMAN, BLUE))
    braves = [p[0] for p in people(mission) if p[1:3] == (BRAVE, BLUE)]

    def move(dy):
        return ORDER, MOVE, x >> 8 & 0xFE | (y + dy) & 0xFE00

    script = {
        100: (SELECT, 0, shaman), 101: move(1536),
        300: (SELECT, 0, braves[0]), 301: (SELECT, 0, braves[1]), 302: move(1536),
        450: (SELECT, 0, shaman), 451: move(-1536),
    } if orders else {}
    digests, rules, middle = [], [], None
    for turn in range(1000):
        if turn == tamper:
            life = mission.o.u32(OBJECTS + 4 * braves[2]) + offset('person', 'life')
            mission.o.set_u8(life, mission.o.u8(life) ^ 1)
        mission.step(script.get(turn))
        for _ in range(frames):
            mission.extra_frame()
        digests.append(mission.digest())
        rules.append((mission.random, list(people(mission)) if turn % 20 == 0 else None))
        if turn == 500:
            middle = mission.state()
    walked = next(p[3:5] for p in people(mission) if p[0] == shaman) != (x, y)
    return dict(digests=digests, rules=rules, middle=middle, changed=braves[2], walked=walked)


def load(game, number):
    mission = Mission(game, number)
    for _ in range(100):
        mission.step()
    return mission.turn == 100


def check(text, passed):
    print('passed' if passed else 'FAILED', text, flush=True)
    return passed


def rules(pool, game):
    quiet = [pool.submit(play, game) for _ in range(2)]
    ordered = [pool.submit(play, game, True) for _ in range(2)]
    tampered, frames = pool.submit(play, game, True, 500), pool.submit(play, game, True, None, 2)
    quiet, ordered = [j.result() for j in quiet], [j.result() for j in ordered]
    tampered, frames = tampered.result(), frames.result()
    yield check('1,000 turns without input repeat exactly', quiet[0]['digests'] == quiet[1]['digests'])
    yield check('1,000 turns with orders repeat exactly, and the Shaman walked',
                ordered[0]['digests'] == ordered[1]['digests'] != quiet[0]['digests'] and ordered[0]['walked'])
    pairs = zip(ordered[0]['digests'], tampered['digests'])
    turn = next((t for t, (a, b) in enumerate(pairs) if a != b), None)
    field, *_ = first_difference(ordered[0]['middle'], tampered['middle'])
    yield check(f'one changed byte found: turn {turn}, {field}',
                turn == 500 and field == f'objects[{tampered["changed"]}].life')
    yield check('extra frames change the picture but not the rules',
                frames['rules'] == ordered[0]['rules'] and frames['digests'] != ordered[0]['digests'])


def missions(pool, game):
    results = list(pool.map(partial(load, game), range(1, 26)))
    yield check(f'{sum(results)} of 25 missions load and run', all(results))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path, help='folder with d3dpoptb.exe')
    parser.add_argument('part', choices=('rules', 'missions'))
    options = parser.parse_args()
    if not (options.game / 'd3dpoptb.exe').exists():
        parser.error(f'no d3dpoptb.exe in {options.game}')
    with ProcessPoolExecutor() as pool:
        sys.exit(not all([*dict(rules=rules, missions=missions)[options.part](pool, options.game)]))


if __name__ == '__main__':
    main()
