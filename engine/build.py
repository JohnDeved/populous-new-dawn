"""Compiles the engine.

python engine/build.py        for use inside the emulated original (32-bit x86): builds what
                                changed, into engine/out/x86/
python engine/build.py wasm   for the browser, into engine/out/wasm/, see wasm.py

Every function keeps the name it has in names.json. A call to another file goes
to that function's address in the original, so tests/original/swap.py can swap in any
selection. Needs clang, ld and objcopy.
"""
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import records
import wasm

HERE = Path(__file__).parent
OUT = HERE / 'out/x86'
HEADER = OUT / 'original.pch'
BASE = 0x04000000  # where the new code sits in the emulated memory
FLAGS = ('-m32 -O1 -ffreestanding -fshort-wchar -fno-pic -fno-stack-protector -fno-strict-aliasing -fwrapv '
         '-fno-delete-null-pointer-checks '
         '-fno-asynchronous-unwind-tables -ftrivial-auto-var-init=zero').split()
C = ['-std=gnu11', '-w', '-Wno-error=int-conversion', '-Wno-error=incompatible-pointer-types',
     '-Wno-error=incompatible-function-pointer-types', '-Wno-error=return-type']
CPP = ['-std=c++20', '-fno-exceptions', '-fno-rtti', '-Wall', '-Wextra', '-Wmissing-prototypes', '-Werror', '-I', HERE]
SECTIONS = '''SECTIONS {
  . = %#x;
  .text : { *(.text .text.*) } .rodata : { *(.rodata .rodata.*) } .data : { *(.data .data.*) *(.bss .bss.* COMMON) }
  /DISCARD/ : { *(.note* .comment .eh_frame .llvm*) }
}
'''


def run(*command):
    return subprocess.run([str(c) for c in command], capture_output=True, text=True)


def sources():
    return sorted([*HERE.glob('converted/**/*.c'), *(p for p in HERE.glob('**/*.cpp') if 'out' not in p.parts)])


def compile_file(source):
    """Return an error text, or None."""
    target = OUT / source.relative_to(HERE).with_suffix('.o')
    needs = source, Path(__file__), *wasm.headers(source)
    if target.exists() and target.stat().st_mtime > max(p.stat().st_mtime for p in needs):
        return None
    target.parent.mkdir(parents=True, exist_ok=True)
    target.unlink(missing_ok=True)
    if source.suffix == '.c':  # one function per file, named like the file
        rename = target.with_suffix('.h')
        rename.write_text(f'#define {source.stem} new_{source.stem}\n')
        result = run('clang', *FLAGS, *C, '-include-pch', HEADER, '-include', rename, '-c', source, '-o', target)
    else:
        ir = target.with_suffix('.ll')
        result = run('clang++', *FLAGS, *CPP, '-S', '-emit-llvm', '-o', ir, source)
        if result.returncode == 0:
            ir.write_text(leave_calls_open(ir.read_text()))
            result = run('clang', *FLAGS, '-Wno-override-module', '-c', ir, '-o', target)
    return result.stderr if result.returncode else None


def leave_calls_open(ir):
    """Call our functions new_NAME. A call of NAME goes to the original's address, also from the same file."""
    lines = []
    for line in ir.split('\n'):
        name = line.startswith('define ') and re.search(r'@(\w+)\(', line)[1]
        if name and wasm.is_ours(name):
            line = line.replace('define weak ', 'define ', 1)
            head = re.match(r'define (.*\))[^)]*\{$', line)[1]
            lines.append(f'declare {head.replace("dso_local ", "")}')
            line = line.replace(f'@{name}(', f'@new_{name}(', 1)
        lines.append(line)
    return '\n'.join(lines)


def once(pairs):
    """An entry of names.json. JSON would quietly take the last of two values with one name."""
    if len(entry := dict(pairs)) < len(pairs):
        raise SystemExit(f'A name stands twice in an entry of names.json: {pairs}')
    return entry


def addresses():
    names = json.loads((HERE / 'names.json').read_text(), object_pairs_hook=once)
    return {item['name']: int(at, 16) for part in ('globals', 'functions') for at, item in names[part].items()
            if item.get('name')}


def symbols(paths, *options):
    """Rows of nm: [file:address, kind, name] or [file:, kind, name]."""
    return [line.split() for line in run('nm', '-A', *options, *paths).stdout.splitlines()]


def link(objects):
    """Link so that a name means the original's address, and new_NAME the new code."""
    known, script = addresses(), []
    own = {name for *_, kind, name in symbols(objects, '--defined-only') if kind == 'T'}
    if strange := sorted(n for n in own if n.startswith('new_') and n[4:] not in known):
        raise SystemExit(f'Not in names.json: {" ".join(strange)}')
    for name in sorted({row[-1] for row in symbols(objects, '--undefined-only')} - own):
        number = known.get(name) or ((m := re.search(r'(00[4-9a-f][0-9a-f]{5})$', name)) and int(m[1], 16))
        if number is None:
            users = [row[0].rstrip(':') for row in symbols(objects, '--undefined-only') if row[-1] == name]
            print(f'No address for {name}, left out: {" ".join(Path(u).stem for u in users)}')
            objects = [o for o in objects if str(o) not in users]
        else:
            script.append(f'{name} = {number:#x};\n')
    (OUT / 'link.ld').write_text(''.join(script) + SECTIONS % BASE)
    result = run('ld', '-m', 'elf_i386', '-T', OUT / 'link.ld', '-e', '0', '-o', OUT / 'engine.elf', *objects)
    if result.returncode:
        raise SystemExit(result.stderr[:3000])
    run('objcopy', '-O', 'binary', OUT / 'engine.elf', OUT / 'engine.bin')
    code = {name[4:]: int(at.rsplit(':', 1)[1], 16) for at, _, name in symbols([OUT / 'engine.elf'], '--defined-only')
            if name.startswith('new_')}
    (OUT / 'functions.json').write_text(json.dumps(
        {name: [known[name], code[name]] for name in sorted(code)}, indent=0))
    return code


def main():
    records.check()
    if sys.argv[1:] == ['wasm']:
        return wasm.build([s for s in sources() if s.stem != 'runtime'])
    OUT.mkdir(parents=True, exist_ok=True)
    header = HERE / 'converted/original.h'
    if not HEADER.exists() or HEADER.stat().st_mtime < max(p.stat().st_mtime for p in (header, Path(__file__))):
        result = run('clang', *FLAGS, *C, '-x', 'c-header', header, '-o', HEADER)
        if result.returncode:
            raise SystemExit(result.stderr[:3000])
    files = sources()
    with ThreadPoolExecutor() as pool:
        errors = {f: e for f, e in zip(files, pool.map(compile_file, files)) if e}
    for source, error in errors.items():
        first = next((l for l in error.splitlines() if 'error:' in l), error[:200])
        print(first.replace(f'{HERE.parent}/', ''))
    code = link([OUT / f.relative_to(HERE).with_suffix('.o') for f in files if f not in errors])
    print(f'{len(code)} functions built, {len(errors)} files with errors')
    sys.exit(bool(errors))


if __name__ == '__main__':
    main()
