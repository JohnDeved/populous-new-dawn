"""Records how the original moves its camera, picture by picture, for tests/original/camera.ts.

    python tests/original/camera.py .tools/game work/camera [NAME ...]

Each case starts from a saved memory and gets keys, pointer places and calls. Written are
NAME.memory, as picture.py makes it, and NAME.json: per picture whether a turn ran, what the
player did, and the camera afterwards.
"""
import argparse
import json
import struct
import time
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ESP

from names import FUNCTIONS, address, offset, size
from picture import DRAW, FUNCTION, POINTER, Picture

# Reading keys and mouse buttons is not part of the engine: what it calls is written down and repeated.
ACTIONS = FUNCTION['process_cmd'], FUNCTION['merge_camera_input'], FUNCTION['start_globe_recentre']
READERS = 'handle_key', 'handle_mouse_button', 'handle_globe_mouse', 'run_held_key_bindings', 'move_camera_by_key'
KEY_CODE = [(FUNCTION[name], FUNCTION[name] + FUNCTIONS[FUNCTION[name]]['size']) for name in READERS]
# The original measures its pictures per second once a second. We always know them.
MEASURED = 0x5CA844
LIMITERS = (1, 24), (4, 20), (2, 14), (0, 40)

INTRO = 'mission 1; set tooltip_delay 2; intro; point 300 240; frames 80'
# A step of a script: a number of pictures to wait, or something to do before the next one.
CASES = {
    'opening': ('mission 1; set tooltip_delay 2; frames 1', '160'),
    'opening-space': ('mission 1; set tooltip_delay 2; frames 3; turns 5', 'press space; 1; release space; 120'),
    'tour': ('mission 1; set tooltip_delay 2; until message_box_state 2', 'press enter; 1; release enter; 400'),
    # With changes of the zoom
    'tour-zoom': ('mission 4; set tooltip_delay 2; until message_box_state 2', 'press enter; 1; release enter; 680'),
    'flights': (INTRO, 'fly 30000 60000 -1; 45; fly 30100 60050 700; 20; fly 60000 5000 1500; 12; fly 100 65000 0; 50; '
                       'fly 100 32867 -1; 45; fly 1300 32867 100; 30; at 40000 40000 900; 3'),
    'flight-keys': (INTRO, 'fly 30000 60000 700; 8; press left; 3; release left; 40; '
                           'fly 60000 5000 0; 8; press up; 3; release up; 20'),
    'views': (INTRO, 'press =; 1; release =; 40; press -; 1; release -; 10; press -; 1; release -; 45; '
                     'press =; 1; release =; 40'),
    'world': (INTRO, 'press right; 9; release right; 12; press enter; 1; release enter; 70; press up; 5; '
                     'release up; 4; press left; 5; release left; 4; press enter; 1; release enter; 70'),
    'world-click': (INTRO, 'press enter; 1; release enter; 60; point 400 280; 2; press mouse_right; 1; '
                           'release mouse_right; 100'),
    # Brave 1830 walks away, and the camera follows him
    'follow': (INTRO, 'call set_tribe_command 0 123 0 1830; 8; call set_tribe_command 0 87 3 55814; 8; '
                      'call process_cmd 96 0 0; 110; press left; 5; release left; 10; press up; 2; release up; 10'),
    'keys': (INTRO, 'at 30000 30000 0; 1; press up; 20; release up; 20; at 30000 30000 300; 1; press up; 4; '
                    'release up; 20; at 1000 64000 700; 1; press shift; press up; 40; release up; release shift; 20; '
                    'at 30000 30000 1967; 1; press delete; 20; release delete; 20; '
                    'at 30000 30000 200; 1; press up; press pagedown; 40; release up; release pagedown; 20; '
                    'at 30000 30000 5; 1; press left; 20; release left; 20; '
                    'at 30000 30000 0; 1; press up; press right; 40; release up; release right; 20; '
                    'at 30000 30000 1300; 1; press shift; press up; 40; release up; release shift; press down; 40; '
                    'release down; 20; at 30000 30000 400; 1; point 0 240; 12; point 639 0; 12; point 300 240; 20'),
    'drag': (INTRO, 'at 30000 30000 256; 1; point 250 100; 2; press mouse_middle; 1; point 260 106; '
                    '1; point 270 112; 1; point 280 118; 4; point 272 120; 1; point 264 122; 1; '
                    'release mouse_middle; 15; at 30000 30000 256; 1; point 250 450; 2; press mouse_middle; 1; '
                    'point 256 450; 1; point 262 450; 1; point 268 450; 1; release mouse_middle; 15'),
    'shake': (INTRO, 'shake 180; 2; shake 90; 2; shake 16; 3; press up; 2; shake 60; 4; release up; 12'),
    'spin': (INTRO, 'call start_camera_spin 5; 30; call start_camera_turn 300; 40'),
    'result': (INTRO, 'at 40000 40000 900; 2; call begin_result_camera 0; 120'),
    'edge-of-map': (INTRO, 'at 65000 200 0; 1; press right; 1; release right; 12; press up; 30; release up; 12; '
                           'press delete; 30; release delete; 12; press down; 30; release down; 12; '
                           'fly 65200 65300 -1; 50'),
}


