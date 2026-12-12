"""Check owned Swamp inspection and the type-12 panel against original D3D.

From repo root: python scripts/check-native-swamp-panel.py EXE [pixels.json]
Optional JSON is a list of {kills, png} browser canvases (raw base64 PNG).
"""
from pathlib import Path
import hashlib
import sys

assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == (
    "3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f"
)
# Share the pinned atlas reader and hardware draw consumers, without
# executing the person-specific cases or their recording path.
source = Path(__file__).with_name("check-native-person-panel.py")
setup, boundary, _ = source.read_text().partition("\nimport random\n")
assert boundary
exec(compile(setup, str(source), "exec"))

def supplied(cpu, a, size, user):
    sp = cpu.reg_read(UC_X86_REG_ESP)
    args = struct.unpack("<II", cpu.mem_read(sp + 4, 8))
    trace.append((a, *args))
    cpu.reg_write(UC_X86_REG_EAX, {0x4edae0: 1, 0x4edbd0: effect, 0x4afff0: 0}[a])
    cpu.reg_write(UC_X86_REG_EIP, read(sp, "I"))
    cpu.reg_write(UC_X86_REG_ESP, sp + 4)

for a in (0x4edae0, 0x4edbd0, 0x4afff0):
    cpu.hook_add(UC_HOOK_CODE, supplied, begin=a, end=a)

# Original 0047ae00 after missed object and building picks. Supply one
# class-7/model-18 chain entry, secondary allocation and marker submission.
write(0x890398, "I", building)
write(0x890374, "I", building)
write(building+0x2a, "BBB", 7, 18, 19)
write(building+0x3a, "B", 52)
write(building+0x3d, "HHh", 24320, 6400, 103)
write(building+0x6c, "h", 31995)
write(building+0x70, "h", 4)
write(effect+0x24, "H", 1)
write(effect+0x2a, "BB", 10, 3)
write(0x892443, "I", panel+0x6000)
slot = 0x895fb9
trace = []
for picking, tribe, cursor in ((0,0,0x195d), (1,1,0x195d), (1,0,0x1962)):
    write(0x87caba, "HB", cursor, picking)
    write(0x89c6f0, "B", tribe)
    call(0x47ae00, 1, 1)
    assert not cpu.reg_read(UC_X86_REG_EAX) & 255 and not trace
write(0x89c6f0, "B", 0)
write(0x87caba, "HB", 0x195d, 1)
call(0x47ae00, 1, 1)
assert cpu.reg_read(UC_X86_REG_EAX) & 255 == 1
assert trace == [(0x4edae0,10,3), (0x4edbd0,10,3), (0x4afff0,building+0x3d,0)], trace
assert read(0x89c6cd,"H") == read(slot+12,"H") == 2
assert read(effect+0x70,"B") == 12 and read(slot+8,"h") == 0
assert read(slot+0x1c,"h") == 16 and read(slot+1,"b") == -1
print("PASS: 0047ae00 fallback, 0049a220 lookup, 00504060 admission, 00509000 offset and 3 misses")

cases = []
for kills in range(11):
    write(building+0x70, "h", kills)
    events = []
    call(0x504bc0, slot, building, 0, 0, slot+0x12, slot+0x14, 0, 0)
    width, height = read(slot+0x12, "h"), read(slot+0x14, "h")
    assert (width,height) == (96,62)
    # Native reports one row but submits the tail after both, at y=56.
    assert events[-1] == ["sprite",52,39,56,-1,False]
    cases.append(dict(kills=kills, expected=dict(width=width, height=56+hud["rects"]["52"]["h"], events=events)))

js = """
import { swampPanel } from './app/swamp-panel.ts'
console.log(JSON.stringify(Array.from({length:11}, (_,i) => swampPanel(i))))
"""
actual = json.loads(subprocess.check_output(["node","--input-type=module","-e",js], cwd=ROOT))
assert actual == [case["expected"] for case in cases]
print("PASS: all 11 count controls match 00504bc0 submissions")
if len(sys.argv) > 2:
    from panel_pixels import check_panel_pixels
    frames = json.loads(Path(sys.argv[2]).read_text())
    assert [frame["kills"] for frame in frames] == list(range(11))
    for frame, case in zip(frames,cases):
        frame["state"] = case
    check_panel_pixels(exe, frames, cases)
