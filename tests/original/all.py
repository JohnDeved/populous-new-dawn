"""Compares ours with the original, by what the original has done before or by playing it again.

python tests/original/all.py [ours|new|calls ...] [--game .tools/game] [--since COMMIT] [--share 1/10] [--at-once 4]
                    [--again] [--machines]

ours   every recorded game and demo that the original has confirmed. Ours alone plays it and has to reach the
       same sums (replay.ts). All of them take seconds, and need neither the original nor the emulator
new    recordings that are not confirmed yet. The original plays each once from start to end (replay.py), and
       demos too (demo.py). Copies with its sums go to work/confirmed/, to take their place in
       tests/player/recordings/. --again plays all of them in the original
calls  the proof of clean C++ whose machine code is new since COMMIT (prove.py), and single calls of the functions
       in files that have changed since then, or of all, from six missions (calls.py) and in invented states
       (invented.py). Demo 4 too: the game's own list leaves it out, so its
       files are not in the packs. A type that changed in converted/original.h or names.json alone does not count

Without a name it does all. --share 1/10 takes a tenth, for ten machines that share the work. --machines only
says which machines that work needs, as .github/workflows/compare.yml wants it: [1, 2, 3]. Build first with
engine/build.py wasm, for calls also engine/build.py. What each run says goes to work/all/. Once a minute
all.py tells how far each one is. A run that says nothing for five minutes is stopped as STUCK.
"""
import argparse
import gzip
import json
import math
import os
import re
import signal
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from itertools import chain
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
ENGINE = ROOT / 'engine'
OUT = ROOT / 'work/all'
CONFIRMED = ROOT / 'work/confirmed'
FROM_GAMES = (1, 5, 9, 14, 20, 24)  # missions whose calls are compared: other tribes, vehicles, spells and lands
DEMOS, UNLISTED = (1, 2, 3, 5, 6), 4
# Those of invented.py, which cannot be asked without the emulator
TOPICS = 'boats wood counts ground moving vehicles tribes scenery objects triggers guards resting idle orders targets schools menus panel'.split()
PROOFS = r'engine/(?!.*\.md$|out/)|engine/README\.md|tests/original/(prove|ways|pairs|effects|swap|names)\.py'  # what a proof depends on
LAST = 25  # lines of a run that differs
MINUTE, STUCK = 60, 300  # seconds from one word about a run to the next, and until it is stopped if it says nothing
MACHINE, MOST = 1200, 20  # seconds of work for one machine, and machines


def recordings():
    for file in sorted(ROOT.glob('tests/player/recordings/*.gz')):
        yield file, json.loads(gzip.decompress(file.read_bytes()))


def ours(options):
    files = [file for file, recording in recordings() if recording.get('confirmed')]
    yield len(files), 'replay.ts', '--whole', '--at-once', options.at_once, *files  # it shares the cores itself


def new(options):
    kept = set()
    for file, recording in recordings():
        if 'demo' in recording:
            kept.add(recording['demo'])
        elif options.again or not recording.get('confirmed'):
            length = recording['ticks'] // (14 if recording['land'] else 45)
            yield length, 'replay.py', file, '--every', 10, '--confirm', CONFIRMED
    for number in DEMOS:
        if options.again or number not in kept:
            yield 200, 'demo.py', '--list', number, '--show', '--confirm', CONFIRMED


def calls(options):
    names = changed(options.since) if options.since else []
    if options.since and any(re.match(PROOFS, name) for name in told_by_git(options.since, ROOT)):
        yield 300, 'prove.py', '--since', options.since, '--workers', options.at_once
    if options.since and not names:
        return
    for number in FROM_GAMES:
        yield 95, 'calls.py', *names, '--mission', number, '--turns', 300, '--workers', 1, '--seconds', 200
    for topic in TOPICS:
        yield 15, 'invented.py', topic
    yield 200, 'demo.py', '--list', UNLISTED, '--show'


def told_by_git(since, folder):
    return subprocess.run(['git', 'diff', '--name-only', '--relative', since, '--', '.'], cwd=folder, text=True,
                          stdout=subprocess.PIPE, check=True).stdout.split()


def changed(since):
    """The functions of the engine in files that differ from this commit, also by a header of their own."""
    told = told_by_git(since, ENGINE)
    if {'build.py', 'wasm.py'} & {*told}:
        told = [str(file.relative_to(ENGINE)) for file in sources()]
    headers = {Path(name).name for name in told if name.endswith('.h')} - {'original.h'}
    names = json.loads((ENGINE / 'names.json').read_text())['functions']
    found = set()
    for file in sources():
        text = file.read_text()
        if str(file.relative_to(ENGINE)) in told or headers & {Path(h).name for h in re.findall(r'#include "(.*)"', text)}:
            found |= {names[at]['name'] for at in re.findall(r'^// (00[0-9a-f]{6})$', text, re.M)}
    return sorted(found)


