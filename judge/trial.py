"""Shows that the emulated original can judge the new game core.

python judge/trial.py GAME_FOLDER rules|missions

1. Two runs of Mission 1 give the same state on each of 1,000 turns, without
   input and with player orders.
2. One changed byte is found at its exact turn, object and field.
3. Animation frames between turns do not change people or random numbers.
4. All 25 missions load and run.
"""
import sys
from concurrent.futures import ProcessPoolExecutor

from compare import first_difference, object_map
from original import Mission

SELECT, ORDER, MOVE = 0x2A, 0x57, 3
ANIMATE = 0x4EE770
GAME = sys.argv[1] if len(sys.argv) > 1 else ''


def people(mission):
    return [o for o in mission.objects() if o[1] == 1]


def play(orders=False, tamper=None, frames=0, number=1, turns=1000):
    mission = Mission(GAME, number)
    shaman = next(o for o in people(mission) if o[2] == 7 and o[4] == 0)
    braves = [o[0] for o in people(mission) if o[2] == 2 and o[4] == 0][:3]
    x, y = shaman[5:7]
    cell = lambda dy: x >> 8 & 0xFE | (y + dy) & 0xFE00
    script = {100: (SELECT, 0, shaman[0]), 101: (ORDER, MOVE, cell(1536)),
              300: (SELECT, 0, braves[0]), 301: (SELECT, 0, braves[1]), 302: (ORDER, MOVE, cell(1536)),
              450: (SELECT, 0, shaman[0]), 451: (ORDER, MOVE, cell(-1536))} if orders else {}
    digests, rules, kept = [], [], None
    for turn in range(turns):
        if turn == tamper:
            health = object_map(mission)[braves[2]] + 0x6E
            mission.o.set_u8(health, mission.o.u8(health) ^ 1)
        mission.step(script.get(turn))
        for _ in range(frames):
            mission.o.call(ANIMATE)
        digests.append(mission.digest())
        rules.append(mission.random)
        if turn % 20 == 0:
            rules.append(tuple(o[:1] + o[5:8] for o in people(mission)))
        if turn == 500:
            kept = mission.state(), object_map(mission)
    end = next(o for o in people(mission) if o[0] == shaman[0])[5:7]
    return dict(digests=digests, rules=rules, kept=kept, tampered=braves[2], walked=(x, y) != end)


def load(number):
    mission = Mission(GAME, number)
    for _ in range(100):
        mission.step()
    return mission.turn == 100


def check(text, passed):
    print('passed' if passed else 'FAILED', text, flush=True)
    return passed


def rules(pool):
    quiet = [pool.submit(play) for _ in range(2)]
    orders = [pool.submit(play, True) for _ in range(2)]
    tampered, frames = pool.submit(play, True, 500), pool.submit(play, True, None, 2)
    quiet, orders = [j.result() for j in quiet], [j.result() for j in orders]
    tampered, frames = tampered.result(), frames.result()
    yield check('1,000 turns without input repeat exactly', quiet[0]['digests'] == quiet[1]['digests'])
    yield check('1,000 turns with orders repeat exactly, and the Shaman walked',
                orders[0]['digests'] == orders[1]['digests'] != quiet[0]['digests'] and orders[0]['walked'])
    turn = next((t for t, (a, b) in enumerate(zip(orders[0]['digests'], tampered['digests'])) if a != b), None)
    found = first_difference(orders[0]['kept'][0], tampered['kept'][0], orders[0]['kept'][1])
    yield check(f'changed byte found: turn {turn}, {found}',
                turn == 500 and found[0] == f'object {tampered["tampered"]}, health')
    yield check('animation frames change the picture but not the rules',
                frames['rules'] == orders[0]['rules'] and frames['digests'] != orders[0]['digests'])


def missions(pool):
    results = list(pool.map(load, range(1, 26)))
    yield check(f'{sum(results)} of 25 missions load and run', all(results))


if __name__ == '__main__':
    part = dict(rules=rules, missions=missions)[sys.argv[2]]
    with ProcessPoolExecutor(4) as workers:
        sys.exit(not all(list(part(workers))))
