#!/usr/bin/env python3
"""Decompile the original game with the names and types in names.json.

    GHIDRA_HOME=... JAVA_HOME=... python3 original/decompile.py path/to/d3dpoptb.exe

Everything goes to original/out/, which git ignores:
  c/<group>/<address>_<name>.c   C code of every function
  graph.json                     calls, imports and globals of every function
  reach.json                     functions one turn and one level load can reach
  status.json, problems.txt      lines per function, errors
The game is only read, never started.
"""
import argparse
import collections
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
NAMES = HERE / 'names.json'

# Groups that hold game rules. Everything else is a boundary the simulation can be cut at.
RULES = {'ai', 'buildings', 'combat', 'effects', 'level', 'math', 'movement', 'objects', 'orders', 'paths', 'people',
         'scenery', 'script', 'spells', 'tribes', 'vehicles', 'world'}
ROOTS = {
    'turn': ['004ec6f0'],
    # Called before 004ec6f0 in every turn by main_loop_outer (004a5590).
    'turn_prelude': ['0043e890', '0047aac0', '0043e320', '0047ac30', '00461510', '004a5d40'],
    # 004b1e10 starts the tutorial. It is not called by the other two.
    'load': ['0042b230', '00484a10', '004b1e10'],
}
# 004625e0 calls task producers through pointers that 00461d70 copies from this table (12 entries, 20 bytes apart).
PRODUCERS = ('004625e0', [0x59d87c + 20 * i for i in range(12)])


def ghidra(project, *options, heap='5G'):
    home = Path(os.environ['GHIDRA_HOME'])
    env = dict(os.environ, GHIDRA_HEADLESS_MAXMEM=heap)
    log = HERE / 'out/ghidra.log'
    with log.open('a') as stream:
        code = subprocess.run([home / 'support/analyzeHeadless', project, 'populous', *map(str, options)],
                              env=env, stdout=stream, stderr=subprocess.STDOUT).returncode
    if code:
        raise SystemExit(f'Ghidra failed, see {log}')


class Image:
    """Reads values from the executable by address."""

    def __init__(self, path):
        self.data = data = path.read_bytes()
        pe = struct.unpack_from('<I', data, 60)[0]
        count, = struct.unpack_from('<H', data, pe + 6)
        optional, = struct.unpack_from('<H', data, pe + 20)
        self.base, = struct.unpack_from('<I', data, pe + 52)
        self.sections = [struct.unpack_from('<8sIIII', data, pe + 24 + optional + i * 40) for i in range(count)]

    def pointer(self, address):
        for _, _, start, length, offset in self.sections:
            if start <= address - self.base <= start + length - 4:
                return '%08x' % struct.unpack_from('<I', self.data, offset + address - self.base - start)[0]


def callees(graph, image):
    """Direct calls, functions whose address is taken, and functions in pointer tables that the code reads."""
    result = {}
    for entry, row in graph.items():
        found = {target: 'call' for target in row.get('calls', []) + row.get('jumps', [])}
        for target in row.get('taken', []):
            found.setdefault(target, 'pointer')
        tables = [int(a, 16) for a in row.get('reads', []) + row.get('addresses', [])]
        tables += [int(m[1], 16) for m in (re.search(r'0x([0-9a-f]{6})\]', text) for text in row.get('indirect', [])) if m]
        for table in tables:
            slot = table
            while (target := image.pointer(slot)) in graph:
                found.setdefault(target, 'table %x' % table)
                slot += 4
        if entry == PRODUCERS[0]:
            for slot in PRODUCERS[1]:
                found.setdefault(image.pointer(slot), 'table 59d87c')
        result[entry] = found
    return result