def sources():
    return [file for kind in ('converted/*/*.c', '*/*.cpp') for file in sorted(ENGINE.glob(kind))
            if file.parent.name != 'out']


KINDS = dict(ours=ours, new=new, calls=calls)


def share(runs, number, of):
    """The runs of one machine. Each run goes to the machine with the least to do, the longest first."""
    machines = [[0, []] for _ in range(of)]
    for run in sorted(runs, key=lambda run: -run[0]):
        least = min(machines, key=lambda machine: machine[0])
        least[0] += run[0]
        least[1].append(run)
    return machines[number - 1][1]


def play(game, run):
    """Return (name, seconds, how it ended, what it said). Tells once a minute how far it is."""
    _, judge, *options = run
    name = ' '.join([judge, *(o.name if isinstance(o, Path) else str(o) for o in options)])
    short = name if len(name) < 100 else f'{name[:40]} ... {name[-50:]}'  # the mission stands at the end
    start = ['node', HERE / judge] if judge.endswith('.ts') else [sys.executable, '-u', HERE / judge, game]
    options = [os.path.relpath(o) if isinstance(o, Path) else str(o) for o in options]
    begin = told = heard = time.time()
    run = subprocess.Popen([*start, *options], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           start_new_session=True)
    said, before, ended = [], 0, None
    reader = threading.Thread(target=lambda: [said.append(line) for line in run.stdout])
    reader.start()
    while reader.is_alive():
        reader.join(1)
        now = time.time()
        if len(said) > before:
            before, heard = len(said), now
        elif now - heard > STUCK and not ended:
            os.killpg(run.pid, signal.SIGKILL)  # with its other half
            ended = 'STUCK'
        if now - told > MINUTE:
            told = now
            print(f'...  {now - begin:4.0f} s  {short}: {said[-1].strip() if said else "says nothing yet"}', flush=True)
    code = run.wait()
    ended = ended or ('DIFFERS' if code else 'same')
    (OUT / f'{short.replace(" ", "_").replace("--", "")}.txt').write_text(''.join(said))
    return short, time.time() - begin, ended, said


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('kinds', nargs='*', help=', '.join(KINDS))
    parser.add_argument('--game', type=Path, default='.tools/game')
    parser.add_argument('--since', metavar='COMMIT')
    parser.add_argument('--share', default='1/1')
    parser.add_argument('--at-once', type=int, default=1)
    parser.add_argument('--again', action='store_true')
    parser.add_argument('--machines', action='store_true')
    options = parser.parse_args()
    if unknown := set(options.kinds) - KINDS.keys():
        parser.error(f'not known: {" ".join(unknown)}')
    runs = [run for kind in options.kinds or KINDS for run in KINDS[kind](options)]
    if options.machines:
        return print([*range(1, 1 + min(math.ceil(sum(run[0] for run in runs) / MACHINE), MOST))])
    runs = share(runs, *map(int, options.share.split('/')))
    OUT.mkdir(parents=True, exist_ok=True)
    different = stuck = 0
    called = set()
    # The prover takes all cores itself. Beside it others would be too slow, and some calls have only seconds
    alone = [run for run in runs if run[1] == 'prove.py']
    with ThreadPoolExecutor(options.at_once) as pool:
        others = [pool.submit(play, options.game, run) for run in runs if run not in alone]
        for done in chain(as_completed(others), (pool.submit(play, options.game, run) for run in alone)):
            name, seconds, ended, said = done.result()
            different += ended == 'DIFFERS'
            stuck += ended == 'STUCK'
            called |= {found[1] for line in said if (found := re.match(r' *\d+% (\w+): [1-9]\d* calls the same$', line))}
            print(f'{ended} {seconds:4.0f} s  {name}', flush=True)
            if ended != 'same' or 'prove.py' in name:
                # replay.ts plays many games. Those that differ count, each with the line behind it. Of a proof all counts
                bad = [line for before, line in zip(['', *said], said) if 'BAD ' in (before[:4], line[:4])]
                last = len(said) if 'prove.py' in name else LAST if ended == 'DIFFERS' else 1
                left = [line for line in said if not line.endswith(' calls the same\n')]
                print(*(f'    {line.rstrip()[:300]}' for line in (bad or left)[-last:]), sep='\n', flush=True)
    print(f'{len(runs)} runs, {different} differ, {stuck} stuck')
    asked = {name for run in runs if run[1] == 'calls.py' for name in run[2:run.index('--mission')]}
    if asked - called:
        print(f'Not one call the same in any run here, of {len(asked)} functions:', *sorted(asked - called))
    sys.exit(bool(different + stuck))


if __name__ == '__main__':
    main()
