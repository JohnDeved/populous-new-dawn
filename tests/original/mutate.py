"""Puts small mistakes into our C++ and says which of them the comparisons notice.

python tests/original/mutate.py GAME_FOLDER FUNCTION_OR_FILE [--count 10] [--seed 1]
                       [--calls 5,12] [--turns 200] [--topic boats [--mission 15]] [--play 5] [--prove]

A mistake is a wrong sign, a limit off by one, another flag, an exchanged x and y, two exchanged
statements, a missing wrap and the like. FUNCTION_OR_FILE is a function of the game, with the helpers
it uses, or a file such as paths/routes.cpp. Four kinds of comparison look for the mistakes:

--prove   prove.py, for the functions that it can prove. Whoever changes the prover runs this: a mistake that
          it still calls proven makes no difference, or the prover is wrong
--calls   real calls from these missions, like calls.py (missions 1 and 5 if nothing is chosen)
--topic   invented states, like invented.py
--play    games in these missions with random orders, like swap.py. Only for what the others missed

The sources stay as they are: the mistakes are made in a copy, in a folder for short use. Mistakes that
do not change the compiled code are left out. What stays "missed" is a gap in the comparisons, or makes
no difference in any state of the game. Look at each. Build first with engine/build.py.
"""
import argparse
import json
import os
import random
import re
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ENGINE = Path(__file__).parents[2] / 'engine'
sys.path.insert(0, str(ENGINE))
import build  # noqa: E402
import wasm  # noqa: E402

import calls  # noqa: E402
import host  # noqa: E402
import invented  # noqa: E402
import prove  # noqa: E402
from player import Player, launch_vehicles  # noqa: E402
from swap import CODE, load, play, swap  # noqa: E402

RUNTIME = build.OUT / 'converted/runtime.o'
COMPILED = {s: build.OUT / s.relative_to(ENGINE).with_suffix('.o') for s in build.sources() if s.suffix == '.cpp'}
NUMBER = r'(?<![\w.])(0x[0-9a-f]+|\d+)(?![\w.])'
RULES = {
    'limit': [(r' < ', ' <= '), (r' <= ', ' < '), (r' > ', ' >= '), (r' >= ', ' > '),
              (NUMBER, lambda m: str(int(m[1], 0) + 1))],
    'sign': [(r' \+ ', ' - '), (r' - ', ' + '), (r' \+= ', ' -= '), (r' -= ', ' += '), (r'([(\s])-(?=\w)', r'\1')],
    'condition': [(r' == ', ' != '), (r' != ', ' == '), (r' && ', ' || '), (r' \|\| ', ' && '), (r'!(?=\w)', ''),
                  (r'\breturn false\b', 'return true'), (r'\breturn true\b', 'return false'), (r'\bcontinue;', ';')],
    'step': [(r'\+\+', ''), (r'--', '')],
    'flag': [(r'\.set\(', '.clear('), (r'\.clear\(', '.set('), (r'\b([A-Z]\w+)::(\w+)\b', None)],
    'axis': [(r'\.x\b', '.y'), (r'\.y\b', '.x'), (r'_x\b', '_y'), (r'_y\b', '_x')],
    'wrap': [(r' & (2047|0x7ff)\b', ''), (r'\b(u8|u16|i8|i16)\(', '('), (r' % (?=\w)', ' + ')],
    'order': [(r'^( +)([^\n]*\([^\n]*\);)\n\1([^\n]*\);)$', r'\1\3\n\1\2')],
}

# Where the invented states begin: boats need water, tribes and scenery need buildings
MISSIONS = dict(boats=15, ground=12, moving=22, tribes=12, scenery=9)


def enums():
    """Values of the enums in records/: name -> their names."""
    text = ''.join(p.read_text() for p in ENGINE.glob('records/*.h'))
    text = re.sub(r'//.*|/\*.*?\*/', '', text)
    return {m[1]: re.findall(r'\b([a-z]\w*)\b(?= *(?:[,=]|$))', m[2], re.M)
            for m in re.finditer(r'enum class (\w+) : \w+ \{(.*?)\}', text, re.S)}


def parts(text):
    """Functions and helpers of a file: name -> (start, end) of the body."""
    found = {}
    for m in re.finditer(r'^(?:HOOKABLE|static|inline) [^\n;]*?\b(\w+)\((?:[^;{}]*?)\)[^;{}]*\{', text, re.M):
        one_line = re.match(r'[^\n]*\}$', text[m.end():], re.M)
        found[m[1]] = m.end(), m.end() + (one_line.end() if one_line else text.index('\n}', m.end()) - m.end())
    return found


