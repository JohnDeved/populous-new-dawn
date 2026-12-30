"""Compares a way of the original with one of ours, call by call and round by round. The second part of prove.py.

Two ways that go together make the same calls: each is compared, and what comes out of it then has the same name in
both. A loop is not played. It is enough to show that both begin a round in the same way whenever they began the last
one in the same way: with the same memory after the same calls, and with registers and locals that belong together.
What belongs together is found by looking at the rounds themselves, and then shown for any round. Such a guess only
helps to find the proof: the last look at all ways back to the start of a round confirms every part of it.
"""
from itertools import zip_longest

from z3 import (And, BitVec, BitVecVal, BoolVal, Concat, Extract, Not, Or, Select, SignExt, Solver, Store, UGE, ULT,
                Z3_OP_ITE, Z3_OP_SELECT, Z3_OP_STORE, Z3_OP_UNINTERPRETED, ZeroExt, is_bv_value, is_false, is_not,
                is_true, sat, simplify, substitute, unsat)
from z3.z3 import Ast, Z3_substitute, _to_expr_ref

from swap import FAILED_ROUTES, PATH_WRAPS, ROUTE, ROUTE_COUNT, ROUTES, SEARCH_ROUTE
from ways import Call, END, GIVES_UP, REGISTER, STACK, STATE, STOPS, UPWARD, Nowhere, Open, is_local, joined, most, take

WHOLE = [REGISTER[name] for name in ('eax', 'ecx', 'edx', 'ebx', 'ebp', 'esi', 'edi')]
MOST_TRIES = 16  # to find out what belongs together in a loop
MOST_CUTS = 3  # of a place into pieces
MOST_COUNTED = 20000  # rounds that are counted to find the last one
MOST_STEPS = 2  # that one goes on alone, until both are at the start of a round or at the end
CALLS = 'the calls, or what they are given'


class Different(Exception):
    """The two do something else."""


class Enter(Exception):
    """Only one of the two calls this function. The other may have it built in, so it has to be looked into. `is_real`:
    the game can come to where it is called."""
    is_real = False


class Impossible(Exception):
    """These two ways never go together."""


class Weaker(Exception):
    """What was taken to belong together in a loop does not."""

    def __init__(self, loop):
        self.loop = loop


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


def differs_at(solver, a, b, at):
    """An address where two memories differ, 'same' if they never do at this place, or 'no answer'."""
    found = solver.check(Select(a, at) != Select(b, at))
    if found == sat:
        found = solver.check(Select(a, at) != Select(b, at), Not(is_filler(at)))
    return solver.model().eval(at, True).as_long() if found == sat else 'same' if found == unsat else 'no answer'


class Renamed:
    """Puts other names into something. z3.substitute() does the same, but not many times in a row."""

    def __init__(self, names):
        self.names = names  # so that they stay
        self.old, self.new = ((Ast * len(names))(*(x[i].as_ast() for x in names)) for i in (0, 1))
        self.done = {}

    def __call__(self, x):
        if x.get_id() not in self.done:
            context = x.ctx
            new = Z3_substitute(context.ref(), x.as_ast(), len(self.names), self.old, self.new)
            self.done[x.get_id()] = simplify(_to_expr_ref(new, context)), x
        return self.done[x.get_id()][0]


def linked(way, of):
    """Our way with the names that the original's has for the same things."""
    new = way.fork()  # because it gets an example of its own
    if not isinstance(of, Renamed):
        return new
    new.registers = {at: of(x) for at, x in way.registers.items()}
    new.stack = {at: of(x) for at, x in way.stack.items()}
    new.conditions, new.memory, new.calls = [of(x) for x in way.conditions], of(way.memory), of(way.calls)
    new.used = {(x.sexpr(), size): x for (_, size), old in way.used.items() for x in [of(old)]}
    new.known, new.example = {}, None  # by the old names
    return new


def names_in(x, found={}):
    """The names that stand in something."""
    if x.get_id() not in found:
        names = frozenset([x.decl().name()]) if x.num_args() == 0 and x.decl().kind() == Z3_OP_UNINTERPRETED else \
            frozenset().union(*(names_in(y) for y in x.children()))
        found[x.get_id()] = names, x  # kept, so that the number stays its own
    return found[x.get_id()][0]


