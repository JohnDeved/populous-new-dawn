"""Compiles the engine to WebAssembly for the browser. Started by `build.py wasm`.

The game state sits at the addresses it has in the original, so a copy of the
original's memory works as it is, and the judge can compare both byte by byte.

clang does not know fixed addresses or replaceable functions, so its output is
changed on the way, as text (LLVM IR):

- A global becomes its address in the original. Only those in MOVED have another one.
- A call to a game function goes through a slot, a variable with the number of
  the function to call. A mod takes a function over by changing its slot.
- A pointer to a function stays the original's address, in the game's own tables
  and in our code. `call_address` finds the function that belongs to it.

Each call first compares the slot with the game's own function. As long as no mod has
changed it, that function is called directly, which takes less time than a call through the
slot. Inside one file the compiler may even build it into the caller. So hooks see every
call, and the usual case costs almost nothing.

Functions outside the engine stay imports: the browser part answers them.
Next to engine.wasm, engine.json lists every function with its types, and the
records and globals of names.json, for bridge/.
"""
import hashlib
import json
import os
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE / 'out/wasm'
PARTS = OUT / 'parts'
HEADER = HERE / 'converted/original.h'
C = ('--target=wasm32 -O2 -ffreestanding -fno-builtin -fshort-wchar -fno-strict-aliasing -fwrapv '
     '-fno-delete-null-pointer-checks -ftrivial-auto-var-init=zero -std=gnu11 -w -Wno-error=int-conversion '
     '-Wno-error=incompatible-pointer-types -Wno-error=incompatible-function-pointer-types '
     '-Wno-error=return-type').split()
CPP = [f for f in C if f not in ('-std=gnu11', '-w') and not f.startswith('-Wno-error')] + (
    '-std=c++20 -fno-exceptions -fno-rtti -Wall -Wextra -Wmissing-prototypes -Werror').split() + ['-I', HERE]
IR = ['--target=wasm32', '-O2', '-Wno-override-module', '-c']
# Our own data and stack lie below the original's first global
LINK = ('--no-entry --export-table --growable-table --import-memory --allow-undefined --stack-first '
        '-z stack-size=1048576 --global-base=1048576 --no-check-features').split()
EXPORTS = ('call_address', 'sum_words', '__stack_pointer')
WORKERS = os.cpu_count() if os.environ.get('CI') else 2  # other work shares our own machines
# Longer than in the original, with room for the numbers of a crowd. So it lies behind the original's memory, and behind it
# the objects with those numbers, see `more_objects` in records/objects.h. HEAP in bridge/engine.ts begins after them
MOVED = {'object_by_id': 0xd10000}
OURS = {'begin_turn', 'go_on_with_turn', 'clear_more_orders'}  # only in C++, and without an address in the original
ARGUMENTS = 8  # as many as any function called through a pointer takes
SHORT = {('i8', 's'): 'i8', ('i8', 'z'): 'u8', ('i16', 's'): 'i16', ('i16', 'z'): 'u16', ('i1', 'z'): 'u8'}


def run(*command):
    result = subprocess.run([str(c) for c in command], capture_output=True, text=True)
    if result.returncode:
        raise SystemExit(result.stderr[:3000])
    return result.stderr


def known_addresses():
    """Addresses of globals and functions, by name. Unnamed globals carry theirs in the name."""
    names = json.loads((HERE / 'names.json').read_text())
    found = {}
    for at, item in names['functions'].items():
        found[item.get('name') or f'FUN_{at}'] = int(at, 16)
    for name in re.findall(r'^extern [^;(]*?\b(\w+)(?:\[[^;]*)?;$', HEADER.read_text(), re.M):
        if number := re.search(r'(00[4-9a-f][0-9a-f]{5})(?:_\d+)?$', name):
            found[name] = int(number[1], 16)
    found |= {item['name']: int(at, 16) for at, item in names['globals'].items() if item.get('name')}
    return found | MOVED


