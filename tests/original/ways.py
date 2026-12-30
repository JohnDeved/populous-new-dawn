"""The ways through a function, with symbols instead of numbers. The first part of prove.py."""
import json
import re
import struct
from bisect import bisect
from functools import cache
from itertools import combinations, takewhile
from math import prod
from pathlib import Path

import archinfo
import pyvex
from z3 import (UGE, ULE, ULT, And, ArraySort, BitVec, BitVecSort, BitVecVal, BoolSort, BoolVal, Concat, Const, Extract,
                FreshConst, Function, If, LShR, Not, Or, Select, SignExt, Solver, SRem, Store, UDiv, URem, Z3_OP_BADD,
                Z3_OP_BMUL, Z3_OP_BOR, Z3_OP_CONCAT, Z3_OP_EXTRACT, Z3_OP_SELECT, Z3_OP_STORE, ZeroExt, is_bv_value, is_false, is_true, sat,
                simplify, substitute, unknown, unsat)


import effects
from names import NAMES, RECORDS, address, offset, size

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
STACK = 0x7FF0000C  # the stack pointer at the start, as a compiler expects it. No pointer that comes in leads near it
LOW, HIGH = STACK - 0x100000, STACK + 0x1000
END, STOPS = 0xDEAD0000, 0xDEAD0004  # where a function returns to, and where one goes on that Windows stops
MOST_WAYS, MOST_ROUNDS, MOST_SETS = 400, 1100, 3
STEPS = 4_000_000  # of the solver in a second, more or less
GIVES_UP = 'the solver gives up'
ROWS = 'each record that it follows is one of the game'
MORE = 8  # times as long to find out whether a difference can happen
SMALL = ((8, r'\b(byte|char|sbyte|bool|undefined1|u?int8_t|undefined)\b'), (16, r'\b(short|ushort|undefined2|u?int16_t)\b'))


class Open(Exception):
    """Something that this proof cannot do."""


class Late(Exception):
    """The time is over."""


class Split(Exception):
    """An address depends on a condition. Two ways are easier to solve than one with a choice in it."""


class Stops(Exception):
    """Windows stops the program here, because it reads or writes at 0 or a little above it."""


class Nowhere(Exception):
    """Ours follows a pointer that the original does not follow, and it may lead nowhere."""


class Table:
    """Where all records of a kind are: a pointer to one that is followed leads to a row of its table."""

    def __init__(self, name, row):
        kinds = {f[2]: f[1] for f in RECORDS['game_state']['fields']}
        kind = kinds.get(name) or next(x['type'] for x in NAMES['globals'].values() if x.get('name') == name)
        self.start, self.row = STATE + offset('game_state', name) if name in kinds else address(name), size(row)
        self.count = size(kind) // self.row
        self.end = self.start + self.count * self.row


# Persons, buildings and so on are objects of the same size
OBJECTS, TRIBES, CELLS = Table('objects', 'object'), Table('tribes', 'tribe'), Table('cells', 'cell')
TABLES = {name: OBJECTS for name in RECORDS if size(name) == OBJECTS.row}
ARGS = Table('creation_args', 'creation_args')  # a stack
# There is one route that is found
TABLES |= dict(creation_args=ARGS, tribe=TRIBES, cell=CELLS, found_route=Table('found_route', 'found_route'))
FIELDS = {OBJECTS: 'object', TRIBES: 'tribe'}  # an object's own fields have other things there in another kind
OBJECT_BY_ID = address('object_by_id'), address('object_by_id') + size(next(
    item['type'] for item in NAMES['globals'].values() if item.get('name') == 'object_by_id'))
