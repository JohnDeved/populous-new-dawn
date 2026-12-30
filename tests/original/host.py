"""Runs the original game program inside a CPU emulator.

Windows calls are answered by the small functions below. The program itself is
data: nothing from it runs on the real CPU. A call without an answer stops with
its name, so gaps are always visible.
"""
import fnmatch
import hashlib
import struct
from pathlib import Path

from unicorn import (UC_ARCH_X86, UC_HOOK_CODE, UC_HOOK_MEM_INVALID, UC_MODE_32, Uc, UcError)
from unicorn.x86_const import (UC_X86_REG_CS, UC_X86_REG_DS, UC_X86_REG_EAX, UC_X86_REG_EBP,
                               UC_X86_REG_EBX, UC_X86_REG_ECX, UC_X86_REG_EDI, UC_X86_REG_EDX,
                               UC_X86_REG_EIP, UC_X86_REG_ES, UC_X86_REG_ESI, UC_X86_REG_ESP,
                               UC_X86_REG_FPCW, UC_X86_REG_FS, UC_X86_REG_GDTR, UC_X86_REG_SS)

EXE_SHA256 = '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
STUBS, STACK, HEAP, SYSTEM = 0x01000000, 0x02000000, 0x10000000, 0x03000000
STACK_SIZE, HEAP_SIZE = 0x200000, 0x08000000
STOP = STUBS + 0xFFF0
INVALID = 0xFFFFFFFF
SECONDS = 15  # a longer single call counts as a hang
# Two functions give the order "attack an object" and set only half of its target, on their stack. The other half
# tells marching groups apart, so here it becomes 0, as in ours
WHOLE_TARGETS = {
    0x43B6FB: '0fb744241c 53 89442414',  # order_attack_object: movzx eax, [esp+1c]; push ebx; mov [esp+14], eax
    0x41CCD8: '0fb75124 89542414 90',  # order_forced_attack: movzx edx, [ecx+24]; mov [esp+14], edx; nop
}


class Halt(Exception):
    pass