def choices_in(x, found={}):
    """The questions that choose between two numbers somewhere in something."""
    if x.get_id() not in found:
        own = {x.arg(0).get_id(): x.arg(0)} if x.decl().kind() == Z3_OP_ITE else {}
        for y in x.children():
            if more := choices_in(y):
                own = {**own, **more}
        found[x.get_id()] = own, x
    return found[x.get_id()][0]


def is_alone(x, name):
    """Whether a condition depends on nothing but one number."""
    if x.num_args() == 0:
        return x.eq(name) or x.decl().kind() != Z3_OP_UNINTERPRETED
    return x.decl().kind() != Z3_OP_SELECT and all(is_alone(y, name) for y in x.children())


class Pairs:
    """Compares the original's function with ours, by the ways that `run` finds."""

    def __init__(self, run, bits):
        self.run, self.bits = run, bits  # of the answer
        self.questions, self.renames = {}, {}  # conditions, taken apart, and other names, prepared
        self.learned = {}  # the places where a loop begins -> what was found out about it

    def contradict(self, some, others):
        """Whether two ways follow opposite answers to the same question. The solver would say so too, but later."""
        known, by_names = {}, {}
        for x in some:
            question, is_so, names = self.question(x)
            if question.get_id() not in known:
                known[question.get_id()] = is_so
                by_names.setdefault(names, []).append((question, is_so))
        for x in others:
            question, is_so, names = self.question(x)
            if is_false(x) or known.get(question.get_id(), is_so) != is_so:
                return True
            if question.get_id() not in known and any(
                    self.relation(other, question) == ('opposite' if is_so == its else 'same')
                    for other, its in by_names.get(names, ())):
                return True
        return False

    def answered(self, a, b):
        """Our choices between two numbers whose question the original's way has answered, each with the answer."""
        known, by_names, found = {}, {}, []
        for x in a.conditions:
            question, is_so, names = self.question(x)
            known[question.get_id()] = is_so
            by_names.setdefault(names, []).append((question, is_so))
        choices = {}
        for x in [b.memory, b.register(REGISTER['eax']), *(y for call in b.log for y in (*call.given, call.memory))]:
            choices.update(choices_in(x))
        for choice in choices.values():
            question, is_so, names = self.question(choice)
            answer = known.get(question.get_id())
            for other, its in by_names.get(names, ()) if answer is None else ():
                if (relation := self.relation(other, question)) != 'other':
                    answer = its == (relation == 'same')
                    break
            if answer is not None:
                found.append((choice, BoolVal(answer == is_so)))
        return found

    def question(self, x):
        """A condition as (the question, whether it is so, the names in it)."""
        if x.get_id() not in self.questions:
            question = x.arg(0) if is_not(x) else x
            self.questions[x.get_id()] = question, not is_not(x), names_in(question), x
        return self.questions[x.get_id()][:3]

    def relation(self, x, y):
        """Whether two questions about the same things are the same or opposite, only written in another way."""
        key = x.get_id(), y.get_id()
        if key not in self.run.same:
            solver = Solver()
            take(solver, 0.1)
            found = 'same' if solver.check(x != y) == unsat else \
                'opposite' if solver.check(x == y) == unsat else 'other'
            self.run.same[key] = found, x, y
        return self.run.same[key][0]

    def ask(self, facts, question, patience=10):
        """unsat: it is never so."""
        solver = Solver()
        take(solver, patience)
        return solver.check(*facts, question)

    def is_possible(self, a, facts):
        """Whether these facts can be true together. The example of a way often says so already."""
        self.example = a.example
        if a.example is not None and all(is_true(a.example.eval(x, True)) for x in facts):
            return True
        solver = Solver()
        take(solver, 3)
        found = solver.check(*facts)
        self.example = solver.model() if found == sat else None
        return found != unsat

    def never(self, facts, question, what):
        """Go on only if this is never so."""
        if (found := self.ask(facts, question)) != unsat:
            raise Different(what) if found == sat else Open(GIVES_UP)

    def without_same(self, facts, a, b, asks):
        """Two memories without what both have written last, or nearly last. If they are the same then, they were."""
        chains = []
        for memory in (a, b):
            chain, seen = [], set()
            while memory.decl().kind() == Z3_OP_STORE:
                memory, at, value = memory.children()
                if at.get_id() in seen:
                    continue  # it is written again later
                before = simplify(self.run.byte_in(memory, at))  # and what was there already is not new
                if not value.eq(before) and not (asks and self.ask(facts, value != before, 1) == unsat):
                    chain.append((at, value))
                    seen.add(at.get_id())
            chains.append((memory, chain))
        (before, mine), (before_b, other) = chains
        if not before.eq(before_b):
            return a, b
        for number, (at, value) in enumerate(mine):
            found = next((i for i, (place, _) in enumerate(other) if place.eq(at)), None)
            its = value if found is None else other[found][1]
            if found is None or not value.eq(its) and self.ask(facts, value != its, 1) != unsat or any(not self.run.are_apart(at, place) for place, _ in other[:found]):
                mine = mine[number:]
                break
            del other[found]
        else:
            mine = []
        a = b = before
        for at, value in reversed(mine):
            a = Store(a, at, value)
        for at, value in reversed(other):
            b = Store(b, at, value)
        return a, b

    def same_memory(self, facts, a, b):
        if a.eq(b):
            return
        if self.run.separate:
            for asks in (False, True):
                rest = self.without_same(facts, a, b, asks)
                if rest[0].eq(rest[1]):
                    return
        solver, place, some = Solver(), BitVec('any place', 32), places_to_ask(a, b)
        solver.add(*facts)
        for places, patience in (([place], 3), (some, 5), ([place], 20)):
            take(solver, patience)  # the last question is the first one again
            found = []
            for at in places:
                found.append(differs_at(solver, a, b, at))
                if found[-1] != 'same':
                    break
            if found and isinstance(found[-1], int):
                raise Different(f'memory, for example at {found[-1]:08x}')
            if found and found[-1] == 'same':
                return
        raise Open(GIVES_UP)

    def same_so_far(self, facts, a, b):
        """The memory where a round begins. If it differs, the two may only do things in another order."""
        try:
            self.same_memory(facts, a.memory, b.memory)
        except Different as found:
            raise Open('loop') from found

    def addresses(self, a, b):
        """Our addresses that are always the same as one of the original's, only written in another way. With the same
        text the solver need not find that out again in each question."""
        names, theirs = [], {}
        for (_, size), at in a.used.items():
            theirs.setdefault(size, []).append(at)
        for (_, size), at in b.used.items():
            mine = self.renamed(names)(at)
            if is_bv_value(mine) or any(mine.eq(x) for x in theirs.get(size, ())):
                continue
            for x in theirs.get(size, ()):
                key = x.get_id(), mine.get_id()
                if key not in self.run.same:
                    solver = Solver()
                    take(solver, 0.3)
                    self.run.same[key] = solver.check(x != mine) == unsat, x, mine  # kept, so that the ids stay theirs
                if self.run.same[key][0]:
                    names += [(simplify(at + i), simplify(x + i)) for i in range(size)]
                    break
        return names

    def renamed(self, names):
        key = tuple((x.get_id(), y.get_id()) for x, y in names)
        if key not in self.renames:
            self.renames[key] = Renamed(list(names)) if names else lambda x: x
        return self.renames[key]

    def settled(self, a, b, is_whole=True):
        """Compare all calls of two ways. Return ours with the original's names, and all that is known of the two.
        `is_whole`: no more calls come."""
        if answers := self.answered(a, b):
            answered = self.renamed(answers)
            b = linked(b, answered)
            b.log = [Call(c.name, [answered(x) for x in c.given], answered(c.memory), c.answers) for c in b.log]
        rules, names = self.run.rules(a), self.addresses(a, b)
        renamed = self.renamed(names)
        mine = linked(b, renamed)
        for x, y in zip_longest(a.log, b.log) if is_whole else zip(a.log, b.log):
            if self.contradict(a.conditions, mine.conditions):
                raise Impossible
            facts = [*a.conditions, *mine.conditions, *rules]
            if not x or not y or x.name != y.name or len(x.given) != len(y.given):
                if (found := self.ask(facts, BoolVal(True))) == unsat:
                    raise Impossible
                theirs, ours = [c.name for c in a.log], [c.name for c in b.log]
                for call in (y, x):
                    if call and theirs.count(call.name) != ours.count(call.name) and call.name not in self.run.entered:
                        raise Enter(call.name)
                raise Different(CALLS) if found == sat else Open(GIVES_UP)
            pairs = [(p, renamed(q)) for p, q in zip(x.given, y.given)]
            pairs = [(p, q) for p, q in pairs if not p.eq(q) and not simplify(p).eq(q)]
            memory = renamed(y.memory)
            if pairs or not x.memory.eq(memory):
                if not self.is_possible(a, facts):
                    raise Impossible
            if pairs:
                self.never(facts, Or(*(p != q for p, q in pairs)), CALLS)
            self.same_memory(facts, x.memory, memory)
            if new := [(q, p) for p, q in zip(x.answers, y.answers) if not p.eq(q)]:
                names += new
                renamed = self.renamed(names)
                mine = linked(b, renamed)
        if self.contradict(a.conditions, mine.conditions):
            raise Impossible
        facts = [*a.conditions, *mine.conditions, *rules]
        if not self.is_possible(a, facts):
            raise Impossible
        mine.example = self.example
        return mine, facts + (self.run.rules_of_ours(a, mine, facts) if is_whole else [])

    def follow(self, a, b, heads, loops=(), is_real=True):
        """Go on from here with both, to the end or to the next round of a loop. `is_real`: the game can come here. If
        not, it stands for any round, and a difference may be one that no round has."""
        theirs, ours = self.run.ways(a, heads[0]), self.run.ways(b, heads[1])
        if loops:
            loops[-1].remember(theirs, ours)
        return self.compare(theirs, ours, heads, loops, is_real)

    def compare(self, theirs, ours, heads, loops, is_real):
        """Return how many pairs of ways are possible."""
        later, count, todo, uneven, trouble = [], 0, [(a, b, 0) for a in theirs for b in ours], [], None
        while todo or uneven:
            if not todo:
                self.next_rounds(later, loops)  # they may know better how often a loop goes on
                a, b, steps = uneven.pop()
                if steps == MOST_STEPS:
                    raise Open('loop')
                todo = [(way, b, steps + 1) for way in self.go_on(a, heads[0])] if b.at == END else \
                    [(a, way, steps + 1) for way in self.go_on(b, heads[1])]
                continue
            a, b, steps = todo.pop()
            if a.at == STOPS or self.contradict(a.conditions, b.conditions):
                continue  # where the original itself stops, there is nothing to compare
            if (a.at == END) != (b.at == END) and b.at != STOPS:
                # One is at the end and the other before a round, where it may find that there is none
                try:
                    self.settled(a, b, False)
                except Impossible:
                    continue
                except (Different, Nowhere) as found:
                    raise Open('loop') from found
                uneven.append((a, b, steps))
                continue
            try:
                try:
                    mine, facts = self.settled(a, b)
                except Impossible:
                    continue
                except Enter as function:
                    function.is_real |= is_real and a.at == END
                    raise
                if b.at == STOPS:
                    raise Different('ours divides by 0, or reads or writes at 0')
                if a.at == END:
                    self.end(a, mine, facts)
                else:
                    later.append([a, mine, facts, False])
            except (Different, Nowhere) as found:
                if is_real and a.at == END:
                    raise
                trouble = found  # perhaps too much was taken for the same. The next rounds will say so
            count += 1
        self.next_rounds(later, loops)  # what a round does, before what comes behind it
        groups = {}
        for a, b, facts, _ in later:
            if all(loop.heads != (a.at, b.at) for loop in loops):
                groups.setdefault((a.at, b.at), []).append((a, b, facts))
        for group in groups.values():
            if len(group) > 1:
                try:
                    Loop(self, *merged(self, group, heads, loops), heads, loops).prove(False)
                    continue
                except Open:
                    pass  # they have too little in common
            for a, b, facts in group:
                Loop(self, a, b, facts, heads, loops).prove(is_real)
        if trouble:
            raise Open('loop') from trouble
        return count

    @staticmethod
    def next_rounds(later, loops):
        for loop in reversed(loops):
            new = [x for x in later if loop.heads == (x[0].at, x[1].at) and not x[3]]
            for x in new:
                x[3] = True
            loop.check([x[:3] for x in new])

    def go_on(self, way, heads):
        way = way.fork()
        way.visits = {}
        return self.run.ways(way, heads)

    def end(self, a, b, facts):
        if self.bits:
            x, y = (simplify(Extract(self.bits - 1, 0, way.register(REGISTER['eax']))) for way in (a, b))
            if not x.eq(y):
                self.never(facts, x != y, 'the answer')
        self.same_memory(facts, a.memory, b.memory)


