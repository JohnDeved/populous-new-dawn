"""Finds the first difference between two copies of the game state."""
import struct

from original import OBJECT_SLOTS, OBJECT_TABLE, RANDOM, STATE, TURN

FIELDS = {0x0C: 'flags', 0x24: 'slot', 0x2A: 'class', 0x2B: 'model', 0x2C: 'state', 0x2F: 'owner',
          0x3D: 'x', 0x3F: 'y', 0x41: 'height', 0x5D: 'speed', 0x6E: 'health', 0x7A: 'selection'}
GLOBALS = {RANDOM: 'random', TURN: 'turn', 0x89D184: 'command turn'}
LAND, LAND_END, TRIBES, TRIBE = 0x8A03E4, 0x8E03E4, 0x89D1C8, 0xC65
OBJECT_SIZE = 0xB3


def first_difference(expected, actual, objects):
    """Name the first differing byte. `objects` maps a slot to its address."""
    if expected == actual:
        return None
    offset = next(i for i, (a, b) in enumerate(zip(expected, actual)) if a != b)
    return describe(STATE + offset, objects), expected[offset], actual[offset]


def describe(address, objects):
    for slot, at in objects.items():
        if at <= address < at + OBJECT_SIZE:
            field = max((f for f in FIELDS if f <= address - at), default=0)
            name = FIELDS.get(field, 'start')
            extra = address - at - field
            return f'object {slot}, {name}' + (f' + {extra}' if extra else '')
    if address in GLOBALS:
        return GLOBALS[address]
    if LAND <= address < LAND_END:
        cell, byte = divmod(address - LAND, 16)
        return f'land cell {cell % 128},{cell // 128}, byte {byte}'
    if TRIBES <= address < TRIBES + 4 * TRIBE:
        tribe, byte = divmod(address - TRIBES, TRIBE)
        return f'tribe {tribe}, byte {byte:#x}'
    return f'state byte {address:#x}'


def object_map(original):
    table = struct.unpack(f'<{OBJECT_SLOTS}I', original.o.read(OBJECT_TABLE, OBJECT_SLOTS * 4))
    return {slot: at for slot, at in enumerate(table) if at}
