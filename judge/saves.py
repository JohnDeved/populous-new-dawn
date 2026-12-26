"""Saves and loads with the original's own functions, in the original and in the browser's rules.

    python judge/saves.py GAME_FOLDER [--mission 5] [--start single|campaign] [--seed 1] [--turns 120]
                                        [--view 0] [--map]

Both play, save, play on and load. The files must be the same byte by byte, and after the load the
state and all globals that the rules use, and then every turn. At the end the menu lists the saved
games and deletes one. So this shows what the original's load forgets or makes anew. app/saves goes
further: there a loaded game goes on like the saved one (judge/saves.ts).
"""
import argparse
import struct
import sys
import time
from pathlib import Path

from browser import Browser, different_memory
from names import FUNCTION, address, offset, size
from original import Mission
from player import Player
from swap import difference, play

SLOT = 3
STAR_MAP, WON = 54, 0x2000000  # the level that means the star map; a bit of session_flags
LOAD_MENU, ENTRY = 3, 0x214  # number of the menu, bytes of an entry of its list
FOLDER = 'c:\\pop3.cd\\save\\'
# The rest of what a mission needs before its first turn (004a4960)
BEGIN = (('set_interface_state_2_3', 2), ('set_interface_state_3_1',), ('set_interface_state_3', 3),
         ('queue_order_packet',), ('clear_staged_packets',))
# Bytes that a search for paths copies and never reads, see `filler` in swap.py; which picture is drawn
UNIMPORTANT = {f'DAT_{0x651378 + 10 * i:08x}' for i in range(8)} | {'current_frame_buffer'}

# For the star map the original loads land 0 and models 1, which nothing shows. Ours does not
BANK = offset('game_state', 'landscape_bank')
ART = set('''landscape_bank current_obj_num al0_mem fade0_mem ghost0_mem morph0_mem pal0_mem_2 pal0_mem_2_size
    palette_related global_palette_indexes tribe_palette facs0_mem objs0_mem pnts0_mem pnts0_mem_end obj_mem_end
    DAT_0089271d DAT_0089273e DAT_0089275f DAT_0089279e DAT_0089281f DAT_0089283f DAT_0089285e DAT_0089287f
    DAT_0089289e DAT_008928bc DAT_0089c6f5 DAT_00991517 DAT_009915af DAT_009915ef'''.split())


def files(o):
    """What the original has written into its folder for saved games."""
    return {name[len(FOLDER):]: bytes(file.data) for name, file in o.written.items() if name.startswith(FOLDER)}


def saved_games(game):
    """The list of menu 3: how many places, the chosen one, and name and place of each."""
    rows, = struct.unpack('<I', game.read(address('menus') + LOAD_MENU * size('menu') + 8, 4))
    at, = struct.unpack('<I', game.read(rows + 12, 4))
    count, entries, chosen = struct.unpack('<III', game.read(at + 0x1C, 12))
    found = []
    for i in range(count):
        entry = game.read(entries + i * ENTRY, ENTRY)
        found.append((entry[:520].decode('utf-16le').split('\0')[0], struct.unpack_from('<I', entry, 0x20C)[0]))
    return at, chosen, found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--mission', type=int, default=5)
    parser.add_argument('--start', choices=('single', 'campaign'), default='campaign')
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--turns', type=int, default=120)
    parser.add_argument('--view', type=int, default=0, help='0 to 4, 4 is the world view')
    parser.add_argument('--map', action='store_true', help='win the mission and save on the star map')
    options = parser.parse_args()
    original = Mission(options.game, options.mission, campaign=options.start == 'campaign')
    o = original.o
    ours = Browser(o)
    ours.call('write_campaign_record', address('campaign_record'), 0)  # the original has done it before
    player = Player(original, options.seed)
    title, bad = f'mission {options.mission} {options.start}', []

    def turns(what):
        _, found = play(original, ours, player, options.turns, time.time() + 40)
        if found:
            bad.append(f'{what}: {found}')

    def same_files(when):
        for name, content in files(o).items():
            theirs = ours.file(f'save/{name}') or b''
            if theirs != content and (not name[8:].startswith('.l') or difference(content, theirs)):
                bad.append(f'{when}: {name} differs')

    def both(name, *given):
        answers = o.call(FUNCTION[name], *given), ours.call(name, *given, packs=['core', f'mission {options.mission}'])
        ours.now = ours.read(address('game_state'), len(ours.now))
        theirs, skipped = bytearray(original.state()), UNIMPORTANT
        if options.map:
            theirs[BANK], skipped = ours.now[BANK], UNIMPORTANT | ART
        if found := difference(theirs, ours.now):
            bad.append(f'after {name}: {found}')
        if found := [one for one in different_memory(o, ours) if one.removeprefix('what ').split()[0] not in skipped]:
            bad.append(f'after {name}, different bytes: {", ".join(found)}')
        return answers

    turns('before')
    if options.view:
        both('change_display_setting', 12, options.view, 1)
    if options.map:
        for game in (o, ours):
            flags = struct.unpack('<I', game.read(address('session_flags'), 4))[0] | WON
            game.write(address('session_flags'), struct.pack('<I', flags))
        both('store_level_in_campaign', options.mission - 1)
        both('start_campaign_level', STAR_MAP)
        both('set_interface_state_3_1')
    saved = both('save_game', SLOT)
    same_files('saved')
    if not options.map:
        turns('after saving')
    loaded = both('load_game', SLOT)
    same_files('loaded')
    if not options.map:
        for name, *given in BEGIN:
            both(name, *given)
        turns('after loading')
    written = files(o)
    at = saved_games(o)[0]
    for game, call in ((o, lambda name, *given: o.call(FUNCTION[name], *given)), (ours, ours.call)):
        call('list_games_to_load', at)
        game.write(at + 0x24, struct.pack('<I', SLOT - 1))
    if (theirs := saved_games(o)) != (mine := saved_games(ours)):
        bad.append(f'lists: {theirs} and {mine}')
    for call in (lambda name: o.call(FUNCTION[name]), ours.call):
        call('delete_picked_game')
    same_files('deleted')
    if ours.file(f'save/savgam{SLOT:02}.hdr'):
        bad.append('the save is still there')
    names = ', '.join(f'{name} {len(content)}' for name, content in written.items())
    print(f'{title}: saved {saved}, {names}, loaded {loaded}, listed {[name for name, _ in theirs[2]]}, '
          + ('; '.join(bad) or 'the same' + (not options.map) * f', also for {options.turns} turns before and after'))
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
