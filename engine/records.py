"""Compares the records and globals in records/*.h with names.json. The build does this whenever one changes.

Every field needs the name, place, size and sign that names.json gives, and every global its name, size and type.
A global is declared once, in the header of its topic, and never `const`: the compiler would take it for a number
that nobody can change, not even a mod. These differences are fine:

- `goal.x` is goal_x, and a group of fields may have a name of its own: `route_measure.measure_route`.
- A field that depends on the kind of object says so: `person_model` is model.
- `PersonPart` holds the fields of `person` from 0x68 on.
- Bytes called `unknown_...`. They need no entry.
- Small records of our own, listed in OWN. The header gives their size.
"""
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).parent
STAMP = HERE / 'out/records.txt'
PART = 0x68  # where the bytes of one kind of object begin
OWN = 'HalfCell MapPoint CornerHeights TribeCounts WoodSearches WoodRings RouteMeasure CameraPlace'.split()
SIZES = dict(u8=1, i8=1, char=1, u16=2, i16=2, wchar=2, u32=4, i32=4, f32=4, f64=8)


def snake(name):
    return re.sub(r'(?<=[a-z0-9])(?=[A-Z])', '_', name).lower()


def size_of(kind, structs):
    base, *counts = re.split(r'[\[\]]+', kind.rstrip(']'))
    size = 4 if base.endswith('*') else SIZES.get(base) or int(structs[base]['size'], 16)
    for count in counts:
        size *= int(count)
    return size


def layouts(text):
    """Records as clang prints them: name -> [(depth, offset, type, field)]."""
    found, rows = {}, None
    for line in text.splitlines():
        if m := re.match(r'\s*(\d+) \| ( *)(.*?)\s*$', line):
            offset, depth, rest = int(m[1]), len(m[2]) // 2, m[3]
            if depth == 0:
                rows = found.setdefault(rest.removeprefix('struct ').removeprefix('union '), [])
                continue
            if '(anonymous' in rest:
                rows.append((depth, offset, None, None))
            else:
                kind, field = rest.rsplit(' ', 1)
                rows.append((depth, offset, kind.removeprefix('struct ').strip(), field))
    return found


def compare(record, rows, structs, signs):
    """Return (what is wrong, checks of the sizes for the compiler)."""
    part = record.endswith('Part')
    entry = structs.get(snake(record.removesuffix('Part')))
    if not entry:
        return [] if record in OWN else [f'{record} is not in names.json, and not in OWN of records.py'], []
    base = PART if part else 0
    known = {}
    for at, kind, name, *_ in entry['fields']:
        known.setdefault(int(at, 16), {})[name] = kind
    wrong, checks, path, owners = [], [], [], []
    if not part:
        checks.append(f'static_assert(sizeof({record}) == {entry["size"]});')
    for number, (depth, offset, kind, field) in enumerate(rows):
        path[depth - 1:] = [field]
        owners[depth - 1:] = [kind]
        is_group = number + 1 < len(rows) and rows[number + 1][0] > depth
        if field is None or field.startswith('unknown_'):
            continue
        if any(p is not None and p.startswith('unknown_') for p in path):
            continue
        names = [p for p in path if p]
        choices = {'_'.join(names[i:]) for i in range(len(names))}
        here = known.get(offset + base, {})
        match = next((n for n in here if n in choices or field.endswith(f'_{n}') or (field, n) == ('kind', 'class')), None)
        if match is None:
            # A group is fine when its fields are. Fields of a record of its own are checked there
            if not is_group and not any(owner and snake(owner.removesuffix('Part')) in structs for owner in owners[:-1]):
                wrong.append(f'{record}.{".".join(names)} at {offset + base:#x} is not in names.json, there is {[*here] or "nothing"}')
            continue
        size = size_of(here[match], structs)
        checks.append(f'static_assert(sizeof((({record} *)nullptr)->{".".join(names)}) == {size}, "{record}.{field}");')
        sign, given = signs.get(re.split(r'[\[ ]', kind)[0]), re.split(r'[\[ ]', here[match])[0][0]
        if sign and given in 'ui' and here[match][1:2].isdigit() and sign != given:
            wrong.append(f'{record}.{".".join(names)} is {kind}, but {here[match]} in names.json')
    return wrong, checks


