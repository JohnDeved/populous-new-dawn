"""Exercise the valid-cache path through 004050c0, including all three predicates.

Supply the wood deficit, resident eligibility, assigned index and query result.
Intercept order allocation after a successful query. No actual order execution.
"""
import json
import struct
import subprocess
import sys
from itertools import product
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
from decomp import ROOT, configure_native_constants, load_native_shapes, native_cpu

exe = Path(sys.argv[1])
cpu, identity = native_cpu(exe)
configure_native_constants(cpu, exe)
cpu.mem_map(0x2000000, 0x40000)
load_native_shapes(cpu, exe, 0x2000000, 0x2004000)
hut, person, record, stack, stop = 0x2010000, 0x2011000, 0x2012000, 0x203D000, 0x203E000


def write(address, fmt, *values):
    cpu.mem_write(address, struct.pack('<' + fmt, *values))


def read(address, fmt):
    return struct.unpack('<' + fmt, cpu.mem_read(address, struct.calcsize('<' + fmt)))[0]


# 00494490 must count the next Hut's full cost exactly once. Supply one
# adjacent map reference and one loose pile at the actual outside point.
def invoke(address, *args):
    write(stack, 'I' * (1 + len(args)), stop, *args)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(address, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    return cpu.reg_read(UC_X86_REG_EAX)


pile = 0x2013000
write(0x890390, 'III', 0, hut, pile)
write(pile + 0x2A, 'BB', 5, 11)
write(0x89C661, 'I', 8)
neighbors = 0
for level, angle, stock in product((1, 2, 3), range(0, 2048, 512), (1, 299, 300, 301)):
    cpu.mem_write(0x8A03E4, bytes(16384 * 16))
    cpu.mem_write(hut, bytes(256))
    write(hut + 0x26, 'H', angle)
    write(hut + 0x2A, 'BBB', 2, level, 2)
    write(hut + 0x33, 'h', 130 + level)
    write(hut + 0x7A, 'HH', 32768, 32768)
    invoke(0x4044B0, hut, record)
    cell = ((read(record, 'H') >> 8) | (read(record + 2, 'H') & 0xFF00)) & 0xFEFE
    base = 0x8A03E4 + ((cell & 255) * 2 + (cell & 0xFF00)) * 4
    write(base + 16 + 8, 'H', 1)
    write(base + 6, 'H', 2)
    write(pile + 0x84, 'h', stock)
    protected = invoke(0x494490, cell, 0) & 255
    assert protected == (level < 3 and stock <= 300), (level, angle, stock, protected)
    neighbors += 1
print(f'PASS: {neighbors} neighbor stock decisions through 00494490 and 0040b4f0')
write(0x890390 + 8, 'I', 0)
cpu.mem_write(0x8A03E4, bytes(16384 * 16))


def leaf(c, addr, size, data):
    sp = c.reg_read(UC_X86_REG_ESP)
    value = 0
    if addr == 0x40B4F0:
        value = 300
    elif addr == 0x436B90:
        value = 1
    elif addr == 0x4935C0:
        events.append('refresh')
        write(read(sp + 4, 'I'), 'b', index)
    elif addr == 0x493910:
        assert read(sp + 4, 'i') == index
        assert read(sp + 12, 'I') == person
        assert read(sp + 16, 'B') == read(sp + 20, 'B') == 1
        events.append('query')
        value = status
    elif addr == 0x436C20:
        events.append('order')
    c.reg_write(UC_X86_REG_EAX, value)
    c.reg_write(UC_X86_REG_EIP, read(sp, 'I'))
    c.reg_write(UC_X86_REG_ESP, sp + 4)


for addr in (0x40B4F0, 0x436B90, 0x4935C0, 0x493910, 0x436C20):
    cpu.hook_add(UC_HOOK_CODE, leaf, begin=addr, end=addr)

write(0x890390 + 4, 'I', person)
write(person + 0x2A, 'BB', 1, 2)
cases, expected = [], []
for index, flags, unchecked, status in product((-1, 0, 17, 119), (3, 17, 33, 49), (-1, 0, 1), range(4)):
    cpu.mem_write(hut, bytes(256))
    write(hut + 0x2A, 'BB', 2, 1)
    write(hut + 0x2E, 'B', 128)
    write(hut + 0x33, 'h', 131)
    write(hut + 99, 'h', 131)
    write(hut + 0xA0, 'h', 1776)
    write(hut + 0xA6, 'B', 3)
    write(hut + 0x86, 'H', 1)
    write(0x892443, 'I', record)
    cache = 0x93A7A0 + 24 * max(0, index)
    write(cache + 3, 'B', flags)
    write(cache + 10, 'h', unchecked)
    write(cache + 14, 'h', 91)
    events = []
    write(stack, 'II', stop, hut)
    cpu.reg_write(UC_X86_REG_ESP, stack)
    cpu.emu_start(0x4050C0, stop, count=100000)
    assert cpu.reg_read(UC_X86_REG_EIP) == stop
    assert events[0] == 'refresh'
    cases.append(dict(index=index, flags=flags, unchecked=unchecked, status=status))
    expected.append(dict(events=events[1:], idle=read(cache + 14, 'h'),
                         unavailable=bool(read(hut + 0x14, 'I') & 0x1000)))

js = """import {hutUpgradeTimber} from './app/hut-upgrade.ts'
let input = ''
for await (const chunk of process.stdin) input += chunk
console.log(JSON.stringify(JSON.parse(input).map(({index,flags,unchecked,status}) => {
  const b={woodUnavailable:false}, cache={flags,unchecked,idle:91}, events=[]
  const target=hutUpgradeTimber(b,index<0?undefined:cache,()=>{
    events.push('query')
    return {status,target:status===0?25:0}
  })
  if(target)events.push('order')
  return {events,idle:cache.idle,unavailable:b.woodUnavailable}
})))"""
run = subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, input=json.dumps(cases),
                     capture_output=True, text=True, check=True)
actual = json.loads(run.stdout)
assert len(actual) == len(expected)
for case, got, want in zip(cases, actual, expected):
    assert got == want, (case, got, want)
print(f"PASS: {len(cases)} mature Hut cache decisions, {identity['sha256']}")
