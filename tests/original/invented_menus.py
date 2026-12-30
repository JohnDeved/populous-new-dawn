"""Situations for invented.py: menus with rows that are absent or grey, full lists, and names that are typed."""
from invented_objects import begin, put_fields, put_global
from names import FUNCTION, address, size

MENUS, LOAD, SAVE, STARTUP = 22, 3, 14, 20
LIST = 6  # kind of a row
CHOICES = (4, 5, 8, 9, 10, 11, 12, 13)
CAN_BE_GREY = (5, 10, 11)  # button, choice, on or off
ABSENT, NOT_CHOSEN, GREY = 1, 2, 0x10
ESCAPE, TAB, ENTER, UP, LEFT, RIGHT, DOWN = 1, 0xF, 0x1C, 0x48, 0x4B, 0x4D, 0x50
KEYS = [ESCAPE, TAB, ENTER, 0x9C, UP, 0xC8, LEFT, 0xCB, RIGHT, 0xCD, DOWN, 0xD0, UP, 0xC8, DOWN, 0xD0]
LETTERS = [ESCAPE, ENTER, 0x9C, 2, 3, 11, 0x10, 0x1E, 0x32, 0x39, 0xE, UP]  # digits, letters, Space, Backspace
SHIFT, ONLY_DIGITS = 1, 2


def menu_at(number): return address('menus') + number * size('menu')


def rows_of(s, number):
    """(place of the row, place of what it shows)."""
    rows = s.get('menu', 'rows', menu_at(number))
    places = [rows + i * size('menu_row') for i in range(s.get('menu', 'row_count', menu_at(number)))]
    return [(at, s.get('menu_row', 'item', at)) for at in places]


def mix_menu(s, number):
    """Rows of all kinds, some of them not to be chosen, and what the keys are on."""
    for row, item in rows_of(s, number):
        if s.get('menu_row', 'kind', row) in CHOICES:
            kind = s.one(CHOICES)
            # Whether the keys stop at a grey row is chance in the original, see menu_key
            grey = 0 if kind in CAN_BE_GREY else GREY
            put_fields(s, 'menu_row', row, kind=kind)
            put_fields(s, 'menu_item', item, flags=s.one((0, 0, ABSENT, NOT_CHOSEN, ABSENT | NOT_CHOSEN, grey, 0x20)))
        elif s.get('menu_row', 'kind', row) == LIST:
            # Mostly the chosen entry is at an end of what is shown, or of the list
            count, shown = s.below(9), 1 + s.below(5)
            first = s.below(max(count - shown, 0) + 2)
            chosen = s.one((0, 1, count - 1, count, first - 1, first, first + 1, first + shown - 1, first + shown))
            put_fields(s, 'menu_list', item, count=count, shown=shown, chosen=chosen, first=first,
                       pick=s.one((0, FUNCTION['pick_game_to_load'])))  # it loads only after a double click
    at = menu_at(number)
    lists = s.get('menu', 'list_count', at)
    # Escape calls `back`. The usual ones make lists anew, and those lie in another place each time
    put_fields(s, 'menu', at, back=s.one((0, FUNCTION['clear_modifier_keys'])))
    last = s.get('menu', 'row_count', at) - 1
    put_fields(s, 'menu', at, chosen=s.one((0, last, s.below(last + 1))), list=s.one((-1, lists - 1, s.below(lists + 1) - 1)))


def menus(s):
    begin(s)
    number = s.one([n for n in range(MENUS) if n != STARTUP and s.get('menu', 'row_count', menu_at(n))])
    if s.chance(2):
        number = s.one((LOAD, SAVE))
    mix_menu(s, number)
    put_global(s, 'menu', number)
    put_global(s, 'menu_flags', s.below(0x40))
    put_global(s, 'menu_key_pressed', s.below(4))
    put_global(s, 'enter_used', s.one((0, 0, 1)))
    put_global(s, 'slider_held', s.one((0, 0, 0, 1)))
    put_global(s, 'menu_modifiers', s.one((0, SHIFT)))
    put_global(s, 'modifier_keys', SHIFT)
    for _ in range(6):
        s.call('menu_key', s.one(KEYS), s.one((1, 1, 1, 1, 0)))
    # A name is typed
    words = s.one((b'', b'1', b'abc', b'x' * 7, b'x' * 8))
    s.o.write(s.scratch, b''.join(bytes((letter, 0)) for letter in words) + bytes(8))
    put_global(s, 'typed_text', s.scratch)
    put_global(s, 'typed_text_before', s.scratch + 0x40)
    put_global(s, 'typed_text_room', 8)
    put_global(s, 'typed_text_flags', s.one((0, ONLY_DIGITS)))
    for _ in range(4):
        s.call('menu_key', s.one(LETTERS), 1)


TOPICS = dict(menus=menus)
