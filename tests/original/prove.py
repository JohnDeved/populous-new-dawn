"""Proves for all inputs and all memory that our function does what the original's machine code does.

python tests/original/prove.py GAME_FOLDER FUNCTION_OR_FOLDER... [--seconds 45] [--workers 2]
python tests/original/prove.py GAME_FOLDER --since COMMIT

FUNCTION_OR_FOLDER is a function of the game, or a folder such as objects: its functions in C++ and in converted/.
Nothing plays and nothing is sampled. Both machine codes run with symbols instead of numbers, on every way
through the function, and a solver looks for an input where they end with another answer or other memory.
A loop is proven for any round, see pairs.py. Build first with engine/build.py. One line per function:

proven    there is no such input. calls.py, invented.py and mutate.py have nothing to add
          Some proofs name a condition. "If each record that it follows is one of the game" is the usual one: an
          object, a tribe, a cell and the arguments for a new object are rows of their tables, there is one route that
          is found, and a number that is looked up in object_by_id is one of an object. Nothing is taken for granted of
          other pointers, such as one to a place. "If what the original never sets is 0" is about a local that it reads
          by mistake
DIFFERS   the solver has found one, and nobody has explained it yet. engine/STYLE.md says what to do then
explained the same, but the table "Where the two may differ" in engine/README.md has the function and the reason
BROKEN    a mistake in this file, or in what it needs. An error, too
open      no answer, with the reason. Then calls.py, invented.py and mutate.py are the way: "time", "loop" where
          the rounds of both do not go together, "address of a local given" to a function of which it is not known
          what it does there, "float" and so on

--since proves the clean C++ that is new since a commit. That version is built too, beside this one. A file has nothing
new if its machine code is the same, and the addresses, types and helpers of other files that it uses are too, whatever
the text looks like. If the prover itself has changed all is proven again, and so is a function that is no longer in
the table. Ends with an error if one DIFFERS.

What the proof takes for granted: nothing writes into the tables of sines and cosines. A call of another function does
the same on both sides when it gets the same numbers and the same memory, so also the order of calls is proven. What it
changes is read from the original's code of it, with all that it calls, see effects.py. If that is too much, the types
in our headers say it for a local: a pointer to a MapPoint, Position or RoutePoint leads to one of them, and with const
it is only read. If only one of the two calls a function, its code is followed on that side. Pointers that come in do
not point into the function's own locals. The original never divides by 0, and never reads or writes at 0 or close to it: Windows
would stop it. What it gives to a function without ever setting it, that function does not use. A number of 8 or 16 bits
that a call gives has nothing useful above them; where that is needed the line says so. It is about the x86 code only,
browser.py is there for WebAssembly. Whoever changes the prover also runs mutate.py --prove on some functions that it
proves. Needs pyvex and z3-solver, see requirements.txt.
"""
import argparse
import hashlib
import json
import multiprocessing
import re
import signal
import subprocess
import sys
import tempfile
import time
from itertools import product
from pathlib import Path

import effects
from pairs import CALLS, Different, Enter, Pairs
from ways import BUILD, ENGINE, GIVES_UP, Late, Nowhere, Open, Program, Run, Way, width

ROWS = 'each record that it follows is one of the game'
MOST_ENTERED = 6  # functions that only one of the two calls
MOST_QUESTIONS = 100  # about ways, before a loop is no longer played out
MORE = 8  # times as long to find out whether a difference can happen
BUSY = 10  # times as long on a machine with other work, before it is taken for stuck
PARTS = 'prove.py', 'ways.py', 'pairs.py', 'effects.py', 'swap.py', 'names.py'


def compare(run, name):
    """Return (None or what differs, a note)."""
    is_different = False
    for _ in range(MOST_ENTERED):
        try:
            return compare_calls(run, name)
        except Enter as function:
            is_different |= function.is_real
            run.entered.add(str(function))
        except Open:
            if is_different:  # what was found before stays
                break
            raise
    if is_different:
        return CALLS, ''
    raise Open('too many calls that differ')


def compare_calls(run, name):
    program, (old, new) = run.program, run.program.functions[name]
    try:
        begins = list(product(enumerate(run.rounds(old)), enumerate(run.rounds(new))))
        begins.sort(key=lambda x: (x[0][0] + x[1][0]) / 2 if x[0][0] == x[1][0] else x[0][0] + x[1][0])
        begins = [(theirs, ours) for (_, theirs), (_, ours) in begins]
        if any(map(any, begins)):  # a loop with a fixed number of rounds can be played out
            begins.insert(0, ((), ()))
        for number, (theirs, ours) in enumerate(begins, 1):
            run.questions = MOST_QUESTIONS if number < len(begins) and not theirs and not ours else None
            try:
                count = Pairs(run, width(program.types[name][0])).follow(Way(old), Way(new), (theirs, ours))
                break
            except (Open, Enter) as reason:
                if number == len(begins) or isinstance(reason, Enter) and reason.is_real:
                    raise
    except Different as found:
        return str(found), ''
    except Nowhere:
        return 'ours follows a pointer that may lead nowhere', ''
    except effects.TooMuch:
        raise Open('jump by pointer') from None
    if not count:  # nothing has been compared
        raise Open(GIVES_UP)
    return None, f'{count} ways'


