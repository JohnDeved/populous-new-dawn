"""Plays a mission twice, side by side: in the original, and with our functions swapped in.

python judge/swap.py GAME_FOLDER [NAME...] [--mission 1] [--turns 150] [--seed N]
                     [--vehicles N] [--narrow]

Build first with original/build.py. Without names it swaps in every function. The
two games must agree after every turn. With --seed a player gives random orders.
With --vehicles too he has boats and balloons to use.
With --narrow a difference is traced to the functions that cause it.
"""
import argparse
import json
import os
import struct
import sys
import time
from pathlib import Path

from host import Halt
from names import offset, place, size
from original import STATE, Mission
from player import Player, launch_vehicles

BUILD = Path(__file__).parents[1] / 'original/out/x86'
CODE, CODE_SIZE = 0x04000000, 0x400000
ROUTES, ROUTE, ROUTE_COUNT = (offset('game_state', 'routes'), size('route'), 401)
FAILED_ROUTES = offset('game_state', 'failed_routes')
SEARCH_ROUTE = 0x9557CC - STATE  # a route being built
PATH_WRAPS = 0x651370 - STATE  # eight goals of a path search, outside the state
ORDERS, ORDER = offset('game_state', 'orders'), size('order')


def load(game, number):
    mission = Mission(game, number)
    mission.o.cpu.mem_map(CODE, CODE_SIZE)
    mission.o.write(CODE, (BUILD / 'rules.bin').read_bytes())
    return mission


def swap(mission, functions, name):
    old, new = functions[name]
    patch(mission, old, b'\xe9' + struct.pack('<i', new - old - 5))  # jmp new


def patch(mission, at, code):
    mission.o.write(at, code)
    mission.o.cpu.ctl_remove_cache(at, at + len(code))  # the emulator keeps translated code


def filler(at, state):
    """Bytes the original copies from scratch memory and never reads."""
    if ORDERS <= at < ORDERS + 800 * ORDER:
        order = at - (at - ORDERS) % ORDER
        free = state[order] == 0 and state[order + 2:order + 4] == b'\0\0'
        # "Enter a building", "attack an object" and "guard the Shaman" set only a. The rest of b stays when
        # the order is freed.
        return at - order in (8, 9) and (free or state[order] in (8, 0x1C, 0x1E))
    if 0 <= at - PATH_WRAPS < 80:
        return (at - PATH_WRAPS) % 10 in (8, 9)
    if ROUTES <= at < ROUTES + ROUTE_COUNT * ROUTE:
        return (at - ROUTES) % ROUTE in (7, 11)
    if at in (SEARCH_ROUTE + 7, SEARCH_ROUTE + 11):
        return True
    return FAILED_ROUTES <= at < ROUTES and (at - FAILED_ROUTES) % size('failed_route') in (4, 5, 8, 9)


def difference(expected, actual):
    if expected == actual:
        return None
    changed = [i for i, (a, b) in enumerate(zip(expected, actual)) if a != b and not filler(i, expected)]
    if not changed:
        return None
    at = changed[0]
    return f'{place("game_state", at, expected)} {expected[at]} -> {actual[at]}, {len(changed)} bytes'


def play(original, ours, player, turns, deadline):
    """Step both games. Return (orders given, first difference or None)."""
    orders = []
    for turn in range(1, turns + 1):
        orders.append(player.command() if player and turn > 10 else None)
        try:
            original.step(orders[-1])
        except (Halt, RuntimeError) as error:
            return orders[:-1], f'the original stops at turn {turn}: {str(error)[:200]}'
        if found := step(ours, orders[-1], original.state()):
            return orders, f'turn {turn}: {found}'
        if time.time() > deadline:
            return orders, None
    return orders, None


def step(ours, order, expected):
    try:
        ours.step(order)
    except (Halt, RuntimeError) as error:
        return f'ours stops, {str(error)[:200]}'
    return difference(expected, ours.state())


def narrow(fresh, functions, names, orders, expected):
    """Leave functions out for as long as the last turn still differs."""
    def differs(some):
        """Play in a copy of this process."""
        read, write = os.pipe()
        if (child := os.fork()) == 0:
            for name in some:
                swap(fresh, functions, name)
            found = None
            for order in orders[:-1]:
                try:
                    fresh.step(order)
                except (Halt, RuntimeError):
                    found = True
                    break
            os.write(write, b'x' if found or step(fresh, orders[-1], expected) else b'-')
            os._exit(0)
        os.close(write)
        with os.fdopen(read, 'rb') as result:
            answer = result.read()
        os.waitpid(child, 0)
        return answer != b'-'

    parts = 2
    while len(names) > 1:
        length = -(-len(names) // parts)
        groups = [names[i:i + length] for i in range(0, len(names), length)]
        for group in groups:
            if differs(group):
                names, parts = group, 2
                break
            if parts > 2 and differs(rest := [n for n in names if n not in group]):
                names, parts = rest, parts - 1
                break
        else:
            if length == 1:
                break
            parts = min(len(names), parts * 2)
    return names


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('names', nargs='*')
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--turns', type=int, default=150)
    parser.add_argument('--seed', type=int)
    parser.add_argument('--vehicles', type=int, default=0, metavar='N', help='add boats and balloons near the people')
    parser.add_argument('--narrow', action='store_true')
    parser.add_argument('--seconds', type=int, default=50, help='stop playing after this time')
    options = parser.parse_args()
    functions = json.loads((BUILD / 'functions.json').read_text())
    if unknown := [n for n in options.names if n not in functions]:
        parser.error(f'not built: {" ".join(unknown)}')
    names = options.names or sorted(functions)
    original, ours = (load(options.game, options.mission) for _ in range(2))
    for name in names:
        swap(ours, functions, name)
    for mission in (original, ours):
        launch_vehicles(mission, options.vehicles, options.seed)
    player = Player(original, options.seed, options.vehicles > 0) if options.seed is not None else None
    orders, found = play(original, ours, player, options.turns, time.time() + options.seconds)
    seed = f' seed {options.seed}' if player else ''
    print(f'mission {options.mission}{seed}: {found or f"the same for {len(orders)} turns"}{player.report() if player else ""}', flush=True)
    if found and options.narrow and not found.startswith('the original'):
        launch_vehicles(fresh := load(options.game, options.mission), options.vehicles, options.seed)
        print('  because of', *narrow(fresh, functions, names, orders, original.state()))
    sys.exit(bool(found))


if __name__ == '__main__':
    main()
