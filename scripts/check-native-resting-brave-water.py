"""Check native water entry (004d32b0) for resting Brave 129, turns 206-222."""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

from unicorn import UC_HOOK_CODE, UcError
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

from decomp import configure_native_constants, native_cpu

exe = Path(sys.argv[1])
digest = hashlib.sha256(exe.read_bytes()).hexdigest()
assert digest == "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
cpu, _ = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x20000)
p, stack, stop = 0x2000000, 0x201e000, 0x201f000

TURN = 205
OBSERVED = {
    "id": 129, "class": 1, "model": 2, "state": 19, "previousState": 17, "substate": 5,
    "tribe": 0, "x": 52480, "y": 40371, "h": 0, "velocity": {"x": 0, "y": -70, "z": -109},
    "counter": 205, "physics": 2, "flags2": 659456, "flags4": 671088896,
    "flags3": 262144, "angle": 1024, "heading": 1024, "speed": 0,
    "anchorX": 52480, "anchorY": 41216,
    "goalX": 52480, "goalY": 41216, "destinationX": 52480, "destinationY": 41216,
    "target": 0, "vehicle": 0, "life": 1000, "renderFlags": 384,
    "recoveryCounter": 5,
}
EXPECTED = [  # turn, x, y, h, state, life
    (206, 52480, 40334, 0, 2, 1000), (207, 52451, 40305, -16, 2, 1000),
    (208, 52422, 40276, -32, 2, 1000), (209, 52393, 40247, -48, 2, 1000),
    (210, 52364, 40218, -64, 2, 1000), (211, 52335, 40189, -80, 2, 1000),
    (212, 52306, 40160, -96, 2, 1000), (213, 52277, 40131, -112, 2, 1000),
    (214, 52248, 40102, -128, 2, 1000), (215, 52219, 40073, -144, 2, 1000),
    (216, 52247, 40044, -160, 2, 1000), (217, 52218, 40015, -176, 2, 1000),
    (218, 52246, 39986, -192, 2, 1000), (219, 52217, 39957, -208, 2, 1000),
    (220, 52245, 39928, -224, 2, 1000), (221, 52212, 39905, -240, 2, 1000),
    (222, 52179, 39882, -256, 3, 0),
]

def write(addr, fmt, *values):
    cpu.mem_write(addr, struct.pack("<" + fmt, *values))

def read(addr, fmt):
    return struct.unpack("<" + fmt, cpu.mem_read(addr, struct.calcsize("<" + fmt)))[0]

terrain = subprocess.check_output(["node", "--input-type=module", "-e", """
import {createWorld, tick, command, setSelection, cast} from './app/model.ts';

const w = createWorld(8, 'scalable');
tick(w, 160 / 12);
setSelection(w, [129]);
command(w, {x: -59, z: 87});
tick(w, 30 / 12);
const shaman = w.units.find(u => u.kind === 'shaman' && u.team === 'blue');
setSelection(w, [shaman.id]);
if (!cast(w, 'blast', {x: -59, z: 85})) throw new Error('blast cast failed');
tick(w, 15 / 12);
const u = w.units.find(u => u.id === 129);
if (!u || !u.flight) throw new Error('brave 129 flight snapshot missing before export');
if (u.flight !== u.native) throw new Error('brave 129 flight is not u.native');
const {land} = w;
console.log(JSON.stringify({
  mask: Array.from(land.walkMasks[0]),
  rows: Array.from(land.heights, (h, i) => [h, land.flags[i], land.categories[i], land.buildingIds[i]]),
  person: u.flight,
  gameFlags: w.manaWorld.gameFlags,
  turn: w.turn,
}));
"""])
land = json.loads(terrain)
game_flags = land.get("gameFlags")
assert game_flags == 0, ("gameFlags", game_flags)

assert land.get("turn") == TURN, ("turn", land.get("turn"))
assert len(land["rows"]) == 128*128, ("rows", len(land["rows"]))
person = land.get("person")
assert isinstance(person, dict), ("u.flight", person)

mismatch = {k: (person.get(k), v) for k, v in OBSERVED.items()
            if type(person.get(k)) is not type(v) or person.get(k) != v}
assert not mismatch, ("exported u.flight differs from observed snapshot", mismatch)

for i, (height, flags, category, building) in enumerate(land["rows"]):
    write(0x8a03e4 + 16*i, "IhHHxxB", flags, height, 0, building & 65535, category)
write(0x96aa74, "I", 0x96aaba)
cpu.mem_write(0x96aaba, bytes(land["mask"]))
o = OBSERVED
assert read(0x5a7066 + o["model"]*50,"B") == o["physics"]
write(0x890390 + 4*o["id"], "I", p)
for model in range(1, 9):
    assert read(0x5a706a + model*50, "h") == -16
    assert read(0x5a706c + model*50, "h") == -256

def cell(x, y):
    return 0x8a03e4 + 16*((y >> 9)*128 + (x >> 9))

# Registry: person 129 is the only occupant of its current cell.
write(cell(o["x"], o["y"]) + 6, "H", o["id"])
write(0x89d1c8 + 0x24, "HH", 0, 0)
write(0x89d1c8 + 0x32, "H", 0)
write(0x89d178, "I", 0)
write(0x89d17c, "I", game_flags & 0xffffffff)

cpu.mem_write(p, bytes(256))
v = person["velocity"]
fields = {**person, "vx": v["x"], "vy": v["y"], "vz": v["z"], "maxLife": 1000}
for offset, fmt, key in [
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
]:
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

def shown_events():
    return [[f"{a:#x}", f"{b:#x}", c] for a, b, c in events]

rows, trace = [], []
for turn in range(TURN + 1, TURN + 18):
    events.clear()
    write(0x89d188, "I", turn)
    write(p+0x2e, "B", turn & 255)
    write(stack, "II", stop, p)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    failure = None
    try:
        cpu.emu_start(0x4d32b0, stop, count=200000)
    except UcError as error:
        failure = str(error)
    eip = cpu.reg_read(UC_X86_REG_EIP)
    if failure is not None or eip != stop:
        print(f"FAIL turn {turn} EIP {eip:#x}", failure or "instruction cap reached",
              json.dumps(shown_events()))
        sys.exit(1)
    x, y, h = struct.unpack("<HHh", cpu.mem_read(p+0x3d, 6))
    state = read(p+0x2c, "B")
    rows.append((turn, x, y, h, state, read(p+0x6e, "h")))
    trace += [(turn, *event) for event in events]
    if state != 2:
        break

assert rows == EXPECTED, ("progression mismatch or early exit", rows)
sound_calls = [(t, b) for t, a, b, c in trace if a == 0x48a050 and c == 17]
splash_calls = [t for t, a, b, c in trace if a == 0x4ed8a0 and (b & 255, c & 255) == (7, 65)]
assert sound_calls == [(206, p)], ("entry sound 17", sound_calls)
assert splash_calls == [206], ("splash allocation 7/65", splash_calls)
print(f"OK resting Brave water: turns {TURN + 1}-{TURN + 17} match, entry sound 17 once, "
      f"splash 7/65 once, terrain sha256 {hashlib.sha256(terrain).hexdigest()}")
