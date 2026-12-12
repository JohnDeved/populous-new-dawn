"""Non-recording 004da5b0 -> 00496750 -> 004a7860 -> 00406600 controls.

Compare direct phase-5 deliveries with a single working occupant scheduled
by the original producer. Workshop, worker, sources, route costs, arrivals,
counters and visit order are supplied. No production rate.
Run from the root with the documented native environment and d3dpoptb.exe.
"""
import contextlib
import hashlib
import io
import json
from pathlib import Path
import runpy

# The shared producer fixture checks the macOS host before importing Unicorn.
with contextlib.redirect_stdout(io.StringIO()):
    fixture = runpy.run_path(str(Path(__file__).with_name("check-native-boat-house.py")))

from unicorn import UC_HOOK_CODE, UC_HOOK_MEM_WRITE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import configure_native_constants

run, call, read, write, cpu, worker, building = (
    fixture[k] for k in ("run", "call", "read", "write", "cpu", "worker", "building")
)

assert fixture["identity"]["sha256"] == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"


def capacities():
    return [read(0x5A7938 + i * 23 + 0x13, "h") for i in range(1, 5)]


raw = capacities()
balance = hashlib.sha256((fixture["EXE"].parent / "levels/constant.dat").read_bytes()).hexdigest()
assert balance == "e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24"
configure_native_constants(cpu, fixture["EXE"])
configured = capacities()
assert raw == [600, 600, 1000, 1000]
assert configured == [400, 600, 300, 1000]
launches = fixture["launch_controls"](400)
events = []
logs = [0x2016000 + i * 256 for i in range(4)]


def visit(c, address, _size, _user):
    sp = c.reg_read(UC_X86_REG_ESP)
    if address == 0x4A7860:
        args = [read(sp + offset, "I") for offset in (4, 8, 12)]
        assert args[0:2] == [worker, building] or (args[0] in logs and args[1] == worker)
        events.append(["transfer" if args[0] == worker else "pickup", args[2]])
        return
    if address == 0x496750:
        events.append(["fetch", read(worker + 0xA8, "B")])
        return
    result = 0
    if address == 0x4E9D80:
        destination = read(sp + 8, "I")
        x, y = read(destination, "H"), read(destination + 2, "H")
        events.append(["route", x, y])
        write(worker + 0x4F, "HH", x, y)
    elif address == 0x493F10:
        cell = read(sp + 4, "I")
        events.append(["loose", read(cell + 6, "H")])
        return
    elif address == 0x494D10:
        assert read(sp + 12, "I") == worker
        events.append(["route-cost", read(sp + 4, "H"), read(sp + 8, "H")])
    elif address == 0x493910:
        assert read(sp + 4, "i") == 0
        events.append(["query"])
        return
    elif address == 0x48A050:
        events.append(["cue", read(sp + 8, "H")])
    elif address == 0x4D4040:
        events.append(["pose", read(sp + 8, "H")])
    else:
        raise AssertionError(hex(address))
    c.reg_write(UC_X86_REG_EAX, result)
    c.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


def observe(_cpu, _access, address, size, value, _user):
    if address in (worker + 0x78, building + 0xA4):
        assert size == 2
        events.append(["cargo" if address == worker + 0x78 else "stock", value])
    elif address - 0x84 in logs:
        assert size == 2
        events.append(["source", value])


for target in (0x4A7860, 0x496750, 0x4D4040, 0x494D10, 0x4E9D80, 0x493F10, 0x493910, 0x48A050):
    cpu.hook_add(UC_HOOK_CODE, visit, begin=target, end=target)
cpu.hook_add(UC_HOOK_MEM_WRITE, observe, begin=building, end=worker + 255)
cpu.hook_add(UC_HOOK_MEM_WRITE, observe, begin=logs[0], end=logs[-1] + 255)


