"""What a function of the original does with memory, read from its machine code. prove.py asks it about calls.

Nothing runs. Each block of the code is looked at with what the registers and the own stack hold at its start, as far
as that is simple: an address of the own stack, an argument with a fixed number added, or a fixed number. From that
follows which bytes behind an argument are read and written, and whether something else is written. Where the code does
more with an argument than that, the answer for this argument is that nothing is known.
"""
import re

import archinfo
import pyvex

X86 = archinfo.ArchX86()
AT = {name: X86.registers[name][0] for name in 'eax ecx edx ebx esp ebp esi edi d'.split()}
ESP, SCRATCH, KEPT = AT['esp'], (AT['eax'], AT['ecx'], AT['edx']), (AT['ebx'], AT['ebp'], AT['esi'], AT['edi'])
MOST_STATES = 1500
FULL = 0xFFFFFFFF
OWN = ('own',)  # somewhere in its own stack


class TooMuch(Exception):
    """Nothing is known of this function."""


class Use:
    """What a function does with the bytes behind one argument. Numbers count from where the argument leads to."""

    def __init__(self):
        self.reads, self.writes = set(), set()  # read before it has written them itself, and written in some way
        self.always = set()  # written in every way
        self.is_known = True
        self.is_tested = False  # it asks whether it is 0
        self.is_late = False  # it may read there when it has written somewhere, perhaps just there by another way


def point(size, is_const):
    """What the type of an argument says: it leads to one point. It may be read, and perhaps written if it
    is not const."""
    use = Use()
    use.reads, use.is_late = set(range(size)), True
    use.writes = set() if is_const else set(use.reads)
    return use