# How a number fills its place: (bits that count, what is above them)
FORMS = [(8, ZeroExt), (8, SignExt), (16, ZeroExt), (16, SignExt)]


def low(x, bits): return x if x.size() == bits else Extract(bits - 1, 0, x)


def merged(pairs, group, heads, loops):
    """What several ways to the start of the same loop have in common, as one way. The loop is only proven once then."""
    a, b, facts = group[0]
    both = Loop(pairs, a, b, facts, heads, loops)
    both.kinds, both.memory_changes, both.calls_change, both.limit, both.now = ({}, {}), False, False, 0, (a, b)
    both.samples = [((x, y), None, known, y.example) for x, y, known in group]
    for x, y, known in group:
        pairs.same_so_far(known, x, y)
        both.memory_changes |= not x.memory.eq(a.memory)
        both.calls_change |= not x.calls.eq(a.calls)
        if any(not way.register(at).eq(now.register(at))
               for way, now in zip((x, y), both.now) for at in (REGISTER['esp'], UPWARD)):
            raise Open('loop')
    is_new = True
    while is_new:  # until what is thought to be the same has been compared in all of them
        is_new = False
        for x, y, known in group:
            for side, way in enumerate((x, y)):
                for place in both.places(side, both.now[side], way):
                    is_new |= both.has_changed(side, place, way, (known, y.example))
                both.kinds[side].update({place: None for place, kind in both.kinds[side].items() if kind != 'same'})
    both.start = a.fork(), b.fork()
    for side, way in enumerate(both.start):
        others = [pair[side] for pair in group]
        ids = [{x.get_id() for x in other.conditions} for other in others]
        way.conditions = [x for x in way.conditions if all(x.get_id() in some for some in ids)]
        way.used = {key: at for key, at in way.used.items() if all(key in other.used for other in others)}
        way.known = {key: so for key, so in way.known.items() if all(other.known.get(key) is so for other in others)}
    a, b = both.any_round()
    return a, b, [*a.conditions, *b.conditions, *pairs.run.rules(a)]


