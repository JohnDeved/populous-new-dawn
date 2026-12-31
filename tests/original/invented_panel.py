"""Situations for invented.py: the control panel with panels that overlap, open, close or are hidden, and all kinds of
buttons that are held for any time."""
import struct

from invented_objects import begin, put_fields, put_global
from names import FUNCTION, address, size

PANELS, BUTTONS = 11, 257
WHOLE = 0x10000  # places are in parts of the screen
OPENS, OPEN, CLOSES = 1, 2, 3
CLICK, REPEATS, TOGGLE, TAB, WORKS_WHILE_DOWN = 1, 2, 3, 5, 8
NO_PANEL, QUIET, IMPROVED = 4, 8, 0x40000000
ASKS_FOR_HELP = 0x11
# They change the button that they get, so every call of them can be seen
SEEN = [FUNCTION['refresh_spell_button'], FUNCTION['refresh_building_button'], FUNCTION['refresh_follower_button']]


def panel_at(number): return address('panels') + number * size('panel')
def button_at(number): return address('buttons') + number * size('button')


def place(s, pointer):
    """Mostly a large part of the screen, so that much lies on top of each other. Often the pointer is at its edge."""
    ways = []
    for at in pointer:
        begin_of = s.one((min(at, WHOLE - 1), s.below(WHOLE // 2), s.below(WHOLE // 2), s.below(WHOLE // 2)))
        length = at - begin_of if at > begin_of and s.chance(4) else s.below(WHOLE - begin_of)
        ways.append((begin_of, length))
    (x, width), (y, height) = ways
    return x, y, width, height


def mix_buttons(s, panel, first, pointer):
    """Returns the number behind the last one."""
    count = s.below(5)
    for i in range(count):
        x, y, width, height = place(s, pointer)
        at = button_at(first + i)
        s.o.write(at, bytes(size('button')))
        put_fields(s, 'button', at, id=1 + s.below(12), alive=s.one((1, 1, 1, 0)), enabled=s.one((1, 1, 1, 0)),
                   visible=1, click_sound=s.below(2), left_held=s.one((0, 0, 1, 4, 5, 6, 7)),
                   right_held=s.one((0, 0, 1, 5, 6)), index=first + i,
                   kind=s.one((CLICK, REPEATS, REPEATS, REPEATS, TOGGLE, TAB, WORKS_WHILE_DOWN, 4, 7)),
                   closes_panel=s.one((0, 0, 0, 1)), opens_panel=s.one((0, 0, 0, 2, 3)), toggled=s.below(2),
                   on_left=s.one((0, *SEEN)), on_right=s.one((0, *SEEN)),
                   on_pointer=s.one((0, 0, *SEEN)), draw=s.one((1, 1, 1, 0)), refresh=s.one((0, 0, *SEEN)),
                   key=s.below(17), panel=panel, next=first + i + 1 if i + 1 < count else 0)
        for n, (click, long) in enumerate(((x, width), (y, height))):
            s.set('button', 'click_place', at, click, n)
            s.set('button', 'draw_place', at, click, n)
            s.set('button', 'size', at, long, n)
    put_fields(s, 'panel', panel_at(panel), first_button=first if count else 0)
    return first + count


def panel(s):
    for _ in range(6):
        mix_panels(s)
        s.call('step_hud')
        s.call('find_button', 1 + s.below(12))


def hold_one(s, number):
    """The mouse is down on this button, which lies over all others."""
    side, other = s.one((('left', 'right'), ('right', 'left')))
    at = button_at(number)
    put_fields(s, 'panel', panel_at(s.get('button', 'panel', at)), x=0, y=0, width=WHOLE, height=WHOLE, phase=OPEN,
               visible=1, draw=1)
    kind = s.one((REPEATS, REPEATS, WORKS_WHILE_DOWN, TAB, TOGGLE, CLICK))
    put_fields(s, 'button', at, enabled=1, refresh=0, kind=kind)
    put_fields(s, 'button', at, **{f'{side}_held': s.one((0, 1, 4, 5, 5, 5, 6, 7))})
    for n in range(2):
        s.set('button', 'click_place', at, 0, n)
        s.set('button', 'size', at, WHOLE, n)
    put_global(s, f'hud_{side}_down', s.one((1, 1, 0)))
    put_global(s, f'{side}_frames', s.one((0, 1, 5)))
    put_global(s, f'hud_{other}_down', 0)
    put_global(s, f'{other}_frames', 0)
    put_global(s, 'button_to_press', 0)
    put_global(s, 'pointer_tool', 0)
    put_global(s, 'session_flags', s.o.u32(address('session_flags')) & ~NO_PANEL)


def mix_panels(s):
    begin(s)
    numbers = s.random.sample(range(1, PANELS), 1 + s.below(5))
    first = 1
    width, height = s.one(((640, 480), (640, 480), (800, 600), (1280, 480)))
    for name, pixels in (('screen_width', width), ('screen_height', height)):
        s.o.write(address(name), struct.pack('<h', pixels))
    # Sometimes beside the screen
    pixels = s.below(width + 40) - 20, s.below(height + 40) - 20
    pointer = max(0, (pixels[0] << 16) // width), max(0, (pixels[1] << 16) // height)
    for i, number in enumerate(numbers):
        x, y, wide, high = place(s, pointer)
        put_fields(s, 'panel', panel_at(number), x=x, y=y, width=wide, height=high, index=number,
                   refresh=s.one((0, FUNCTION['clear_pointed_buttons'])),
                   phase=s.one((OPEN, OPEN, OPEN, OPENS, CLOSES)), visible=s.one((1, 1, 1, 0)),
                   draw=s.one((1, 1, 1, 0)))
        put_fields(s, 'open_panel', address('open_panels') + (i + 1) * size('open_panel'), panel=number)
        first = mix_buttons(s, number, first, pointer)
    put_global(s, 'open_panel_end', len(numbers) + 1)
    put_global(s, 'hud_pointer_x', pixels[0])
    put_global(s, 'hud_pointer_y', pixels[1])
    for side in ('left', 'right'):
        put_global(s, f'hud_{side}_down', s.below(2))
        put_global(s, f'{side}_frames', s.one((0, 0, 1, 5, 0xFF, 0x100)))
    put_global(s, 'button_to_press', s.one((0, 0, 0, 1 + s.below(12))))
    put_global(s, 'pointer_tool', s.one((0, 0, 0, 12, ASKS_FOR_HELP)))
    flags = s.o.u32(address('session_flags')) & ~NO_PANEL
    put_global(s, 'session_flags', flags | s.one((0, 0, 0, NO_PANEL)))
    put_global(s, 'session_flags_2', s.o.u32(address('session_flags_2')) & ~IMPROVED ^ s.one((0, QUIET)))
    if first > 1 and s.chance(2):
        hold_one(s, first - 1)


TOPICS = {'panel': panel}
