"""Proves for all inputs and all memory that our function does what the original's machine code does.

python tests/original/prove.py GAME_FOLDER FUNCTION_OR_FOLDER... [--seconds 30] [--workers 2]
python tests/original/prove.py GAME_FOLDER --since COMMIT

FUNCTION_OR_FOLDER is a function of the game, or a folder such as objects: its functions in C++ and in converted/.
Nothing plays and nothing is sampled. Both machine codes run with symbols instead of numbers, on every way
through the function, and a solver looks for an input where they end with another answer or other memory.
Build first with engine/build.py. One line per function:

proven    there is no such input. calls.py, invented.py and mutate.py have nothing to add
          Some proofs name a condition. "If each record that it follows is one of the game" is the usual one: an
          object, a tribe and a cell is a row of its table, and there is one route that is found. Nothing is taken
          for granted of other pointers, such as one to a place
DIFFERS   the solver has found one, and nobody has explained it yet. engine/STYLE.md says what to do then
explained the same, but the table "Where the two may differ" in engine/README.md has the function and the reason
BROKEN    a mistake in this file, or in what it needs. An error, too
open      no answer, with the reason. Then calls.py, invented.py and mutate.py are the way: "loop",
          "address of a local given" to another function, "float", "time" and so on

--since proves the clean C++ that is new since a commit. That version is built too, beside this one. A file has nothing
new if its machine code is the same, and the addresses, types and helpers of other files that it uses are too, whatever
the text looks like. If the prover itself has changed all is proven again, and so is a function that is no longer in
the table. Ends with an error if one DIFFERS.

What the proof takes for granted: nothing writes into the tables of sines and cosines. A call of another function does
the same on both sides when it gets the same numbers and the same memory, so also the order of calls is proven, and it
changes nothing if the original's code of it, with all that it calls, writes nothing. Pointers that come in do not point
into the function's own locals. The original never divides by 0. A number of 8 or 16 bits that a call gives has nothing
useful above them; where that is needed the line says so. It is about the x86 code only, browser.py is there for
WebAssembly. Needs pyvex and z3-solver, see requirements.txt.
"""
import argparse
import hashlib
import json
import multiprocessing
import re
import signal
import struct
import subprocess
import sys
import tempfile
import time
from functools import cache
from pathlib import Path

import archinfo
import pyvex
from z3 import (UGE, ULE, ULT, And, ArraySort, BitVec, BitVecSort, BitVecVal, BoolVal, Concat, Const, Extract,
                FreshConst, Function, If, LShR, Not, Or, Select, SignExt, Solver, SRem, Store, UDiv, URem, Z3_OP_BADD,
                Z3_OP_BOR, Z3_OP_CONCAT, Z3_OP_SELECT, Z3_OP_STORE, ZeroExt, is_bv_value, is_false, is_true, sat,
                set_param, simplify, unsat)

from names import NAMES, RECORDS, address, offset, size
from swap import FAILED_ROUTES, PATH_WRAPS, ROUTE, ROUTE_COUNT, ROUTES, SEARCH_ROUTE

ENGINE = Path(__file__).parents[2] / 'engine'
BUILD = ENGINE / 'out/x86'
STATE = 0x0089D178  # game_state
NAMED = 0x580000, 0xD0D000  # where the program has its data
CODE = 0x04000000  # where our functions lie, see engine/build.py
X86 = archinfo.ArchX86()
REGISTER = {name: X86.registers[name][0] for name in 'eax ecx edx ebx esp ebp esi edi'.split()}
UPWARD = X86.registers['d'][0]
WORD, BYTE = BitVecSort(32), BitVecSort(8)
MEMORY = Const('memory', ArraySort(WORD, BYTE))
STACK = 0x7FF00000  # the stack pointer at the start. No pointer that comes in leads near it
LOW, HIGH = STACK - 0x100000, STACK + 0x1000
END, STOPS = 0xDEAD0000, 0xDEAD0004  # where a function returns to, and where a division by 0 leads
MOST_WAYS, MOST_ROUNDS = 400, 64
GIVES_UP = 'the solver gives up'
ROWS = 'each record that it follows is one of the game'
MORE = 8  # times as long to find out whether a difference can happen
SMALL = ((8, r'\b(byte|char|sbyte|bool|undefined1|u?int8_t|undefined)\b'), (16, r'\b(short|ushort|undefined2|u?int16_t)\b'))


class Open(Exception):
    """Something that this proof cannot do."""


class Split(Exception):
    """An address depends on a condition. Two ways are easier to solve than one with a choice in it."""


class Nowhere(Exception):
    """Ours follows a pointer that the original does not follow, and it may lead nowhere."""


class Table:
    """Where all records of a kind are: a pointer to one that is followed leads to a row of its table."""

    def __init__(self, name, row):
        kind = next(f[1] for f in RECORDS['game_state']['fields'] if f[2] == name)
        self.start, self.row = STATE + offset('game_state', name), size(row)
        self.count = size(kind) // self.row
        self.end = self.start + self.count * self.row


