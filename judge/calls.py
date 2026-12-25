"""Calls functions directly, in the original and in our version, and compares.

python judge/calls.py GAME_FOLDER [NAME...] [--mission 1] [--samples 60]

Missions reach only part of the rules. This tool takes a state from a running
mission, calls the original function with plausible arguments, then ours from the
same state, and compares the result and every byte both changed. A call that
fails in the original is skipped. Results go to original/out/x86/calls.json.
"""
import argparse
import json
import os
import random
import re
import sys
import time
from pathlib import Path

from host import Halt
from names import address, offset, place, size, value
from original import OBJECTS, STATE, STATE_SIZE
from swap import BUILD, filler, load, patch, swap

DATA, DATA_END = 0x596000, 0xD0B9A0  # everything the program can write, except stack and heap
HEADER = Path(__file__).parents[1] / 'original/raw/original.h'
SCRATCH, SCRATCH_SIZE = 0x04380000, 0x400
CLASSES = dict(person=1, building=2, vehicle=4, scenery=5, trigger=6, reward=6, effect=7, shot=8, building_plan=9,
               fight=10, cast_spell=11)
TRIBES = STATE + offset('game_state', 'tribes')


def signature(name, header):
    found = re.search(rf'^(.*)\b{name}\(([^)]*)\);$', header, re.M)
    kinds = [re.sub(r'\w+$', '', p.strip()).strip() if not p.strip().endswith('*') else p.strip()
             for p in found[2].split(',')] if found[2] not in ('', 'void') else []
    return found[1].replace('T_', '').strip(), [k.replace('T_', '') for k in kinds], '__attribute__' in found[1]


class Inputs:
    """Draws arguments that make sense for a parameter type in the present state."""

    def __init__(self, mission, seed):
        self.o, self.random = mission.o, random.Random(seed)
        self.objects = {}
        for record in mission.objects():
            at = self.o.u32(OBJECTS + 4 * value('object', 'id', record))
            self.objects.setdefault(value('object', 'class', record), []).append((at, record))
        self.all = [pair for group in self.objects.values() for pair in group]

    def number(self):
        _, record = self.random.choice(self.all)
        x, y = value('object', 'x', record), value('object', 'y', record)
        return self.random.choice((
            0, 1, 2, 3, self.random.randrange(16), self.random.randrange(256), self.random.randrange(0x10000), -1,
            value('object', 'id', record), x, y, x >> 8 & 0xFE | y & 0xFE00, value('object', 'model', record)))

    def draw(self, kind):
        base = kind.replace('*', '').strip()
        if not kind.endswith('*'):
            return self.number()
        if kind.endswith('**'):
            return SCRATCH + 0x200
        if base == 'tribe':
            return TRIBES + self.random.randrange(4) * size('tribe')
        if base in CLASSES or base == 'object':
            pool = self.objects.get(CLASSES.get(base), []) or self.all
            return self.random.choice(pool if base != 'object' else self.all)[0]
        if self.random.random() < 0.5:  # a point, often the place of an object
            return self.random.choice(self.all)[0] + offset('object', 'x')
        return SCRATCH + 0x40 * self.random.randrange(4)


def outcome(mission, at, arguments, before, scratch):
    o = mission.o
    o.write(DATA, before)
    o.write(SCRATCH, scratch)
    try:
        result = o.call(at, *arguments)
    except Halt:
        return None
    return result, o.read(DATA, DATA_END - DATA), o.read(SCRATCH, SCRATCH_SIZE)


def compare(mission, name, functions, header, samples, states):
    """Return (samples compared, first difference or None)."""
    returns, kinds, special = signature(name, header)
    if special:
        return 0, 'takes arguments in registers, not testable here'
    old, new = functions[name]
    code = mission.o.read(old, 5)
    compared = 0
    for n in range(samples):
        before = states[n % len(states)]
        mission.o.write(DATA, before)
        inputs = Inputs(mission, n)
        arguments = [inputs.draw(k) & 0xFFFFFFFF for k in kinds]
        scratch = inputs.random.randbytes(SCRATCH_SIZE)
        expected = outcome(mission, old, arguments, before, scratch)
        if expected is None:
            continue
        swap(mission, functions, name)
        actual = outcome(mission, old, arguments, before, scratch)
        patch(mission, old, code)
        compared += 1
        shown = f'{name}({", ".join(hex(a) for a in arguments)}) from state {n % len(states)}'
        if actual is None:
            return compared, f'{shown}: ours stops'
        if expected[1:] != actual[1:]:
            changed = [i for i, (a, b) in enumerate(zip(expected[1], actual[1])) if a != b
                       and not (0 <= i + DATA - STATE < STATE_SIZE and filler(i + DATA - STATE))]
            if changed:
                at, a, b = changed[0], expected[1][changed[0]], actual[1][changed[0]]
                inside = DATA + at - STATE
                where = place('game_state', inside, before[STATE - DATA:]) if 0 <= inside < STATE_SIZE else f'{DATA + at:08x}'
                return compared, f'{shown}: {where} {a} -> {b}, {len(changed)} bytes'
            if expected[2] != actual[2]:
                return compared, f'{shown}: writes something else through a pointer'
        width = {'void': 0, 'char': 1, 'bool': 1, 'byte': 1, 'undefined1': 1, 'short': 2, 'ushort': 2,
                 'undefined2': 2}.get(returns, 4)
        mask = (1 << 8 * width) - 1
        if expected[0] & mask != actual[0] & mask:
            return compared, f'{shown}: returns {expected[0] & mask:#x} -> {actual[0] & mask:#x}'
    return compared, None


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('names', nargs='*')
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--samples', type=int, default=60)
    parser.add_argument('--workers', type=int, default=os.cpu_count())
    parser.add_argument('--seconds', type=int, default=50)
    options = parser.parse_args()
    functions, header = json.loads((BUILD / 'functions.json').read_text()), HEADER.read_text()
    names = options.names or sorted(functions)
    if unknown := [n for n in names if n not in functions]:
        parser.error(f'not built: {" ".join(unknown)}')
    end = time.time() + options.seconds
    mission, states = load(options.game, options.mission), []
    for turns in (5, 60, 120, 180):
        for _ in range(turns):
            mission.step()
        states.append(mission.o.read(DATA, DATA_END - DATA))
    path = BUILD / 'calls.json'
    children = {}
    for worker in range(min(options.workers, len(names))):
        read, write = os.pipe()
        if (child := os.fork()) == 0:
            os.close(read)
            with os.fdopen(write, 'w') as out:
                for name in names[worker::options.workers]:
                    if time.time() > end:
                        break
                    out.write(json.dumps([name, *compare(mission, name, functions, header, options.samples, states)]) + '\n')
                    out.flush()
            os._exit(0)
        os.close(write)
        children[child] = read
    results = json.loads(path.read_text()) if path.exists() else {}
    tested = bad = empty = 0
    for child, read in children.items():
        with os.fdopen(read) as lines:
            for line in lines:
                name, compared, problem = json.loads(line)
                results.setdefault(name, {})[str(options.mission)] = [compared, problem]
                tested, bad, empty = tested + 1, bad + bool(problem), empty + (not compared)
                if problem:
                    print(f'{compared:3} {problem}')
        os.waitpid(child, 0)
    path.write_text(json.dumps(results, indent=0, sort_keys=True))
    print(f'mission {options.mission}: {tested} of {len(names)} tested, {bad} differ, {empty} without a usable call')
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
