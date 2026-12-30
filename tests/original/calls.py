"""Compares our functions with the original, call by call.

python tests/original/calls.py GAME_FOLDER [NAME...] [--mission 1] [--start 0] [--turns 200] [--seed 1] [--samples 12]

The original plays a mission with random orders. Of every function it remembers
some real calls with everything they could see. Each call then runs again, in the
original and in ours, and must change the same bytes and return the same value.
With --start N it plays N turns first. With --invent the functions that no run has
reached yet get invented arguments instead.

"covered" is the part of the original function that ran in these calls. A low
number means that little was tested. Results of all runs are collected in
engine/out/x86/calls.json; `--report` lists them, `--fresh` forgets them.
"""
import argparse
import ctypes
import fcntl
import json
import os
import random
import re
import struct
import sys
import time
from pathlib import Path

import numpy as np
from unicorn import UC_HOOK_BLOCK, UC_HOOK_CODE
from unicorn.unicorn_py3.unicorn import uclib
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EDX, UC_X86_REG_ESP

import host
from host import STACK, STACK_SIZE, STOP, Halt
from names import FUNCTIONS, address, offset, place, size, value
from original import OBJECTS, STATE, STATE_SIZE
from player import Player
from swap import BUILD, filler, load, patch, swap

DATA, DATA_END = 0x596000, 0xD0B000  # everything the program writes, except stack and heap
PAGE = 0x1000
DEMO_STATISTICS = range(0x98F71E, 0x98F72A)  # the original only writes these, so ours does not
BUDGET = 1.5  # seconds for the calls of one function; invented ones may never end
RESULTS = BUILD / 'calls.json'
HEADER = Path(__file__).parents[2] / 'engine/converted/original.h'
RETURNS = dict(void=0, char=1, bool=1, byte=1, sbyte=1, undefined1=1, short=2, ushort=2, undefined2=2)
CLASSES = dict(person=1, building=2, vehicle=4, scenery=5, trigger=6, reward=6, effect=7, shot=8, building_plan=9,
               fight=10, cast_spell=11)
SCRATCH = STACK + STACK_SIZE - 0x800  # invented points live above the emulated stack


def signature(name, header):
    """(return type, parameter types), or no parameter types if the header does not name them."""
    found = re.search(rf'^(.*)\b{name}\(([^)]*)\);$', header, re.M)
    if found[2] == '':
        return found[1].strip(), None
    kinds = [] if found[2] == 'void' else [p.strip() if p.strip().endswith('*') else re.sub(r'\w+$', '', p.strip()).strip()
                                           for p in found[2].split(',')]
    return re.sub(r'__attribute__\(\(\w+\)\)|T_', '', found[1]).strip(), [k.replace('T_', '') for k in kinds]