class Effects:
    """`other`: it may write memory that no argument leads to. `registers`: ecx or edx come in with something."""

    def __init__(self):
        self.other, self.registers, self.pops, self.uses = False, False, 0, {}
        self.sizes = {}  # how many bytes of an argument it looks at. None are there if it is of no interest

    def use(self, i):
        return self.uses.setdefault(i, Use())

    def looks_at(self, start, size):
        """Some bytes of its stack are read. Above the return address are the arguments."""
        for at in range(max(start, 4), start + size):
            self.sizes[at // 4 - 1] = max(self.sizes.get(at // 4 - 1, 0), at % 4 + 1)

    def bits(self, i): return 32 if self is UNKNOWN else 8 * self.sizes.get(i, 0)


UNKNOWN = Effects()
UNKNOWN.other = UNKNOWN.registers = True


def fold(op, a, b):
    """An operation with two fixed numbers, or None."""
    m = re.fullmatch(r'Iop_(Add|Sub|Mul|And|Or|Xor|Shl|Shr|Sar|CmpEQ|CmpNE)(8|16|32)', op)
    if not m:
        return None
    mask = (1 << int(m[2])) - 1
    signed = a - (a >> int(m[2]) - 1 << int(m[2]))
    return dict(Add=a + b, Sub=a - b, Mul=a * b, And=a & b, Or=a | b, Xor=a ^ b, Shl=a << (b & 31), Shr=a >> (b & 31),
                Sar=signed >> (b & 31), CmpEQ=int(a == b), CmpNE=int(a != b))[m[1]] & mask


def places_in_table(read, block):
    """Where a switch goes to: the addresses in the table between the functions that its jump reads."""
    starts = [int(c.value) for s in block.statements for c in s.constants if c.type == 'Ity_I32'] + \
             [int(c.value) for c in block.next.constants]
    places = set()
    for start in {n for n in starts if len(read(n, 4)) == 4 and n % 4 == 0 and n != block.addr}:
        for i in range(256):
            place = int.from_bytes(read(start + 4 * i, 4), 'little')
            if not (block.addr - 0x4000 < place < start) or not read(place, 1):
                break
            places.add(place)
    if block.jumpkind != 'Ijk_Boring' or not places:
        raise TooMuch
    return sorted(places)


class State:
    """At the start of a block: registers, own stack, the bytes behind arguments that are written for sure, and whether
    anything outside of the own stack may have been written."""

    def __init__(self, registers, stack, done, has_written=False):
        self.registers, self.stack, self.done, self.has_written = registers, stack, done, has_written

    def copy(self): return State(dict(self.registers), dict(self.stack), set(self.done), self.has_written)

    def key(self):
        return (frozenset(self.registers.items()), frozenset(self.stack.items()), frozenset(self.done),
                self.has_written)

    def forget(self, start, size):
        for at in range(start - 3, start + size):
            if at in self.stack or 0 < at and at % 4 == 0:
                self.stack[at] = None

    def slot(self, at):
        """Four bytes of the stack. Above the return address are the arguments."""
        if at in self.stack:
            return self.stack[at]
        return ('argument', at // 4 - 1, 0) if at >= 4 and at % 4 == 0 else None


class Reader:
    """Reads the functions of one program. `read(at, size)` gives machine code, `names` says where functions begin."""

    def __init__(self, read, names, is_void):
        self.read, self.names, self.is_void, self.known = read, names, is_void, {}

    def effects(self, at):
        if at not in self.known:
            self.known[at] = UNKNOWN  # while it is looked at, so for one that calls itself
            try:
                self.known[at] = Function(self, at).effects
            except TooMuch:
                pass
        return self.known[at]


class Function:
    def __init__(self, reader, at):
        self.reader, self.effects = reader, Effects()
        self.is_void, self.ends = reader.is_void(at), []  # what is written for sure at each end
        start = {ESP: ('stack', 0), AT['d']: ('number', 1)} | {r: ('comes in', r) for r in SCRATCH[1:] + KEPT}
        todo, seen, count = [(at, State(start, {}, set()))], set(), 0
        while todo:
            place, state = todo.pop()
            if (key := (place, state.key())) in seen:
                continue
            seen.add(key)
            count += 1
            if count > MOST_STATES:
                raise TooMuch
            todo += self.block(place, state)
        if not self.ends:
            raise TooMuch
        for i, at in set.intersection(*self.ends):
            self.effects.use(i).always.add(at)

    def escapes(self, *values):
        """Something is done with these that is not followed. For a plain number that says nothing."""
        for value in values:
            if value and value[0] == 'argument':
                self.effects.use(value[1]).is_known = False

    # Memory
    def load(self, state, at, size):
        if at == OWN:
            self.effects.looks_at(4, 80)
        if at and at[0] == 'stack':
            self.effects.looks_at(at[1], size)
            if size == 4:
                return state.slot(at[1])
            self.escapes(state.slot(at[1] & ~3))
        elif at and at[0] == 'argument':
            new = {at[2] + i for i in range(size) if (at[1], at[2] + i) not in state.done}
            self.effects.use(at[1]).reads |= new
            self.effects.use(at[1]).is_late |= bool(new) and state.has_written
        elif at and at[0] == 'comes in':
            self.effects.registers = True
        return None

    def store(self, state, at, value, size):
        if at and at[0] == 'stack':
            state.forget(at[1], size)
            if size == 4:
                state.stack[at[1]] = value
            else:
                self.escapes(value)
            return
        self.escapes(value)
        if value and value[0] in ('stack', 'own'):
            raise TooMuch  # others can write its own stack from now on
        if at == OWN:
            state.stack = {slot: None for slot in state.stack} | {4 * i: None for i in range(1, 12)}
            return
        state.has_written = True
        if at and at[0] == 'argument':
            self.effects.use(at[1]).writes.update(range(at[2], at[2] + size))
            state.done.update((at[1], at[2] + i) for i in range(size))
        else:
            self.effects.other = True

    # Values
    def value(self, state, temporary, types, e):
        def of(x): return self.value(state, temporary, types, x)
        kind = e.tag
        if kind == 'Iex_RdTmp':
            return temporary.get(e.tmp)
        if kind == 'Iex_Const':
            return ('number', int(e.con.value)) if e.con.type.startswith('Ity_I') else None
        if kind == 'Iex_Get':
            found = state.registers.get(e.offset & ~3)
            if found and found[0] == 'comes in' and e.offset & ~3 in SCRATCH:
                self.effects.registers = True
            if e.ty == 'Ity_I32':
                return found
            self.escapes(found)
            if found and found[0] == 'number' and e.ty in ('Ity_I8', 'Ity_I16'):
                return 'number', found[1] >> 8 * (e.offset & 3) & (0xFF if e.ty == 'Ity_I8' else 0xFFFF)
            return None
        if kind == 'Iex_Load':
            return self.load(state, of(e.addr), e.result_size(types) // 8)
        if kind == 'Iex_Binop':
            return self.binary(e.op, *map(of, e.args))
        if kind == 'Iex_Unop':
            a = of(e.args[0])
            self.escapes(a)
            m = re.fullmatch(r'Iop_(\d+)(U|S|HI|)to(\d+)', e.op)
            if a and a[0] == 'number' and m:
                old, new = int(m[1]), int(m[3])
                number = a[1] >> old - new if m[2] == 'HI' else a[1] - (a[1] >> old - 1 << old) if m[2] == 'S' else a[1]
                return 'number', number & (1 << new) - 1
            return None
        if kind == 'Iex_ITE':
            condition, a, b = of(e.cond), of(e.iftrue), of(e.iffalse)
            if condition and condition[0] == 'number':
                return a if condition[1] else b
            if a != b:
                self.escapes(a, b)
                if any(x and x[0] in ('stack', 'own') for x in (a, b)):
                    return OWN if all(x and x[0] in ('stack', 'own') for x in (a, b)) else self.lost()
            return a if a == b else None
        given = [of(x) for x in e.child_expressions if x.tag in ('Iex_RdTmp', 'Iex_Const', 'Iex_Get')]
        self.escapes(*given)
        return None

    @staticmethod
    def lost():
        raise TooMuch

    def binary(self, op, a, b):
        if a and b and a[0] == b[0] == 'number':
            found = fold(op, a[1], b[1])
            return None if found is None else ('number', found)
        if op in ('Iop_Add32', 'Iop_Sub32'):
            if op == 'Iop_Add32' and a and a[0] == 'number':
                a, b = b, a
            if a and a[0] in ('stack', 'argument') and b and b[0] == 'number':
                step = b[1] if op == 'Iop_Add32' else -b[1]
                total = a[-1] + step & FULL
                return *a[:-1], total - (total >> 31 << 32)
            if a and a[0] in ('stack', 'own') or op == 'Iop_Add32' and b and b[0] in ('stack', 'own'):
                self.escapes(a, b)
                return OWN
        if op in ('Iop_CmpEQ32', 'Iop_CmpNE32') and ('number', 0) in (a, b):
            for x in (a, b):
                if x and x[0] == 'argument':
                    self.effects.use(x[1]).is_tested = True
        else:
            self.escapes(a, b)
        return None

    # One block
    def block(self, at, state):
        """Return where it goes on, each with its state."""
        code = self.reader.read(at, 400)
        block = code and pyvex.lift(code, at, X86, max_inst=30, opt_level=1)
        if not block or block.size == 0:
            raise TooMuch
        temporary, types, more = {}, block.tyenv, []
        for s in block.statements:
            if s.tag == 'Ist_WrTmp':
                temporary[s.tmp] = self.value(state, temporary, types, s.data)
            elif s.tag == 'Ist_Put':
                value = self.value(state, temporary, types, s.data)
                whole = s.data.result_type(types) == 'Ity_I32'
                if not whole:  # what is left of an address above it is of no use to anybody
                    self.escapes(value)
                state.registers[s.offset & ~3] = value if whole else None
            elif s.tag == 'Ist_Store':
                to = self.value(state, temporary, types, s.addr)
                self.store(state, to, self.value(state, temporary, types, s.data), s.data.result_size(types) // 8)
            elif s.tag == 'Ist_Exit':
                guard = self.value(state, temporary, types, s.guard)
                if guard and guard[0] == 'number' and not guard[1]:
                    continue
                if not s.jumpkind.startswith('Ijk_Sig'):
                    more.append((s.dst.value, state.copy()))
                if guard and guard[0] == 'number':
                    return more
            elif s.tag == 'Ist_Dirty':
                if s.mFx != 'Ifx_None':
                    raise TooMuch
            elif s.tag not in ('Ist_IMark', 'Ist_NoOp', 'Ist_AbiHint', 'Ist_PutI'):
                raise TooMuch
        stack = state.registers.get(ESP)
        if not stack or stack[0] != 'stack':
            raise TooMuch
        if block.jumpkind == 'Ijk_Ret':
            self.effects.pops = stack[1] - 4
            self.end(state)
            return more
        if block.next.tag != 'Iex_Const':
            return more + [(place, state.copy()) for place in places_in_table(self.reader.read, block)]
        to = block.next.con.value
        if block.jumpkind == 'Ijk_Call':
            self.call(state, to, stack[1])
            return [*more, (block.addr + block.size, state)]
        if block.jumpkind != 'Ijk_Boring':
            raise TooMuch
        if to in self.reader.names:  # a call at the end
            self.call(state, to, stack[1])
            self.end(state)
            return more
        return [*more, (to, state)]

    def end(self, state):
        self.escapes(None if self.is_void else state.registers.get(AT['eax']))
        self.ends.append(set(state.done))

    def call(self, state, to, stack):
        """`stack`: where the return address lies."""
        its = self.reader.effects(to)
        if its is UNKNOWN:
            raise TooMuch
        if its.registers:
            for register in SCRATCH[1:]:
                given = state.registers.get(register)
                self.escapes(given)
                if given and given[0] in ('stack', 'own'):
                    raise TooMuch
                self.effects.registers |= bool(given and given[0] == 'comes in')
        self.effects.other |= its.other
        for i, size in its.sizes.items():  # after a jump its arguments are the own ones
            self.effects.looks_at(stack + 4 + 4 * i, size)
        given = {i: state.slot(stack + 4 + 4 * i) for i in its.uses}
        for i, use in its.uses.items():
            if not use.is_known or given[i] and given[i][0] in ('number', 'comes in') and use.writes:
                self.escapes(given[i])
                if given[i] and given[i][0] in ('stack', 'own'):
                    raise TooMuch
                self.effects.other |= bool(use.writes)
            elif given[i] == OWN:
                self.effects.looks_at(4, 80)
                if use.writes:
                    self.store(state, OWN, None, 1)
            elif given[i] and given[i][0] == 'argument':
                self.pass_on(state, given[i], use)
            elif given[i] and given[i][0] == 'stack':
                for at in use.reads:
                    self.effects.looks_at(given[i][1] + at, 1)
                for at in use.writes:
                    state.forget(given[i][1] + at, 1)
            else:
                self.effects.other |= bool(use.writes)
        state.has_written |= its.other or any(use.writes for use in its.uses.values())
        for register in SCRATCH:
            state.registers[register] = None
        state.registers[ESP] = 'stack', stack + 4 + its.pops

    def pass_on(self, state, argument, use):
        _, i, start = argument
        mine = self.effects.use(i)
        new = {start + at for at in use.reads if (i, start + at) not in state.done}
        mine.reads |= new
        mine.is_late |= bool(new) and (use.is_late or state.has_written)
        mine.writes |= {start + at for at in use.writes}
        mine.is_tested |= use.is_tested
        state.done |= {(i, start + at) for at in use.always}