def prove(program, name, tell):
    """Return (True or False, a note). `tell` hears of a difference as soon as there is one."""
    if name not in program.types:
        raise Open('not in original.h')
    problem, has_records = None, False
    for separate in (1, 2, 0):  # what is true of the records of the game: what is easy to solve, all, and nothing
        run = Run(program, name, True, separate)
        try:
            found, note = compare(run, name)
        except Open as this:
            reason = this
            continue
        finally:
            has_records |= run.has_records
        if not found:
            needs = [ROWS] * run.has_records
            # What else has been taken for granted is only named if it does not hold without it
            unset, small = run.uses_unset, bool(run.small_answers)
            def holds(clean, unset_is_0): return is_same_too(Run(program, name, clean, separate, unset_is_0), name)
            needs_unset, needs_small = unset and not holds(True, False), small and not holds(False, True)
            if unset and small and not needs_unset and not needs_small and not holds(False, False):
                needs_unset = needs_small = True  # one of them is enough, but nobody says which
            needs += ['what the original never sets is 0'] * needs_unset
            needs += [f'{" and ".join(sorted(run.small_answers))} answers with 0 above it'] * needs_small
            return True, 'if ' + ', and '.join(needs) if needs else note
        if run.is_vague or separate == 0 and has_records:  # products are only known by their factors. So this may be
            # no difference
            reason = Open(GIVES_UP)
        elif separate == 2:
            return False, f'{found}, also if {ROWS}' if run.has_records else found
        else:
            tell(problem := found)
    if problem:
        return False, f'{problem}. Whether the game can have that: {reason}'
    raise reason


def is_same_too(run, name):
    """Whether they are also the same with less that is taken for granted. No time left means that nobody knows."""
    try:
        return not compare(run, name)[0]
    except Open:
        return False
    except Late:
        limit(MORE)  # for what is still to do
        return False


def limit(seconds):
    """Stop after so much work of this process, however busy the machine is."""
    signal.setitimer(signal.ITIMER_PROF, seconds)


def child(program, name, seconds, answers):
    is_late = False

    def late(*_):
        nonlocal is_late
        is_late = True
        limit(1)  # again, because what is raised while something is tidied up gets lost
        raise Late
    sys.unraisablehook = lambda _: None

    def tell(problem):
        answers.put((name, 'so far', problem))
        limit(MORE * seconds)
    signal.signal(signal.SIGPROF, late)
    limit(seconds)
    sys.setrecursionlimit(50000)  # a memory with many writes is deep
    try:
        proof, note = prove(program, name, tell)
        answers.put((name, 'proven' if proof else 'DIFFERS', note))
    except Open as reason:
        answers.put((name, 'open', str(reason)))
    except Late:
        answers.put((name, 'open', 'time'))
    except Exception as error:  # a solver that is stopped in the middle, or a mistake in this file
        answers.put((name, *(('open', 'time') if is_late else ('BROKEN', f'{type(error).__name__} {error}'[:80]))))
    signal.signal(signal.SIGPROF, signal.SIG_IGN)
    answers.close()
    answers.join_thread()


def prove_all(program, names, seconds, workers):
    """Each function in a process of its own, because the solver does not always stop in time."""
    context = multiprocessing.get_context('fork')
    answers, running, todo, problems = context.Queue(), {}, list(names), {}
    while todo or running:
        while todo and len(running) < workers:
            name = todo.pop(0)
            process = context.Process(target=child, args=(program, name, seconds, answers))
            process.start()
            running[name] = process, time.time()
        time.sleep(0.02)
        while not answers.empty():
            name, *answer = answers.get()
            if answer[0] == 'so far':
                problems[name] = answer[1]
            elif name in running:
                if answer[0] == 'open' and name in problems:
                    answer = 'DIFFERS', problems[name]
                running.pop(name)[0].kill()  # it may still tidy up for minutes
                yield name, *answer
        for name, (process, start) in list(running.items()):
            if time.time() - start > BUSY * (MORE + 1 if name in problems else 1) * seconds:
                process.kill()
                running.pop(name)
                yield (name, 'DIFFERS', problems[name]) if name in problems else (name, 'open', 'time')


def functions_in(folder):
    found = {p.stem for p in ENGINE.glob(f'converted/{folder}/*.c')}
    for source in ENGINE.glob(f'{folder}/*.cpp'):
        found |= set(re.findall(r'^HOOKABLE .*?(\w+)\(', source.read_text(), re.M))
    return sorted(found)