class Original:
    def __init__(self, game):
        self.game = Path(game)
        self.milliseconds = 0
        self.heap_next = HEAP
        self.sizes = {}
        self.files = {}
        self.finds = {}
        self.next_handle = 0x100
        self.last_error = 0
        self.tls = {}
        self.written = {}
        self.error = None
        self.cpu = Uc(UC_ARCH_X86, UC_MODE_32)
        self._load()
        self._segments()
        self.cpu.hook_add(UC_HOOK_CODE, self._stub, begin=STUBS, end=STUBS + 0xFFFF)
        self.cpu.hook_add(UC_HOOK_MEM_INVALID, self._invalid)

    # Memory ---------------------------------------------------------------
    def read(self, address, size):
        return bytes(self.cpu.mem_read(address, size))

    def write(self, address, data):
        self.cpu.mem_write(address, bytes(data))

    def u8(self, a): return self.read(a, 1)[0]
    def u16(self, a): return struct.unpack('<H', self.read(a, 2))[0]
    def u32(self, a): return struct.unpack('<I', self.read(a, 4))[0]
    def set_u8(self, a, v): self.write(a, bytes([v & 0xFF]))
    def set_u16(self, a, v): self.write(a, struct.pack('<H', v & 0xFFFF))
    def set_u32(self, a, v): self.write(a, struct.pack('<I', v & 0xFFFFFFFF))

    def text(self, address):
        out = bytearray()
        while (c := self.u8(address + len(out))) != 0:
            out.append(c)
        return out.decode('latin1')

    def allocate(self, size, align=16):
        address = (self.heap_next + align - 1) & -align
        self.heap_next = address + max(size, 1)
        if self.heap_next > HEAP + HEAP_SIZE:
            raise Halt('emulated heap is full')
        self.sizes[address] = size
        return address

    # Setup ----------------------------------------------------------------
    def _load(self):
        data = (self.game / 'd3dpoptb.exe').read_bytes()
        if hashlib.sha256(data).hexdigest() != EXE_SHA256:
            raise SystemExit('This is not the expected d3dpoptb.exe')
        pe = struct.unpack_from('<I', data, 60)[0]
        count = struct.unpack_from('<H', data, pe + 6)[0]
        optional = struct.unpack_from('<H', data, pe + 20)[0]
        self.entry, self.base = (struct.unpack_from('<I', data, pe + 24 + o)[0] for o in (16, 28))
        self.entry += self.base
        size = struct.unpack_from('<I', data, pe + 24 + 56)[0]
        imports = struct.unpack_from('<I', data, pe + 24 + 104)[0]
        cpu = self.cpu
        cpu.mem_map(self.base, (size + 0xFFF) & ~0xFFF)
        for i in range(count):
            _, virtual, address, raw, offset = struct.unpack_from('<8sIIII', data, pe + 24 + optional + i * 40)
            if raw:
                cpu.mem_write(self.base + address, data[offset:offset + min(raw, virtual)])
        for at, code in WHOLE_TARGETS.items():
            cpu.mem_write(at, bytes.fromhex(code))
        cpu.mem_map(STUBS, 0x10000)
        cpu.mem_write(STUBS, b'\xf4' * 0x10000)
        cpu.mem_map(STACK, STACK_SIZE)
        cpu.mem_map(HEAP, HEAP_SIZE)
        cpu.mem_map(SYSTEM, 0x10000)
        self.stubs = {}
        at = self.base + imports
        while (name := self.u32(at + 12)):
            library = self.text(self.base + name).lower().split('.')[0]
            lookup, slot = self.u32(at) or self.u32(at + 16), self.base + self.u32(at + 16)
            lookup += self.base
            while (entry := self.u32(lookup)):
                symbol = f'#{entry & 0xFFFF}' if entry >> 31 else self.text(self.base + entry + 2)
                self.set_u32(slot, self._add_stub(library, symbol))
                lookup, slot = lookup + 4, slot + 4
            at += 20

    def _add_stub(self, library, symbol):
        address = STUBS + 16 * (len(self.stubs) + 1)
        self.stubs[address] = (library, symbol)
        return address

    def _segments(self):
        """Flat 32-bit segments, plus fs for the thread block the C runtime uses."""
        gdt, thread = SYSTEM, SYSTEM + 0x1000

        def entry(base, limit, access):
            return struct.pack('<HHBBBB', limit & 0xFFFF, base & 0xFFFF, base >> 16 & 0xFF, access,
                               limit >> 16 & 0xF | 0xC0, base >> 24 & 0xFF)
        self.write(gdt, bytes(8) + entry(0, 0xFFFFF, 0xFB) + entry(0, 0xFFFFF, 0xF3)
                   + entry(thread, 0xFFFFF, 0xF3) + entry(0, 0xFFFFF, 0x93))
        self.cpu.reg_write(UC_X86_REG_GDTR, (0, gdt, 8 * 5 - 1, 0))
        self.cpu.reg_write(UC_X86_REG_CS, 0x0B)
        for register in (UC_X86_REG_DS, UC_X86_REG_ES):
            self.cpu.reg_write(register, 0x13)
        self.cpu.reg_write(UC_X86_REG_SS, 0x20)
        self.cpu.reg_write(UC_X86_REG_FS, 0x1B)
        self.cpu.reg_write(UC_X86_REG_FPCW, 0x27F)  # as Windows starts every program
        self.set_u32(thread, INVALID)
        self.set_u32(thread + 4, STACK + STACK_SIZE)
        self.set_u32(thread + 8, STACK)
        self.set_u32(thread + 24, thread)
        self.cpu.reg_write(UC_X86_REG_ESP, STACK + STACK_SIZE - 0x1000)

    # Running --------------------------------------------------------------
    def call(self, address, *args, until=STOP):
        """Call an original function and return eax."""
        cpu = self.cpu
        saved = cpu.reg_read(UC_X86_REG_ESP)
        stack = (saved - 4 * (len(args) + 1)) & ~3
        self.write(stack, struct.pack(f'<{len(args) + 1}I', STOP, *(a & 0xFFFFFFFF for a in args)))
        cpu.reg_write(UC_X86_REG_ESP, stack)
        self.run(address, until)
        if until == STOP:
            cpu.reg_write(UC_X86_REG_ESP, saved)
        return cpu.reg_read(UC_X86_REG_EAX)

    def run(self, address, until):
        self.error = None
        try:
            self.cpu.emu_start(address, until, timeout=SECONDS * 1_000_000)
        except UcError as error:
            raise self.error or Halt(f'{error} at {self.where()}') from None
        if self.error:
            raise self.error
        if self.cpu.reg_read(UC_X86_REG_EIP) != until:
            raise Halt(f'stopped early at {self.where()}')

    def where(self):
        """Current address and the likely callers, for error messages."""
        esp = self.cpu.reg_read(UC_X86_REG_ESP)
        found = []
        for i in range(400):
            try:
                value = self.u32(esp + i * 4)
                if 0x401000 <= value < 0x590000 and self.u8(value - 5) == 0xE8:
                    found.append(f'{value:x}')
            except UcError:
                break
        registers = {n: hex(self.cpu.reg_read(r)) for n, r in dict(
            eax=UC_X86_REG_EAX, ebx=UC_X86_REG_EBX, ecx=UC_X86_REG_ECX, edx=UC_X86_REG_EDX,
            esi=UC_X86_REG_ESI, edi=UC_X86_REG_EDI, ebp=UC_X86_REG_EBP, esp=UC_X86_REG_ESP).items()}
        return f'{self.cpu.reg_read(UC_X86_REG_EIP):x} from {" ".join(found[:12])} {registers}'

    def skip(self, address, pop=0):
        """Let a function return 0 at once. `pop`: argument bytes it removes itself."""
        def hook(cpu, _address, _size, _data):
            esp = cpu.reg_read(UC_X86_REG_ESP)
            cpu.reg_write(UC_X86_REG_EAX, 0)
            cpu.reg_write(UC_X86_REG_ESP, esp + 4 + pop)
            cpu.reg_write(UC_X86_REG_EIP, self.u32(esp))
        self.cpu.hook_add(UC_HOOK_CODE, hook, begin=address, end=address)

    def _invalid(self, cpu, access, address, size, value, _data):
        self.error = Halt(f'bad memory access {address:x} (size {size}) at {self.where()}')
        return False

    def _stub(self, cpu, address, _size, _data):
        if address == STOP:
            cpu.emu_stop()
            return
        library, symbol = self.stubs.get(address, ('?', hex(address)))
        answer = WINDOWS.get(symbol)
        if answer is None:
            self.error = Halt(f'no answer for {library}!{symbol} at {self.where()}')
            cpu.emu_stop()
            return
        count, action = answer
        esp = cpu.reg_read(UC_X86_REG_ESP)
        words = struct.unpack(f'<{count + 1}I', self.read(esp, 4 * count + 4))
        try:
            result = action(self, *words[1:]) if callable(action) else action
        except Halt as error:
            self.error = error
            cpu.emu_stop()
            return
        cpu.reg_write(UC_X86_REG_EAX, (result or 0) & 0xFFFFFFFF)
        cpu.reg_write(UC_X86_REG_ESP, esp + 4 + 4 * count)
        cpu.reg_write(UC_X86_REG_EIP, words[0])

    # Files ----------------------------------------------------------------
    def find_file(self, name):
        """Match a Windows path below the game folder, ignoring case."""
        parts = [p for p in name.replace('/', '\\').split('\\') if p not in ('', '.')]
        if parts and parts[0].endswith(':'):
            parts = parts[1:]
            if parts and parts[0].lower() in ('game', 'pop3.cd'):
                parts = parts[1:]
        path = self.game
        for part in parts:
            match = next((p for p in path.iterdir() if p.name.lower() == part.lower()), None) if path.is_dir() else None
            if match is None:
                return None
            path = match
        return path

    def handle(self, value):
        self.next_handle += 4
        self.files[self.next_handle] = value
        return self.next_handle