def delivery(stock, cargo, model=13):
    # Reuse the producer fixture with a zero-stock setup visit. It never
    # supplies a class-4 allocation except when the launch controller asks.
    fixture_case = run("setup", 0, player_type=2, model=model, worker_ticks=0)
    assert not fixture_case["events"]
    write(building + 0x24, "H", 61)
    write(0x890390 + 61 * 4, "I", building)
    write(building + 0xA4, "h", stock)
    write(worker + 0x89, "H", 61)
    write(worker + 0x78, "h", cargo)
    write(worker + 0x76, "H", 16)
    write(worker + 0xA8, "BB", 5, 1)
    events.clear()
    vehicle = read(0x5A7259 + model * 76, "B")
    capacity = read(0x5A7938 + vehicle * 23 + 0x13, "h")
    amount = max(0, min(cargo, capacity - stock))
    for counter in range(1, 9):
        write(worker + 0x2E, "B", counter)
        call(0x4DA5B0, worker)
        assert read(worker + 0x70, "h") == 8 - counter
        assert read(worker + 0xA9, "B") == int(counter < 8)
        assert read(worker + 0x78, "h") == cargo - (amount if counter == 8 else 0)
        assert read(building + 0xA4, "h") == stock + (amount if counter == 8 else 0)
    assert events.count(["fetch", 5]) == 8
    assert events.count(["transfer", cargo]) == 1
    writes = [e for e in events if e[0] in ("cargo", "stock")]
    assert writes == ([["cargo", cargo - amount], ["stock", stock + amount]] if amount else [])
    result = dict(model=model, vehicle=vehicle, capacity=capacity, before=[stock, cargo],
                  after=[stock + amount, cargo - amount], visits=events.copy())
    if model == 13:
        call(0x406600, building)
        launch = stock + amount >= capacity
        assert read(building + 0xA4, "h") == (0 if launch else stock + amount)
        assert read(building + 0xA6, "B") == int(not launch)
        assert [e[0] for e in fixture_case["events"]].count("board") == int(launch)
        result["launch"] = fixture_case["events"]
    return result


def admission(angle, approach):
    # Supply the last arrival for command 8, not the admission or restart.
    # Model 13, object 83 and the anchor are from Mission 15 building 120.
    run("admission", 0, occupant=False, player_type=2)
    write(building + 0x24, "HH", 120, angle)
    write(building + 0x2F, "B", 0)
    write(building + 0x33, "H", 83)
    write(building + 0x7A, "HH", 53248, 5632)
    write(building + 0x9C, "H", 8)
    write(0x890390 + 120 * 4, "I", building)
    write(0x890390 + 76 * 4, "I", worker)
    write(worker + 0x24, "H", 76)
    write(worker + 0x2A, "BBBB", 1, 2, 10, 5)
    write(worker + 0x89, "H", 120)
    write(worker + 0x70, "h", 256)
    # Only the authored angle starts with the observed restart bit already set.
    assignment = 0x110 if angle == 1536 else 0
    write(worker + 0x76, "H", assignment)
    write(worker + 0xA8, "BB", 99, 1)  # stale phase and fetch bit must be replaced
    call(0x404420, building, worker + 0x4F)
    cpu.mem_write(worker + 0x3D, bytes(cpu.mem_read(worker + 0x4F, 4)))
    events.clear()

    def visit_command(counter):
        write(worker + 0x2E, "B", counter)
        call(0x434610, worker)
        assert not cpu.reg_read(UC_X86_REG_EAX) & 255
        assert read(building + 0x86, "H") == 76 and read(building + 0xA6, "B") == 1
        return [read(worker + offset, fmt) for offset, fmt in
                [(0x2D, "B"), (0xA8, "B"), (0xA9, "B"), (0x70, "h"), (0x76, "H"), (0x1C, "h")]]

    admitted = visit_command(138)
    assert admitted == [10, 99, 1, 256, assignment, 0]
    started = visit_command(139)
    assert started == [11, 47, 0, 0, 0, 70]
    goals = [read(worker + offset, "H") for offset in range(0x4F, 0x5B, 2)]
    assert goals == list(approach) * 3
    advanced = visit_command(140)
    assert advanced == [11, 48, 0, 0, 16, 70]
    assert events == [["pose", 21]]
    return dict(angle=angle, admitted=admitted, started=started, goals=goals, advanced=advanced)


