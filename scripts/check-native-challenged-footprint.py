"""Compare 0043d7d0 with the command offered to a Brave over a friendly site.

Supply shapes, linked cell contents and alliances. Run the entire native query,
including shape enumeration and Spy disguise. No emulated calls are intercepted.
"""
import json
import struct
import subprocess
import sys
from itertools import product
from pathlib import Path

from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, load_native_shapes, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
cpu.mem_map(0x2000000, 0x40000)
load_native_shapes(cpu, exe, 0x2000000, 0x2004000)
site, first, second, stack, stop = 0x2010000, 0x2010100, 0x2010200, 0x203D000, 0x203E000
data = json.loads((ROOT / "app/original-shapes.json").read_text())
rules = json.loads((ROOT / "app/original-rules.json").read_text())


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack("<" + fmt, *values))


def person(address, fields, following):
    write(address + 0x20, "H", following)
    write(address + 0x2A, "BB", fields["class"], fields["model"])
    write(address + 0x2F, "B", fields["tribe"])
    write(address + 0x0C, "II", fields["flags2"], fields["flags4"])
    write(address + 0x9F, "H", fields["vehicle"])
    write(address + 0xB2, "B", fields["disguise"])


write(0x890390, "III", 0, first, second)
cpu.mem_write(0x8A03E4, bytes(16384 * 16))
cases, expected = [], []
for model, quadrant, complete, owner, anchor in product(
    (1, 4), range(4), (False, True), range(4), ((0, 0), (0xFE00, 0xFE00), (0x200, 0xE600))
):
    x, y = anchor
    obj = rules["buildingObjects"][model]
    shape_id = data["objects"][obj][quadrant]
    shape = data["shapes"][shape_id]
    ax, ay = (x // 256 - shape["x"]) & 255, (y // 256 - shape["y"]) & 255
    footprint = [(((ay + 2 * row) & 255) // 2) * 128 + ((ax + 2 * col) & 255) // 2
                 for row in range(shape["height"]) for col in range(shape["width"])
                 if data["cells"][shape["offset"] + row * shape["width"] + col] & 1]
    cpu.mem_write(site, bytes(256))
    if complete:
        write(site + 0x2A, "B", 2)
        write(site + 0x26, "H", quadrant * 512)
        write(site + 0x33, "h", obj)
        write(site + 0x7A, "HH", x, y)
    else:
        write(site + 0x68, "BB", ax, ay)
        write(site + 0x9B, "B", shape_id)
    opponent = (owner + 1) % 4
    hostile = {"class": 1, "model": 4, "tribe": opponent, "flags2": 0, "flags4": 0,
               "vehicle": 0, "disguise": 0}
    friendly = dict(hostile, tribe=owner)
    for variant in ("empty", "outside", "hostile", "linked", "own", "wild", "allied",
                    "scenery", "passenger", "model8", "hidden2", "hidden4", "spy", "revealed"):
        cell = footprint[-1] if variant != "outside" else (footprint[-1] + 8) % 16384
        changes = {
            "own": {"tribe": owner}, "wild": {"tribe": 255}, "scenery": {"class": 5},
            "passenger": {"vehicle": 12}, "model8": {"model": 8}, "hidden2": {"flags2": 65536},
            "hidden4": {"flags4": 4096}, "spy": {"model": 5, "disguise": owner << 6},
            "revealed": {"model": 5, "disguise": (owner << 6) | 1},
        }
        candidate = {**hostile, **changes.get(variant, {})}
        chain = [] if variant == "empty" else [candidate]
        if variant == "linked":
            chain.insert(0, friendly)
        for i, fields in enumerate(chain):
            person((first, second)[i], fields, 2 if not i and len(chain) == 2 else 0)
        alliances = 1 << opponent if variant == "allied" else 0
        write(0x9608B6 + owner, "B", alliances)
        head = 0x8A03E4 + cell * 16 + 6
        write(head, "H", int(bool(chain)))
        write(stack, "III", stop, site, owner)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(0x43D7D0, stop, count=100000)
        assert cpu.reg_read(UC_X86_REG_EIP) == stop
        result = cpu.reg_read(UC_X86_REG_EAX) & 255
        assert result == int(variant in ("hostile", "linked", "revealed")), (variant, result)
        write(head, "H", 0)
        cases.append(dict(obj=obj, quadrant=quadrant, complete=complete, owner=owner, x=x, y=y,
                          cell=cell, chain=chain, alliances=alliances, variant=variant))
        expected.append(19 if result else 8 if complete else 6)

js = """import {createWorld} from './app/model.ts'
import {liveCommandContext} from './app/live-command.ts'
import {teamForTribe} from './app/world-types.ts'
import {browserPosition} from './app/world-coordinates.ts'
let input = ''
for await (const chunk of process.stdin) input += chunk
const w = createWorld(1, 'scalable')
w.selected = [1]
w.shrines = []
w.vehicles = []
w.trees = []
console.log(JSON.stringify(JSON.parse(input).map(c => {
  const team = teamForTribe(c.owner)
  w.units = [{id:1, team, kind:'brave'}]
  w.outcome.alliances[c.owner] = c.alliances
  const b = {id:2, team, hp:1, object:c.obj, angle:c.quadrant*Math.PI/2,
    anchor:{x:c.x,y:c.y}, ...browserPosition(c), progress:c.complete ? 1 : 0}
  w.buildings = [b]
  const heads = new Uint16Array(16384)
  heads[c.cell] = Number(c.chain.length > 0)
  const objects = new Map(c.chain.map((p,i) => [i+1, {...p, id:i+1, cellNext:i+1<c.chain.length?i+2:0}]))
  w.objectCells = {heads,objects}
  return liveCommandContext(w,b)?.model
})))"""
run = subprocess.run(["node", "--input-type=module", "-e", js], cwd=ROOT, input=json.dumps(cases),
                     capture_output=True, text=True, check=True)
actual = json.loads(run.stdout)
assert len(actual) == len(expected)
for case, got, want in zip(cases, actual, expected):
    assert got == want, (case, got, want)
print(f"PASS: {len(cases)} plan and building contexts, {sum(m == 19 for m in expected)} challenged, {identity['sha256']}")