def reach(graph, names, edges):
    def group(entry):
        return names[entry]['group'] if entry in names else 'unsorted'

    def below(entry):
        seen, todo, imports, indirect = {entry}, [entry], set(), 0
        while todo:
            row = graph[todo.pop()]
            imports.update(row.get('imports', []))
            indirect += len(row.get('indirect', []))
            for target in row.get('calls', []) + row.get('jumps', []):
                if target in graph and target not in seen:
                    seen.add(target)
                    todo.append(target)
        return sorted(imports), indirect

    found, summary = {}, {}
    for label, roots in ROOTS.items():
        rules, boundary, todo = set(roots), collections.defaultdict(set), list(roots)
        while todo:
            entry = todo.pop()
            for target in edges[entry]:
                if target not in graph:
                    continue
                if group(target) not in RULES and target not in roots:
                    boundary[target].add(entry)
                elif target not in rules:
                    rules.add(target)
                    todo.append(target)
        summary[label] = {'rules': len(rules), 'boundary': len(boundary)}
        for kind, entries in (('rules', rules), ('boundary', boundary)):
            for entry in entries:
                row = found.setdefault(entry, {'kind': kind, 'from': [], 'called_by': set()})
                row['kind'] = 'rules' if 'rules' in (kind, row['kind']) else kind
                row['from'].append(label)
                row['called_by'] |= boundary.get(entry, set())
    functions = {}
    for entry, row in sorted(found.items()):
        item = {'name': names.get(entry, {}).get('name'), 'group': group(entry), 'kind': row['kind'], 'from': row['from'],
                'imports': graph[entry].get('imports', []), 'indirect_calls': graph[entry].get('indirect', []), 'calls': edges[entry]}
        if row['kind'] == 'boundary':
            imports, indirect = below(entry)
            item.update(called_by=sorted(row['called_by']), deep_imports=imports, suggest='stub' if imports or indirect else 'run')
        functions[entry] = item
    return {'summary': summary, 'functions': functions}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('exe', type=Path)
    parser.add_argument('--threads', type=int, default=3)
    parser.add_argument('--fresh', action='store_true', help='import and analyse the program again (2 minutes)')
    parser.add_argument('--graph-only', action='store_true', help='skip the C code (15 seconds)')
    options = parser.parse_args()
    if not {'GHIDRA_HOME', 'JAVA_HOME'} <= set(os.environ):
        raise SystemExit('Set GHIDRA_HOME (12.1.3) and JAVA_HOME (JDK 21)')
    data = json.loads(NAMES.read_text())
    if hashlib.sha256(options.exe.read_bytes()).hexdigest() != data['executable']:
        raise SystemExit('This is not the known d3dpoptb.exe')
    out, project = HERE / 'out', HERE / 'out/project'
    if options.fresh:
        shutil.rmtree(project, ignore_errors=True)
    out.mkdir(exist_ok=True)
    (out / 'ghidra.log').unlink(missing_ok=True)
    start = time.time()
    # "imported" is written last, so an interrupted import is done again.
    if not (project / 'imported').exists():
        shutil.rmtree(project, ignore_errors=True)
        project.mkdir()
        ghidra(project, '-import', options.exe, '-max-cpu', options.threads)
        (project / 'imported').touch()
        print(f'Imported in {time.time() - start:.0f} s')
    (out / 'complete').unlink(missing_ok=True)
    if not options.graph_only:
        shutil.rmtree(out / 'c', ignore_errors=True)
    start = time.time()
    ghidra(project, '-process', options.exe.name, '-readOnly', '-noanalysis', '-scriptPath', HERE,
           '-postScript', 'Decompile.java', NAMES, out, 'graph' if options.graph_only else 'c', options.threads)
    if not (out / 'complete').exists():  # Ghidra exits with 0 when the script fails.
        raise SystemExit(f'The Ghidra script failed, see {out / "ghidra.log"}')
    print(f'Ran Decompile.java in {time.time() - start:.0f} s')

    names, graph = data['functions'], json.loads((out / 'graph.json').read_text())
    result = reach(graph, names, callees(graph, Image(options.exe)))
    (out / 'reach.json').write_text(json.dumps(result, indent=1) + '\n')
    problems = (out / 'problems.txt').read_text().splitlines()
    print(f'{len(graph)} of {len(names)} functions in names.json, {len(problems)} problems, see problems.txt')
    for label, counts in result['summary'].items():
        print(f'{label}: {counts["rules"]} functions with game rules, {counts["boundary"]} at the boundary')
    if not options.graph_only:
        status = json.loads((out / 'status.json').read_text())
        failed = [entry for entry, row in status.items() if 'error' in row]
        bad = [entry for entry, row in status.items() if row.get('bad')]
        print(f'{sum(row.get("lines", 0) for row in status.values())} lines of C, {len(failed)} errors, {len(bad)} with bad instructions')
        groups = collections.defaultdict(lambda: [0, 0])
        for entry, row in status.items():
            tally = groups[names.get(entry, {}).get('group', 'unsorted')]
            tally[0] += 1
            tally[1] += row.get('lines', 0)
        for name, (count, lines) in sorted(groups.items()):
            print(f'  {name:10} {count:5} functions {lines:7} lines')


if __name__ == '__main__':
    main()