def dock_clock():
    # First worker is fetching. Supply the second worker's dock phase and
    # last positive tick without advancing a whole campaign to this point.
    run("dock-clock", 0, working=False, occupant_count=2, player_type=2, worker_ticks=32767)
    dock = fixture["workers"][1]
    write(building + 0x24, "H", 61)
    write(0x890390 + 61 * 4, "I", building)
    write(dock + 0x89, "H", 61)
    write(dock + 0xA8, "BBB", 49, 0, 3)
    ticks = [read(dock + 0x70, "h")]
    for remaining in (2, 1):
        call(0x4DA5B0, dock)
        call(0x406600, building)
        assert read(dock + 0xA8, "B") == 49 and read(dock + 0xAA, "B") == remaining
        ticks.append(read(dock + 0x70, "h"))
    assert ticks == [32767, -32768, -32767]
    return ticks


def scheduled(supply, initial=300, fresh=False, tree=0):
    # Compare near-dispatch controls and newly staffed, empty workshops.
    r = run("fresh" if fresh else "worker-79", initial, player_type=2, worker_ticks=0 if fresh else 79)
    assert r["worker"]["workState"] == 0
    write(building + 0x24, "H", 61)
    write(0x890390 + 61 * 4, "I", building)
    write(worker + 0x89, "H", 61)
    if fresh:
        write(worker + 0x76, "H", 0x100)
    else:
        write(worker + 0xA8, "BBB", 0x31, 0, 2)
    write(0x89D178, "I", 123)
    outside = 0x2017000
    call(0x4044B0, building, outside)
    x, y = read(outside, "H"), read(outside + 2, "H")
    # Reset the native search pool and grid. No candidate records are seeded.
    cpu.mem_write(0x8A03E4, bytes(16384 * 16))
    cpu.mem_write(0x89290D, bytes(192))
    call(0x493A40)
    center = ((x >> 8) | (y & 0xFF00)) & 0xFEFE
    search = (center + 8) & 0xFCFC
    write(building + 0x66, "b", -1)
    other = 0x8A03E4 + ((search >> 9) * 128 + ((search >> 1) & 127)) * 16
    write(other, "I", 8)
    cell = 0x8A03E4 + ((y >> 9) * 128 + (x >> 9)) * 16
    write(cell, "I", 8)
    write(0x890390, "I", 0)
    write(cell + 6, "H", 62 if supply else 0)
    for i, log in enumerate(logs):
        cpu.mem_write(log, bytes(256))
        write(0x890390 + (62 + i) * 4, "I", log if i < supply else 0)
        if i < supply:
            write(log + 0x20, "H", 63 + i if i + 1 < supply else 0)
            write(log + 0x24, "H", 62 + i)
            write(log + 0x2A, "BBB", 5, 11, 4)
            write(log + 0x3D, "HH", x, y)
            write(log + 0x84, "h", 100)
    if tree:
        assert not supply
        log = logs[0]
        write(other + 6, "H", 62)
        write(0x890390 + 62 * 4, "I", log)
        write(log + 0x24, "H", 62)
        write(log + 0x2A, "BBB", 5, 1, 4)
        write(log + 0x33, "h", 13)
        write(log + 0x3D, "HH", ((search & 255) + 1) << 8, (search & 0xFF00) + 256)
        write(log + 0x84, "h", tree)
    events.clear()
    steps = []
    spent = 0
    for counter in range(1, 701 if fresh else 42):
        if counter > 1:
            # Supply arrival at the preceding requested position.
            write(worker + 0x3D, "I", read(worker + 0x4F, "I"))
        write(worker + 0x2E, "B", counter & 255)
        call(0x4DA5B0, worker)
        call(0x406600, building)
        call(0x493AF0)
        # 004ef180 is intercepted. Unlink only a spent head whose deletion
        # was requested. Do not replenish, move or credit any stock here.
        if tree and not spent and not read(logs[0] + 0x84, "h"):
            assert ["delete", logs[0]] in r["events"]
            write(other + 6, "H", 0)
            spent += 1
        if spent < supply and not read(logs[spent] + 0x84, "h"):
            assert ["delete", logs[spent]] in r["events"]
            assert read(cell + 6, "H") == 62 + spent
            write(cell + 6, "H", read(logs[spent] + 0x20, "H"))
            spent += 1
        wood = sum(read(log + 0x84, "h") for log in logs)
        steps.append([counter, read(worker + 0xA8, "B"), read(worker + 0xA9, "B"),
                      read(worker + 0x70, "h"), read(worker + 0x1C, "h"),
                      wood, read(worker + 0x78, "h"), read(building + 0xA4, "h")])
        if not read(building + 0xA6, "B"):
            break
        assert sum(steps[-1][-3:]) == initial + 100 * supply + tree
    loads = supply + tree // 100
    launched = initial + 100 * loads == 400
    assert spent == supply + bool(tree)
    assert events.count(["pickup", 100]) == events.count(["transfer", 100]) == loads
    expected = []
    for load in range(1, loads + 1):
        expected.extend([["source", tree - 100 * load if tree else 0], ["cargo", 100],
                         ["cargo", 0], ["stock", initial + 100 * load]])
    if launched:
        expected.append(["stock", 0])
    assert [e for e in events if e[0] in ("source", "cargo", "stock")] == expected
    if tree:
        assert ["route-cost", center, search] in events
        assert events.count(["query"]) >= loads
        assert events.count(["cue", 1]) == loads
        assert events.count(["route", ((search & 255) + 1) << 8, (search & 0xFF00) + 256]) == loads
    assert [e[1] for e in events if e[0] == "loose" and e[1]] == list(range(62, 62 + supply))
    assert [e for e in r["events"] if e[0] == "board"] == (
        [["board", worker, fixture["boat"]]] if launched else [])
    assert steps[0][4] == 70
    leaving = next(i for i, step in enumerate(steps) if step[2] == 1)
    assert steps[leaving][1:5] == [31, 1, 80, 70] and steps[leaving + 1][4] == 0
    assert steps[-1][-3:] == [0, 0, 0 if launched else initial + 100 * loads]
    if not launched:
        assert ["query"] in events and read(building + 0xA6, "B") == 1
    return dict(logCount=supply, treeStock=tree, initialStock=initial, steps=steps,
                events=events.copy(), producer=r["events"])