def chosen(what):
    """(file, places where mistakes may be made, functions of the game to compare)."""
    files = [p for p in ENGINE.glob('*/*.cpp') if p.parent.name != 'out']
    for path in files:
        text = path.read_text()
        bodies = parts(text)
        game = re.findall(r'^HOOKABLE .*?(\w+)\(', text, re.M)
        if what in (path.name, str(path.relative_to(ENGINE)), str(path)):
            return path, list(bodies.values()), game
        if what not in game:
            continue
        used, names = [what], {what}
        for name in used:  # its helpers, and their helpers
            start, end = bodies[name]
            more = [n for n in bodies if n not in names and n not in game and re.search(rf'\b{n}\(', text[start:end])]
            used += more
            names |= set(more)
        users = {name for name in game if any(re.search(rf'\b{n}\(', text[slice(*bodies[name])]) for n in names - {what})}
        return path, [bodies[n] for n in used], sorted(users | {what})
    raise SystemExit(f'no C++ function or file {what}')


def mistakes(text, places, draw):
    """Endless mistakes: (kind, line number, new line, new text)."""
    code = re.sub(r'//[^\n]*|/\*.*?\*/|"[^"\n]*"', lambda m: re.sub(r'[^\n]', '\0', m[0]), text, flags=re.S)
    names, seen = enums(), set()
    sites = {kind: [(m, new) for old, new in rules for m in re.finditer(old, code, re.M)
                    if any(a <= m.start() and m.end() <= b for a, b in places)] for kind, rules in RULES.items()}
    sites = {kind: some for kind, some in sites.items() if some}
    misses = 0
    while sites and misses < 200:
        kind = draw.choice(sorted(sites))
        m, new = draw.choice(sites[kind])
        if new is None:
            others = [n for n in names.get(m[1], []) if n != m[2]]
            if not others:
                misses += 1
                continue
            new = f'{m[1]}::{draw.choice(others)}'
        made = text[:m.start()] + (new(m) if callable(new) else m.expand(new)) + text[m.end():]
        if made in seen:
            misses += 1
            continue
        seen.add(made)
        line = text[:m.start()].count('\n') + (m[0][0] in ' \n' and text[m.start()] == '\n') + 1
        shown = made.split('\n')[line - 1].strip()
        yield kind, line, f'{shown}   <- was one line later' if kind == 'order' else shown, made


def compile_text(text, folder, name):
    """Compile a changed file as engine/build.py does. Return the object file, or None."""
    source, ir, target = (folder / f'{name}.{end}' for end in ('cpp', 'll', 'o'))
    source.write_text(text)
    flags = [f for f in build.CPP if f not in ('-Werror', '-Wall', '-Wextra')]
    if build.run('clang++', *build.FLAGS, *flags, '-w', '-S', '-emit-llvm', '-o', ir, source).returncode:
        return None
    ir.write_text(build.leave_calls_open(ir.read_text()))
    return None if build.run('clang', *build.FLAGS, '-Wno-override-module', '-c', ir, '-o', target).returncode else target


def linked(target, source):
    """(code, {name: [address in the original, address of ours]}) with this file in place of `source`.
    The other C++ files are there for helpers that several files share."""
    build.OUT = target.parent
    build.link([target, RUNTIME, *(o for s, o in COMPILED.items() if s != source)])
    return (target.parent / 'engine.bin').read_bytes(), json.loads((target.parent / 'functions.json').read_text())


def put(mission, code):
    mission.o.write(CODE, code)
    mission.o.cpu.ctl_remove_cache(CODE, CODE + len(code))


class Calls:
    """Calls from one game or one invented topic, with what the original does."""

    def __init__(self, options, names, mission=None, topic=None):
        functions = {n: f for n, f in invented.FUNCTIONS.items() if n in names}
        self.header, self.chance = calls.HEADER.read_text(), ()
        host.SECONDS = 60  # the comparison before this one has set it low, and a mission takes a while to load
        if topic:
            play_topic, begin = invented.TOPICS[topic]
            situation = invented.Situation(options.game, mission, 60, options.seed, 30)
            if begin:
                begin(situation)
            end = time.time() + 30
            while time.time() < end and any(len(situation.calls.get(n, [])) < 90 for n in functions):
                play_topic(situation)
            self.mission, self.memory, recorded = situation.mission, situation.memory, situation.calls
            self.chance = invented.UNUSED
        else:
            self.mission = load(options.game, mission)
            self.memory = calls.Memory(self.mission.o)
            settings = argparse.Namespace(seed=options.seed, start=0, turns=options.turns, samples=200, seconds=40)
            recorded = calls.record(self.mission, self.memory, functions, sorted(functions), settings, growth=1.05)
        self.memory.look()
        self.name = f'{topic} in mission {mission}' if topic else f'calls in mission {mission}'
        host.SECONDS, calls.BUDGET = 4, 8
        self.tests, covered = {}, []
        for name in functions:
            tests, blocks = calls.expect(self.mission, self.memory, functions, name, recorded.get(name, []))
            if tests:
                self.tests[name] = tests
                covered.append(f'{name} {calls.covered(name, functions, blocks)}%')
        print(f'{self.name} cover: {", ".join(covered) or "nothing"}', flush=True)

    def notice(self, code, functions):
        put(self.mission, code)
        for name, tests in self.tests.items():
            if problem := calls.first_problem(self.mission, self.memory, functions, self.header, name, tests, self.chance):
                return re.sub(r'^call \d+, (\w+)\(.*?\): ', r'\1: ', problem)[:90]