def statements(text):
    """Each `extern` of a global, on one line. Functions and `extern "C" {` are none."""
    text = re.sub(r'//[^\n]*|/\*.*?\*/', '', text, flags=re.S)
    parts = (' '.join(part.split()) for part in re.split('[;{}]', text))
    return [part for part in parts if part.startswith('extern ') and part != 'extern "C"' and '(' not in part]


def compare_globals(text, known, structs, signs):
    """The same for `extern Object *boats, *balloons;`."""
    wrong, checks = [], []
    for line in statements(text):
        shape = re.fullmatch(r'extern (\w+) ?((?:\*?\w+(?:\[[^\]]*\])*(?:, )?)+)', line)
        if not shape:
            wrong.append(f'write this as `extern u32 name;`: {line}')
            continue
        base = shape[1]
        for star, name, counts in re.findall(r'(\**)(\w+)((?:\[[^\]]*\])*)(?:, |$)', shape[2]):
            kind = known.get(name)
            if not kind:
                wrong.append(f'{name} has no type in names.json')
                continue
            given = re.split(r'[\[ ]', kind)[0]
            if (star != '') != ('*' in kind) or given in structs and base not in OWN and snake(base) != given:
                wrong.append(f'{name} is {base} {star}, but {kind} in names.json')
            elif not star and base in signs and given in SIZES and signs[base] != given[0]:
                wrong.append(f'{name} is {base}, but {kind} in names.json')
            if '[]' not in counts:
                checks.append(f'static_assert(sizeof({name}) == {size_of(kind, structs)}, "{name}");')
            if '[' in counts and not star and given in SIZES and base not in OWN:
                item = name + '[0]' * counts.count('[')
                checks.append(f'static_assert(sizeof({item}) == {SIZES[given]}, "{item}");')
    return wrong, checks


def misplaced(source):
    """Globals that are not in records/, or const."""
    return [f'{source.relative_to(HERE)}: {line} belongs into records/, and without const'
            for line in statements(source.read_text()) if source.parent.name != 'records' or ' const ' in line]


def check():
    headers = sorted(HERE.glob('records/*.h'))
    code = [p for p in (*HERE.glob('*/*.h'), *HERE.glob('*/*.cpp')) if p.parent.name not in ('converted', 'out')]
    needs = [*code, HERE / 'names.json', Path(__file__)]
    if not headers or STAMP.exists() and STAMP.stat().st_mtime > max(p.stat().st_mtime for p in needs):
        return
    names = json.loads((HERE / 'names.json').read_text())
    structs = names['structs']
    known = {v['name']: v.get('type') for v in names['globals'].values() if v.get('name')}
    source = ''.join(f'#include "{h}"\n' for h in headers)
    signs = {n: n[0] for n in SIZES if n[1:].isdigit()}
    signs |= {m[1]: m[2][0] for h in headers for m in re.finditer(r'enum class (\w+) : (\w+)', h.read_text())}

    def compile_text(text, *options):
        return subprocess.run(['clang++', '-m32', '-std=c++20', '-ffreestanding', '-fshort-wchar', '-fsyntax-only', '-I', str(HERE), *options, '-x', 'c++', '-'],
                              input=text, capture_output=True, text=True)

    shown = compile_text(source, '-Xclang', '-fdump-record-layouts-complete')
    if shown.returncode:
        raise SystemExit(shown.stderr[:3000])
    wrong, checks = [line for source in code for line in misplaced(source)], []
    for header in headers:
        more = compare_globals(header.read_text(), known, structs, signs)
        wrong += more[0]
        checks += more[1]
    ours = {name for h in headers for name in re.findall(r'^struct (\w+) \{', h.read_text(), re.M)}
    for record, rows in layouts(shown.stdout).items():
        if record not in ours:
            continue
        more = compare(record, rows, structs, signs)
        wrong += more[0]
        checks += more[1]
    sizes = compile_text(source + '\n'.join(checks))
    wrong += re.findall(r'error: (.*)', sizes.stderr)
    if wrong:
        raise SystemExit('\n'.join(wrong))
    STAMP.parent.mkdir(exist_ok=True)
    STAMP.write_text(f'{len(checks)} fields, records and globals agree with names.json\n')
    print(STAMP.read_text(), end='')


if __name__ == '__main__':
    check()