class File:
    def __init__(self, data, name):
        self.data, self.name, self.at = bytearray(data), name, 0


WINDOWS = {}


def answer(count, *names):
    def add(action):
        for name in names or (action.__name__,):
            WINDOWS[name] = (count, action)
        return action
    return add


def fixed(count, value, *names):
    for name in names:
        WINDOWS[name] = (count, value)


# C runtime and process ------------------------------------------------------
@answer(0)
def GetVersion(o): return 0x0A280105  # Windows XP


@answer(0)
def GetCommandLineA(o):
    a = o.allocate(32); o.write(a, b'C:\\game\\d3dpoptb.exe\0'); return a


@answer(0, 'GetEnvironmentStringsW')
def _environment_w(o): return o.allocate(8)


@answer(1)
def GetStartupInfoA(o, p): o.write(p, struct.pack('<I', 68) + bytes(64))


@answer(3)
def GetModuleFileNameA(o, module, p, size): o.write(p, b'C:\\game\\d3dpoptb.exe\0'); return 20


@answer(2)
def GetCPInfo(o, page, p): o.write(p, struct.pack('<I', 1) + b'?\0' + bytes(12)); return 1


@answer(0)
def GetLastError(o): return o.last_error


@answer(1)
def SetLastError(o, v): o.last_error = v