class Recorder(Picture):
    def __init__(self, game):
        super().__init__(game)
        self.given = []
        for function in ACTIONS:
            self.o.cpu.hook_add(UC_HOOK_CODE, self._acted, begin=function, end=function)
        self.place = self.o.allocate(4)

    def _acted(self, cpu, at, *_):
        back, *given = struct.unpack('<4I', self.o.read(cpu.reg_read(UC_X86_REG_ESP), 16))
        if any(start <= back < end for start, end in KEY_CODE):
            self.given.append([FUNCTIONS[at]['name'], *given])

    def camera(self):
        o = self.o
        tribe = address('game_state') + offset('game_state', 'tribes') + o.u8(address('player_tribe')) * size('tribe')
        globe = address('globe_tex_struct') + offset('tex_struct_1', 'x')
        return dict(place=[o.u16(tribe + offset('tribe', f'camera_{field}')) for field in ('x', 'y', 'angle')],
                    view=o.read(address('current_view'), size('view_settings')).hex(),
                    preset=o.u8(address('vconfig_index_start')), mode=o.u16(address('draw_mode')),
                    globe=struct.unpack('<2i', o.read(globe, 8)), flat=o.u32(address('globe_flat')),
                    steps=o.u8(address('view_change_left')), world=o.u8(address('world_view_step')))

    def step(self):
        o = self.o
        limits = o.u8(address('game_state') + offset('game_state', 'frame_limiters'))
        o.set_u32(address('frames_last_second'), next(rate for bit, rate in LIMITERS if limits & bit or not bit))
        o.set_u32(MEASURED, o.milliseconds)
        self.frame()

    def record(self, script):
        o, ticks, calls = self.o, [], []
        # What is drawn: the camera with its shake, which is gone after the picture
        hook = o.cpu.hook_add(UC_HOOK_CODE, lambda *_: setattr(self, 'drawn', self.camera()['place']),
                              begin=DRAW, end=DRAW)
        o.cpu.ctl_flush_tb()
        for step in map(str.split, script.split(';')):
            word, values = step[0], [int(v) if v.lstrip('-').isdigit() else v for v in step[1:]]
            if word.isdigit():
                for _ in range(int(word)):
                    self.given, now = [], o.milliseconds
                    pointer = struct.unpack('<2I', o.read(POINTER, 8))
                    self.step()
                    ticks.append(dict(calls=calls, pointer=pointer, given=self.given, length=o.milliseconds - now,
                                      turns=o.u8(address('turn_played')), drawn=self.drawn, **self.camera()))
                    calls = []
                continue
            if word in ('fly', 'at'):
                calls.append(['request_camera_focus', values[:2], values[2], int(word == 'at')])
                o.write(self.place, struct.pack('<2H', *values[:2]))
                self.call('request_camera_focus', self.place, values[2] & 0xFFFFFFFF, int(word == 'at'))
            elif word == 'shake':
                flags = address('load_level_flags')
                calls.append(['shake', values[0]])
                o.set_u8(address('camera_shake'), values[0])
                o.set_u32(flags, o.u32(flags) | 0x40)
            elif word == 'call':
                calls.append(values)
                self.call(*values)
            else:
                getattr(self, word)(*values)
        o.cpu.hook_del(hook)
        return ticks


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('names', nargs='*')
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    for name in options.names or CASES:
        start, script = CASES[name]
        began = time.time()
        recorder = Recorder(options.game)
        recorder.do(start)
        recorder.turning = True  # the land need not be drawn
        (options.out / f'{name}.memory').write_bytes(recorder.memory())
        ticks = recorder.record(script)
        (options.out / f'{name}.json').write_text(json.dumps(ticks))
        print(f'{name}: {len(ticks)} pictures, {time.time() - began:.0f} s', flush=True)


if __name__ == '__main__':
    main()
