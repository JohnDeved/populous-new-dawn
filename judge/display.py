"""A pretend graphics card for the original: DirectDraw and Direct3D 5 without Windows.

The game talks to it like to a real one. Surfaces live in emulated memory.
Triangles are painted here, pixel by pixel, so a picture is what the game asked
for and not what some driver made of it.
"""
import re
import struct

import numpy as np

from host import WINDOWS, Halt, fixed

# The methods of each interface in the order of its table, with the number of
# arguments including the object itself.
QUERY = 'QueryInterface3 AddRef1 Release1 '
INTERFACES = {
    'draw': QUERY + '''Compact1 CreateClipper4 CreatePalette5 CreateSurface4 DuplicateSurface3 EnumDisplayModes5
        EnumSurfaces5 FlipToGDISurface1 GetCaps3 GetDisplayMode2 GetFourCCCodes3 GetGDISurface2 GetMonitorFrequency2
        GetScanLine2 GetVerticalBlankStatus2 Initialize2 RestoreDisplayMode1 SetCooperativeLevel3 SetDisplayMode4
        WaitForVerticalBlank3 GetAvailableVidMem4 Unused1 Unused1 Unused1 GetDeviceIdentifier3''',
    'surface': QUERY + '''AddAttachedSurface2 AddOverlayDirtyRect2 Blt6 BltBatch4 BltFast6 DeleteAttachedSurface3
        EnumAttachedSurfaces3 EnumOverlayZOrders4 Flip3 GetAttachedSurface3 GetBltStatus2 GetCaps2 GetClipper2
        GetColorKey3 GetDC2 GetFlipStatus2 GetOverlayPosition3 GetPalette2 GetPixelFormat2 GetSurfaceDesc2
        Initialize3 IsLost1 Lock5 ReleaseDC2 Restore1 SetClipper2 SetColorKey3 SetOverlayPosition3 SetPalette2
        Unlock2''',
    'texture': QUERY + 'GetHandle3 PaletteChanged3 Load2',
    'palette': QUERY + 'GetCaps2 GetEntries5 Initialize4 SetEntries5',
    'clipper': QUERY + 'GetClipList4 GetHWnd2 Initialize3 IsClipListChanged2 SetClipList3 SetHWnd3',
    'd3d': QUERY + 'EnumDevices3 CreateLight3 CreateMaterial3 CreateViewport3 FindDevice3 CreateDevice4',
    'material': QUERY + 'SetMaterial2 GetMaterial2 GetHandle3',
    'viewport': QUERY + '''Initialize2 GetViewport2 SetViewport2 TransformVertices5 LightElements3 SetBackground2
        GetBackground3 SetBackgroundDepth2 GetBackgroundDepth3 Clear4 AddLight2 DeleteLight2 NextLight4
        GetViewport22 SetViewport22''',
    'device': QUERY + '''GetCaps3 SwapTextureHandles3 GetStats2 AddViewport2 DeleteViewport2 NextViewport4
        EnumTextureFormats3 BeginScene1 EndScene1 GetDirect3D2 SetCurrentViewport2 GetCurrentViewport2
        SetRenderTarget3 GetRenderTarget2 Begin4 BeginIndexed6 Vertex2 Index2 End2 GetRenderState3 SetRenderState3
        GetLightState3 SetLightState3 SetTransform3 GetTransform3 MultiplyTransform3 DrawPrimitive6
        DrawIndexedPrimitive8 SetClipStatus2 GetClipStatus2''',
}
QUERIED = {'e0f3a6b3': 'draw', '9a50599c': 'draw', '81db146c': 'surface', '30862b0b': 'surface',
           'c11eae6a': 'd3d', '02152893': 'texture'}
NO_INTERFACE, NOT_SUPPORTED = 0x80004002, 0x88760218

