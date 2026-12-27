"""Runs the comparisons with the original side by side, and says which of them differ.

python judge/all.py GAME_FOLDER [recordings|demos|missions|calls ...] [--share 1/10] [--at-once 4] [--again]

recordings  every recorded game from start to end. The original plays a new one once (replay.py). It never
            changes, so from then on ours only has to reach the same sums, which takes seconds (replay.ts).
            recordings/confirmed.json holds the hashes of those that it has played. --again plays all in it
demos       every demo of the Rolling Demo (demo.py)
missions    random orders in each mission, once with our functions in the original (swap.py), once with
            the rules of the browser (browser.py)
calls       single calls of every function, from six missions (calls.py), and in invented states (invented.py)

Without a name it runs all. --share 1/10 takes a tenth, for ten machines that share the work, as
.github/workflows/compare.yml does. Build first with original/build.py, original/build.py wasm,
tools/types.ts and tools/pack.ts. What each run says goes to work/all/.
"""
import argparse
import gzip
import hashlib
import json
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE.parent / 'work/all'
CONFIRMED = HERE / 'recordings/confirmed.json'
MISSIONS = range(1, 26)
FROM_GAMES = (1, 5, 9, 14, 20, 24)  # missions whose calls are compared: other tribes, vehicles, spells and lands
DEMOS = (1, 2, 3, 4, 5, 6)
LAST = 25  # lines of a run that differs


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def recordings(again):
    known = {} if again else json.loads(CONFIRMED.read_text())
    for file in sorted(HERE.glob('recordings/*.gz')):
        recording = json.loads(gzip.decompress(file.read_bytes()))
        if known.get(file.name) == digest(file):
            yield 1 + recording['ticks'] // 2000, 'replay.ts', file
        else:
            yield recording['ticks'] // (14 if recording['land'] else 45), 'replay.py', file, '--every', 10


def demos(_):
    for number in DEMOS:
        yield 200, 'demo.py', '--list', number


def missions(_):
    for number in MISSIONS:
        for judge in 'swap.py', 'browser.py':
            yield 35, judge, '--mission', number, '--seed', 100 + number, '--turns', 300, '--seconds', 120


def calls(_):
    for number in FROM_GAMES:
        yield 95, 'calls.py', '--mission', number, '--turns', 300, '--workers', 1, '--seconds', 200
    for topic in topics():
        yield 15, 'invented.py', topic


def topics():
    import invented
    return invented.TOPICS


KINDS = dict(recordings=recordings, demos=demos, missions=missions, calls=calls)


def share(runs, number, of):
    """The runs of one machine. Each run goes to the machine with the least to do, the longest first."""
    machines = [[0, []] for _ in range(of)]
    for run in sorted(runs, key=lambda run: -run[0]):
        least = min(machines, key=lambda machine: machine[0])
        least[0] += run[0]
        least[1].append(run)
    return machines[number - 1][1]


def play(game, run):
    """Return (name, seconds, code, what it said)."""
    _, judge, *options = run
    name = ' '.join([judge, *(o.name if isinstance(o, Path) else str(o) for o in options)])
    begin = time.time()
    start = ['node', HERE / judge] if judge.endswith('.ts') else [sys.executable, HERE / judge, game]
    done = subprocess.run([*start, *map(str, options)], text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    (OUT / f'{name.replace(" ", "_").replace("--", "")}.txt').write_text(done.stdout)
    return name, time.time() - begin, done.returncode, done.stdout


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('kinds', nargs='*', help=', '.join(KINDS))
    parser.add_argument('--share', default='1/1')
    parser.add_argument('--at-once', type=int, default=1)
    parser.add_argument('--again', action='store_true', help='confirmed recordings in the original too')
    options = parser.parse_args()
    if unknown := set(options.kinds) - KINDS.keys():
        parser.error(f'not known: {" ".join(unknown)}')
    runs = [run for kind in options.kinds or KINDS for run in KINDS[kind](options.again)]
    runs = share(runs, *map(int, options.share.split('/')))
    OUT.mkdir(parents=True, exist_ok=True)
    different = 0
    with ThreadPoolExecutor(options.at_once) as pool:
        for done in as_completed([pool.submit(play, options.game, run) for run in runs]):
            name, seconds, code, said = done.result()
            different += bool(code)
            print(f'{"DIFFERS" if code else "same"} {seconds:4.0f} s  {name}', flush=True)
            if not code and name.startswith('replay.py'):
                file = name.split()[1]
                print(f'    for recordings/confirmed.json: "{file}": "{digest(HERE / "recordings" / file)}"')
            if code:
                print(*(f'    {line[:300]}' for line in said.strip().split('\n')[-LAST:]), sep='\n', flush=True)
    print(f'{len(runs)} runs, {different} differ')
    sys.exit(bool(different))


if __name__ == '__main__':
    main()