# Persons, buildings and so on are objects of the same size
OBJECTS, TRIBES, CELLS = Table('objects', 'object'), Table('tribes', 'tribe'), Table('cells', 'cell')
TABLES = {name: OBJECTS for name in RECORDS if size(name) == OBJECTS.row}
TABLES |= dict(tribe=TRIBES, cell=CELLS, found_route=Table('found_route', 'found_route'))  # there is one such route
FIELDS = {OBJECTS: 'object', TRIBES: 'tribe'}  # an object's own fields have other things there in another kind
NEVER_WRITTEN = [(address(name), address(name) + 0x2000) for name in ('sine_table', 'cosine_table')]


def table_of(kind):
    """The table that a type such as `T_person *` or `object *[8]` leads to."""
    m = re.match(r'(?:const )?(?:T_)?(\w+) \*(?!\*)', kind)
    return TABLES.get(m[1]) if m else None


POINTERS = [(int(at, 16), int(at, 16) + size(item['type']), table_of(item['type']))
            for at, item in NAMES['globals'].items() if '*' in (item.get('type') or '') and table_of(item['type'])]


class Program:
    """The machine code of both, and what is known of the functions."""

    def __init__(self, game):
        exe = (game / 'd3dpoptb.exe').read_bytes()
        header = struct.unpack_from('<I', exe, 60)[0]
        count, size = struct.unpack_from('<H', exe, header + 6)[0], struct.unpack_from('<H', exe, header + 20)[0]
        self.code = []  # (start, bytes) of all that nobody can change
        for i in range(count):
            _, at, length, place = struct.unpack_from('<IIII', exe, header + 24 + size + 40 * i + 8)
            flags = struct.unpack_from('<I', exe, header + 24 + size + 40 * i + 36)[0]
            if flags & 0x20:
                self.code.append((0x400000 + at, exe[place:place + length]))
        self.code.append((CODE, (BUILD / 'engine.bin').read_bytes()))
        self.functions = json.loads((BUILD / 'functions.json').read_text())
        names = json.loads((ENGINE / 'names.json').read_text())['functions']
        self.names = {int(at, 16): item.get('name') or f'FUN_{at}' for at, item in names.items()}
        self.types, self.quiet = {}, {}
        header = (ENGINE / 'converted/original.h').read_text()
        for result, name, given in re.findall(r'^([^\n;{}()]*?)\b(\w+)\(([^;{}]*?)\);', header, re.M):
            if '...' not in given:
                self.types[name] = result, [] if given.strip() in ('', 'void') else given.split(',')

    def writes_nothing(self, at):
        """Whether a function of the original, with all that it calls, writes only to its own stack. Not everything
        that writes nothing is found: a switch, a call by pointer or a pointer from another block counts as writing."""
        if at not in self.quiet:
            self.quiet[at] = False  # while it is looked at, so for one that calls itself
            self.quiet[at] = self._writes_nothing(at)
        return self.quiet[at]

    def _writes_nothing(self, at):
        stack = REGISTER['esp']
        todo, seen = [(at, frozenset([stack]))], set()
        while todo:
            state = at, registers = todo.pop()
            if state in seen:
                continue
            seen.add(state)
            block = pyvex.lift(self.read(at, 400), at, X86, max_inst=30, opt_level=1)
            if block.size == 0 or len(seen) > 2000:
                return False
            registers, own = set(registers), set()  # what holds an address of its own stack

            def is_own(e):
                if e.tag == 'Iex_RdTmp':
                    return e.tmp in own
                if e.tag == 'Iex_Get':
                    return e.offset in registers and e.ty == 'Ity_I32'
                return e.tag == 'Iex_Binop' and e.op in ('Iop_Add32', 'Iop_Sub32') and is_own(e.args[0]) and \
                    e.args[1].tag == 'Iex_Const'
            for s in block.statements:
                if s.tag == 'Ist_WrTmp' and is_own(s.data):
                    own.add(s.tmp)
                elif s.tag == 'Ist_Put':
                    (registers.add if is_own(s.data) else registers.discard)(s.offset & ~3)
                elif s.tag == 'Ist_Store' and not is_own(s.addr) or s.tag in ('Ist_StoreG', 'Ist_CAS', 'Ist_LLSC', 'Ist_Dirty'):
                    return False
                elif s.tag == 'Ist_Exit':
                    todo.append((s.dst.value, frozenset(registers)))
            if stack not in registers:
                return False
            if block.jumpkind == 'Ijk_Ret':
                continue
            if block.next.tag != 'Iex_Const' or block.jumpkind not in ('Ijk_Boring', 'Ijk_Call'):
                return False
            to = block.next.con.value
            if block.jumpkind == 'Ijk_Call' or to in self.names:
                if not self.writes_nothing(to):
                    return False
                if block.jumpkind == 'Ijk_Call':  # it keeps the registers that belong to its caller
                    kept = registers & {REGISTER[name] for name in ('esp', 'ebp', 'ebx', 'esi', 'edi')}
                    todo.append((block.addr + block.size, frozenset(kept)))
            else:
                todo.append((to, frozenset(registers)))
        return True

    def read(self, at, size):
        for start, content in self.code:
            if start <= at < start + len(content):
                return content[at - start:][:size]
        return b''