class Memory:
    """The program's data as pages of 4 KB. Only pages that changed are copied."""

    def __init__(self, o):
        self.o = o
        self.live = np.zeros(DATA_END - DATA, np.uint8)  # what the emulator holds now
        self.known = np.zeros(DATA_END - DATA, np.uint8)  # the same, as last seen
        self.pages = [bytes(PAGE)] * (len(self.live) // PAGE)
        self.look()

    def look(self):
        """Notice what changed and return all pages."""
        uclib.uc_mem_read(self.o.cpu._uch, DATA, self.live.ctypes.data_as(ctypes.c_char_p), len(self.live))
        words = len(self.live) // PAGE, PAGE // 8
        changed = (self.live.view(np.uint64) != self.known.view(np.uint64)).reshape(words).any(1)
        for i in np.flatnonzero(changed):
            self._keep(i, self.live[i * PAGE:(i + 1) * PAGE].tobytes())
        return list(self.pages)

    def _keep(self, i, page):
        self.pages[i] = page
        self.known[i * PAGE:(i + 1) * PAGE] = np.frombuffer(page, np.uint8)

    def become(self, pages):
        for i, (old, new) in enumerate(zip(self.pages, pages)):
            if old is not new:
                self.o.write(DATA + i * PAGE, new)
                self._keep(i, new)


class Call:
    """A function call with everything it can see."""

    def __init__(self, o, memory):
        cpu = o.cpu
        self.registers = [(r, cpu.reg_read(r)) for r in (UC_X86_REG_ESP, UC_X86_REG_ECX, UC_X86_REG_EDX)]
        self.esp = self.registers[0][1]
        self.stack = bytearray(o.read(self.esp, STACK + STACK_SIZE - self.esp))
        self.stack[:4] = struct.pack('<I', STOP)
        self.clock = o.milliseconds
        self.pages = memory.look()

    def run(self, o, memory, at):
        """Return (eax, pages, stack) after the call, or None if it stops."""
        memory.become(self.pages)
        o.write(self.esp, self.stack)
        for register, content in self.registers:
            o.cpu.reg_write(register, content)
        o.milliseconds = self.clock
        try:
            o.run(at, STOP)
        except Halt as error:
            memory.look()
            return str(error)
        return o.cpu.reg_read(UC_X86_REG_EAX), memory.look(), o.read(self.esp, len(self.stack))

    def words(self, count): return struct.unpack_from(f'<{count}I', self.stack, 4)


def record(mission, memory, functions, names, options, growth=1.6):
    """Play and remember calls: the first ones, then ever fewer. `growth` 1 would keep all."""
    calls, seen = {n: [] for n in names}, dict.fromkeys(names, 0)
    by_address = {functions[n][0]: n for n in names}

    def hit(_cpu, at, _size, _data):
        name = by_address[at]
        seen[name] += 1
        if len(calls[name]) < options.samples and seen[name] >= growth ** len(calls[name]):
            calls[name].append(Call(mission.o, memory))

    player, hooks = Player(mission, options.seed), []
    end = time.time() + options.seconds * 0.7
    for turn in range(options.start + options.turns):
        if turn == options.start:
            hooks = [mission.o.cpu.hook_add(UC_HOOK_CODE, hit, begin=at, end=at) for at in by_address]
            mission.o.cpu.ctl_flush_tb()
        try:
            mission.step(player.command() if turn > 10 else None)
        except (Halt, RuntimeError) as error:
            print(f'the original stops at turn {turn + 1}: {str(error)[:160]}')
            break
        if time.time() > end:
            print(f'out of time at turn {turn + 1}')
            break
    for hook in hooks:
        mission.o.cpu.hook_del(hook)
    mission.o.cpu.ctl_flush_tb()
    return calls


def invent(mission, memory, kinds, seed):
    """A call with arguments drawn by their type from the present state."""
    o, draw = mission.o, random.Random(seed)
    objects = {}
    for entry in mission.objects():
        at = o.u32(OBJECTS + 4 * value('object', 'id', entry))
        objects.setdefault(value('object', 'class', entry), []).append((at, entry))
    everything = [pair for group in objects.values() for pair in group]

    def number():
        _, entry = draw.choice(everything)
        x, y = value('object', 'x', entry), value('object', 'y', entry)
        return draw.choice((0, 1, 2, 3, draw.randrange(16), draw.randrange(256), draw.randrange(0x10000), -1,
                            value('object', 'id', entry), x, y, x >> 8 & 0xFE | y & 0xFE00, value('object', 'model', entry)))

    def argument(kind):
        base = kind.replace('*', '').strip()
        if not kind.endswith('*'):
            return number()
        if base == 'tribe':
            return STATE + offset('game_state', 'tribes') + draw.randrange(4) * size('tribe')
        if not kind.endswith('**') and (base in CLASSES or base == 'object'):
            return draw.choice(objects.get(CLASSES.get(base)) or everything)[0]
        if not kind.endswith('**') and draw.random() < 0.5:  # a point, often the place of an object
            return draw.choice(everything)[0] + offset('object', 'x')
        return SCRATCH + 0x100 * draw.randrange(4)

    o.write(SCRATCH, draw.randbytes(0x600))
    arguments = [argument(k) & 0xFFFFFFFF for k in kinds]
    esp = o.cpu.reg_read(UC_X86_REG_ESP)
    o.cpu.reg_write(UC_X86_REG_ESP, esp - 0x40)
    o.write(esp - 0x40, struct.pack(f'<{len(arguments) + 1}I', STOP, *arguments))
    call = Call(o, memory)
    o.cpu.reg_write(UC_X86_REG_ESP, esp)
    return call


def first_change(expected, actual):
    """Name the first byte of the data that ends up different, ignoring filler."""
    state = None
    changed = []
    for i, (a, b) in enumerate(zip(expected, actual)):
        if a is not b and a != b:
            if state is None:
                state = b''.join(expected)[STATE - DATA:][:STATE_SIZE]
            changed += [(DATA + i * PAGE + n, a[n], b[n]) for n in range(PAGE)
                        if a[n] != b[n] and not filler(DATA + i * PAGE + n - STATE, state)
                        and DATA + i * PAGE + n not in DEMO_STATISTICS]
    if not changed:
        return None
    at, a, b = changed[0]
    where = place('game_state', at - STATE, state) if 0 <= at - STATE < STATE_SIZE else f'{at:08x}'
    return f'{where} {a} -> {b}, {len(changed)} bytes'


def result_by_chance(call, o, memory, at, mask):
    """Whether the result is what lay on the stack: it changes with the unused bytes below the call."""
    results = []
    for byte in b'\x00', b'\xff':
        o.write(call.esp - 0x400, byte * 0x400)
        results.append(call.run(o, memory, at)[0])
    return not isinstance(results[0], str) and not isinstance(results[1], str) and bool((results[0] ^ results[1]) & mask)


def expect(mission, memory, functions, name, calls):
    """Repeat calls in the original. Return (calls with their results, covered blocks)."""
    o, at, length = mission.o, functions[name][0], FUNCTIONS[functions[name][0]]['size']
    blocks = set()
    hook = o.cpu.hook_add(UC_HOOK_BLOCK, lambda _c, a, n, _d: blocks.add((a - at, n)), begin=at, end=at + length - 1)
    o.cpu.ctl_remove_cache(at, at + length)
    tests, end = [], time.time() + BUDGET
    for call in calls:
        if time.time() < end and not isinstance(result := call.run(o, memory, at), str):
            tests.append((call, result))
    o.cpu.hook_del(hook)
    o.cpu.ctl_remove_cache(at, at + length)
    return tests, sorted(blocks)


def first_problem(mission, memory, functions, header, name, tests, chance=()):
    """Repeat calls in ours. Return the first difference, or None. `chance`: addresses on the stack
    where the original leaves a byte that it never set."""
    o, at = mission.o, functions[name][0]
    returns, kinds = signature(name, header)
    code = o.read(at, 5)
    swap(mission, functions, name)
    first = 4 + 4 * (len(kinds) if kinds is not None else 12)  # our function may reuse its arguments
    mask = (1 << 8 * (4 if '*' in returns else RETURNS.get(returns, 4))) - 1
    problem = None
    for n, (call, (eax, pages, stack)) in enumerate(tests):
        actual = call.run(o, memory, at)
        if isinstance(actual, str):
            found = f'ours stops, {actual[:90]}'
        elif found := first_change(pages, actual[1]):
            pass
        elif byte := stack[first:] != actual[2][first:] and next(
                (i for i in range(first, len(stack)) if stack[i] != actual[2][i] and call.esp + i not in chance), 0):
            found = f'writes something else to {call.esp + byte:08x} through a pointer, {stack[byte]} -> {actual[2][byte]}'
        elif (eax ^ actual[0]) & mask:
            ours = o.read(at, 5)
            patch(mission, at, code)
            if not result_by_chance(call, o, memory, at, mask):
                found = f'returns {eax & mask:#x} -> {actual[0] & mask:#x}'
            patch(mission, at, ours)
        if found:
            problem = f'call {n + 1}, {name}({", ".join(hex(w) for w in call.words(len(kinds or [])))}): {found}'
            break
    patch(mission, at, code)
    return problem


def compare(mission, memory, functions, header, name, calls, chance=()):
    """Return (calls compared, covered blocks, first difference or None)."""
    tests, blocks = expect(mission, memory, functions, name, calls)
    return len(tests), blocks, first_problem(mission, memory, functions, header, name, tests, chance)


def covered(name, functions, blocks):
    length = FUNCTIONS[functions[name][0]]['size']
    return 100 * len({b for start, n in blocks for b in range(start, min(start + n, length))}) // length


def report(results, functions, below):
    """List what differs and what was hardly tested."""
    bad = {n: r for n, r in results.items() if r['problems']}
    for name, r in sorted(bad.items()):
        print(f'{covered(name, functions, r["blocks"]):3}% {r["group"]:10}', *list(r['problems'].values())[:1])
    share = {n: covered(n, functions, results[n]['blocks']) if n in results else 0 for n in functions}
    print(f'{len(functions)} functions: {len(bad)} differ, {sum(n not in results or not results[n]["calls"] for n in functions)} '
          f'never compared, {sum(s >= below for s in share.values())} covered to {below}% or more')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('names', nargs='*')
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--start', type=int, default=0)
    parser.add_argument('--turns', type=int, default=200)
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--samples', type=int, default=12)
    parser.add_argument('--workers', type=int, default=os.cpu_count())
    parser.add_argument('--seconds', type=int, default=50)
    parser.add_argument('--invent', action='store_true', help='invent arguments for functions never reached')
    parser.add_argument('--report', action='store_true')
    parser.add_argument('--fresh', action='store_true')
    options = parser.parse_args()
    functions, header = json.loads((BUILD / 'functions.json').read_text()), HEADER.read_text()
    results = json.loads(RESULTS.read_text()) if RESULTS.exists() and not options.fresh else {}
    if options.report:
        return report({n: results[n] for n in options.names or results}, functions, 70)
    names = options.names or sorted(functions)
    if unknown := [n for n in names if n not in functions]:
        parser.error(f'not built: {" ".join(unknown)}')
    end = time.time() + options.seconds
    mission = load(options.game, options.mission)
    memory = Memory(mission.o)
    if options.invent:
        for _ in range(options.turns):
            mission.step()
        names = options.names or [n for n in names if not results.get(n, {}).get('recorded')]
        calls = {n: [] for n in names}
    else:
        calls = record(mission, memory, functions, names, options)
        names = [n for n in names if calls[n]]
    memory.look()
    host.SECONDS = 1  # a single call is short
    children = {}
    for worker in range(min(options.workers, len(names))):
        read, write = os.pipe()
        if (child := os.fork()) == 0:
            os.close(read)
            with os.fdopen(write, 'w') as out:
                now = memory.look()
                for name in names[worker::options.workers]:
                    if time.time() > end:
                        break
                    if options.invent:
                        memory.become(now)
                        kinds = signature(name, header)[1]
                        calls[name] = [invent(mission, memory, kinds or [], options.seed * 1000 + n) for n in range(2 * options.samples)]
                    out.write(json.dumps([name, *compare(mission, memory, functions, header, name, calls[name])]) + '\n')
                    out.flush()
            os._exit(0)
        os.close(write)
        children[child] = read
    tested = []
    for child, read in children.items():
        with os.fdopen(read) as lines:
            tested += [json.loads(line) for line in lines]
        os.waitpid(child, 0)
    for name, count, blocks, problem in tested:
        if options.names or problem:
            print(f'{covered(name, functions, blocks):3}% {problem or f"{name}: {count} calls the same"}')
    run = f'mission {options.mission} seed {options.seed}{" invented" if options.invent else ""}'
    remember(run, tested, functions, options)
    print(f'{run}: {len(tested)} of {len(names)} functions tested, {sum(bool(t[3]) for t in tested)} differ')
    sys.exit(any(t[3] for t in tested))


def remember(run, tested, functions, options):
    """Add the results of this run to those of others, which may be running too."""
    with open(BUILD / 'calls.lock', 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        results = json.loads(RESULTS.read_text()) if RESULTS.exists() and not options.fresh else {}
        for name, count, blocks, problem in tested:
            group = FUNCTIONS[functions[name][0]]['group']
            old = results.setdefault(name, dict(calls=0, blocks=[], problems={}, group=group, recorded=False))
            old['calls'] += count
            old['recorded'] |= not options.invent
            old['blocks'] = sorted({tuple(b) for b in old['blocks'] + blocks})
            old['problems'].pop(run, None)
            if problem:
                old['problems'][run] = problem
        RESULTS.write_text(json.dumps(results, sort_keys=True))


if __name__ == '__main__':
    main()
