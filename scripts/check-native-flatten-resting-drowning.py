"""Compare Mission 23 Brave 217 against dispatcher 004d32b0 on turns 7537-7568.

Supply port terrain, mask, game flags and notification bit 4 through 7552.
Supply the turn and person counter each visit. The one-person registry has
a fixed tribe view. Intercept animation, audio and effect allocation only.
"""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

from unicorn import UC_HOOK_CODE, UcError
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

ID, TURN, PORT_END, END, BUDGET, CELLS = 217, 7536, 7552, 7568, 200000, 128*128
LAYOUT = [
    (0x0c, "I", "flags2"), (0x10, "I", "flags4"), (0x14, "I", "flags3"),
    (0x24, "H", "id"), (0x26, "H", "angle"), (0x2a, "B", "class"), (0x2b, "B", "model"),
    (0x2c, "B", "state"), (0x2d, "B", "substate"), (0x2e, "B", "counter"),
    (0x2f, "B", "tribe"), (0x30, "B", "physics"), (0x33, "H", "object"),
    (0x35, "H", "renderFlags"), (0x3a, "B", "draw"), (0x3c, "B", "palette"),
    (0x3d, "H", "x"), (0x3f, "H", "y"), (0x41, "h", "h"),
    (0x49, "h", "vx"), (0x4b, "h", "vy"), (0x4d, "h", "vz"),
    (0x4f, "H", "goalX"), (0x51, "H", "goalY"), (0x53, "H", "destinationX"),
    (0x55, "H", "destinationY"), (0x57, "H", "turnAngle"), (0x59, "H", "turnY"),
    (0x5d, "H", "heading"), (0x5f, "h", "speed"), (0x65, "B", "recoveryCounter"),
    (0x68, "H", "anchorX"), (0x6a, "H", "anchorY"), (0x6c, "h", "maxLife"),
    (0x6e, "h", "life"), (0x76, "H", "assignment"), (0x7d, "B", "previousState"),
    (0x7e, "b", "slowTurn"), (0x80, "H", "formationCell"), (0x82, "B", "anchorFlags"),
    (0x87, "H", "stateObject"), (0x9f, "H", "vehicle"), (0xab, "B", "formationDelay"),
    (0xb0, "B", "damageAttacker"),
]
OFF = {key: (offset, fmt) for offset, fmt, key in LAYOUT}
KEYS = ("x", "y", "h", "state", "previousState", "life")
PIN_KEYS = KEYS + ("vz",)
PINNED = {  # native x y h state previousState life vz (flags ignored)
    7540: (16636, 12957, 97, 19, 17, 1000, -99), 7541: (16634, 12860, 68, 19, 17, 1000, -97),
    7546: (16634, 12405, 3, 17, 19, 1000, -87), 7547: (16634, 12320, 0, 17, 19, 1000, -85),
    7548: (16634, 12409, 1, 17, 19, 1000, 89), 7551: (16634, 12670, 1, 17, 19, 1000, 85),
    7552: (16634, 12753, 0, 2, 17, 1000, 83), 7553: (16653, 12787, -16, 2, 17, 1000, 83),
    7560: (16729, 12803, -128, 2, 17, 1000, 83), 7567: (16805, 12819, -240, 2, 17, 1000, 83),
    7568: (16805, 12779, -256, 3, 2, 0, 83),
}

