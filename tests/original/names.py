"""Reads names, addresses and record layouts from engine/names.json."""
import json
import re
import struct
from functools import cache
from pathlib import Path

ENGINE = Path(__file__).parents[2] / 'engine'
NAMES = json.loads((ENGINE / 'names.json').read_text())
RECORDS = NAMES['structs']
FUNCTIONS = {int(at, 16): item for at, item in NAMES['functions'].items()}
FUNCTION = {item['name']: at for at, item in FUNCTIONS.items() if item.get('name')}
FORMATS = dict(u8='B', i8='b', char='c', u16='H', i16='h', wchar='H', u32='I', i32='i', f32='f', f64='d')
# The engine as code: C, and the C++ that takes its place
CODE = [*(ENGINE / 'converted').glob('*/*.[ch]'), *(p for p in ENGINE.glob('*/*.*') if p.suffix in ('.h', '.cpp')
                                                and p.parent.name not in ('converted', 'out'))]
# Classes 6 and 10 hold several kinds of record, chosen by model.
OBJECT_CLASSES = {1: 'person', 2: 'building', 4: 'vehicle', 5: 'scenery', 7: 'effect', 8: 'shot',
                  9: 'building_plan', 11: 'cast_spell'}


@cache
def address(name):
    return next(int(at, 16) for at, item in NAMES['globals'].items() if item.get('name') == name)


@cache
def size(kind):
    """Bytes of a type such as u16, object *, order[800] or u8[4][48]."""
    base, *counts = re.split(r'[\[\]]+', kind.strip(' ]'))
    bytes_ = (4 if base.endswith('*') else struct.calcsize(FORMATS[base]) if base in FORMATS
              else int(RECORDS[base]['size'], 16))
    for count in counts:
        bytes_ *= int(count)
    return bytes_


@cache
def offset(record, field):
    return next(int(f[0], 16) for f in RECORDS[record]['fields'] if f[2] == field)


def value(record, field, data):
    kind = next(f[1] for f in RECORDS[record]['fields'] if f[2] == field)
    return struct.unpack_from('<' + FORMATS[kind], data, offset(record, field))[0]


def place(kind, at, data, path=''):
    """Follow records and arrays down to the field at offset `at` of `data`."""
    if match := re.match(r'(.+?)\[(\d+)\](.*)$', kind):
        kind = match[1] + match[3]
        index, inner = divmod(at, size(kind))
        return place(kind, inner, data[index * size(kind):][:size(kind)], f'{path}[{index}]')
    if kind not in RECORDS:
        return path
    fields = RECORDS[kind]['fields']
    if kind == 'object':
        fields = RECORDS[OBJECT_CLASSES.get(data[offset('object', 'class')], kind)]['fields'] + fields
    for start, field_kind, name, *_ in fields:
        start = int(start, 16)
        if start <= at < start + size(field_kind):
            return place(field_kind, at - start, data[start:], f'{path}.{name}' if path else name)
    return f'{path} + {at:#x}'
