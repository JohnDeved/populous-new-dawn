"""Non-recording 004da5b0 -> 00496750 -> 004a7860 -> 00406600 controls.

Compare direct phase-5 deliveries with a single working occupant scheduled
by the original producer. Workshop, worker, entrance stock, arrivals, fallback
search misses, counters and visit order are supplied. No production rate.
Run from the root with the documented native environment and d3dpoptb.exe.
"""
import contextlib
import hashlib
import io
import json
from pathlib import Path
import runpy

from unicorn import UC_HOOK_CODE, UC_HOOK_MEM_WRITE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import configure_native_constants

with contextlib.redirect_stdout(io.StringIO()):
    fixture = runpy.run_path(str(Path(__file__).with_name("check-native-boat-house.py")))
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
    elif address == 0x493910:
        result = 1
        events.append(["search-miss"])
    elif address == 0x48A050:
        events.append(["cue", read(sp + 8, "H")])
    elif address == 0x4D4040:
        events.append(["pose", read(sp + 8, "H")])
    else:
        assert address == 0x4935C0
        events.append(["refresh"])
    c.reg_write(UC_X86_REG_EAX, result)
    c.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


def observe(_cpu, _access, address, size, value, _user):
    if address in (worker + 0x78, building + 0xA4):
        assert size == 2
        events.append(["cargo" if address == worker + 0x78 else "stock", value])


for target in (0x4A7860, 0x496750, 0x4D4040, 0x4935C0, 0x4E9D80, 0x493F10, 0x493910, 0x48A050):
    cpu.hook_add(UC_HOOK_CODE, visit, begin=target, end=target)
cpu.hook_add(UC_HOOK_MEM_WRITE, observe, begin=building, end=worker + 255)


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


def scheduled(supply, initial=300, fresh=False):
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
    cell = 0x8A03E4 + ((y >> 9) * 128 + (x >> 9)) * 16
    cpu.mem_write(cell, bytes(16))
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
        # 004ef180 is intercepted. Unlink only a spent head whose deletion
        # was requested. Do not replenish, move or credit any stock here.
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
        assert sum(steps[-1][-3:]) == initial + 100 * supply
    launched = initial + 100 * supply == 400
    assert spent == supply
    assert events.count(["pickup", 100]) == events.count(["transfer", 100]) == supply
    assert [e[1] for e in events if e[0] == "stock"] == [
        *range(initial + 100, initial + 100 * supply + 1, 100), *([0] if launched else [])
    ]
    assert [e[1] for e in events if e[0] == "loose" and e[1]] == list(range(62, 62 + supply))
    assert [e for e in r["events"] if e[0] == "board"] == (
        [["board", worker, fixture["boat"]]] if launched else [])
    assert steps[0][4] == 70
    leaving = next(i for i, step in enumerate(steps) if step[2] == 1)
    assert steps[leaving][1:5] == [31, 1, 80, 70] and steps[leaving + 1][4] == 0
    assert steps[-1][-3:] == [0, 0, 0 if launched else initial + 100 * supply]
    if not launched:
        assert ["search-miss"] in events and read(building + 0xA6, "B") == 1
    return dict(supply=supply, steps=steps, events=events.copy(), producer=r["events"])


controls = [delivery(stock, cargo) for stock, cargo in
            [(0, 0), (0, 100), (299, 100), (300, 100), (399, 100), (400, 100)]]
controls.extend(delivery(stock, 100, model) for model, stock in ((15, 250), (16, 950)))
print(json.dumps(dict(executableSha256=fixture["identity"]["sha256"],
                      constantsSha256=balance, raw=raw, configured=configured, launches=launches,
                      stepFields=["visit", "phase", "fetching", "timer", "support", "loose", "cargo", "stock"],
                      scheduled=[scheduled(0), scheduled(1)] + [scheduled(n, 0, True) for n in (0, 3, 4)],
                      supplied=fixture["report"]["suppliedLeaves"] + [
                          "004935c0 search refresh", "004d4040 pose output",
                          "004e9d80 route and next-visit arrival", "00493910 fallback miss",
                          "0048a050 sound", "004ef180 unlink spent log after delete request"],
                      controls=controls), indent=2))