ROUTE = """
import {createWorld, tick, command, setSelection, cast, SPELLS} from './app/model.ts';
import {rightClickSpellCharging} from './app/spell-charging.ts';

const fail = m => { throw new Error(m); };
const w = createWorld(23, 'scalable');
const step = (n, turn) => {
  for (let i = 0; i < n; i++) tick(w, 1 / 12);
  if (w.turn !== turn) fail('turn ' + w.turn + ' != ' + turn);
};
tick(w, 160 / 12);
if (w.turn !== 160) fail('turn ' + w.turn + ' != 160');
const flatten = SPELLS.find(s => s.id === 'flatten');
if (!flatten) fail('flatten spell missing');
if (!rightClickSpellCharging(w, flatten, {ctrlKey: true, shiftKey: false})) fail('focus rejected');
step(7344, 7504);
if (!w.units.some(v => v.id === 217)) fail('brave 217 missing at 7504');
if (w.shots.flatten !== 1) fail('expected one Flatten shot');
setSelection(w, [217]);
if (!command(w, {x: 57, z: -59})) fail('move rejected');
step(24, 7528);
if (w.units.find(v => v.id === 212)?.kind !== 'shaman') fail('unit 212 is not a shaman');
setSelection(w, [212]);
const pre = Array.from(w.land.heights);
if (!cast(w, 'flatten', {x: 57, z: -55})) fail('flatten cast not accepted');
step(8, 7536);

const prim = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v === null || typeof v !== 'object'));
const rowsNow = () => { const L = w.land; return Array.from(L.heights, (h, i) => [h, L.flags[i], L.categories[i], L.buildingIds[i]]); };
const maskNow = () => Array.from(w.land.walkMasks[0]);
const u = w.units.find(v => v.id === 217);
if (!u || !u.native || !u.native.velocity) fail('brave 217 native/velocity missing at 7536');
const held = u.native;
const snap = () => {
  const v = w.units.find(x => x.id === 217);
  if ((v && v !== u) || u.native !== held) fail('Brave 217 changed owner');
  return {present: !!v, native: prim(held)};
};
let rows = rowsNow(), mask = maskNow();
const out = {
  turn: w.turn, rows, mask, gameFlags: w.manaWorld.gameFlags,
  person: {...prim(u.native), velocity: prim(u.native.velocity)},
  preCast: pre.flatMap((h, i) => h !== w.land.heights[i] ? [i] : []),
  others: w.units.filter(v => v !== u && v.native && Number.isInteger(v.native.x) && Number.isInteger(v.native.y))
    .map(v => [v.id, v.native.x, v.native.y]),
  turns: [],
};
for (let t = 7537; t <= 7568; t++) {
  step(1, t);
  const d = {turn: t, port: snap()};
  if (t <= 7552) {
    const r = rowsNow(), m = maskNow();
    Object.assign(d, {gameFlags: w.manaWorld.gameFlags,
      cells: r.flatMap((c, i) => c.some((x, k) => x !== rows[i][k]) ? [[i, ...c]] : []),
      masks: m.flatMap((x, i) => x !== mask[i] ? [[i, x]] : [])});
    rows = r; mask = m;
  }
  out.turns.push(d);
}
console.log(JSON.stringify(out));
"""

assert len(sys.argv) == 2, "usage: python -B script EXE"
exe = Path(sys.argv[1])
digest = hashlib.sha256(exe.read_bytes()).hexdigest()
assert digest == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f", ("unexpected EXE", digest)
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x20000)
p, stack, stop = 0x2000000, 0x201e000, 0x201f000

def write(addr, fmt, *values):
    cpu.mem_write(addr, struct.pack("<" + fmt, *values))

def read(addr, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(addr, struct.calcsize("<" + fmt)))[0]

def cell(x, y):
    return 0x8a03e4 + 16*((y >> 9)*128 + (x >> 9))

raw = subprocess.check_output(["node", "--input-type=module", "-e", ROUTE])
land = json.loads(raw)
print("Input SHA-256", hashlib.sha256(raw).hexdigest())
o, turns = land["person"], {d["turn"]: d for d in land["turns"]}
assert land["turn"] == TURN, ("turn", land["turn"])
assert len(land["rows"]) == CELLS, ("rows", len(land["rows"]))
assert [d["turn"] for d in land["turns"]] == list(range(TURN + 1, END + 1)), "port turn sequence"
assert type(land["gameFlags"]) is int, ("gameFlags", land["gameFlags"])
for t, d in turns.items():
    assert ("cells" in d) == (t <= PORT_END), ("terrain deltas must stop at 7552", t)
    if t <= PORT_END:
        assert all(0 <= c[0] < CELLS for c in d["cells"]), ("cell index out of range", t)
        assert all(0 <= i < len(land["mask"]) for i, _ in d["masks"]), ("mask index out of range", t)
        assert type(d["gameFlags"]) is int, ("gameFlags", t)
presence = [t for t, d in turns.items() if d["port"]["present"] != (t < END)]
assert not presence, ("port Brave must be present through 7567 and absent at 7568", presence)

vel = o.get("velocity") or {}
assert (o.get("id"), o.get("class"), o.get("model")) == (ID, 1, 2), ("not the template Brave mapping", o)
assert o.get("maxLife") in (None, 1000), ("maxLife", o.get("maxLife"))
fields = {**o, "vx": vel.get("x"), "vy": vel.get("y"), "vz": vel.get("z"), "maxLife": 1000}
bad = sorted(k for _, _, k in LAYOUT if type(fields.get(k)) is not int)
assert not bad, ("u.native fields (incl. velocity, life) missing or non-integer", bad)
assert o["counter"] & 255 == TURN & 255, ("counter not turn-aligned; supplied counter unproven", o["counter"])

