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
PAGE = 0x1000
RETURNS = dict(void=0, char=1, bool=1, byte=1, undefined1=1, short=2, ushort=2, undefined2=2)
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


def changes(before, after):
    """The 4 KB pages that differ, by offset."""
    return {i: after[i:i + PAGE] for i in range(0, len(before), PAGE) if before[i:i + PAGE] != after[i:i + PAGE]}


def outcome(mission, call, before):
    """Call from a clean state. Return (eax, changed pages, scratch) or None if it fails."""
    at, arguments, scratch = call
    o = mission.o
    o.write(SCRATCH, scratch)
    try:
        result = o.call(at, *arguments)
    except Halt:
        o.write(DATA, before)
        return None
    pages = changes(before, o.read(DATA, DATA_END - DATA))
    for page in pages:
        o.write(DATA + page, before[page:page + PAGE])
    return result, pages, o.read(SCRATCH, SCRATCH_SIZE)


def first_change(expected, actual, before):
    """Name the first byte that ends up different, ignoring filler."""
    changed = []
    for page in sorted(expected.keys() | actual.keys()):
        old = before[page:page + PAGE]
        a, b = expected.get(page, old), actual.get(page, old)
        if a != b:
            changed += [(DATA + page + i, a[i], b[i]) for i in range(len(a)) if a[i] != b[i]]
    changed = [c for c in changed if not (0 <= c[0] - STATE < STATE_SIZE and filler(c[0] - STATE))]
    if not changed:
        return None
    at, a, b = changed[0]
    where = place('game_state', at - STATE, before[STATE - DATA:][:STATE_SIZE]) if 0 <= at - STATE < STATE_SIZE else f'{at:08x}'
    return f'{where} {a} -> {b}, {len(changed)} bytes'


def compare(mission, name, functions, header, samples, states):
    """Return (samples compared, first difference or None)."""
    returns, kinds, special = signature(name, header)
    if special:
        return 0, 'takes arguments in registers, not testable here'
    at, _ = functions[name]
    tests = []
    for number, before in enumerate(states):
        mission.o.write(DATA, before)
        inputs = Inputs(mission, number)
        for _ in range(samples // len(states)):
            call = at, [inputs.draw(k) & 0xFFFFFFFF for k in kinds], inputs.random.randbytes(SCRATCH_SIZE)
            if expected := outcome(mission, call, before):
                tests.append((number, call, expected))
    code, current, returned = mission.o.read(at, 5), None, None
    swap(mission, functions, name)
    try:
        for number, call, (result, pages, scratch) in tests:
            if number != current:
                mission.o.write(DATA, states[number])
                current = number
            actual = outcome(mission, call, states[number])
            shown = f'{name}({", ".join(hex(a) for a in call[1])}) from state {number}'
            if actual is None:
                return len(tests), f'{shown}: ours stops'
            if found := first_change(pages, actual[1], states[number]):
                return len(tests), f'{shown}: {found}'
            if scratch != actual[2]:
                return len(tests), f'{shown}: writes something else through a pointer'
            mask = (1 << 8 * RETURNS.get(returns, 4)) - 1
            if (result ^ actual[0]) & mask and not returned:
                returned = f'{shown}: returns {result & mask:#x} -> {actual[0] & mask:#x}'
    finally:
        patch(mission, at, code)
    return len(tests), returned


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