def kind(text):
    """'noundef signext i8 %0' -> 'i8'; '...' stays."""
    base = re.search(r'\b(void|i\d+|ptr|float|double)\b|\.\.\.', text)[0]
    sign = 's' if 'signext' in text else 'z' if 'zeroext' in text else ''
    return {'ptr': 'i32', 'float': 'f32', 'double': 'f64'}.get(base) or SHORT.get((base, sign), base)


def signature(line):
    """(name, types of the parameters, type of the result) of a define or declare line."""
    before, name, rest = re.match(r'(?:define|declare) (.*?)@(\w+)\((.*)$', line).groups()
    depth, end = 1, 0
    while depth:
        depth += {'(': 1, ')': -1}.get(rest[end], 0)
        end += 1
    return name, [kind(p) for p in rest[:end - 1].split(', ') if p], kind(before)


def part(source):
    """Name for what the build makes of a source file. Two topics may have a file of the same name."""
    return source.stem if source.suffix == '.c' else '.'.join(source.relative_to(HERE).with_suffix('').parts)


@lru_cache(None)
def included(file):
    """The headers of ours that a file names itself."""
    names = re.findall(r'^\s*#\s*include\s+"([^"]+)"', file.read_text(), re.M)
    places = ([(folder / name).resolve() for folder in (file.parent, HERE)] for name in names)
    return [p for both in places for p in [p for p in both if p.exists()][:1]]


def headers(source):
    """All headers that a source file takes in, also through others."""
    found, left = set(), [source]
    while left:
        new = set(included(left.pop())) - found
        found |= new
        left += new
    return sorted(found)


@lru_cache(None)
def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def is_ours(name):
    """A helper in C++ has a mangled name. All others are functions of the game."""
    return not name.startswith(('_Z', 'llvm.'))