@answer(0)
def TlsAlloc(o): o.tls[len(o.tls)] = 0; return len(o.tls) - 1


@answer(1)
def TlsGetValue(o, i): return o.tls.get(i, 0)


@answer(2)
def TlsSetValue(o, i, v): o.tls[i] = v; return 1


@answer(8)
def WideCharToMultiByte(o, page, flags, src, count, dst, size, default, used):
    n = 0
    if count == INVALID:
        while o.u16(src + 2 * n): n += 1
        n += 1
    else:
        n = count
    if size:
        o.write(dst, bytes(o.read(src, 2 * n)[::2])[:size])
    return n


@answer(6)
def MultiByteToWideChar(o, page, flags, src, count, dst, size):
    data = o.read(src, count) if count != INVALID else o.text(src).encode('latin1') + b'\0'
    if size:
        o.write(dst, b''.join(bytes([c, 0]) for c in data)[:2 * size])
    return len(data)


@answer(4)
def GetStringTypeW(o, kind, src, count, dst):
    for i in range(count):
        o.set_u16(dst + 2 * i, _kind(o.u16(src + 2 * i)))
    return 1


@answer(5)
def GetStringTypeA(o, locale, kind, src, count, dst):
    for i in range(count):
        o.set_u16(dst + 2 * i, _kind(o.u8(src + i)))
    return 1


def _kind(c):
    c = chr(c) if c < 128 else '\0'
    return (c.isupper() * 1 | c.islower() * 2 | c.isdigit() * 4 | c.isspace() * 8 | (c in ' \t') * 64
            | (not c.isprintable()) * 32 | (c.isprintable() and not c.isalnum() and c != ' ') * 16
            | (c in '0123456789abcdefABCDEF') * 128 | c.isalpha() * 256)


@answer(6, 'LCMapStringA')
def _map_a(o, locale, flags, src, count, dst, size): return _map(o, flags, src, count, dst, size, 1)


@answer(6, 'LCMapStringW')
def _map_w(o, locale, flags, src, count, dst, size): return _map(o, flags, src, count, dst, size, 2)


def _map(o, flags, src, count, dst, size, width):
    if size:
        text = o.read(src, count * width).decode('latin1')
        o.write(dst, (text.lower() if flags & 0x100 else text.upper() if flags & 0x200 else text)
                .encode('latin1', 'replace')[:size * width])
    return count


@answer(1)
def ExitProcess(o, code): raise Halt(f'program exit {code} at {o.where()}')


fixed(0, 1252, 'GetACP', 'GetOEMCP')
fixed(1, 1, 'FreeEnvironmentStringsW', 'FreeEnvironmentStringsA', 'IsBadCodePtr')
fixed(2, 0, 'IsBadReadPtr', 'IsBadWritePtr')
fixed(1, 0, 'IsDBCSLeadByte', 'SetUnhandledExceptionFilter', 'OutputDebugStringA', 'Sleep')
fixed(1, 0x400000, 'GetModuleHandleA')
fixed(0, 1, 'GetCurrentThreadId', 'GetCurrentThread', 'GetCurrentProcess')
fixed(1, 0, 'InitializeCriticalSection', 'EnterCriticalSection', 'LeaveCriticalSection', 'DeleteCriticalSection')
fixed(1, 0, 'GetThreadPriority')
fixed(2, 1, 'SetThreadPriority')
fixed(1, 0, 'LoadLibraryA')
fixed(2, 0, 'GetProcAddress')
fixed(1, 32, 'SetHandleCount')
fixed(1, 0, 'GetStdHandle')
fixed(2, 1, 'SetStdHandle')
fixed(1, 0, 'GetFileType')


@answer(1)
def InterlockedIncrement(o, p): o.set_u32(p, o.u32(p) + 1); return o.u32(p)


@answer(1)
def InterlockedDecrement(o, p): o.set_u32(p, o.u32(p) - 1); return o.u32(p)