SIZES = (640, 480), (800, 600), (1024, 768), (1280, 1024), (1600, 1200)  # the game lists nothing wider than 1600
# Pixel formats as the game names them: flags, 0, bits, masks of red, green, blue, alpha
FORMATS = {
    8: (0x60, 0, 8, 0, 0, 0, 0),
    '565': (0x40, 0, 16, 0xF800, 0x7E0, 0x1F, 0),
    '1555': (0x41, 0, 16, 0x7C00, 0x3E0, 0x1F, 0x8000),
    '4444': (0x41, 0, 16, 0xF00, 0xF0, 0xF, 0xF000),
}
VERTEX = np.dtype([('x', '<f4'), ('y', '<f4'), ('z', '<f4'), ('w', '<f4'), ('colour', '<u4'), ('glow', '<u4'),
                   ('u', '<f4'), ('v', '<f4')])


class state:  # Direct3D render states used by the game
    TEXTURE, WRAP, DEPTH_TEST, SHADE, DEPTH_WRITE, ALPHA_TEST = 1, 3, 7, 9, 14, 15
    FILTER, SOURCE, TARGET, TEXTURE_BLEND, ALPHA_REF, ALPHA_FUNCTION = 17, 19, 20, 21, 24, 25
    BLEND, GLOW, COLOUR_KEY = 27, 29, 41


def width_of(kind): return FORMATS[kind][2] // 8


def pixel_format(kind): return struct.pack('<8I', 32, *FORMATS[kind])