POINT_TYPES = dict(MapPoint=4, Position=6, RoutePoint=4)  # bytes. A pointer to one never leads to several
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
        self.use((BUILD / 'engine.bin').read_bytes(), json.loads((BUILD / 'functions.json').read_text()))
        names = json.loads((ENGINE / 'names.json').read_text())['functions']
        self.names = {int(at, 16): item.get('name') or f'FUN_{at}' for at, item in names.items()}
        self.types = {}
        header = (ENGINE / 'converted/original.h').read_text()
        for result, name, given in re.findall(r'^([^\n;{}()]*?)\b(\w+)\(([^;{}]*?)\);', header, re.M):
            if '...' not in given:
                self.types[name] = result, [] if given.strip() in ('', 'void') else given.split(',')
        self.effects = effects.Reader(self.read, self.names, self.is_void).effects
        self.points = {}  # (function, number of the argument) -> what it does with the one point behind it
        for header in ENGINE.glob('*/*.h'):
            for name, given in re.findall(r'\b(\w+)\(([^(){};]*)\);', header.read_text()):
                for i, kind in enumerate(given.split(',')):
                    if m := re.fullmatch(r'\s*(const )?(\w+) \*\w*', kind):
                        if m[2] in POINT_TYPES and header.parent.name != 'converted':
                            self.points[name, i] = effects.point(POINT_TYPES[m[2]], bool(m[1]))

    def use(self, code, functions):
        """Take this as our machine code."""
        self.code = [(start, content) for start, content in self.code if start != CODE] + [(CODE, code)]
        self.functions, self.starts = functions, sorted(ours for _, ours in functions.values())

    def is_one_function(self, a, b):
        """Whether two places of our code lie between the same starts of functions. Of the original it is not known."""
        return a < CODE or bisect(self.starts, a) == bisect(self.starts, b)

    def is_void(self, at):
        return width(self.types.get(self.names.get(at), ('int',))[0]) == 0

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


def take(solver, seconds):
    """How long it may think about each question. It counts steps, so that a busy machine gives the same answers."""
    solver.set('rlimit', int(seconds * STEPS))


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
    if m := re.fullmatch(r'Iop_(Add|Sub|Mul|And|Or|Xor|Shl|Shr|Sar|(?:Cas)?Cmp(?:EQ|NE))V?\d+', op):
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
    if re.fullmatch(r'Iop_\d+HLtoV?\d+', op):
        return Concat(a, b)
    raise Open('float' if 'F' in op else op)


def product(a, b):
    """Hard for the solver. So it only knows that the same factors give the same product, and 0 gives 0."""
    if is_bv_value(a) or is_bv_value(b):
        return a * b
    if all(is_small(x) for x in (a, b)):  # not that hard
        return a * b
    a, b = sorted((a, b), key=lambda x: x.sexpr())
    known = Function(f'product {a.size()}', a.sort(), b.sort(), a.sort())(a, b)
    return If(Or(a == 0, b == 0), number(0, a.size()), known)


def unary(op, a):
    if m := re.fullmatch(r'Iop_V?(\d+)(U|S|HI|)toV?(\d+)', op):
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


def most(x):
    """A number that something is never above."""
    kind = x.decl().kind()
    if is_bv_value(x):
        return x.as_long()
    if kind == Z3_OP_BADD:
        return min(sum(map(most, x.children())), (1 << x.size()) - 1)
    if kind == Z3_OP_BMUL:
        return min(prod(map(most, x.children())), (1 << x.size()) - 1)
    if kind == Z3_OP_CONCAT:
        first, *rest = flat(x)
        if is_bv_value(first):
            below = sum(part.size() for part in rest)
            return (first.as_long() + 1 << below) - 1
    return (1 << x.size()) - 1


def flat(x):
    """The parts of parts that are put side by side."""
    return [b for part in x.children() for b in flat(part)] if x.decl().kind() == Z3_OP_CONCAT else [x]


def joined(found):
    """Some bytes as one number, the lowest first. If they are the bytes of one number, it is that again."""
    last = simplify(found[-1])
    if last.decl().kind() == Z3_OP_EXTRACT and (whole := last.arg(0)).size() == 8 * len(found) and all(
            simplify(Extract(8 * i + 7, 8 * i, whole)).eq(simplify(x)) for i, x in enumerate(found)):
        return whole
    return found[0] if len(found) == 1 else Concat(*reversed(found))


def is_small(x):
    """Whether something is a number of 8 bits, with 0 or its sign above it."""
    bits = flat(x)
    above, rest = bits[0], x.size() - bits[0].size()
    if is_bv_value(above):
        return above.as_long() == 0 and rest <= 8
    return x.size() <= 8 or above.size() == 1 and all(b.eq(above) for b in bits[:x.size() - 8])


def is_in_object_by_id(at): return OBJECT_BY_ID[0] <= parts(at)[1] < OBJECT_BY_ID[1]