class Games:
    """Whole games in both, each in a copy of this process."""

    def __init__(self, options, names, mission):
        self.options, self.names, self.name = options, names, f'game in mission {mission}'
        host.SECONDS = 15
        self.original, self.ours = (load(options.game, mission) for _ in range(2))
        for game in (self.original, self.ours):
            launch_vehicles(game, 30, options.seed)

    def notice(self, code, functions):
        read, write = os.pipe()
        if (child := os.fork()) == 0:
            host.SECONDS = 3
            put(self.ours, code)
            for name in self.names:
                swap(self.ours, functions, name)
            player = Player(self.original, self.options.seed, True)
            _, found = play(self.original, self.ours, player, self.options.turns, time.time() + 25)
            os.write(write, (found or '').encode()[:90])
            os._exit(0)
        os.close(write)
        with os.fdopen(read) as answer:
            found = answer.read()
        os.waitpid(child, 0)
        return found


class Proofs:
    """prove.py, for the functions that it can prove without a mistake."""
    name = 'prove.py'

    def __init__(self, options, names):
        self.program, self.tests = prove.Program(options.game), names
        self.tests = {name for name, result, _ in self.results() if result == 'proven'}
        print(f'{self.name} proves: {", ".join(sorted(self.tests)) or "nothing"}', flush=True)

    def results(self): return prove.prove_all(self.program, sorted(self.tests), 40, 2)

    def notice(self, code, functions):
        self.program.use(code, functions)
        return next((f'{name} {result}: {note}'[:90] for name, result, note in self.results() if result != 'proven'),
                    None)


def numbers(text): return [int(n) for n in text.split(',') if n]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('what', metavar='FUNCTION_OR_FILE')
    parser.add_argument('--count', type=int, default=10)
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--turns', type=int, default=200)
    parser.add_argument('--calls', type=numbers, metavar='MISSIONS')
    parser.add_argument('--topic', choices=invented.TOPICS)
    parser.add_argument('--mission', type=int, help='for the topic')
    parser.add_argument('--play', type=numbers, default=[], metavar='MISSIONS')
    parser.add_argument('--prove', action='store_true')
    options = parser.parse_args()
    if options.calls is None:
        options.calls = [] if options.topic or options.play or options.prove else [1, 5]
    path, places, names = chosen(options.what)
    text = path.read_text()
    with tempfile.TemporaryDirectory() as folder:
        folder = Path(folder)
        if not (plain := compile_text(text, folder, 'plain')):
            raise SystemExit(f'{path} does not compile')
        right, functions = linked(plain, path)
        made = []
        for kind, line, shown, changed in mistakes(text, places, random.Random(options.seed)):
            target = compile_text(changed, folder, 'mistake')
            if target and (code := linked(target, path))[0] != right:
                made.append((f'{path.relative_to(ENGINE)}:{line}: {kind}: {shown[:100]}', *code))
            if len(made) == options.count:
                break
    kinds = [lambda: Proofs(options, names)] * options.prove
    kinds += [lambda m=m: Calls(options, names, mission=m) for m in options.calls]
    if options.topic:
        mission = options.mission or MISSIONS.get(options.topic, 5)
        kinds.append(lambda: Calls(options, names, mission=mission, topic=options.topic))
    kinds += [lambda m=m: Games(options, names, m) for m in options.play]
    left, reached = made, set()
    for start in kinds:
        if not left:
            break
        comparison = start()
        if wrong := comparison.notice(right, functions):
            raise SystemExit(f'{comparison.name}: the C++ differs without any mistake: {wrong}')
        reached |= set(getattr(comparison, 'tests', names))
        still = []
        for what, code, places_of in left:
            if found := comparison.notice(code, places_of):
                print(f'noticed  {what}\n         {comparison.name}: {found}', flush=True)
            else:
                still.append((what, code, places_of))
        left = still
    for what, *_ in left:
        print(f'MISSED   {what}')
    if never := sorted(set(names) - reached):
        print(f'never called: {" ".join(never)}')
    print(f'{options.what}: {len(made) - len(left)} of {len(made)} mistakes noticed')


if __name__ == '__main__':
    main()