class Compiler:
    def __init__(self):
        self.address = known_addresses()
        # What every file depends on
        self.base = [digest(Path(__file__)), digest(HEADER), self.address, run('clang', '-v')]
        self.base = hashlib.sha256(json.dumps(self.base).encode()).hexdigest()
        self.own = set()
        self.functions = {}  # name -> (parameters, result)
        self.valued = set()  # functions our code uses as values

    def compile(self, sources):
        """Compile what changed, or take over what the last build made of it."""
        with ThreadPoolExecutor(WORKERS) as pool:
            made = list(pool.map(self.compile_file, sources))
        for called, valued, defined in made:
            self.functions |= {n: t for n, t in called.items() if n in defined or n not in self.functions}
            self.valued.update(valued)
            self.own.update(defined)
        self.compare(sources, made)

    def compile_file(self, source):
        ir, target, notes = (PARTS / f'{part(source)}.{end}' for end in ('ll', 'o', 'json'))
        # By content, because in a fresh checkout every file is new
        key = [self.base, digest(source), *(f'{h.name} {digest(h)}' for h in headers(source))]
        known = json.loads(notes.read_text()) if notes.exists() and target.exists() else None
        if not known or known[0] != key:
            known = [key, *self.translate(source, ir, target)]
            notes.write_text(json.dumps(known))
        return known[1:]

    def compare(self, sources, made):
        """The linker does not notice a wrong sign or width. So compare C++ with converted/original.h."""
        given = {}
        for source, (called, *_) in zip(sources, made):
            if source.suffix == '.cpp':
                given |= {(name, part(source)): types for name, types in called.items() if name not in OURS}
        if not given:
            return
        names = sorted({name for name, _ in given})
        (PARTS / 'signatures.c').write_text(f'void *all[] = {{{", ".join(names)}}};\n')
        run('clang', *C, '-include-pch', PARTS / 'original.pch', '-S', '-emit-llvm', '-o', PARTS / 'signatures.ll',
            PARTS / 'signatures.c')
        lines = (PARTS / 'signatures.ll').read_text().split('\n')
        known = {name: types for name, *types in map(signature, (l for l in lines if l.startswith('declare')))}
        wrong = [f'{where}: {name} is {types}, but {known[name]} in converted/original.h'
                 for (name, where), types in sorted(given.items()) if '...' not in known[name][0] and types != known[name]]
        if wrong:
            raise SystemExit('\n'.join(wrong))

    def translate(self, source, ir, target):
        """Return the types of the functions in this file, those it uses as values, and those it defines."""
        if source.suffix == '.c':
            run('clang', *C, '-include-pch', PARTS / 'original.pch', '-S', '-emit-llvm', '-o', ir, source)
        else:
            run('clang++', *CPP, '-S', '-emit-llvm', '-o', ir, source)
        lines = ir.read_text().split('\n')
        is_global = re.compile(r'@(\w+) = external .*(?:global|constant)')
        outside = {m[1] for line in lines if (m := is_global.match(line))}
        lines = [line for line in lines if not is_global.match(line)]
        if missing := outside - self.address.keys():
            raise SystemExit(f'{source.stem}: no address for {" ".join(sorted(missing))}')
        called, valued, defined, direct, helpers = {}, set(), [], {}, set()
        for number, line in enumerate(lines):
            if line.startswith(('define', 'declare')) and '@llvm.' not in line:
                name, *types = signature(line)
                if not is_ours(name):
                    helpers.add(name)
                    continue
                called[name] = types
                if line.startswith('define'):
                    defined.append(name)
                    if source.suffix == '.cpp':
                        lines[number] = line = line.replace('define weak ', 'define ', 1)
                if '...' not in types[0]:
                    direct[name] = self.direct(line)
        slots, out = set(), []

        def value(match):
            name = match[1]
            if name in helpers:
                raise SystemExit(f'{source}: a call through a pointer finds only functions of the game, not {name}')
            if name in called:
                valued.add(name)
            elif name not in outside:
                return match[0]
            return f'inttoptr (i32 {self.address[name]} to ptr)'

        for number, line in enumerate(lines):
            if line.startswith(('define', 'declare', 'attributes', '!')):
                out.append(line)
                continue
            call = re.search(r'\bcall\b[^@%]*([@%])([\w.]+)\((.*)$', line)
            if call and call[1] == '@' and call[2] in called:
                name = call[2]
                rest = re.sub(r'@(\w+)\b', value, call[3])
                if '...' in called[name][0]:  # a text function with any number of arguments
                    out.append(f'{line[:call.start(3)]}{rest}')
                    continue
                slots.add(name)
                if name in direct:
                    line = f'{line[:call.start(1)]}@call_{name}({rest}'
                    out.append(re.sub(r'\b(must)?tail call', 'call', line))
                    continue
                out.append(f'  %slot{number} = load ptr, ptr @slot_{name}, align 4')
                line = f'{line[:call.start(1)]}%slot{number}({rest}'
                out.append(re.sub(r'\b(must)?tail call', 'call', line))
            elif call and call[1] == '@' and call[2] in helpers:
                out.append(line[:call.start(3)] + re.sub(r'@(\w+)\b', value, call[3]))
            elif call and call[1] == '%':
                out += self.indirect(line, number, value)
            else:
                out.append(re.sub(r'@(\w+)\b', value, line))
        out += [f'@slot_{name} = external global ptr' for name in sorted(slots)]
        out += [direct[name] for name in sorted(slots & direct.keys())]
        if any('@call_address' in line for line in out):
            out.append(f'declare i32 @call_address(ptr, {", ".join(["i32"] * ARGUMENTS)})')
        ir.write_text('\n'.join(out) + '\n')
        run('clang', *IR, '-o', target, ir)
        ir.unlink()
        return called, sorted(valued), defined

    @staticmethod
    def direct(line):
        """A call of the function itself, unless a mod has changed the slot."""
        before, name, rest = re.match(r'(?:define|declare) (.*?)@(\w+)\((.*)$', line).groups()
        given = rest[:re.search(r'\)(?= (?:local_)?unnamed_addr|\s*(?:#|\{|$))', rest).start()]
        if line.startswith('declare'):  # its parameters have no names there
            given = ', '.join(f'{one} %p{i}' for i, one in enumerate(given.split(', ') if given else []))
        result = re.sub(r'\b(dso_local|hidden) ', '', before)
        end = ('  ret void', '  ret void') if result.strip() == 'void' else (
            f'  ret {result.split()[-1]} %direct', f'  ret {result.split()[-1]} %other')
        take = ('', '') if result.strip() == 'void' else ('%direct = ', '%other = ')
        return '\n'.join([
            f'define internal {result}@call_{name}({given}) alwaysinline {{', 'entry:',
            f'  %slot = load ptr, ptr @slot_{name}, align 4', f'  %same = icmp eq ptr %slot, @{name}',
            '  br i1 %same, label %ours, label %changed',
            f'ours:\n  {take[0]}call {result}@{name}({given})', end[0],
            f'changed:\n  {take[1]}call {result}%slot({given})', end[1], '}'])

    @staticmethod
    def indirect(line, number, value):
        """Rewrite a call through a pointer, such as `%5 = tail call i32 %4(ptr noundef %3, i32 0)`."""
        result, returns, pointer, given = re.match(
            r'\s*(?:(%\S+) = )?(?:tail )?call [^%]*?\b(void|i32|ptr) (?:\(.*?\) )?(%[\w.]+)\((.*)\)[^)]*$', line).groups()
        before, arguments = [], []
        for i, argument in enumerate(re.split(r', (?=(?:i32|i16|i8|ptr)\b)', given) if given else []):
            sort, content = argument.split(' ', 1)[0], re.sub(r'@(\w+)\b', value, argument.split(' ', 1)[1])
            content = re.sub(r'^(?:(?:noundef|nonnull|signext|zeroext|align \d+|dereferenceable\(\d+\)) )*', '', content)
            if sort != 'i32':
                change = 'ptrtoint' if sort == 'ptr' else 'sext' if 'signext' in argument else 'zext'
                before.append(f'  %given{number}.{i} = {change} {sort} {content} to i32')
                content = f'%given{number}.{i}'
            arguments.append(f'i32 {content}')
        arguments += ['i32 0'] * (ARGUMENTS - len(arguments))
        answer = result if result and returns == 'i32' else f'%answer{number}'
        call = f'  {answer} = call i32 @call_address(ptr {pointer}, {", ".join(arguments)})'
        after = [f'  {result} = inttoptr i32 {answer} to ptr'] if result and returns == 'ptr' else []
        return [*before, call, *after]

    def connect(self):
        """The slots, and the way from an address in the original to a function."""
        lines, cases = [], []
        full = dict(i32='i32', i8='i8', u8='i8', i16='i16', u16='i16', i64='i64', f32='float', f64='double', void='void')
        signs = dict(i8=' signext', u8=' zeroext', i16=' signext', u16=' zeroext')
        for name, (parameters, result) in sorted(self.functions.items()):
            if '...' in parameters:
                continue
            types = ', '.join(full[p] + signs.get(p, '') for p in parameters)
            lines.append(f'declare{signs.get(result, "")} {full[result]} @{name}({types})\n@slot_{name} = global ptr @{name}')
            if name not in self.address or len(parameters) > ARGUMENTS or {'i64', 'f32', 'f64'} & {result, *parameters}:
                if name in self.valued:
                    raise SystemExit(f'{name} is used as a pointer, but call_address cannot call it')
                continue
            body, arguments = [f'{name}:', f'  %f.{name} = load ptr, ptr @slot_{name}, align 4'], []
            for i, p in enumerate(parameters):
                content = f'%a{i}'
                if p != 'i32':
                    content = f'%{name}.{i}'
                    body.append(f'  {content} = trunc i32 %a{i} to {full[p]}')
                arguments.append(f'{full[p]}{signs.get(p, "")} {content}')
            call = f'call{signs.get(result, "")} {full[result]} %f.{name}({", ".join(arguments)})'
            answer = '0' if result == 'void' else f'%r.{name}'
            body.append(f'  {call}' if result == 'void' else f'  {answer} = {call}')
            if result not in ('void', 'i32'):
                body.append(f'  %w.{name} = {"sext" if result[0] == "i" else "zext"} {full[result]} {answer} to i32')
                answer = f'%w.{name}'
            cases.append((self.address[name], name, '\n'.join([*body, f'  ret i32 {answer}'])))
        lines += [
            'declare i32 @unknown_function(ptr, i32)',
            f'define i32 @call_address(ptr %f, {", ".join(f"i32 %a{i}" for i in range(ARGUMENTS))}) {{',
            '  %at = ptrtoint ptr %f to i32',
            '  switch i32 %at, label %unknown [' + ' '.join(f'i32 {at}, label %{name}' for at, name, _ in cases) + ']',
            *(body for *_, body in cases),
            'unknown:\n  %answer = call i32 @unknown_function(ptr %f, i32 %a0)\n  ret i32 %answer\n}']
        (PARTS / 'slots.ll').write_text('\n'.join(lines) + '\n')
        run('clang', *IR, '-o', PARTS / 'slots.o', PARTS / 'slots.ll')

    def describe(self):
        """What bridge/ needs to know: functions, globals and records."""
        names = json.loads((HERE / 'names.json').read_text())
        functions = {}
        for name, (parameters, result) in sorted(self.functions.items()):
            functions[name] = dict(address=self.address.get(name, 0), parameters=parameters, result=result)
            if name not in self.own:
                functions[name]['outside'] = True
        for item in names['functions'].values():
            function = functions.get(item.get('name'))
            if function and len(given := item.get('params', [])) == len(function['parameters']) and given:
                function['names'] = [parameter(one, names['structs']) for one in given]
        return dict(
            functions=functions,
            # Tables in memory hold their addresses too, for example how a button is drawn
            others={v['name']: int(at, 16) for at, v in names['functions'].items()
                    if v.get('name') and v['name'] not in functions},
            globals={v['name']: [MOVED.get(v['name'], int(at, 16)), v.get('type', 'u8')] for at, v in names['globals'].items() if v.get('name')},
            records={n: dict(size=int(r['size'], 16), fields=[[int(f[0], 16), *f[1:3]] for f in r['fields']])
                     for n, r in names['structs'].items()})