class Surface:
    def __init__(self, card, width, height, kind, caps):
        self.width, self.height, self.kind, self.caps = width, height, kind, caps
        self.pitch = (width * width_of(kind) + 7) & ~7
        self.card, self.o, self.memory = card, card.o, card.o.allocate(self.pitch * height)
        self.key = self.palette = self.back = None
        self.version = 0
        self.decoded = None, None

    def pixels(self):
        """The raw pixel values."""
        data = np.frombuffer(self.o.read(self.memory, self.pitch * self.height), f'<u{width_of(self.kind)}')
        return data.reshape(self.height, -1)[:, :self.width]

    def set_pixels(self, pixels):
        rows = np.zeros((self.height, self.pitch // width_of(self.kind)), f'<u{width_of(self.kind)}')
        rows[:, :self.width] = pixels
        self.o.write(self.memory, rows.tobytes())
        self.version += 1

    def texels(self):
        """Raw values and their colours from 0 to 1, kept until the surface changes."""
        if self.decoded[0] != (now := (self.version, id(self.card.palette))):
            raw = self.pixels()
            full = self.card.full.get(raw.tobytes())
            self.decoded = now, (raw, colours(raw, self.kind, self.card.palette) if full is None else full)
        return self.decoded[1]


# 16-bit textures would round the game's 256 colours, 4444 even to 16 steps.
# So its colour tables are filled with palette numbers behind a mark that no
# other texture carries on every pixel, and the painter looks the colour up.
NUMBERED = {'565': (0xFF00, 0xA500), '4444': (0x0E00, 0x0A00)}
WHITE = 0x0B00


def colours(raw, kind, palette=None):
    if palette is not None and kind in NUMBERED:
        mask, mark = NUMBERED[kind]
        filled = raw != 0
        if filled.any() and (raw[filled] & mask == mark).all():
            out = np.ones((*raw.shape, 4), np.float32)
            out[..., :3] = palette[raw & 255]
            if kind == '4444':
                out[raw & 0xF00 == WHITE, :3] = 1
                out[..., 3] = (raw >> 12) / 15
            out[~filled, :3] = 0
            return out
    masks = FORMATS[kind][3:]
    out = np.ones((*raw.shape, 4), np.float32)
    for i, mask in enumerate(masks):
        if mask:
            shift = (mask & -mask).bit_length() - 1
            out[..., i] = (raw >> shift & mask >> shift) / (mask >> shift)
    return out


def lightning():
    """The one texture the game calculates (004b7de0), 32 x 32, brightest in the middle."""
    side = np.minimum(np.arange(32), 31 - np.arange(32))
    light = np.outer(side, side)
    blue = 0xC0 + (light >> 2)
    rounded = blue >> 4 | (light >> 4) * 0x1110
    return {rounded.astype('<u2').tobytes(): np.stack([light, light, blue, light], -1).astype(np.float32) / 255}


def argb(values):
    return np.stack([values >> 16 & 255, values >> 8 & 255, values & 255, values >> 24], -1).astype(np.float32) / 255


class Display:
    def __init__(self, o):
        self.o = o
        self.objects, self.tables, self.states, self.log = {}, {}, {}, []
        self.recording, self.shown, self.palette, self.pointer = False, None, None, True
        self.full = lightning()  # rounded pixels of a picture and its real colours
        self.on_create = lambda surface: None
        for name, methods in INTERFACES.items():
            methods = re.findall(r'([A-Z]\w*?)(\d)(?=\s|$)', methods)
            self.tables[name] = table = o.allocate(4 * len(methods))
            for i, (method, count) in enumerate(methods):
                symbol = f'{name}.{method}'
                WINDOWS[symbol] = int(count), self._bind(name, method)
                o.set_u32(table + 4 * i, o._add_stub('display', symbol))
        modes = [self._description(*size, bits) for size in SIZES for bits in (8, '565')]
        self._enumerates('draw', 8, 0x10, 0x14, 0x14, modes)
        textures = [self._description(0, 0, kind) for kind in (8, '565', '1555', '4444')]
        self._enumerates('device', 9, 0xC, 8, 0xC, textures)
        WINDOWS['DirectDrawCreate'] = 3, lambda o, driver, out, _: o.set_u32(out, self._new('draw'))
        self._list_devices()
        self._windows()

    def number_colours(self, palette, plain, mixed_table=None, white=None, mixed=()):
        """Put palette numbers into the game's tables of 256 colours: one table for 565 textures,
        or three for 4444, where `mixed` names the colour of each entry of the second."""
        self.palette = np.frombuffer(palette, np.uint8).reshape(256, 4)[:, :3].astype(np.float32) / 255
        if not white:
            self.o.write(plain, (np.arange(256, dtype='<u4') | NUMBERED['565'][1]).tobytes())
            return
        for table, numbers in (plain, range(256)), (mixed_table, mixed), (white, [WHITE] * 256):
            alpha = np.frombuffer(self.o.read(table, 1024), '<u4') & 0xF000
            self.o.write(table, (np.array(numbers, '<u4') | NUMBERED['4444'][1] | alpha).tobytes())

    def write_numbers(self, at, kind, numbers, opacity, palette, empty):
        """Palette numbers instead of the colours of a texture. Opacity is 0 to 15.
        If `empty`, clear pixels hold no colour, and the game later copies that of a neighbour."""
        self.palette = np.frombuffer(palette, np.uint8).reshape(256, 4)[:, :3].astype(np.float32) / 255
        pixels = np.array(numbers, '<u2') | NUMBERED[kind][1]
        if kind == '4444':
            pixels |= np.array(opacity, '<u2') << 12
        if empty:
            pixels = np.where(opacity, pixels, 0)
        self.o.write(at, pixels.astype('<u2').tobytes())

    def keep_colours(self, source, rounded):
        """The game copied a picture of 24 or 32 bits into one of 16. Both are given by the address
        of their record: pixels, width, height, bytes per row, masks, bits."""
        def pixels(at):
            memory, width, height, pitch, *_, bits = struct.unpack('<9I', self.o.read(at, 36))
            rows = np.frombuffer(self.o.read(memory, pitch * height), np.uint8).reshape(height, pitch)
            return rows[:, :width * bits // 8].reshape(height, width, -1)
        full = pixels(source)[..., [2, 1, 0, 3][:self.o.u32(source + 32) // 8]] / np.float32(255)
        if full.shape[2] == 3:
            full = np.dstack([full, np.ones(full.shape[:2], np.float32)])
        self.full[pixels(rounded).tobytes()] = full

    # Objects -----------------------------------------------------------------
    def _new(self, name, value=None):
        at = self.o.allocate(16)
        self.o.set_u32(at, self.tables[name])
        self.objects[at] = value if value is not None else {}
        return at

    def _bind(self, name, method):
        action = getattr(self, f'{name}_{method}', None)

        def run(o, this, *arguments):
            if action:
                return action(self.objects.get(this), *arguments) or 0
            if method in QUIET:
                return 0
            raise Halt(f'no answer for {name}.{method} {[hex(a) for a in arguments]} at {o.where()}')
        return run

    def _query(self, value, name, out):
        self.o.set_u32(out, self._new(name, value) if name else 0)
        return 0 if name else NO_INTERFACE

    def _asked(self, iid): return QUERIED.get(self.o.read(iid, 16).hex()[:8])

    # Listing modes and formats means calling back into the game, so it is done
    # by a few machine instructions: push the context and an entry, call.
    def _enumerates(self, name, method, context, callback, pop, entries):
        code = b''.join(b'\x8b\x44\x24' + bytes([context]) + b'\x50\x68' + struct.pack('<I', entry)
                        + b'\xff\x54\x24' + bytes([callback + 8]) for entry in entries)
        code += b'\x31\xc0\xc2' + struct.pack('<H', pop)
        self.o.set_u32(self.tables[name] + 4 * method, self._code(code))

    def _code(self, code):
        at = self.o.allocate(len(code))
        self.o.write(at, code)
        return at

    def _list_devices(self):
        o = self.o
        name = o.allocate(16)
        o.write(name, b'display\0')
        code = self._code(b'\xff\x74\x24\x08' + (b'\x68' + struct.pack('<I', name)) * 2 + b'\x6a\x00\xff\x54\x24\x14'
                          b'\x31\xc0\xc2\x08\x00')
        stub = next(a for a, (_, symbol) in o.stubs.items() if symbol == 'DirectDrawEnumerateA')
        image, at = o.read(o.base, 0x90D000), -1
        while (at := image.find(struct.pack('<I', stub), at + 1)) >= 0:
            o.set_u32(o.base + at, code)

    def _description(self, width, height, kind, extra=0x1000, pitch=0, memory=0, caps=0x1000):
        at = self.o.allocate(108)
        self._describe(at, width, height, kind, 0x7 | extra if width else extra, pitch, memory, caps)
        return at

    def _describe(self, at, width, height, kind, flags, pitch, memory, caps):
        self.o.write(at, struct.pack('<6I12xI32x', 108, flags, height, width, pitch, 0, memory)
                     + pixel_format(kind) + struct.pack('<I', caps))

    def _windows(self):
        """The few window calls a display needs."""
        fixed(1, 8, 'RegisterClassA', 'RegisterClassExA')
        fixed(12, 0x4000, 'CreateWindowExA')
        fixed(1, 0x7000, 'GetDC')
        fixed(4, 256, 'GetSystemPaletteEntries')
        fixed(0, 1, 'ReleaseCapture')
        fixed(1, 1, 'ClipCursor')
        fixed(1, 0, 'GetSystemMetrics', 'SetFocus', 'SetForegroundWindow', 'ShowCursor', 'SetCapture', 'GetStockObject',
              'ResumeThread', 'SetEvent', 'IsIconic')
        fixed(0, 0, 'GetFocus', 'GetActiveWindow')
        fixed(2, 0, 'GetWindowLongA', 'GetMenu', 'LoadIconA', 'LoadCursorA', 'GetWindowRect', 'GetClientRect',
              'SetCursorPos', 'GetDeviceCaps', 'ClientToScreen')
        fixed(2, 1, 'ReleaseDC', 'UnregisterClassA')
        fixed(3, 1, 'SetWindowLongA', 'InvalidateRect')
        fixed(4, 1, 'AdjustWindowRectEx', 'PostMessageA')
        fixed(4, 0, 'DefWindowProcA', 'SendMessageA', 'SystemParametersInfoA')
        fixed(7, 1, 'SetWindowPos')
        WINDOWS['SetRect'] = 5, lambda o, p, *sides: o.write(p, struct.pack('<4I', *sides)) or 1
        WINDOWS['wvsprintfA'] = 3, format_text
        WINDOWS['OutputDebugStringA'] = 1, lambda o, p: self.log.append(o.text(p).rstrip())

    # DirectDraw --------------------------------------------------------------
    def draw_QueryInterface(self, this, iid, out): return self._query(this, self._asked(iid), out)
    def draw_CreateClipper(self, _, flags, out, x): self.o.set_u32(out, self._new('clipper'))

    def draw_CreatePalette(self, _, flags, entries, out, x):
        self.o.set_u32(out, self._new('palette', bytearray(self.o.read(entries, 1024))))

    def draw_CreateSurface(self, _, description, out, x):
        record = self.o.read(description, 108)
        flags, height, width = struct.unpack_from('<3I', record, 4)
        caps, = struct.unpack_from('<I', record, 0x68)
        if caps & 0x200:  # the screen, with a second picture to draw on
            surface = Surface(self, *self.size, self.screen_kind, caps)
            surface.back = self.back = Surface(self, *self.size, self.screen_kind, caps)
            self.shape = self.size[1], self.size[0]
            self.image, self.depth = np.zeros((*self.shape, 3), np.float32), np.full(self.shape, 65535, np.float32)
        else:
            kind = self.screen_kind
            if flags & 0x1000 and not caps & 0x20000:
                wanted = struct.unpack_from('<8I', record, 0x48)
                if wanted[1] & 4:
                    return NOT_SUPPORTED
                kind = 8 if wanted[1] & 0x20 else next(k for k, v in FORMATS.items() if v[2:] == wanted[3:])
            surface = Surface(self, width, height, '565' if caps & 0x20000 else kind, caps)
            self.on_create(surface)
        self.o.set_u32(out, self._new('surface', surface))

    def draw_GetCaps(self, _, *places): self._all_ones(places)

    def _all_ones(self, places):
        for at in filter(None, places):
            self.o.write(at + 4, b'\xff' * (self.o.u32(at) - 4))

    def draw_GetDisplayMode(self, _, out):
        self.o.write(out, self.o.read(self._description(1920, 1080, '565', pitch=3840), 108))

    def draw_SetDisplayMode(self, _, width, height, bits):
        self.size, self.screen_kind = (width, height), 8 if bits == 8 else '565'

    def draw_GetVerticalBlankStatus(self, _, out): self.o.set_u32(out, 1)

    def draw_GetAvailableVidMem(self, _, caps, *places):
        for at in filter(None, places):
            self.o.set_u32(at, 64 << 20)

    def draw_GetDeviceIdentifier(self, _, out, flags): self.o.write(out, bytes(1064))

    # Surfaces ----------------------------------------------------------------
    def surface_QueryInterface(self, this, iid, out): return self._query(this, self._asked(iid), out)

    def _rectangle(self, at, surface):
        return struct.unpack('<4i', self.o.read(at, 16)) if at else (0, 0, surface.width, surface.height)

    def surface_Blt(self, target, target_area, source, source_area, flags, effects):
        left, top, right, bottom = self._rectangle(target_area, target)
        x0, y0, x1, y1 = max(left, 0), max(top, 0), min(right, target.width), min(bottom, target.height)
        pointer = flags & 0x8000 and target is self.back
        if x0 >= x1 or y0 >= y1 or pointer and not self.pointer:
            return
        self._to_memory(target)
        pixels = target.pixels().copy()
        area = pixels[y0:y1, x0:x1]
        if flags & 0x400:
            area[:] = self.o.u32(effects + 0x50) & (1 << 8 * area.itemsize) - 1
        elif source:
            source = self.objects[source]
            self._to_memory(source)
            a, b, c, d = self._rectangle(source_area, source)
            rows = b + (np.arange(y0, y1) - top) * (d - b) // (bottom - top)
            columns = a + (np.arange(x0, x1) - left) * (c - a) // (right - left)
            new = source.pixels()[np.ix_(rows.clip(0, source.height - 1), columns.clip(0, source.width - 1))]
            seen = new != source.key if flags & 0x8000 and source.key is not None else np.ones(new.shape, bool)
            area[seen] = new[seen]
        target.set_pixels(pixels)
        self._from_memory(target)

    def surface_BltFast(self, target, x, y, source, source_area, flags):
        a, b, c, d = self._rectangle(source_area, self.objects[source])
        at = self.o.allocate(16)
        self.o.write(at, struct.pack('<4i', x, y, x + c - a, y + d - b))
        self.surface_Blt(target, at, source, source_area, 0x8000 if flags & 1 else 0, 0)

    def surface_Flip(self, screen, other, flags):
        """The finished picture goes to the screen."""
        if screen.kind == 8:
            palette = np.frombuffer(bytes(self.objects[screen.palette]), np.uint8).reshape(256, 4)
            self.shown = palette[screen.back.pixels()][..., :3]
        elif self.recording:
            self.shown = (self.image * 255 + .5).astype(np.uint8)

    def surface_GetAttachedSurface(self, screen, caps, out): self.o.set_u32(out, self._new('surface', screen.back))
    def surface_GetDC(self, _, out): self.o.set_u32(out, 0x7000)
    def surface_GetPixelFormat(self, surface, out): self.o.write(out, pixel_format(surface.kind))

    def surface_GetSurfaceDesc(self, s, out):
        self._describe(out, s.width, s.height, s.kind, 0x100F, s.pitch, s.memory, s.caps)

    def surface_Lock(self, surface, area, out, flags, event):
        self._to_memory(surface)
        self.surface_GetSurfaceDesc(surface, out)
        if area:
            x, y = struct.unpack('<2i', self.o.read(area, 8))
            self.o.set_u32(out + 0x24, surface.memory + y * surface.pitch + x * width_of(surface.kind))
        surface.version += 1

    def surface_Unlock(self, surface, at): self._from_memory(surface)

    # The painted picture is finer than 16 bits. The game's own writes to the
    # screen go to emulated memory, so only pixels it changed are taken back.
    def _to_memory(self, surface):
        if self.recording and surface is self.back and surface.kind == '565':
            r, g, b = (self.image * (31, 63, 31) + .5).astype(np.uint16).transpose(2, 0, 1)
            self.before = r << 11 | g << 5 | b
            surface.set_pixels(self.before)

    def _from_memory(self, surface):
        if self.recording and surface is self.back and surface.kind == '565':
            raw = surface.pixels()
            changed = raw != self.before
            self.image[changed] = colours(raw, '565')[changed][:, :3]

    def surface_SetColorKey(self, surface, flags, key): surface.key = self.o.u32(key) if key else None
    def surface_SetPalette(self, surface, palette): surface.palette = palette

    def texture_GetHandle(self, surface, device, out):
        self.o.set_u32(out, next(a for a, value in self.objects.items() if value is surface))

    def texture_Load(self, target, source):
        source = self.objects[source]
        target.set_pixels(source.pixels())
        target.key, target.palette = source.key, source.palette

    def palette_SetEntries(self, palette, flags, first, count, entries):
        palette[4 * first:4 * (first + count)] = self.o.read(entries, 4 * count)

    def palette_GetEntries(self, palette, flags, first, count, out):
        self.o.write(out, palette[4 * first:4 * (first + count)])

    # Direct3D ----------------------------------------------------------------
    DEVICE = struct.pack('<39I6I', 252, 0xFFFFFFFF, 2, *[0xFFFFFFFF] * 36, 0x400, 0x400, 0, 0, 1, 1)
    DEVICE += struct.pack('<2I', 1024, 1024) + b'\xff' * 64

    def d3d_QueryInterface(self, this, iid, out): return self._query(this, self._asked(iid) or 'draw', out)
    def d3d_FindDevice(self, _, wanted, out): self.o.write(out, struct.pack('<I16x', 0x20C) + self.DEVICE * 2)
    def d3d_CreateMaterial(self, _, out, x): self.o.set_u32(out, self._new('material', bytearray(80)))
    def d3d_CreateViewport(self, _, out, x): self.o.set_u32(out, self._new('viewport'))
    def d3d_CreateDevice(self, _, kind, surface, out): self.o.set_u32(out, self._new('device'))
    def material_SetMaterial(self, material, at): material[:] = self.o.read(at, 80)

    def material_GetHandle(self, material, device, out):
        self.o.set_u32(out, next(a for a, value in self.objects.items() if value is material))

    def viewport_SetViewport2(self, viewport, at): viewport['area'] = self.o.read(at, 44)
    viewport_SetViewport = viewport_SetViewport2
    def viewport_GetViewport2(self, viewport, out): self.o.write(out, viewport['area'])
    def viewport_SetBackground(self, viewport, material): viewport['back'] = material

    def viewport_Clear(self, viewport, count, areas, flags):
        if flags & 1 and viewport.get('back'):
            self.image[:] = struct.unpack_from('<3f', self.objects[viewport['back']], 4)
        if flags & 2:
            self.depth[:] = 65535

    def device_GetCaps(self, _, *places):
        for at in filter(None, places):
            self.o.write(at, self.DEVICE)

    def device_GetDirect3D(self, _, out): self.o.set_u32(out, self._new('d3d'))
    def device_GetRenderState(self, _, number, out): self.o.set_u32(out, self.states.get(number, 0))
    def device_SetRenderState(self, _, number, value): self.states[number] = value

    def device_DrawPrimitive(self, _, primitive, kind, vertices, count, flags):
        self._draw(primitive, vertices, count, range(count))

    def device_DrawIndexedPrimitive(self, _, primitive, kind, vertices, count, indices, index_count, flags):
        self._draw(primitive, vertices, count, struct.unpack(f'<{index_count}H', self.o.read(indices, 2 * index_count)))

    def _draw(self, primitive, at, count, order):
        if not self.recording:
            return
        vertices = np.frombuffer(self.o.read(at, 32 * count), VERTEX)
        if primitive == 1:
            triangles = []
            for i in order:
                # A point fills the nearest pixel, whose middle is a whole number
                x, y = int(vertices['x'][i] + .5), int(vertices['y'][i] + .5)
                if 0 <= x < self.shape[1] and 0 <= y < self.shape[0]:
                    if not self.states.get(state.DEPTH_TEST) or vertices['z'][i] * 65535 <= self.depth[y, x]:
                        self.image[y, x] = argb(vertices['colour'][i])[:3]
        elif primitive == 4:
            triangles = [order[i:i + 3] for i in range(0, len(order) - 2, 3)]
        elif primitive == 5:
            triangles = [order[i:i + 3] for i in range(len(order) - 2)]
        elif primitive == 6:
            triangles = [(order[0], order[i], order[i + 1]) for i in range(1, len(order) - 1)]
        else:
            raise Halt(f'cannot draw primitive {primitive}')
        texture = self.objects.get(self.states.get(state.TEXTURE, 0))
        if triangles:
            self._paint(vertices, triangles, texture)

    # Painting ----------------------------------------------------------------
    def _paint(self, v, triangles, texture):
        s, get = state, self.states.get
        height, width = self.shape
        colour, glow = argb(v['colour']), argb(v['glow'])[:, :3]
        xy = np.stack([v['x'], v['y']], -1).astype(np.float64)
        if texture:
            raw, texels = texture.texels()
            rows, columns = raw.shape
            inside = (lambda k, n: k % n) if get(s.WRAP, 1) == 1 else (lambda k, n: k.clip(0, n - 1))
            has_alpha = FORMATS[texture.kind][6] != 0
        for corners in triangles:
            corners = list(corners)
            p = xy[corners]
            area = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[1, 1] - p[0, 1]) * (p[2, 0] - p[0, 0])
            x0, y0 = np.maximum(np.ceil(p.min(0)), 0).astype(int)
            x1, y1 = np.minimum(np.ceil(p.max(0)), (width, height)).astype(int)
            if not area or x1 <= x0 or y1 <= y0:
                continue
            # A pixel belongs to the triangle on whose top or left edge it lies.
            y, x = np.mgrid[y0:y1, x0:x1]
            covered, weights = np.ones(x.shape, bool), []
            for a, b in ((1, 2), (2, 0), (0, 1)):
                dx, dy = p[b] - p[a]
                weight = (dx * (y - p[a, 1]) - dy * (x - p[a, 0])) / area
                dx, dy = (dx, dy) if area > 0 else (-dx, -dy)
                covered &= weight >= 0 if dy < 0 or dy == 0 and dx > 0 else weight > 0
                weights.append(weight)
            if not covered.any():
                continue
            weights = np.stack([w[covered] for w in weights], -1).astype(np.float32)
            y, x = y[covered], x[covered]
            # Cards of the time kept 16 bits of depth. The star map needs that: its
            # level pegs lie 0.00001 behind the panel and must still cover it.
            z = np.floor(weights @ v['z'][corners] * 65535)
            seen = z <= self.depth[y, x] if get(s.DEPTH_TEST) else np.ones(len(y), bool)
            pixel = weights @ colour[corners] if get(s.SHADE) != 1 else np.repeat(colour[corners[:1]], len(y), 0)
            if texture:
                tu, tv = weights @ v['u'][corners] * columns, weights @ v['v'][corners] * rows
                # Rounding errors must not turn the edge of a texel into its neighbour.
                iu, iv = np.floor(tu + 1e-3).astype(int), np.floor(tv + 1e-3).astype(int)
                if get(s.FILTER) == 2:
                    left, top = np.floor(tu - .5).astype(int), np.floor(tv - .5).astype(int)
                    fu, fv = (tu - .5 - left)[:, None], (tv - .5 - top)[:, None]
                    upper, lower = (texels[inside(top + k, rows), inside(left, columns)] * (1 - fu)
                                    + texels[inside(top + k, rows), inside(left + 1, columns)] * fu for k in (0, 1))
                    texel = upper * (1 - fv) + lower * fv
                else:
                    texel = texels[inside(iv, rows), inside(iu, columns)]
                if get(s.COLOUR_KEY) and texture.key is not None:
                    seen &= raw[inside(iv, rows), inside(iu, columns)] != texture.key
                if get(s.TEXTURE_BLEND) == 4:
                    alpha = texel[:, 3] * pixel[:, 3]
                else:
                    alpha = texel[:, 3] if has_alpha else pixel[:, 3]
                pixel = np.concatenate([pixel[:, :3] * texel[:, :3], alpha[:, None]], 1)
            if get(s.ALPHA_TEST):
                alpha, limit = pixel[:, 3] * 255 + .01, get(s.ALPHA_REF, 0)
                seen &= alpha > limit + .02 if get(s.ALPHA_FUNCTION) == 5 else alpha >= limit
            rgb, alpha = pixel[:, :3], pixel[:, 3:]
            if get(s.GLOW):
                rgb = rgb + weights @ glow[corners]
            if get(s.BLEND):
                factor = {1: 0, 2: 1, 5: alpha, 6: 1 - alpha}
                rgb = rgb * factor[get(s.SOURCE, 5)] + self.image[y, x] * factor[get(s.TARGET, 1)]
            self.image[y[seen], x[seen]] = rgb[seen].clip(0, 1)
            if get(s.DEPTH_WRITE):
                self.depth[y[seen], x[seen]] = z[seen]


# Methods that may do nothing
QUIET = set('''AddRef Release RestoreDisplayMode SetCooperativeLevel WaitForVerticalBlank FlipToGDISurface
    AddAttachedSurface DeleteAttachedSurface ReleaseDC IsLost Restore SetClipper SetHWnd PaletteChanged
    AddViewport DeleteViewport SetCurrentViewport BeginScene EndScene SetLightState'''.split())


def format_text(o, out, template, arguments):
    values = iter(range(arguments, arguments + 400, 4))

    def one(match):
        kind = match[0][-1]
        if kind == '%':
            return '%'
        value = o.u32(next(values))
        if kind == 's':
            return o.text(value) if value else '(null)'
        if kind == 'c':
            return chr(value & 255)
        if kind == 'u':
            return str(value)
        return re.sub('[lh]', '', match[0]) % (value - ((value >> 31) << 32) if kind in 'di' else value)
    text = re.sub(r'%[-0-9.lh]*[a-zA-Z%]', one, o.text(template)).encode('latin1', 'replace')
    o.write(out, text + b'\0')
    return len(text)