home = cell(o["x"], o["y"])
crowd = [v for v in land["others"] if cell(v[1], v[2]) == home]
assert not crowd, ("registry assumes Brave 217 is sole occupant of its cell", crowd)
cx, cy = o["x"] >> 9, o["y"] >> 9
corners = {((cy + b) & 127)*128 + ((cx + a) & 127) for a in (0, 1) for b in (0, 1)}
early = sorted(corners & set(land["preCast"]))
assert not early, ("terrain under Brave changed before 7536 snapshot", early)

for i, (height, flags, category, building) in enumerate(land["rows"]):
    write(0x8a03e4 + 16*i, "IhHHxxB", flags, height, 0, building & 65535, category)
write(0x96aa74, "I", 0x96aaba)
cpu.mem_write(0x96aaba, bytes(land["mask"]))
assert read(0x5a7066 + o["model"]*50, "B") == o["physics"], "physics byte"
write(0x890390 + 4*ID, "I", p)
for model in range(1, 9):
    assert read(0x5a706a + model*50, "h") == -16 and read(0x5a706c + model*50, "h") == -256, ("model table", model)
write(home + 6, "H", ID)
write(0x89d1c8 + 0x24, "HH", 0, 0)
write(0x89d1c8 + 0x32, "H", 0)
write(0x89d178, "I", 0)
write(0x89d17c, "I", land["gameFlags"] & 0xffffffff)
cpu.mem_write(p, bytes(256))
for offset, fmt, key in LAYOUT:
    write(p + offset, fmt, fields[key])

events = []
def hook(cpu, addr, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    events.append((addr, read(sp+4, "I"), read(sp+8, "I") & 65535))
    if addr == 0x4d4040:
        write(p+0x35, "H", read(p+0x35, "H") | 256)
    cpu.reg_write(UC_X86_REG_EAX, 0)
    cpu.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    cpu.reg_write(UC_X86_REG_ESP, sp+4)

for addr in (0x4d4040, 0x48a050, 0x4ed8a0):
    cpu.hook_add(UC_HOOK_CODE, hook, begin=addr, end=addr)

native, calls = {}, {}
for turn in range(TURN + 1, END + 1):
    if turn <= PORT_END:
        d = turns[turn]
        for i, height, flags, category, building in d["cells"]:
            a = 0x8a03e4 + 16*i
            write(a, "Ih", flags, height)
            write(a + 8, "H", building & 65535)
            write(a + 12, "B", category)
        for i, m in d["masks"]:
            write(0x96aaba + i, "B", m)
        write(0x89d17c, "I", d["gameFlags"] & 0xffffffff)
        write(p+0x0c, "I", read(p+0x0c, "I") | 4)
    events.clear()
    write(0x89d188, "I", turn)
    write(p+0x2e, "B", turn & 255)
    write(stack, "II", stop, p)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    try:
        cpu.emu_start(0x4d32b0, stop, count=BUDGET)
    except UcError as error:
        raise AssertionError(("native dispatch faulted", turn, hex(cpu.reg_read(UC_X86_REG_EIP)), str(error)))
    eip = cpu.reg_read(UC_X86_REG_EIP)
    assert eip == stop, ("dispatcher did not return within budget", turn, hex(eip))
    native[turn] = {k: read(p + OFF[k][0], OFF[k][1]) for k in PIN_KEYS}
    calls[turn] = list(events)

assert sorted(native) == list(range(TURN + 1, END + 1)), "native turn coverage"
for t, want in PINNED.items():
    got = tuple(native[t][k] for k in PIN_KEYS)
    assert got == want, ("pinned native row changed", t, dict(zip(PIN_KEYS, got)))
cue = [(t, b) for t, events in calls.items() for a, b, c in events if a == 0x48a050 and c == 17]
splash = [t for t, events in calls.items() for a, b, c in events
          if a == 0x4ed8a0 and (b & 255, c & 255) == (7, 65)]
assert cue == [(PORT_END, p)], ("cue 17", cue)
assert splash == [PORT_END], ("splash 7/65", splash)
diff = [(t, k, native[t][k], turns[t]["port"]["native"].get(k)) for t in native for k in KEYS
        if native[t][k] != turns[t]["port"]["native"].get(k)]
assert not diff, ("native vs port divergence", diff[:12])

print(f"PASS brave {ID}: dispatcher returned within {BUDGET} on {len(native)} turns {TURN + 1}-{END}; "
      f"{'/'.join(KEYS)} match port; {len(PINNED)} pinned rows; port present to {END - 1}, absent {END}")
