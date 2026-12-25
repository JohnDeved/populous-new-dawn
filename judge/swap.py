"""Swaps our functions into the running original and compares every turn.

python judge/swap.py GAME_FOLDER each        every function a mission reaches, one at a time
python judge/swap.py GAME_FOLDER together    all of them at once, except those that failed alone
python judge/swap.py GAME_FOLDER together NAME...   exactly these

Build first with original/build.py. A difference is shown as turn and field. The
results of `each` go to original/out/x86/proven.json.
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
    if ORDERS <= at < ORDERS + 800 * ORDER:  # only half of the target of "enter a building" is set
        return (at - ORDERS) % ORDER in (8, 9) and state[at - (at - ORDERS) % ORDER] == 8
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


def compare(mission, functions, chosen, states):
    """Play with the chosen functions swapped in. Return the first difference, or 'same'."""
    for name in chosen:
        swap(mission, functions, name)
    for turn, expected in enumerate(states, 1):
        try:
            mission.step()
        except (Halt, RuntimeError) as error:
            return f'turn {turn}: stops, {str(error)[:120]}'
        if found := difference(expected, mission.state()):
            return f'turn {turn}: {found}'
    return 'same'


def record(mission, functions, turns):
    """Play the original. Return the functions it reaches and the state after each turn."""
    names = {old: name for name, (old, _) in functions.items()}
    reached, hooks, states = set(), {}, []

    def hit(cpu, at, *_):
        if at in hooks:
            reached.add(names[at])
            cpu.hook_del(hooks.pop(at))
    for at in names:
        hooks[at] = mission.o.cpu.hook_add(4, hit, begin=at, end=at)
    mission.o.cpu.ctl_flush_tb()  # code already used while loading would not call the hooks
    for _ in range(turns):
        mission.step()
        states.append(mission.state())
    return sorted(reached), states


def each(mission, functions, chosen, states, workers, deadline):
    """Test every function in its own copy of this process."""
    results, running, waiting = {}, {}, list(chosen)
    while waiting or running:
        if waiting and time.time() > deadline:
            print(f'out of time, {len(waiting)} functions not tested')
            waiting = []
        while waiting and len(running) < workers:
            name = waiting.pop()
            read, write = os.pipe()
            if (child := os.fork()) == 0:
                os.write(write, compare(mission, functions, [name], states).encode())
                os._exit(0)
            os.close(write)
            running[child] = name, read
        child, status = os.wait()
        name, read = running.pop(child)
        results[name] = os.read(read, 4000).decode() or f'crashed ({status})'
        os.close(read)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('how', choices=('each', 'together'))
    parser.add_argument('names', nargs='*')
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--turns', type=int, default=150)
    parser.add_argument('--workers', type=int, default=os.cpu_count())
    parser.add_argument('--seconds', type=int, default=50, help='stop starting new tests after this time')
    options = parser.parse_args()
    start = time.time()
    functions = json.loads((BUILD / 'functions.json').read_text())
    if unknown := [n for n in options.names if n not in functions]:
        parser.error(f'not built: {" ".join(unknown)}')
    fresh = load(options.game, options.mission)
    reached, states = record(load(options.game, options.mission), functions, options.turns)
    chosen = [n for n in reached if n in options.names] if options.names else reached
    proven = json.loads(path.read_text()) if (path := BUILD / 'proven.json').exists() else {}
    if options.how == 'together':
        failed = {n for n, r in proven.items() if any(v != 'same' for v in r.values())}
        chosen = [n for n in chosen if options.names or n not in failed]
        result = compare(fresh, functions, chosen, states)
        print(f'mission {options.mission}, {len(chosen)} functions together, {options.turns} turns: {result}')
        sys.exit(result != 'same')
    results = each(fresh, functions, chosen, states, options.workers, start + options.seconds)
    for name, result in sorted(results.items()):
        proven.setdefault(name, {})[str(options.mission)] = result
        if result != 'same':
            print(f'{name}: {result}')
    path.write_text(json.dumps(proven, indent=0, sort_keys=True))
    good = sum(r == 'same' for r in results.values())
    print(f'mission {options.mission}: {good} of {len(results)} the same over {options.turns} turns, {time.time() - start:.0f} s')
    sys.exit(good != len(results))


if __name__ == '__main__':
    main()