tables = {
    "data/mwsearch.dat": "0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0",
    "objects/objs0-2.dat": "e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d",
    "objects/shapes.dat": "ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849",
}
for source, digest in tables.items():
    data = (fixture["EXE"].parent / source).read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    if source == "data/mwsearch.dat":
        cpu.mem_write(0x8929CD, data)
controls = [delivery(stock, cargo) for stock, cargo in
            [(0, 0), (0, 100), (299, 100), (300, 100), (399, 100), (400, 100)]]
controls.extend(delivery(stock, 100, model) for model, stock in ((15, 250), (16, 950)))
print(json.dumps(dict(executableSha256=fixture["identity"]["sha256"],
                      constantsSha256=balance, raw=raw, configured=configured, launches=launches,
                      tables=tables, dockClock=dock_clock(),
                      stepFields=["visit", "phase", "fetching", "timer", "support", "source", "cargo", "stock"],
                      scheduled=[scheduled(0), scheduled(1)] + [scheduled(n, 0, True) for n in (0, 3, 4)],
                      trees=[scheduled(0, 0, True, tree) for tree in (300, 400)],
                      supplied=fixture["report"]["suppliedLeaves"] + [
                          "00494d10 accepts original candidate cost", "004d4040 pose output",
                          "004e9d80 route and next-visit arrival", "0048a050 sound",
                          "004ef180 unlink spent source after delete request",
                          "supplied objects and grid, worker then producer then search per visit"],
                      controls=controls,
                      admissionFields=["substate", "phase", "fetching", "timer", "assignment", "support"],
                      admission=[admission(angle, target) for angle, target in [
                          (1536, (52992, 5888)), (0, (53504, 6464)),
                          (512, (54016, 5888)), (1024, (53504, 5376))]]), indent=2))