@answer(2)
def InterlockedExchange(o, p, v): old = o.u32(p); o.set_u32(p, v); return old


# Memory -----------------------------------------------------------------------
fixed(3, 0x1000, 'HeapCreate')
fixed(1, 1, 'HeapDestroy')


@answer(3)
def HeapAlloc(o, heap, flags, size): return o.allocate(size)


@answer(3)
def HeapFree(o, heap, flags, p): return 1


@answer(3)
def HeapSize(o, heap, flags, p): return o.sizes.get(p, INVALID)


@answer(4)
def HeapReAlloc(o, heap, flags, p, size):
    old = o.sizes.get(p, 0)
    if size <= old:
        o.sizes[p] = size
        return p
    a = o.allocate(size); o.write(a, o.read(p, old)); return a


@answer(4)
def VirtualAlloc(o, p, size, kind, protect): return p or o.allocate((size + 0xFFFF) & ~0xFFFF, 0x10000)


fixed(3, 1, 'VirtualFree')


@answer(2, 'GlobalAlloc', 'LocalAlloc')
def _global_alloc(o, flags, size): return o.allocate(size)


@answer(3)
def GlobalReAlloc(o, p, size, flags): return HeapReAlloc(o, 0, 0, p, size)


fixed(1, 0, 'GlobalFree', 'LocalFree')
fixed(1, 1, 'GlobalUnlock')


@answer(1)
def GlobalLock(o, p): return p


# Time -------------------------------------------------------------------------
@answer(0, 'GetTickCount', 'timeGetTime')
def _ticks(o): return o.milliseconds


@answer(1, 'GetSystemTime', 'GetLocalTime')
def _clock(o, p): o.write(p, struct.pack('<8H', 1998, 11, 1, 30, 12, 0, 0, 0))


fixed(1, 0, 'GetTimeZoneInformation')


# Files ------------------------------------------------------------------------
@answer(7)
def CreateFileA(o, name, access, share, security, mode, flags, template):
    name = o.text(name)
    if access & 0x40000000:
        file = File(b'', name) if mode in (1, 2) else o.written.get(name.lower()) or File(b'', name)
        file.at = 0
        o.written[name.lower()] = file
        return o.handle(file)
    if name.lower() in o.written:
        file = o.written[name.lower()]; file.at = 0
        return o.handle(file)
    path = o.find_file(name)
    if path is None or path.is_dir():
        o.last_error = 2
        return INVALID
    return o.handle(File(path.read_bytes(), name))


@answer(5)
def ReadFile(o, h, p, size, done, overlapped):
    f = o.files[h]; data = f.data[f.at:f.at + size]; f.at += len(data)
    if data: o.write(p, data)
    if done: o.set_u32(done, len(data))
    return 1


@answer(5)
def WriteFile(o, h, p, size, done, overlapped):
    f = o.files.get(h)
    if f: f.data[f.at:f.at + size] = o.read(p, size); f.at += size
    if done: o.set_u32(done, size)
    return 1


@answer(4)
def SetFilePointer(o, h, distance, high, mode):
    f = o.files[h]; distance -= (distance >> 31) << 32
    f.at = distance + (0, f.at, len(f.data))[mode]
    return f.at


@answer(2)
def GetFileSize(o, h, high): return len(o.files[h].data)


@answer(1)
def CloseHandle(o, h): o.files.pop(h, None); return 1


@answer(1)
def GetFileAttributesA(o, name):
    name = o.text(name); path = o.find_file(name)
    if name.lower() in o.written: return 0x80
    if path is None: o.last_error = 2; return INVALID
    return 0x10 if path.is_dir() else 0x80


@answer(2)
def FindFirstFileA(o, name, p):
    folder, _, pattern = o.text(name).replace('/', '\\').rpartition('\\')
    path = o.find_file(folder)
    found = sorted(((f.name, f.is_dir(), f.stat().st_size) for f in path.iterdir()
                    if fnmatch.fnmatch(f.name.lower(), pattern.lower())),
                   key=lambda f: f[0].lower()) if path and path.is_dir() else []
    if written := o.written.get(o.text(name).lower()):
        found.insert(0, (pattern, False, len(written.data)))
    if not found: o.last_error = 2; return INVALID
    h = o.handle(None); o.finds[h] = found
    FindNextFileA(o, h, p)
    return h