def explained(engine):
    """The functions in the tables of places where the two may differ."""
    text = (engine / 'README.md').read_text().split('## Where the two may differ')[1].split('\n## ')[0]
    return {name for row in re.findall(r'^\| (`.*?) \|', text, re.M) for name in re.findall(r'`(\w+)`', row)}


def types_in(engine):
    """The line of each function in original.h."""
    text = (engine / 'converted/original.h').read_text()
    return {name: line for line, name in re.findall(r'^([^\n;{}()]*?\b(\w+)\([^;{}]*?\);)', text, re.M)}


def machine_code(engine):
    """For each clean source file of an engine that is built: a sum of all that its proofs depend on. That is its
    code without the names of files, the addresses and types of what it uses, and the code of helpers that lie in
    other files, because the prover goes into them."""
    out, types = engine / 'out/x86', types_in(engine)
    places = dict(re.findall(r'^(\w+) = (0x[0-9a-f]+);$', (out / 'link.ld').read_text(), re.M))
    sources, code, uses, home = sorted(engine.glob('*/*.cpp')), {}, {}, {}
    with tempfile.NamedTemporaryFile() as bare:
        for source in sources:
            built = out / source.relative_to(engine).with_suffix('.o')
            subprocess.run(['objcopy', '--strip-unneeded', built, bare.name], check=True)
            code[source] = Path(bare.name).read_bytes()
            rows = [line.split() for line in
                    subprocess.run(['nm', built], capture_output=True, text=True, check=True).stdout.splitlines()]
            uses[source] = sorted(row[-1] for row in rows if row[-2] == 'U')
            home |= {row[-1]: source for row in rows if row[-2] in 'TtWw'}

    def with_helpers(source, seen):
        if source not in seen:
            seen.add(source)
            for name in uses[source]:
                if name.startswith('_Z') and name in home:
                    with_helpers(home[name], seen)
        return seen
    sums = {}
    for source in sources:
        sum_ = hashlib.sha256()
        for part in sorted(with_helpers(source, set())):
            own = re.findall(r'^HOOKABLE .*?(\w+)\(', part.read_text(), re.M)
            sum_.update(code[part] + repr([(name, places.get(name), types.get(name)) for name in [*uses[part], *own]]).encode())
        sums[source] = sum_.hexdigest()
    return sums


def new_since(commit):
    """The functions of clean C++ files whose proof may not hold any more."""
    root, here = ENGINE.parent, Path(__file__).parent
    provers = [str((here / name).relative_to(root)) for name in PARTS]
    with tempfile.TemporaryDirectory() as folder:
        packed = subprocess.run(['git', 'archive', commit, 'engine', 'tests/original'], cwd=root, capture_output=True)
        if packed.returncode:
            raise SystemExit(packed.stderr.decode())
        subprocess.run(['tar', '-x', '-C', folder], input=packed.stdout, check=True)
        before = Path(folder) / 'engine'
        built = subprocess.run([sys.executable, before / 'build.py'], cwd=folder, capture_output=True, text=True)
        if built.returncode:
            raise SystemExit(built.stdout + built.stderr)
        known = set(machine_code(before).values())
        found = explained(before) - explained(ENGINE)
        old = [Path(folder) / name for name in provers]
        if any(not a.exists() or a.read_bytes() != (root / name).read_bytes() for a, name in zip(old, provers)):
            known = set()
    for source, sum_ in machine_code(ENGINE).items():
        if sum_ not in known:
            found |= set(re.findall(r'^HOOKABLE .*?(\w+)\(', source.read_text(), re.M))
    return sorted(found)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('what', nargs='*', metavar='FUNCTION_OR_FOLDER')
    parser.add_argument('--since', metavar='COMMIT')
    parser.add_argument('--seconds', type=int, default=45, help='of work for each function')
    parser.add_argument('--workers', type=int, default=2)
    options = parser.parse_args()
    program = Program(options.game)
    names = [n for what in options.what for n in ([what] if what in program.functions else functions_in(what))]
    if options.since:
        names = [name for name in new_since(options.since) if name in program.functions]
        print(f'{len(names)} functions of clean C++ are new or have new machine code since {options.since}', flush=True)
    elif not names:
        parser.error('not built, or no such folder')
    counts, reasons = dict(proven=0, explained=0, DIFFERS=0, open=0, BROKEN=0), explained(ENGINE)
    differs = []
    for name, result, note in prove_all(program, names, options.seconds, options.workers):
        result = 'explained' if result == 'DIFFERS' and name in reasons else result
        counts[result] += 1
        line = f'{result:9} {name}: {note}'
        differs += [line] * (result in ('DIFFERS', 'BROKEN'))
        print(line, flush=True)
    print(', '.join(f'{count} {result}' for result, count in counts.items() if count or result != 'BROKEN'))
    if differs:
        print('To be repaired or explained, see engine/STYLE.md:', *differs, sep='\n')
    sys.exit(bool(differs))


if __name__ == '__main__':
    main()