def parameter(text, records):
    """Name of a parameter, or none, and the record it points to. For hooks (bridge/hooks.ts)."""
    kind, name = text.rsplit(' ', 1)
    kind = kind.removesuffix(' *') if kind.endswith(' *') else ''
    return [None if name.startswith('param_') else name, kind if kind in records else None]


def build(sources):
    PARTS.mkdir(parents=True, exist_ok=True)
    kept = {part(s) for s in sources}
    for old in PARTS.glob('*.o'):
        if old.name.removesuffix('.o') not in kept:
            old.unlink()
    run('clang', *C, '-x', 'c-header', '-o', PARTS / 'original.pch', HEADER)
    compiler = Compiler()
    compiler.compile(sources)
    run('clang', *C, '-c', '-o', PARTS / 'runtime.o', HERE / 'converted/runtime.c')
    compiler.connect()
    slots = [f'slot_{n}' for n, (parameters, _) in compiler.functions.items() if '...' not in parameters]
    (PARTS / 'exports.txt').write_text('\n'.join(f'--export={n}' for n in [*sorted(compiler.own), *slots, *EXPORTS]))
    objects = sorted(PARTS.glob('*.o'))  # always in the same order, so that the same source makes the same file
    if warnings := run('wasm-ld', *LINK, f'@{PARTS / "exports.txt"}', '-o', OUT / 'engine.wasm', *objects):
        raise SystemExit(warnings[:3000])  # such as a function that a caller declares differently
    (OUT / 'engine.json').write_text(json.dumps(compiler.describe(), separators=(',', ':')))
    print(f'{len(compiler.own)} functions built, {len(compiler.functions.keys() - compiler.own)} answered outside, '
          f'{(OUT / "engine.wasm").stat().st_size / 1024:.0f} KB')