class Loop:
    """A loop that both are about to begin a round of: `a` the original, `b` ours."""

    def __init__(self, pairs, a, b, facts, heads, loops):
        self.pairs, self.run, self.start, self.facts = pairs, pairs.run, (a, b), facts
        self.heads, self.all_heads, self.loops = (a.at, b.at), heads, loops
        # Of each place that is not the same in each round: how far it moves, or None for anything
        # `limit`: a number that the number of the round is always below. None if none is known, 0 if there is none
        self.kinds, self.samples, self.memory_changes, self.calls_change, self.limit = pairs.learned.get(
            self.heads, (({}, {}), [], False, False, None))
        self.kinds = tuple(map(dict, self.kinds))
        self.samples = [*self.samples, ((a, b), None, facts, b.example)]  # rounds seen: both after it, and before it
        self.links = []
        self.uncut = {}  # how often it was tried in vain to look at the pieces of a place
        self.first = self.run.count  # names given out later are of things that happen in the loop
        self.kept, self.not_kept = {}, set()  # bytes of the memory that no round changes, by the text of the address

    def prove(self, is_real):
        self.pairs.same_so_far(self.facts, *self.start)
        for _ in range(MOST_TRIES):
            a, b = self.any_round()
            moves = any(self.kinds) or self.memory_changes or self.calls_change
            try:
                if not self.pairs.follow(a, b, self.all_heads, (*self.loops, self), is_real and not moves):
                    raise Open(GIVES_UP)  # nothing has been compared
                return
            except Weaker as weaker:
                if weaker.loop is not self:
                    raise
        raise Open('loop')

    # Places: some bytes of a register or of the own stack
    @staticmethod
    def get(way, place):
        kind, at, size = place
        if kind == 'register':
            return way.register(at, 8 * size)
        found = [way.stack.get(at + i, BitVec(f'stack {at + i - STACK}', 8)) for i in range(size)]
        return simplify(joined(found))

    @staticmethod
    def put(way, place, value):
        kind, at, size = place
        if kind == 'register':
            way.set_register(at, value)
        else:
            for i in range(size):
                way.stack[at + i] = simplify(Extract(8 * i + 7, 8 * i, value))

    def places(self, side, *ways):
        """All places of one side, in pieces of 4 bytes where they have not been cut finer."""
        found, cut = [], {}
        for place in self.kinds[side]:
            if place[2] < 4:
                cut.setdefault((place[0], place[1] & ~3), []).append(place)
        stack = sorted({at & ~3 for way in ways for at in way.stack})
        for kind, start in [('register', at) for at in WHOLE] + [('stack', at) for at in stack]:
            found += cut.get((kind, start), [(kind, start, 4)])
        return found

    def any_round(self):
        """Both at the start of any round, by all that is known so far."""
        a, b = (way.fork() for way in self.start)
        self.count, self.assumed = BitVecVal(0, 32), None
        if any(kind for kinds in self.kinds for kind in kinds.values()):
            self.count = self.run.fresh('round')
            if self.limit:
                self.assumed = self.limit
                a.conditions.append(ULT(self.count, self.limit))
        self.links, done, self.now = [], [], (a, b)
        for side, way in enumerate((a, b)):
            for place, kind in self.kinds[side].items():
                if kind == 'same':
                    continue
                if kind:
                    bits = 8 * place[2]
                    value = self.get(self.start[side], place) + BitVecVal(kind, bits) * low(self.count, bits)
                else:
                    value = self.anything(side, place, done)
                    done.append((side, place, value))
                self.put(way, place, simplify(value))
        for way in (a, b):
            way.visits, way.log, way.example = {}, [], None
            for at in [at for at in way.registers if at not in WHOLE and at not in (REGISTER['esp'], UPWARD)]:
                way.registers[at] = self.run.fresh('left over')  # flags and the like
        b.memory = a.memory
        if self.memory_changes:
            before, a.memory = a.memory, self.run.fresh('memory in a loop', None)
            for at in self.kept.values():
                a.memory = Store(a.memory, at, simplify(Select(before, at)))
            b.memory = a.memory
        if self.calls_change:
            a.calls = b.calls = self.run.fresh('calls in a loop')
        b.calls = a.calls
        return a, b

    def equal(self, x, y, facts, example=None):
        if x.eq(y):
            return True
        same = simplify(x == y)
        if is_true(same) or is_false(same) or example is not None and is_false(example.eval(same, True)):
            return is_true(same)
        return self.pairs.ask(facts, x != y, 1) == unsat

    def in_all(self, test):
        """Whether something is so at the start, and is kept by each round seen that began with it."""
        return all(before and not test(before, facts, example) or test(after, facts, example)
                   for after, before, facts, example in self.samples)

    def anything(self, side, place, done):
        """A number for a place of which nothing is known but what all rounds seen so far have in common."""
        bits = 8 * place[2]
        def mine(ways): return self.get(ways[side], place)
        size, above = next(((n, up) for n, up in FORMS if n < bits and self.in_all(
            lambda ways, *known: self.equal(mine(ways), up(bits - n, low(mine(ways), n)), *known))), (bits, None))
        value = None
        for n in (32, 16, 8):
            if n > bits:
                continue
            for other_side, other, its in done:
                if other[2] * 8 >= n and self.in_all(lambda ways, *known: self.equal(
                        low(mine(ways), n), low(self.get(ways[other_side], other), n), *known)):
                    value = low(its, min(n, size))
                    if n < size:
                        value = Concat(self.run.fresh('any', size - n), value)
                    self.links.append((side, place, n, other_side, other))
                    break
            if value is not None:
                break
        if value is None:
            value = self.run.fresh('any', size)
            tables = {self.run.table_behind(x) for x in (mine(after) for after, *_ in self.samples)
                      if not (is_bv_value(x) and x.as_long() == 0)} if size == 32 else {None}
            if len(tables) == 1 and (table := tables.pop()):
                self.run.pointers[value.decl().name()] = table
                self.links.append((side, place, table, None, None))
        if size < bits:
            self.links.append((side, place, size, above, None))
            value = above(bits - size, value)
        if self.in_all(lambda ways, facts, example: not (example is not None and is_true(example.eval(
                mine(ways) == 0, True))) and self.pairs.ask(facts, mine(ways) == 0, 1) == unsat):
            self.links.append((side, place, 0, None, None))
            self.now[0].conditions.append(value != 0)
        return value

    def is_known(self, x, last=None):
        """Whether something only consists of what was there before the loop, and of the number of rounds."""
        todo, seen = [x], set()
        while todo:
            x = todo.pop()
            if x.get_id() in seen:
                continue
            seen.add(x.get_id())
            if x.num_args() == 0 and x.decl().kind() == Z3_OP_UNINTERPRETED and '#' in (name := x.decl().name()):
                if int(name.split('#')[1]) > self.first and not (last is not None and x.eq(last)):
                    return False
            todo += x.children()
        return True

    def remember(self, theirs, ours):
        """What was true at the end of the last round, if there was one: both have gone on."""
        if is_bv_value(self.count):
            return
        facts = []
        for ways, head, start in ((theirs, self.heads[0], self.now[0]), (ours, self.heads[1], self.now[1])):
            if any(way.at not in (head, END, STOPS) for way in ways):
                continue  # a round may also end behind another loop, and those ways are not known here
            old = {x.get_id() for x in start.conditions}
            ends = [[x for x in way.conditions if x.get_id() not in old and self.is_known(x, self.count)]
                    for way in ways if way.at == head]
            if ends and all(ends):
                facts.append(Or(self.count == 0, substitute(Or(*map(And, ends)), (self.count, self.count - 1))))
        for way in theirs:
            way.conditions += facts

    def has_new_limit(self, a, b, facts):
        """Look how often it can go on at most, as far as that only depends on the number of the round. This is a guess
        at first. It holds if a round below the limit is never followed by one that is not."""
        if is_bv_value(self.count) or self.limit == 0 or \
                self.assumed and self.pairs.ask(facts, UGE(self.count + 1, self.assumed), 1) == unsat:
            return False
        goes_on = simplify(And(*[x for x in a.conditions + b.conditions if is_alone(x, self.count)]))
        def goes_on_after(i): return not is_false(simplify(substitute(goes_on, (self.count, BitVecVal(i, 32)))))
        last = None if is_true(goes_on) else next((i for i in range(MOST_COUNTED) if not goes_on_after(i)), None)
        old = self.limit
        if last is None or self.assumed and last < self.assumed:
            self.limit = 0
        else:
            self.limit = max(last + 1, self.limit or 0)
        return self.limit != old and bool(self.assumed or self.limit)

    def check(self, rounds):
        """Both have come to the start of the next round, by some ways. Is it as `any_round` says?"""
        if any([self.is_weaker(a, b, facts) for a, b, facts in rounds]):
            self.pairs.learned[self.heads] = (self.kinds, self.samples, self.memory_changes, self.calls_change,
                                              self.limit)
            raise Weaker(self)

    def is_weaker(self, a, b, facts):
        is_weaker = self.has_new_limit(a, b, facts)
        for way, now in zip((a, b), self.now):
            if any(not way.register(at).eq(now.register(at)) for at in (REGISTER['esp'], UPWARD)):
                raise Open('loop')
        for side, way in enumerate((a, b)):
            for place in self.places(side, self.start[side], self.now[side], way):
                is_weaker |= self.has_changed(side, place, way, (facts, b.example))
        for side, place, n, other_side, other in self.links:
            x = self.get((a, b)[side], place)
            if n == 0:
                holds = self.pairs.ask(facts, x == 0, 1) == unsat
            elif other is not None:
                holds = self.equal(low(x, n), low(self.get((a, b)[other_side], other), n), facts, b.example)
            elif other_side is not None:
                holds = self.equal(x, other_side(x.size() - n, low(x, n)), facts, b.example)
            else:
                holds = self.run.table_behind(x) is n or is_bv_value(x) and x.as_long() == 0
            is_weaker |= not holds
        if not self.memory_changes and not (a.memory.eq(self.now[0].memory) and b.memory.eq(self.now[0].memory)):
            self.memory_changes = is_weaker = True
        if self.memory_changes:
            is_weaker |= self.keeps_other_bytes(a, b, (facts, b.example))
        if not self.calls_change and a.log:
            self.calls_change = is_weaker = True
        if is_weaker:
            self.samples.append(((a, b), self.now, facts, b.example))
            return True
        self.pairs.same_so_far(facts, a, b)
        return False

    def keeps_other_bytes(self, a, b, known):
        """Look at the bytes that are read or written at places known before the loop: does a round leave them alone?
        Return whether that is something new."""
        found = {}
        for way in (a, b):
            for (_, size), at in way.used.items():
                if not is_local(at) and self.is_known(at):
                    found.update((x.sexpr(), x) for i in range(size) for x in [simplify(at + i)])
        news = False
        for key, at in {**self.kept, **found}.items():  # also what this way does not look at
            if key in self.not_kept:
                continue
            was, now = simplify(Select(self.now[0].memory, at)), simplify(self.run.byte(a, at))
            if not self.equal(was, now, *known):
                self.not_kept.add(key)
                news |= self.kept.pop(key, None) is not None
            elif key not in self.kept:
                self.kept[key], news = at, True
        return news

    def has_changed(self, side, place, way, known):
        """Whether a place is not as it was thought to be. Then it is noted what it is."""
        kinds = self.kinds[side]
        kind, was, now = kinds.get(place, 'same'), self.get(self.now[side], place), self.get(way, place)
        if kind is None:
            if self.uncut.get((side, place), 0) == MOST_CUTS or is_bv_value(was) or was.eq(now):
                return False
            self.uncut[side, place] = self.uncut.get((side, place), 0) + 1
            return self.is_cut(side, place, was, now, way, known)
        if self.equal(now, was if kind == 'same' else was + BitVecVal(kind, was.size()), *known):
            return False
        step = simplify(now - was)
        if kind == 'same' and is_bv_value(step):
            kinds[place] = step.as_long()
            return True
        if not self.is_cut(side, place, was, now, way, known):
            kinds[place] = None
        return True

    def is_cut(self, side, place, was, now, way, known):
        """A place may hold several numbers, and not all of them change. Then look at each piece from now on."""
        if place[2] == 1 or is_bv_value(was) or self.run.table_behind(now) or self.is_simple(was, now, known):
            return False
        used = min(self.bits_used(x) for x in (was, now)) // 8
        for size in (2, 1):
            pieces = [(place[0], place[1] + i, size) for i in range(0, place[2], size)] if size < place[2] else ()
            if any(self.is_simple(self.get(self.now[side], piece), self.get(way, piece), known)
                   for i, piece in enumerate(pieces) if i * size < used):
                self.kinds[side].pop(place, None)
                self.kinds[side].update({piece: 'same' for piece in pieces})
                for piece in pieces:
                    self.has_changed(side, piece, way, known)
                return True
        return False

    def is_simple(self, was, now, known):
        """Whether something has not changed, or only by a fixed number."""
        return is_bv_value(simplify(now - was)) or self.equal(now, was, *known)

    @staticmethod
    def bits_used(x):
        """How long the number is that fills a place, as far as it is easy to see."""
        return next((n for n in (8, 16) if n < x.size() and (most(x) < 1 << n or simplify(
            SignExt(x.size() - n, low(x, n))).eq(x))), x.size())