@cache
def is_in_fixed_table(at):
    """Whether an address always lies in a table that nothing writes, whatever the index is."""
    for start, end in NEVER_WRITTEN:
        if start <= parts(at)[1] < end:
            solver = Solver()
            take(solver, 1)
            if solver.check(Or(ULT(at, start), UGE(at, end))) == unsat:
                return True
    return False


def is_local(at):
    """Whether a place that is not fixed counts from the stack."""
    top = simplify(Extract(31, 8, at))
    return any(LOW <= c < HIGH for c in constants(at)) or is_bv_value(top) and LOW <= top.as_long() << 8 < HIGH


class Call:
    """One call: what it was given, the memory before it, and the names of all that came out of it."""
    __slots__ = 'name given memory answers'.split()

    def __init__(self, name, given, memory, answers):
        self.name, self.given, self.memory, self.answers = name, given, memory, answers


class Way:
    """One way through a function, as far as it has gone."""
    __slots__ = 'registers memory calls log stack at conditions visits used known example'.split()

    def __init__(self, at):
        # Whoever calls leaves the direction of `rep movs` upward
        self.registers, self.memory, self.at = {REGISTER['esp']: number(STACK), UPWARD: number(1)}, MEMORY, at
        self.calls, self.log = BitVec('no calls', 32), []  # a name for all calls so far, and the calls
        self.stack = {STACK + i: number(END >> 8 * i & 255, 8) for i in range(4)}
        self.conditions, self.visits = [], {}
        self.used = {}  # memory that it has read or written: the text of an address and a size -> the address
        self.known = {}  # the text of a condition that has split it -> whether it holds here
        self.example = None  # numbers that lead this way, if some are known

    def fork(self):
        new = Way.__new__(Way)
        new.registers, new.stack, new.conditions = dict(self.registers), dict(self.stack), list(self.conditions)
        new.memory, new.at, new.visits, new.calls = self.memory, self.at, dict(self.visits), self.calls
        new.used, new.known, new.log, new.example = dict(self.used), dict(self.known), list(self.log), self.example
        return new

    def register(self, at, bits=32):
        if bits > 32:  # a wide register, that our compiler copies records with
            return simplify(Concat(*(self.register(at + i) for i in reversed(range(0, bits // 8, 4)))))
        base = at & ~3
        if base not in self.registers:  # what the caller left there. ecx and edx may be arguments
            self.registers[base] = BitVec(f'register {base}', 32)
        shift = 8 * (at - base)
        return Extract(shift + bits - 1, shift, self.registers[base]) if bits < 32 else self.registers[base]

    def set_register(self, at, value):
        base, bits = at & ~3, value.size()
        if bits > 32:
            for i in range(0, bits // 8, 4):
                self.set_register(at + i, Extract(8 * i + 31, 8 * i, value))
            return
        if bits < 32:
            shift = 8 * (at - base)
            mask = ((1 << bits) - 1) << shift
            value = self.register(base) & number(~mask & 0xFFFFFFFF) | ZeroExt(32 - bits, value) << shift
        self.registers[base] = simplify(value)


class Run:
    """Follows the ways through one function, the original's and ours."""

    def __init__(self, program, name, clean, separate=0, unset_is_0=True):
        # clean: a small answer of a call has 0 above it. separate: see `rows`
        self.kinds = [table_of(kind) for kind in program.types[name][1]]
        self.is_vague = False  # a product was only known by its factors
        self.program, self.clean, self.separate = program, clean, separate
        self.has_records = self.is_ours = self.uses_unset = False
        self.unset_is_0 = unset_is_0  # what the original reads there before it has set it
        self.solver = Solver()
        take(self.solver, 0.5)
        self.entered = set()  # functions whose code is followed where they are called
        self.questions = None  # how many may be asked about ways that are possible
        self.small_answers = set()
        self.made, self.count = {}, 0  # what calls have answered, by what they were given; and names given out
        self.same = {}  # whether two addresses are always the same
        self.pointers = {}  # the name of a number that stands for any record -> its table

    def fresh(self, what, bits=32):
        """A new name. The higher its number, the later."""
        self.count += 1
        return Const(f'{what} #{self.count}', MEMORY.sort() if bits is None else BitVecSort(bits))

    def turns(self, way, condition):
        """Let a way go on only with a condition. Return whether that is possible."""
        way.conditions.append(condition)
        if self.questions is not None:
            if self.questions <= 0:
                raise Open('loop')
            self.questions -= 1
        if way.example is not None and is_true(way.example.eval(condition, True)):
            return True
        found = self.solver.check(*way.conditions)
        if found == unknown and self.questions is not None:
            self.questions -= 9  # this one has taken long
        way.example = self.solver.model() if found == sat else None
        return found != unsat

    # Memory
    @staticmethod
    def stops_at(at):
        loose, fixed = parts(at)
        if fixed < 0x10000 and fixed + sum(map(most, loose)) < 0x10000:
            raise Stops

    def load(self, way, at, bits):
        at, size = simplify(at), bits // 8
        self.stops_at(at)
        way.used[at.sexpr(), size] = at
        at = self.without_sign(at)
        if is_bv_value(at):
            start = at.as_long()
            if LOW <= start < HIGH:
                found = [self.own_byte(way, start + i) for i in range(size)]
            elif len(fixed := self.program.read(start, size)) == size:
                found = [number(b, 8) for b in fixed]
            else:
                found = [self.byte(way, number(start + i)) for i in range(size)]
        else:
            for start in constants(at):
                if self.program.read(start, 1):
                    return self.table(at, start, size)
            found = [self.local(way, at + i) if is_local(at) else self.byte(way, at + i) for i in range(size)]
        return joined(found)

    def own_byte(self, way, at):
        if at not in way.stack:
            way.stack[at] = BitVec(f'stack {at - STACK}', 8)
            if at < STACK and not self.is_ours:  # the original has never set it
                self.uses_unset = True
                if self.unset_is_0:
                    way.stack[at] = number(0, 8)
        return way.stack[at]

    def passed(self, way, at):
        """A byte of a local whose address is given to a function. If the original has never set it, that function does
        not read it either. Ours has 0 there."""
        never_set = BitVec(f'stack {at - STACK}', 8)
        if not self.is_ours and at < STACK and way.stack.get(at, never_set).eq(never_set):
            return number(0, 8)
        return self.own_byte(way, at)

    def byte(self, way, at): return self.byte_in(way.memory, at)

    def byte_in(self, memory, at):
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

    def without_sign(self, at):
        """Where the original looks a number up in object_by_id it is one of an object. So it has no sign, and is the
        same number read as one without: ours mostly does that."""
        if not self.separate or self.is_ours or is_bv_value(at) or not is_in_object_by_id(at):
            return at
        todo, found = list(at.children()), []
        while todo:
            x = todo.pop()
            if x.decl().kind() in (Z3_OP_BADD, Z3_OP_BMUL):
                todo += x.children()
            elif x.decl().kind() == Z3_OP_CONCAT:  # the sign stands in front of the number, many times
                bits = flat(x)
                signs = sum(1 for _ in takewhile(lambda b: b.size() == 1 and b.eq(bits[0]), bits))
                if signs > 1 and signs < len(bits):
                    rest = bits[signs:]
                    if simplify(Extract(rest[0].size() - 1, rest[0].size() - 1, rest[0])).eq(bits[0]):
                        found.append((x, Concat(number(0, signs), *rest)))
        return simplify(substitute(at, *found)) if found else at

    def table_behind(self, x):
        """The table that four bytes lead to, if their type says so: an argument, a global, or a field."""
        if x.num_args() == 0 and x.decl().name() in self.pointers:
            return self.pointers[x.decl().name()]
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

    def row_of(self, at):
        """(the pointer to the row, the place in the row, the table) if an address is a pointer with a fixed number."""
        loose, fixed = parts(at)
        if len(loose) != 1 or not (table := self.table_behind(loose[0])):
            return None
        if table is ARGS and (1 << 32) - table.row <= fixed:  # what lies on top of a stack is before its end
            return simplify(loose[0] - table.row), fixed + table.row - (1 << 32), table
        return (loose[0], fixed, table) if fixed < table.row else None

    def where(self, at):
        """(start, end, table) of all places that an address can mean, or None: one in a row of a table, or a fixed one
        with small numbers added."""
        if row := self.row_of(at):
            return row[2].start, row[2].end, row[2]
        loose, fixed = parts(at)
        last = fixed + sum(map(most, loose))
        return (fixed, last + 1, None) if last < 1 << 32 else None

    def are_apart(self, read, written):
        """Whether two addresses can never be the same, by what `rows` takes for granted."""
        step = simplify(read - written)
        if is_bv_value(step):
            return step.as_long() != 0
        if is_in_fixed_table(read):
            return True
        a, b = self.where(read), self.where(written)
        if not (a and b):
            return False
        # In two rows of one table: they only meet at the same place of a row
        return a[1] <= b[0] or b[1] <= a[0] or a[2] and a[2] is b[2] and self.row_of(read)[1] != self.row_of(written)[1]

    def followed(self, way):
        """The pointers to objects, tribes and cells that this way reads or writes by."""
        found = {x.sexpr(): (x, table) for at in way.used.values() for x in parts(at)[0]
                 if (table := self.table_behind(x)) and table is not ARGS}
        rows = [row for at in way.used.values() if (row := self.row_of(at)) and row[2] is ARGS]
        return found | {x.sexpr(): (x, table) for x, _, table in rows}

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

    def rules(self, a):
        """What is true of the pointers that the original's way follows: each is a row, or it would have stopped. And
        a number that it looks up in object_by_id is one of an object, or it would have got anything."""
        if not self.separate:
            return []
        theirs, (start, end) = self.followed(a), OBJECT_BY_ID
        numbers = [at for at in a.used.values() if not is_bv_value(at) and is_in_object_by_id(at)]
        self.has_records |= bool(theirs or numbers)
        return self.rows(theirs, {}, self.separate == 2) + [And(UGE(at, start), ULT(at, end)) for at in numbers]

    def rules_of_ours(self, a, b, facts):
        """The same for pointers that only our way follows. It has to be shown, because ours may have forgotten to ask
        whether there is a record."""
        theirs, rules = self.followed(a) if self.separate else {}, []
        ours = {key: x for key, x in self.followed(b).items() if key not in theirs} if self.separate else {}
        if not ours:
            return []
        self.has_records = True
        solver = Solver()
        take(solver, 10 if self.separate == 2 else 1)
        solver.add(*facts)
        for key, (x, table) in ours.items():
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
        self.stops_at(at)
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
            if e.con.type == 'Ity_V128':  # a bit stands for each byte
                return number(sum(255 << 8 * i for i in range(16) if e.con.value >> i & 1), 128)
            return number(int(e.con.value), e.con.size)
        if kind in ('Iex_Get', 'Iex_Load') and not e.ty.startswith(('Ity_I', 'Ity_V')):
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
            if e.callee.name == 'x86g_calculate_eflags_c':  # `inc` keeps it, and mostly nobody asks for it any more
                if not is_bv_value(given[0]) or given[0].as_long() > 27:
                    return self.fresh('carry')
                return ZeroExt(31, bit(processor_flags(*given)[0]))
            if e.callee.name == 'x86g_calculate_eflags_all':
                carry, zero, sign, over, parity = (ZeroExt(31, bit(x)) for x in processor_flags(*given))
                return carry | zero << 6 | sign << 7 | over << 11 | parity << 2
        raise Open('float' if 'fp' in str(e).lower() or 'F64' in str(e) else kind.removeprefix('Iex_'))

    def block(self, way, todo, heads):
        """Run to the next jump, or to where a loop begins. Ways that branch off go to `todo`. Return False when this
        way ends."""
        block = self.lifted(way.at, heads)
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
                branch.at = STOPS if s.jumpkind.startswith('Ijk_Sig') else s.dst.value
                if is_true(condition) or self.turns(branch, condition):
                    if branch.at in self.program.names:  # a call at the end, and only sometimes
                        branch.at = self.call(branch, branch.at).as_long()
                    todo.append(branch)
                if is_true(condition) or not self.turns(way, Not(condition)):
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
            branch.example = None
            branch.at = place.as_long()
            todo.append(branch)
            way.conditions.append(target != place)
            way.example = None
        raise Open('too many ways')

    def call(self, way, at):
        name = self.program.names.get(at)
        if name is None and at >= CODE or name in self.entered:  # a helper of ours, for example. Go into it
            return number(at)
        if name not in self.program.types:
            raise Open(f'calls {name or hex(at)}')
        result, kinds = self.program.types[name]
        if 'thiscall' in result:
            raise Open(f'calls {name}')
        stack = way.register(REGISTER['esp']).as_long()
        back = simplify(self.load(way, number(stack), 32))
        its, given, own, types = self.program.effects(at), [], {}, {}  # which locals are given, and what types say
        for i, kind in enumerate(kinds):
            argument, use = simplify(self.load(way, number(stack + 4 + 4 * i), 32)), its.uses.get(i)
            start = argument
            if is_local(argument):
                if is_unclear := its is effects.UNKNOWN or use and not use.is_known:
                    use = types[i] = self.program.points.get((name, i))
                if not is_bv_value(argument) or is_unclear and not use:
                    raise Open('address of a local given')
                own[i] = argument.as_long()
                argument = number(1 + list(own.values()).index(own[i]))  # where it lies is of no interest
            if use and use.is_known and use.reads and not use.writes and not use.is_late:
                # It only reads there, and before it writes anything. So the bytes count and not the address, which can be that of a copy
                argument = simplify(If(argument == 0, number(0), number(1))) if use.is_tested else number(0)
            elif (bits := min(width(kind), its.bits(i))) < 32:  # it does not look at what is above
                argument = simplify(ZeroExt(32 - bits, Extract(bits - 1, 0, argument))) if bits else number(0)
            given.append(argument)
            if use and use.is_known and (i in own or not use.writes):
                given += [self.passed(way, own[i] + at) if i in own else self.byte(way, simplify(start + at))
                          for at in sorted(use.reads)]
        uses = {i: use for i in own if (use := types.get(i) or its.uses.get(i))}
        ranges = [(own[i] + min(u.reads | u.writes), own[i] + max(u.reads | u.writes), bool(u.writes))
                  for i, u in uses.items() if u.reads | u.writes]
        if any(a[0] <= b[1] and b[0] <= a[1] and (a[2] or b[2]) for a, b in combinations(ranges, 2)):
            raise Open('locals that overlap given')
        writes = [(i, at, at in use.always) for i, use in sorted(uses.items()) for at in sorted(use.writes)]
        changes_memory = its.other or any(use.writes for i, use in its.uses.items() if i not in own)
        seen = [*given, way.memory, way.calls]
        key = name, *(x.get_id() for x in seen)
        if key not in self.made:  # the same call after the same calls gets the same names, whoever calls
            self.made[key] = seen, [self.fresh(f'answer of {name}'), self.fresh(f'after {name}'),
                                    self.fresh(f'memory after {name}', None) if changes_memory else None,
                                    *(self.fresh(f'byte {at} of {i} after {name}', 8) for i, at, _ in writes),
                                    *(self.fresh(f'whether {name} writes byte {at} of {i}', 1)
                                      for i, at, always in writes if not always)]
        answers = self.made[key][1]
        way.log.append(Call(name, given, way.memory, [x for x in answers if x is not None]))
        answer, way.calls, after, *rest = answers
        if changes_memory:
            way.memory = after
        if 0 < width(result) < 32:
            self.small_answers.add(name)
            if self.clean:
                answer = ZeroExt(32 - width(result), Extract(width(result) - 1, 0, answer))
        is_written = iter(rest[len(writes):])
        for (i, at, always), byte in zip(writes, rest):
            if not always:
                byte = If(next(is_written) == 1, byte, self.own_byte(way, own[i] + at))
            way.stack[own[i] + at] = byte
        way.registers[REGISTER['eax']] = answer
        if table := table_of(result.strip() + ' '):
            self.pointers[answer.decl().name()] = table
        for register in ('ecx', 'edx'):
            way.registers[REGISTER[register]] = FreshConst(WORD, 'left over')
        way.registers[REGISTER['esp']] = number(stack + 4)
        return back

    def ways(self, start, heads=()):
        """All ways from here to the end, or to where the next round of a loop begins."""
        self.is_ours, todo, done = start.at >= CODE, [start.fork()], []
        while todo:
            way, moves = todo.pop(), 0
            while way.at not in (END, STOPS) and (way.at not in heads or not way.visits):
                way.visits[way.at] = way.visits.get(way.at, 0) + 1
                if way.visits[way.at] > MOST_ROUNDS:
                    raise Open('loop')
                before, left = way.fork(), len(todo)
                try:
                    if not self.block(way, todo, heads):
                        break
                except Stops:
                    way.at = STOPS
                except Split as split:
                    del todo[left:]
                    condition, = split.args
                    for holds_here in (True, False):
                        branch = before.fork()
                        branch.known[condition.sexpr()] = holds_here
                        branch.visits.pop(branch.at)
                        if self.turns(branch, condition if holds_here else Not(condition)):
                            todo.append(branch)
                    break
            else:
                done.append(way)
            if len(done) + len(todo) > MOST_WAYS:
                raise Open('too many ways')
        return done

    def rounds(self, start):
        """Where a round of each loop can be said to begin, as sets with one place for each loop: behind a test that
        every round passes and that can end the loop. One compiler puts that test at the top of a loop and the other at
        its end, but behind it both have done the same. With several such tests there are several sets."""
        places, todo = {start}, [start]
        while todo:  # all places that something jumps to. The code is cut there
            new = set(self.next_places(todo.pop())) - places
            places |= new
            todo += new
        after = {at: self.next_places(at, places) for at in places}
        found, state, todo = {}, {}, [(start, iter(after[start]))]
        state[start] = 'open'
        while todo:  # first where the code jumps back to: head -> from where
            at, rest = todo[-1]
            for place in rest:
                if state.get(place) == 'open':
                    found.setdefault(place, set()).add(at)
                elif place not in state:
                    state[place] = 'open'
                    todo.append((place, iter(after[place])))
                    break
            else:
                state[at] = 'closed'
                todo.pop()
        places = [self.behind_tests(head, last, after) for head, last in found.items()]
        sets = [{x[min(i, len(x) - 1)] for x in places} for i in range(max(map(len, places), default=1))][:MOST_SETS]
        # Or where all rounds come together before they begin again. One compiler may have the first round apart
        ends = {last.copy().pop() if len(last) == 1 else head for head, last in found.items()}
        return sets if ends in sets else [sets[0], ends, *sets[1:]]

    @staticmethod
    def behind_tests(head, last, after):
        before = {}
        for at, places in after.items():
            for place in places:
                before.setdefault(place, set()).add(at)
        loop, todo = {head}, list(last)
        while todo:
            if (at := todo.pop()) not in loop:
                loop.add(at)
                todo += before.get(at, ())

        def reached(without):
            """All that a round comes to, in its order."""
            order = [] if head == without else [head]
            for at in order:
                order += [x for x in dict.fromkeys(after[at]) if x in loop and x != without and x not in order]
            return order
        found = []
        for at in reached(None):
            inside = {x for x in after[at] if x in loop}
            if len(inside) == 1 and any(x not in loop for x in after[at]) and not last & set(reached(at)) - {at}:
                found += inside
        return list(dict.fromkeys(found)) or [head]

    def lifted(self, at, cuts):
        """A block of code, up to the next jump or cut."""
        code, size = self.program.read(at, 400), min([400, *(cut - at for cut in cuts if cut > at)])
        block = code and pyvex.lift(code, at, X86, max_bytes=size, max_inst=30, opt_level=1)
        if not block or block.size == 0:
            raise Open('unknown instruction')
        return block

    def is_entered(self, at):
        name = self.program.names.get(at)
        return name in self.entered or name is None and at >= CODE

    def next_places(self, at, cuts=()):
        block = self.lifted(at, cuts)
        places = [s.dst.value for s in block.statements if s.tag == 'Ist_Exit' and not s.jumpkind.startswith('Ijk_Sig')
                  and (s.dst.value not in self.program.names or self.is_entered(s.dst.value))]
        if block.jumpkind == 'Ijk_Call':
            places.append(block.addr + block.size)
            if block.next.tag == 'Iex_Const' and self.is_entered(to := block.next.con.value):
                places.append(to)
        elif block.jumpkind == 'Ijk_Boring':
            if block.next.tag != 'Iex_Const':
                return places + [to for to in effects.places_in_table(self.program.read, block)
                                 if self.program.is_one_function(at, to)]  # behind one table comes the next one
            if (to := block.next.con.value) not in self.program.names or self.is_entered(to):
                places.append(to)
        return places