def width(kind):
    """Bits of a type in converted/original.h, 0 for void."""
    if '*' in kind:
        return 32
    return next((bits for bits, names in SMALL if re.search(names, kind)), 0 if 'void' in kind else 32)


def number(value, bits=32): return BitVecVal(value, bits)
def bit(condition): return If(condition, number(1, 1), number(0, 1))


def fit(x, bits):
    return x if x.size() == bits else Extract(bits - 1, 0, x) if x.size() > bits else ZeroExt(bits - x.size(), x)


def processor_flags(op, a, b, extra):
    """Carry, zero, sign, overflow and parity. pyvex keeps the last operation and its numbers instead."""
    if not is_bv_value(op):
        raise Open('flags of two ways')
    op = op.as_long()
    if op == 0:
        return [Extract(i, i, a) == 1 for i in (0, 6, 7, 11, 2)]
    if op > 27:
        raise Open('flags of a multiplication')
    kind, bits = (op - 1) // 3, (8, 16, 32)[(op - 1) % 3]
    a, b = fit(a, bits), fit(b, bits)

    def top(x): return Extract(bits - 1, bits - 1, x) == 1
    if kind == 0:  # add
        r = a + b
        carry, over = ULT(r, a), top((a ^ r) & (b ^ r))
    elif kind == 1:  # subtract, compare
        r = a - b
        carry, over = ULT(a, b), top((a ^ b) & (a ^ r))
    elif kind in (2, 3):  # with carry
        old = fit(extra, bits) & 1
        b = b ^ old
        r = a + b + old if kind == 2 else a - b - old
        carry = (If(old == 1, ULE(r, a), ULT(r, a)) if kind == 2 else If(old == 1, ULE(a, b), ULT(a, b)))
        over = top((a ^ r) & (b ^ r)) if kind == 2 else top((a ^ b) & (a ^ r))
    elif kind == 4:  # and, or, test
        r, carry, over = a, BoolVal(False), BoolVal(False)
    elif kind in (5, 6):  # one more, one less
        r, carry = a, Extract(0, 0, extra) == 1
        over = r == number(1 << (bits - 1), bits) if kind == 5 else r == number((1 << (bits - 1)) - 1, bits)
    elif kind == 7:  # shift left
        r, carry, over = a, top(b), top(b ^ a)
    else:  # shift right
        r, carry, over = a, Extract(0, 0, b) == 1, top(b ^ a)
    parity = Extract(0, 0, r)
    for i in range(1, 8):
        parity = parity ^ Extract(i, i, r)
    return [carry, r == 0, top(r), over, parity == 0]


def holds(which, *operation):
    carry, zero, sign, over, parity = processor_flags(*operation)
    which = which.as_long()
    answer = (over, carry, zero, Or(carry, zero), sign, parity, sign != over, Or(zero, sign != over))[which >> 1]
    return Not(answer) if which & 1 else answer


def binary(op, a, b):
    if m := re.fullmatch(r'Iop_(Add|Sub|Mul|And|Or|Xor|Shl|Shr|Sar|(?:Cas)?Cmp(?:EQ|NE))\d+', op):
        name = m[1].removeprefix('Cas')
        if name == 'Shl' and is_bv_value(simplify(b)) and simplify(b).as_long() < 32:
            return a * number(1 << simplify(b).as_long(), a.size())  # so that x * 5 and x * 4 + x become the same
        if name in ('Shl', 'Shr', 'Sar'):
            b = fit(b, a.size())
        return dict(Add=lambda: a + b, Sub=lambda: a - b, Mul=lambda: a * b, And=lambda: a & b, Or=lambda: a | b,
                    Xor=lambda: a ^ b, Shl=lambda: a << b, Shr=lambda: LShR(a, b), Sar=lambda: a >> b,
                    CmpEQ=lambda: bit(a == b), CmpNE=lambda: bit(a != b))[name]()
    if m := re.fullmatch(r'Iop_Cmp(LT|LE)\d+(S|U)', op):
        return bit(dict(LTS=lambda: a < b, LES=lambda: a <= b, LTU=lambda: ULT(a, b), LEU=lambda: ULE(a, b))[m[1] + m[2]]())
    if m := re.fullmatch(r'Iop_Mull(S|U)(\d+)', op):
        wide = SignExt if m[1] == 'S' else ZeroExt
        return wide(int(m[2]), a) * wide(int(m[2]), b)
    if m := re.fullmatch(r'Iop_DivMod(S|U)64to32', op):
        c = SignExt(32, b) if m[1] == 'S' else ZeroExt(32, b)
        quotient, rest = (a / c, SRem(a, c)) if m[1] == 'S' else (UDiv(a, c), URem(a, c))
        return Concat(Extract(31, 0, rest), Extract(31, 0, quotient))
    if re.fullmatch(r'Iop_\d+HLto\d+', op):
        return Concat(a, b)
    raise Open('float' if 'F' in op else op)