@answer(2)
def FindNextFileA(o, h, p):
    if not o.finds.get(h): o.last_error = 18; return 0
    name, folder, size = o.finds[h].pop(0)
    o.write(p, struct.pack('<I', 0x10 if folder else 0x80) + bytes(24) + struct.pack('<III', 0, size, 0)
            + bytes(4) + name.encode('latin1')[:259].ljust(260, b'\0') + bytes(14))
    return 1


@answer(1)
def FindClose(o, h): o.finds.pop(h, None); return 1


@answer(2)
def GetCurrentDirectoryA(o, size, p): o.write(p, b'C:\\game\0'); return 7


@answer(1)
def DeleteFileA(o, name): return o.written.pop(o.text(name).lower(), None) is not None


@answer(3)
def CopyFileA(o, source, target, only_new):
    file = o.written.get(o.text(source).lower())
    if file is None: return 0
    o.written[o.text(target).lower()] = File(file.data, o.text(target))
    return 1


fixed(1, 1, 'SetCurrentDirectoryA', 'SetEndOfFile', 'FlushFileBuffers', 'RemoveDirectoryA')
fixed(2, 1, 'CreateDirectoryA', 'SetFileAttributesA')
fixed(2, 1, 'MoveFileA')
fixed(1, 3, 'GetDriveTypeA')


@answer(2)
def GetLogicalDriveStringsA(o, size, p): o.write(p, b'C:\\\0\0'); return 4


@answer(8)
def GetVolumeInformationA(o, *a): return 0


@answer(4)
def GetFullPathNameA(o, name, size, p, part):
    text = o.text(name)
    if ':' not in text: text = 'C:\\game\\' + text.lstrip('\\')
    o.write(p, text.encode('latin1') + b'\0')
    if part: o.set_u32(part, p + text.rfind('\\') + 1)
    return len(text)


@answer(2)
def lstrcpyA(o, a, b): o.write(a, o.text(b).encode('latin1') + b'\0'); return a


@answer(2)
def lstrcatA(o, a, b): o.write(a + len(o.text(a)), o.text(b).encode('latin1') + b'\0'); return a


@answer(1)
def lstrlenA(o, a): return len(o.text(a))


# Registry: nothing is stored, so the game uses its defaults -------------------
fixed(3, 2, 'RegOpenKeyA')
fixed(5, 2, 'RegOpenKeyExA')
fixed(6, 2, 'RegQueryValueExA')
fixed(6, 0, 'RegSetValueExA')
fixed(1, 0, 'RegCloseKey')


@answer(9)
def RegCreateKeyExA(o, key, name, reserved, kind, options, access, security, result, state):
    o.set_u32(result, 0x2000)
    if state: o.set_u32(state, 1)
    return 0


# Threads and windows: present, but nothing happens ------------------------------
fixed(3, 0x3000, 'CreateMutexA')
fixed(4, 0x3004, 'CreateEventA')
fixed(4, 0x3008, 'CreateSemaphoreA')
fixed(2, 0, 'WaitForSingleObject')
fixed(3, 1, 'ReleaseSemaphore')
fixed(1, 1, 'ResetEvent')
fixed(5, 0, 'PeekMessageA')
fixed(5, 0x4000, 'CreateDialogParamA')
fixed(2, 1, 'SetWindowTextA', 'ShowWindow')
fixed(3, 1, 'SetDlgItemTextA')
fixed(1, 1, 'DestroyWindow', 'UpdateWindow')
fixed(1, 0, 'CoInitialize', 'SetCursor', 'GetKeyboardType', 'GetKeyboardLayout')
fixed(0, 0, 'CoUninitialize', 'GetForegroundWindow')
fixed(0, 500, 'GetDoubleClickTime')


@answer(4)
def MessageBoxA(o, window, text, title, kind): raise Halt(f'message box: {o.text(title)}: {o.text(text)} at {o.where()}')


@answer(4)
def MessageBoxW(o, window, text, title, kind):
    s = ''
    while (c := o.u16(text + 2 * len(s))): s += chr(c)
    if 'default hard drive path' in s: return 6  # yes
    raise Halt(f'message box: {s} at {o.where()}')


# Network: single player only needs the clock --------------------------------------
@answer(0, '?GetCurrentMs@MLDPlay@@QAEKXZ')
def _network_clock(o): return o.milliseconds