def product(a, b):
    """Hard for the solver. So it only knows that the same factors give the same product, and 0 gives 0."""
    if is_bv_value(a) or is_bv_value(b):
        return a * b
    a, b = sorted((a, b), key=lambda x: x.sexpr())
    known = Function(f'product {a.size()}', a.sort(), b.sort(), a.sort())(a, b)
    return If(Or(a == 0, b == 0), number(0, a.size()), known)


def unary(op, a):
    if m := re.fullmatch(r'Iop_(\d+)(U|S|HI|)to(\d+)', op):
        old, new = int(m[1]), int(m[3])
        if new > old:
            return SignExt(new - old, a) if m[2] == 'S' else ZeroExt(new - old, a)
        return Extract(old - 1, old - new, a) if m[2] == 'HI' else Extract(new - 1, 0, a)
    if op.startswith('Iop_Not'):
        return ~a
    raise Open('float' if 'F' in op else op)


def constants(a):
    """The fixed parts of an address that is a sum."""
    todo, found = [a], []
    while todo:
        x = todo.pop()
        if is_bv_value(x):
            found.append(x.as_long())
        elif x.decl().kind() in (Z3_OP_BADD, Z3_OP_BOR):
            todo += x.children()
    return found


def parts(at):
    """An address as (what is not fixed, the fixed rest)."""
    todo, found, fixed = [at], [], 0
    while todo:
        x = todo.pop()
        if is_bv_value(x):
            fixed += x.as_long()
        elif x.decl().kind() == Z3_OP_BADD:
            todo += x.children()
        else:
            found.append(x)
    return found, fixed & 0xFFFFFFFF


def flat(x):
    """The parts of parts that are put side by side."""
    return [b for part in x.children() for b in flat(part)] if x.decl().kind() == Z3_OP_CONCAT else [x]


@cache
def is_in_fixed_table(at):
    """Whether an address always lies in a table that nothing writes, whatever the index is."""
    for start, end in NEVER_WRITTEN:
        if start <= parts(at)[1] < end:
            solver = Solver()
            solver.set('timeout', 1000)
            if solver.check(Or(ULT(at, start), UGE(at, end))) == unsat:
                return True
    return False


def is_local(at):
    """Whether a place that is not fixed counts from the stack."""
    top = simplify(Extract(31, 8, at))
    return any(LOW <= c < HIGH for c in constants(at)) or is_bv_value(top) and LOW <= top.as_long() << 8 < HIGH


class Way:
    """One way through a function, as far as it has gone."""
    __slots__ = 'registers memory calls stack at conditions visits used known'.split()

    def __init__(self, at):
        # Whoever calls leaves the direction of `rep movs` upward
        self.registers, self.memory, self.at = {REGISTER['esp']: number(STACK), UPWARD: number(1)}, MEMORY, at
        self.calls = BitVec('no calls', 32)  # a number for all calls so far, with what they were given
        self.stack = {STACK + i: number(END >> 8 * i & 255, 8) for i in range(4)}
        self.conditions, self.visits = [], {}
        self.used = {}  # memory that it has read or written: the text of an address and a size -> the address
        self.known = {}  # the text of a condition that has split it -> whether it holds here

    def fork(self):
        new = Way.__new__(Way)
        new.registers, new.stack, new.conditions = dict(self.registers), dict(self.stack), list(self.conditions)
        new.memory, new.at, new.visits, new.calls = self.memory, self.at, dict(self.visits), self.calls
        new.used, new.known = dict(self.used), dict(self.known)
        return new

    def register(self, at, bits=32):
        if bits > 32:
            raise Open('float')
        base = at & ~3
        if base not in self.registers:  # what the caller left there. ecx and edx may be arguments
            self.registers[base] = BitVec(f'register {base}', 32)
        shift = 8 * (at - base)
        return Extract(shift + bits - 1, shift, self.registers[base]) if bits < 32 else self.registers[base]

    def set_register(self, at, value):
        base, bits = at & ~3, value.size()
        if bits > 32:
            raise Open('float')
        if bits < 32:
            shift = 8 * (at - base)
            mask = ((1 << bits) - 1) << shift
            value = self.register(base) & number(~mask & 0xFFFFFFFF) | ZeroExt(32 - bits, value) << shift
        self.registers[base] = simplify(value)


class Run:
    """All ways through one function."""
    has_loop = False  # of any function in this process, for the reason when the time is over

    def __init__(self, program, name, clean, separate=0):
        # clean: a small answer of a call has 0 above it. separate: see `rows`
        self.kinds = [table_of(kind) for kind in program.types[name][1]]
        self.is_vague = False  # a product was only known by its factors
        self.program, self.clean, self.separate = program, clean, separate
        self.has_records = False
        self.solver = Solver()
        self.solver.set('timeout', 2000)
        self.small_answers = set()

    def possible(self, conditions): return self.solver.check(*conditions) != unsat

    # Memory
    def load(self, way, at, bits):
        at, size = simplify(at), bits // 8
        way.used[at.sexpr(), size] = at
        if is_bv_value(at):
            start = at.as_long()
            if LOW <= start < HIGH:
                found = [way.stack.setdefault(start + i, BitVec(f'stack {start + i - STACK}', 8)) for i in range(size)]
            elif len(fixed := self.program.read(start, size)) == size:
                found = [number(b, 8) for b in fixed]
            else:
                found = [self.byte(way, number(start + i)) for i in range(size)]
        else:
            for start in constants(at):
                if self.program.read(start, 1):
                    return self.table(at, start, size)
            found = [self.local(way, at + i) if is_local(at) else self.byte(way, at + i) for i in range(size)]
        return found[0] if size == 1 else Concat(*reversed(found))

    def byte(self, way, at):
        memory = way.memory
        if self.separate:
            at = simplify(at)
            while memory.decl().kind() == Z3_OP_STORE and self.are_apart(at, memory.arg(1)):
                memory = memory.arg(0)
        return Select(memory, at)

    def choice(self, way, condition, a, b):
        def is_address(x): return bool(self.table_behind(x)) or is_bv_value(x) and NAMED[0] <= x.as_long() < NAMED[1]
        if (key := condition.sexpr()) in way.known:
            return a if way.known[key] else b
        if self.separate and a.size() == 32 and not (is_true(condition) or is_false(condition)) and \
                (is_address(a) or is_address(b)):
            raise Split(condition)
        return If(condition, a, b)

    def table_behind(self, x):
        """The table that four bytes lead to, if their type says so: an argument, a global, or a field."""
        bytes_ = flat(x)
        if x.size() != 32 or len(bytes_) != 4:
            return None
        if m := re.fullmatch(r'stack (\d+)', bytes_[-1].decl().name()):
            place = int(m[1])
            whole = [b.decl().name() for b in bytes_] == [f'stack {place + i}' for i in (3, 2, 1, 0)]
            is_argument = whole and place % 4 == 0 and 4 <= place <= 4 * len(self.kinds)
            return self.kinds[place // 4 - 1] if is_argument else None
        if any(b.decl().kind() != Z3_OP_SELECT for b in bytes_):
            return None
        at = simplify(bytes_[-1].arg(1))
        if any(not simplify(b.arg(1) - at - i).eq(number(0)) for i, b in zip((3, 2, 1, 0), bytes_)):
            return None
        loose, fixed = parts(at)
        for start, end, table in POINTERS:
            if start <= fixed < end:
                return table
        base = self.table_behind(loose[0]) if len(loose) == 1 else None
        return next((table_of(kind) for place, kind, *_ in RECORDS[FIELDS[base]]['fields'] if int(place, 16) == fixed),
                    None) if base in FIELDS else None

    def where(self, at):
        """(start, end) of all places that an address can mean, or None: a fixed one, or one in a row of a table."""
        loose, fixed = parts(at)
        if not loose:
            return fixed, fixed + 1
        table = self.table_behind(loose[0]) if len(loose) == 1 else None
        return (table.start, table.end) if table and fixed < table.row else None

    def are_apart(self, read, written):
        """Whether two addresses can never be the same, by what `rows` takes for granted."""
        if is_in_fixed_table(read):
            return True
        a, b = self.where(read), self.where(written)
        return bool(a and b) and (a[1] <= b[0] or b[1] <= a[0])

    def followed(self, way):
        """The pointers to objects, tribes and cells that this way reads or writes by."""
        return {x.sexpr(): (x, table) for at in way.used.values() for x in parts(at)[0] if (table := self.table_behind(x))}

    @staticmethod
    def rows(found, others, exact):
        """What is true of these pointers in the game: each leads to a row of its table. So two of them, or one of
        them and one of the others, lead to the same record or to two that do not touch. Without `exact` it is only
        said where the table is, which is easier to solve."""
        rules, others = [], list(others.values())
        for x, table in found.values():
            row = BitVec(f'row {x.sexpr()}', 32)
            rules.append(And(ULT(row, table.count), x == table.start + row * table.row) if exact else
                         And(UGE(x, table.start), ULE(x, table.end - table.row)))
            rules += [Or(x == y, And(UGE(x - y, table.row), UGE(y - x, table.row))) for y, other in others if other is table]
            others.append((x, table))
        return rules

    def rules(self, a, b):
        """The rules for the original's way and ours. What the original follows is a row, or it would have stopped.
        What only ours follows has to be shown: it may have forgotten to ask whether there is a record."""
        if not self.separate:
            return []
        theirs, ours = self.followed(a), self.followed(b)
        self.has_records |= bool(theirs or ours)
        rules = self.rows(theirs, {}, self.separate == 2)
        solver = Solver()
        solver.set('timeout', 10000)
        solver.add(*a.conditions, *b.conditions, *rules)
        for key, (x, table) in ours.items():
            if key in theirs:
                continue
            same = Or(*(x == y for y, other in theirs.values() if other is table))
            if solver.check(Not(same)) == unsat:  # mostly it is one of theirs, only reached in another way
                rules.append(same)
                continue
            more = And(*self.rows({key: (x, table)}, theirs, False))
            if (found := solver.check(Not(more))) != unsat:
                if found == sat and self.separate == 2:
                    raise Nowhere
                raise Open(GIVES_UP)
            rules.append(more)
        return rules

    @staticmethod
    def local(way, at):
        """A byte of the stack at a place that is not fixed. The machine code of `bt` does that too."""
        answer = FreshConst(BYTE, 'never set')
        for place, byte in way.stack.items():
            answer = If(at == place, byte, answer)
        return answer

    def table(self, at, start, size):
        """A row of a table between the functions, such as the places that a switch goes to."""
        answer = BitVec('behind the table', 8 * size)
        rows = self.program.read(start, 256 * (1 if size == 1 else size))
        for i in reversed(range(len(rows) // size)):
            answer = If(at == start + i * size, number(int.from_bytes(rows[i * size:][:size], 'little'), 8 * size), answer)
        return answer

    def store(self, way, at, value):
        at = simplify(at)
        way.used[at.sexpr(), value.size() // 8] = at
        if not is_bv_value(at) and is_local(at):
            raise Open('array of its own')
        known = is_bv_value(at) and LOW <= at.as_long() < HIGH
        if not known and value.size() == 32 and is_local(simplify(value)):
            raise Open('address of a local stored')
        for i in range(value.size() // 8):
            byte = simplify(Extract(8 * i + 7, 8 * i, value))
            if known:
                way.stack[at.as_long() + i] = byte
            else:
                way.memory = Store(way.memory, simplify(at + i), byte)

    # One block of code
    def value(self, way, temporary, e):
        def of(x): return self.value(way, temporary, x)
        kind = e.tag
        if kind == 'Iex_RdTmp':
            return temporary[e.tmp]
        if kind == 'Iex_Const':
            if 'F' in e.con.type:
                raise Open('float')
            return number(int(e.con.value), e.con.size)
        if kind in ('Iex_Get', 'Iex_Load') and not e.ty.startswith('Ity_I'):
            raise Open('float')
        if kind == 'Iex_Get':
            return way.register(e.offset, int(e.ty[5:]))
        if kind == 'Iex_Load':
            return self.load(way, of(e.addr), int(e.ty[5:]))
        if kind == 'Iex_Binop':
            a, b = map(of, e.args)
            if self.separate and re.fullmatch(r'Iop_Mul\d+', e.op):
                a, b = simplify(a), simplify(b)
                self.is_vague |= not (is_bv_value(a) or is_bv_value(b))
                return product(a, b)
            return binary(e.op, a, b)
        if kind == 'Iex_Unop':
            return unary(e.op, of(e.args[0]))
        if kind == 'Iex_ITE':
            return self.choice(way, simplify(of(e.cond) == 1), simplify(of(e.iftrue)), simplify(of(e.iffalse)))
        if kind == 'Iex_CCall':
            given = [simplify(of(x)) for x in e.args]
            if e.callee.name == 'x86g_calculate_condition':
                return ZeroExt(31, bit(holds(*given)))
            if e.callee.name == 'x86g_calculate_eflags_c':
                return ZeroExt(31, bit(processor_flags(*given)[0]))
            if e.callee.name == 'x86g_calculate_eflags_all':
                carry, zero, sign, over, parity = (ZeroExt(31, bit(x)) for x in processor_flags(*given))
                return carry | zero << 6 | sign << 7 | over << 11 | parity << 2
        raise Open('float' if 'fp' in str(e).lower() or 'F64' in str(e) else kind.removeprefix('Iex_'))

    def block(self, way, todo):
        """Run to the next jump. Ways that branch off go to `todo`. Return False when this way ends."""
        block = pyvex.lift(self.program.read(way.at, 400), way.at, X86, max_inst=30, opt_level=1)
        if block.size == 0:
            raise Open('unknown instruction')
        temporary = {}
        for s in block.statements:
            kind = s.tag
            if kind == 'Ist_WrTmp':
                temporary[s.tmp] = simplify(self.value(way, temporary, s.data))
            elif kind == 'Ist_Put':
                way.set_register(s.offset, self.value(way, temporary, s.data))
            elif kind == 'Ist_Store':
                self.store(way, self.value(way, temporary, s.addr), self.value(way, temporary, s.data))
            elif kind == 'Ist_Exit':
                condition = simplify(self.value(way, temporary, s.guard) == 1)
                if is_false(condition):
                    continue
                branch = way.fork()
                branch.conditions.append(condition)
                branch.at = STOPS if s.jumpkind.startswith('Ijk_Sig') else s.dst.value
                if is_true(condition) or self.possible(branch.conditions):
                    todo.append(branch)
                way.conditions.append(Not(condition))
                if is_true(condition) or not self.possible(way.conditions):
                    return False
            elif kind not in ('Ist_IMark', 'Ist_NoOp', 'Ist_AbiHint'):
                raise Open('float' if kind in ('Ist_PutI', 'Ist_Dirty') else kind.removeprefix('Ist_'))
        target = simplify(self.value(way, temporary, block.next))
        jump = block.jumpkind == 'Ijk_Boring'
        if not (jump or block.jumpkind in ('Ijk_Call', 'Ijk_Ret')):
            raise Open(block.jumpkind)
        if not is_bv_value(target):
            if not jump:
                raise Open('call by pointer')
            return self.switch(way, target, todo)
        if block.jumpkind == 'Ijk_Call' or jump and target.as_long() in self.program.names:  # a call at the end
            target = self.call(way, target.as_long())
        way.at = target.as_long()
        return True

    def switch(self, way, target, todo):
        for _ in range(256):
            if self.solver.check(*way.conditions) != sat:
                return False
            place = self.solver.model().eval(target, True)
            if not self.program.read(place.as_long(), 1):
                raise Open('jump by pointer')
            branch = way.fork()
            branch.conditions.append(target == place)
            branch.at = place.as_long()
            todo.append(branch)
            way.conditions.append(target != place)
        raise Open('too many ways')

    def call(self, way, at):
        name = self.program.names.get(at)
        if name not in self.program.types:
            raise Open(f'calls {name or hex(at)}')
        result, kinds = self.program.types[name]
        if 'thiscall' in result:
            raise Open(f'calls {name}')
        stack = way.register(REGISTER['esp']).as_long()
        back = simplify(self.load(way, number(stack), 32))
        given = []
        for i, kind in enumerate(kinds):
            argument = simplify(self.load(way, number(stack + 4 + 4 * i), 32))
            if is_local(argument):
                raise Open('address of a local given')
            if (bits := width(kind)) < 32:
                argument = simplify(ZeroExt(32 - bits, Extract(bits - 1, 0, argument)))
            given.append(argument)
        sorts, seen = [*[WORD] * len(given), MEMORY.sort(), WORD], (*given, way.memory, way.calls)
        answer = Function(f'answer of {name}', *sorts, WORD)(*seen)
        if 0 < width(result) < 32:
            self.small_answers.add(name)
            if self.clean:
                answer = ZeroExt(32 - width(result), Extract(width(result) - 1, 0, answer))
        way.calls = Function(f'after {name}', *sorts, WORD)(*seen)
        if not self.program.writes_nothing(at):
            way.memory = Function(f'memory after {name}', *sorts, MEMORY.sort())(*seen)
        way.registers[REGISTER['eax']] = answer
        for register in ('ecx', 'edx'):
            way.registers[REGISTER[register]] = FreshConst(WORD, 'left over')
        way.registers[REGISTER['esp']] = number(stack + 4)
        return back

    def ways(self, at):
        todo, done = [Way(at)], []
        while todo:
            way = todo.pop()
            while way.at not in (END, STOPS):
                way.visits[way.at] = way.visits.get(way.at, 0) + 1
                Run.has_loop |= way.visits[way.at] > 1
                if way.visits[way.at] > MOST_ROUNDS:
                    raise Open('loop')
                before, left = way.fork(), len(todo)
                try:
                    if not self.block(way, todo):
                        break
                except Split as split:
                    del todo[left:]
                    condition, = split.args
                    for holds_here in (True, False):
                        branch = before.fork()
                        branch.known[condition.sexpr()] = holds_here
                        branch.conditions.append(condition if holds_here else Not(condition))
                        if self.possible(branch.conditions):
                            todo.append(branch)
                    break
            else:
                done.append(way)
            if len(done) + len(todo) > MOST_WAYS:
                raise Open('too many ways')
        if not done:
            raise Open('no end')
        return done


def is_filler(place):
    """Bytes that the original copies from scratch memory and never reads. swap.py leaves them out too."""
    blocks = ((ROUTES, ROUTE_COUNT, ROUTE, (7, 11)), (SEARCH_ROUTE, 1, ROUTE, (7, 11)), (PATH_WRAPS, 8, 10, (8, 9)),
              (FAILED_ROUTES, 8, 10, (4, 5, 8, 9)))
    return Or([place == STATE + start + row * size + i
               for start, rows, size, unused in blocks for row in range(rows) for i in unused])


def written(memory):
    """(the memory before, the places that were written)."""
    places = {}
    while memory.decl().kind() == Z3_OP_STORE:
        places[memory.arg(1).sexpr()] = memory.arg(1)
        memory = memory.arg(0)
    return memory, places


def places_to_ask(a, b):
    """Two memories that began the same can only differ where one was written. That is often easier to solve."""
    (before_a, some), (before_b, more) = written(a), written(b)
    return [*{**some, **more}.values()] if before_a.eq(before_b) else []


def differs_at(solver, conditions, a, b, at):
    """An address where two memories differ, 'same' if they never do at this place, or 'no answer'."""
    found = solver.check(*conditions, Select(a, at) != Select(b, at))
    if found == sat:
        found = solver.check(*conditions, Select(a, at) != Select(b, at), Not(is_filler(at)))
    return solver.model().eval(at, True).as_long() if found == sat else 'same' if found == unsat else 'no answer'


def compare(program, name, clean, separate=0):
    """Return (None or what differs, the run, a note)."""
    old, new = program.functions[name]
    run = Run(program, name, clean, separate)
    first, second = run.ways(old), run.ways(new)
    bits, solver, place = width(program.types[name][0]), Solver(), BitVec('any place', 32)
    is_left = False  # a pair of ways that the rules allow. Without one nothing would be compared
    for a in first:
        for b in second:
            if a.at == STOPS or not run.possible([*a.conditions, *b.conditions]):
                continue  # where the original itself stops, there is nothing to compare
            try:
                both = [*a.conditions, *b.conditions, *run.rules(a, b)]
            except Nowhere:
                return 'ours follows a pointer that may lead nowhere', run, ''
            if separate and not is_left:
                solver.set('timeout', 10000)
                is_left = solver.check(*both) == sat
            if b.at == STOPS:
                found = solver.check(*both)
                if found == sat:
                    return 'ours divides by 0', run, ''
                if found != unsat:
                    raise Open(GIVES_UP)
                continue
            pairs = [(a.calls, b.calls, 'the calls, or what they are given')]
            if bits:
                pairs.append((*(simplify(Extract(bits - 1, 0, way.register(REGISTER['eax']))) for way in (a, b)), 'the answer'))
            solver.set('timeout', 10000)
            for x, y, what in pairs:
                if not x.eq(y) and (found := solver.check(*both, x != y)) != unsat:
                    if found == sat:
                        return what, run, ''
                    raise Open(GIVES_UP)
            if a.memory.eq(b.memory):
                continue
            some = places_to_ask(a.memory, b.memory)
            for places, patience in (([place], 5), (some, 5), ([place], 20))[:3 if separate else 2]:
                solver.set('timeout', 1000 * patience)  # the last question is the first one again
                found = [differs_at(solver, both, a.memory, b.memory, at) for at in places]
                if (where := next((f for f in found if isinstance(f, int)), None)) is not None:
                    return f'memory, for example at {where:08x}', run, ''
                if found and 'no answer' not in found:
                    break
            else:
                raise Open(GIVES_UP)
    if separate and not is_left:
        raise Open(GIVES_UP)
    return None, run, f'{len(first)} and {len(second)} ways'


def prove(program, name, tell):
    """Return (True or False, a note). `tell` hears of a difference as soon as there is one."""
    if name not in program.types:
        raise Open('not in original.h')
    def by_rows():
        """(True with a note, or False with a difference that counts)."""
        reason = None
        for separate in (1, 2):
            try:
                found, run, note = compare(program, name, True, separate)
            except Open as this:
                reason = this
                continue
            if not found:
                needs = [ROWS] * run.has_records + [f'{" and ".join(sorted(run.small_answers))} answers with 0 above it']
                needs = needs[:len(needs) - (not run.small_answers)]
                return True, 'if ' + ', and '.join(needs) if needs else note
            if separate == 2:
                return False, None if run.is_vague else f'{found}, also if {ROWS}'
        raise reason

    try:
        problem, run, note = compare(program, name, False)
    except Open as reason:
        if str(reason) != GIVES_UP:
            raise
        proof, note = by_rows()
        if note is None:
            raise
        return proof, note
    if not problem:
        return True, note
    tell(problem)
    try:  # from here on a difference is found, and only a proof takes it back
        if run.small_answers and not compare(program, name, True)[0]:
            return True, f'if the answer of {" and ".join(sorted(run.small_answers))} has 0 above it'
    except Open:
        pass
    try:
        proof, note = by_rows()
        if proof:
            return True, note
        problem = note or problem
    except Open as reason:
        problem = f'{problem}. Whether the game can have that: {reason}'
    return False, problem


def child(program, name, seconds, answers):
    is_late = False

    def late(*_):
        nonlocal is_late
        is_late = True
        raise Open('loop' if Run.has_loop else 'time')
    def tell(problem):
        answers.put((name, 'so far', problem))
        signal.alarm(MORE * seconds)
    signal.signal(signal.SIGALRM, late)
    signal.alarm(seconds)
    set_param('timeout', 10000)
    try:
        proof, note = prove(program, name, tell)
        answers.put((name, 'proven' if proof else 'DIFFERS', note))
    except Open as reason:
        answers.put((name, 'open', str(reason)))
    except Exception as error:  # a solver that is stopped in the middle, or a mistake in this file
        answers.put((name, 'open' if is_late else 'BROKEN', f'{type(error).__name__} {error}'[:80]))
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
            if time.time() - start > (MORE + 1 if name in problems else 1) * seconds + 5:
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
    provers = [str((here / name).relative_to(root)) for name in ('prove.py', 'swap.py', 'names.py')]
    with tempfile.TemporaryDirectory() as folder:
        packed = subprocess.run(['git', 'archive', commit, 'engine', *provers], cwd=root, capture_output=True)
        if packed.returncode:
            raise SystemExit(packed.stderr.decode())
        subprocess.run(['tar', '-x', '-C', folder], input=packed.stdout, check=True)
        before = Path(folder) / 'engine'
        built = subprocess.run([sys.executable, before / 'build.py'], cwd=folder, capture_output=True, text=True)
        if built.returncode:
            raise SystemExit(built.stdout + built.stderr)
        known = set(machine_code(before).values())
        found = explained(before) - explained(ENGINE)
        if any((Path(folder) / name).read_bytes() != (root / name).read_bytes() for name in provers):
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
    parser.add_argument('--seconds', type=int, default=30, help='for each function')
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
