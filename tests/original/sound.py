"""Plays the same game in the original and in the browser's engine, and compares every sound.

python tests/original/sound.py GAME_FOLDER [--mission 1] [--ticks 2000] [--seed 1] [--land 4] [--picture 25]
                      [--more globe=9] [--show]

Build first with engine/build.py wasm; needs node 24. The player and both games are those of
input.py. The original gets a pretend sound library here: it notes what the program hands over, and
says when a sample is over by its length. After every tick both must have the same voices in the same
order: cue, object, sample, loudness, side, distance, the place of a circling one and what happens to them,
and the same music. The original draws its land in every fourth tick, or as --land says: 1 for each, slowly,
0 for never. What the sound knows of that picture must agree too. --picture 83 is a slow computer with one picture for each turn,
for longer games: all times then go in such steps. A game ends early when the player leaves the mission, after
the picture in which all sounds begin to fade. tests/original/sound.ts is the other half.

Five things are changed in the original. Only the last can be heard, as a start one picture later:
- Its sounds take their random numbers from a stream of their own, as ours do.
- The mark "one of its sounds is playing" of an object is hidden from the engine. They ask for a lasting
  sound again in each turn then, and such a request is dropped while the object has any voice.
- It draws no numbers for a change of pitch, which it never uses, and for samples it chooses again later.
- A new voice knows its cue at once. The program looks at it before it has written it, and finds that of an
  older voice. So a layer of the ambience and the Shaman's "yes" from far away sometimes begin silent.
"""
import argparse
import collections
import json
import struct
import sys
from pathlib import Path

from unicorn import UC_HOOK_CODE
from unicorn.x86_const import (UC_X86_REG_EAX, UC_X86_REG_EBP, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESI,
                               UC_X86_REG_ESP)

import input as player
from host import WINDOWS, Halt
from names import FUNCTION, address, offset, size, value
from original import OBJECTS
from picture import DRAW

# Globals without a name yet
DEVICE, EFFECTS_READY, MUSIC_READY = 0x895DAF, 0x895DB2, 0x895DB3
MIXER = 0x89CE71
FILES = {0x5AE2A4: 'soundd2.sdt', 0x5AE2AC: 'popdrones22.sdt', 0x5AE2BC: 'popfightnew.sdt'}
DRONES = 0x5AE2AC
DRUM_BANK, DRUM_FILE = 0x5AE2B4, 0x5AE2B0
HEARD = 0x895DC1  # all, low, sea, high, trees, shield: u16 each
OPEN_BANK, CLOSE_BANK, COUNT_SAMPLES = 0x56DDC0, 0x56E000, 0x56E030
MARK_OBJECT = 0x48A300  # play_sound: object.flags4 |= 0x10
VOICE_IS_NEW = 0x48A2F2  # play_sound: esi is the voice, bp the cue
SAMPLE_CHOSEN, SIDE_BEGINS, SIDE_CHOSEN = 0x48A3A0, 0x48A4C9, 0x48A4FB  # play_sound: numbers nobody uses
# The engine asks for these only while the object has no voice
ONLY_ONE = {3, 4, 6, 0x4E, 0x4F, 0x51, 0x52, 0x53, 0xA3, 0xA4, 0xA9, 0xAA, 0xAD, 0xAF, 0xB5, 0xBE, 0xBF, 0xC0, 0xCF}
# What only paints. The land and the objects on it are still looked up as for a picture
RETURN, RETURN_18 = b'\xc3', b'\xc2\x18\x00'
NOT_SEEN = dict.fromkeys('''draw_sky draw_model draw_staged_model draw_model_second_light draw_sprite
    draw_sprite_scaled draw_sprite_silhouette draw_person_layers draw_person_layers_tribe
    draw_person_layers_class'''.split(), RETURN) | dict(add_polygon_triangle_texture_80=RETURN_18)
PLAYING = 0x10  # object.flags4
LEAVING = 4, 5  # interface_state_3


def signed(word): return word - (word >> 31 << 32)


class Left(Exception):
    """The player has left the mission. The original goes on with its menus."""


class Bank:
    """What a file says about its samples: bytes per millisecond, length and the part that repeats."""

    def __init__(self, path):
        data = path.read_bytes()
        count, = struct.unpack_from('<I', data)
        self.samples = [None]
        for at in struct.unpack_from(f'<{count}I', data, 4):
            length, rate, _, flags, _, first, last = struct.unpack_from('<4xI16xHBBIii', data, at)
            pace = (112000 / 8 if flags & 0x24 else rate * (4 if flags & 1 else 2)) / 1000
            self.samples.append((pace, (last or length) / pace, (last - first) / pace or length / pace))


class Mixer:
    """The sound library of the original, without sound. Times are in milliseconds."""

    def __init__(self, o, folder):
        self.o, self.folder, self.channels, self.log, self.last = o, folder, {}, [], 0
        self.banks = {at: Bank(folder / file) for at, file in FILES.items()}
        self.names = dict(FILES)
        table, this = o.allocate(0x40), o.allocate(0x40)
        o.set_u32(this, table)
        for at, count, action in ((0x10, 3, self.control), (0x14, 2, self.change), (0x18, 2, self.play),
                                  (0x1C, 2, self.link), (0x20, 1, lambda o, channel: 0)):
            WINDOWS[f'mixer {at:x}'] = count, action
            o.set_u32(table + at, o._add_stub('mixer', f'mixer {at:x}'))
        o.set_u32(MIXER, this)
        for at in FILES:
            o.set_u32(at, at)

    def drums(self, name):
        """The program has opened another set of drums."""
        self.names[DRUM_BANK], self.banks[DRUM_BANK] = name, Bank(self.folder / name)

    def request(self, at):
        words = struct.unpack('<17iI20I', self.o.read(at, 0x98))
        r = dict(zip(('sample', 'bank', 'group', 'flags', 'chance', 'mask'), words))
        across, _, ahead = struct.unpack('<3f', self.o.read(at + 0x38, 12))
        return r | dict(volume=words[12], side=signed(words[17]), away=words[18], loops=words[32], user=words[33],
                        turns=(across, ahead) if across or ahead else None,
                        chain=words[34], done=words[35], fade=words[9], overlap=words[8])

    def link(self, _o, channel, at):
        if not channel:
            channel = self.last = self.last + 1
            self.channels[channel] = dict(user=0, chain=0, done=0)
        r = self.request(at)
        marked = (('user', 0x1000), ('chain', 0x800), ('done', 0x10000))
        self.channels[channel].update({name: r[name] for name, bit in marked if r['mask'] & bit})
        return channel

    def play(self, _o, channel, at):
        r, now = self.request(at), self.o.milliseconds
        if r['mask'] & 0x20:
            raise Halt('the original changes the pitch after all')
        c = self.channels[channel]
        # The next part of a chain begins where the last one ends, not at the next picture
        c['start'] = c.pop('next', now)
        c['pace'], length, c['round'] = self.banks[r['bank']].samples[r['sample']]
        c['loops'] = r['mask'] & 0x40 and r['loops'] > 1
        c['end'] = c['start'] + length
        c['overlap'] = r['overlap'] / c['pace'] if r['mask'] & 0x2000 else 0
        name = self.names[r['bank']]
        self.note('play', c, r['sample'], r['volume'] if c['user'] else name)
        if name == FILES[DRONES]:  # the drums begin together with it, and nothing asks about its end
            c['end'], c['loops'] = c['start'], False
        return channel

    def change(self, _o, channel, at):
        r, c = self.request(at), self.channels.get(channel)
        if c and r['mask'] & 1 and r['turns']:
            self.note('turn', c, *map(int, r['turns']))
        if c and r['mask'] & 0x8000 and r['flags'] & 0x2000:
            c['fades'] = self.o.milliseconds + r['fade'] / c['pace']
            self.note('fade', c)
        return 0

    def control(self, _o, channel, action, flags):
        now, c = self.o.milliseconds, self.channels.get(channel)
        if action == 1 and c:
            if flags & 2:
                c['fades'] = now
                self.note('stop', c)
            elif c['loops']:  # this round is the last one
                c['loops'] = False
                while c['end'] < now:
                    c['end'] += c['round']
                self.note('finish', c)
        elif action == 2 and c:
            c.setdefault('paused', now)
        elif action == 3:
            for one in self.channels.values() if flags & 1 else [c] if c else []:
                if 'paused' in one:
                    waited = now - one.pop('paused')
                    one |= {name: one[name] + waited for name in ('start', 'end', 'fades') if name in one}
        return 0

    def note(self, what, c, *more):
        """Write down what happens to a voice, by its cue, or to the music."""
        cue = self.o.u16(c['user'] + offset('voice', 'cue')) if c['user'] else 'music'
        self.log.append([what, cue, *more])

    def step(self):
        """Tell the program which samples are over. Both sides may round their times differently."""
        now = self.o.milliseconds + .01
        for channel, c in list(self.channels.items()):
            if 'paused' in c or 'start' not in c:
                continue
            if c.get('fades', now + 1) > now:
                if c['loops'] or c['end'] - c['overlap'] > now:
                    continue
                if c['chain']:
                    c['next'] = c['end'] - c['overlap']
                    self.tell(c, 'chain', channel)
                    if 'next' not in c:
                        continue
                    c['chain'] = 0
                c['overlap'] = 0
                if c['end'] > now:
                    continue
            del self.channels[channel]
            self.tell(c, 'done', channel)

    def tell(self, c, whom, channel):
        """`chain` wants to know when a sample is about to end, `done` when all is over."""
        if this := c[whom]:
            self.o.cpu.reg_write(UC_X86_REG_ECX, this)
            method = self.o.u32(self.o.u32(this) + (0 if whom == 'chain' else 4))
            self.o.call(method, channel, c['user'])


class Listener(player.Browser):
    """The engine in WebAssembly with our sound. It tells its voices, not its memory."""

    look = False  # the original draws the land in this tick

    def tick(self, message):
        answer = self.ask(message | dict(look=self.look))
        try:
            return json.loads(answer)
        except ValueError:
            raise RuntimeError(answer.decode()) from None


class SoundPair(player.Pair):
    """Both games with sound. The original draws the land in every so many ticks, or never with 0."""

    def __init__(self, game, mission, land):
        self.browser_half = lambda o: Listener(o, sound=str(game))
        super().__init__(game, mission)
        o, self.land = self.o, land
        self.mixer = Mixer(o, game / 'sound')
        for at in DEVICE, EFFECTS_READY, MUSIC_READY:
            o.set_u8(at, 1)
        for at in range(address('sound_cues'), address('sound_cues') + size('sound_cue[229]'), size('sound_cue')):
            o.set_u8(at + offset('sound_cue', 'pitch_variation'), 0)
        if o.read(MARK_OBJECT, 4) != b'\x83\x4f\x10\x10':
            raise Halt('not the place where a sound marks its object')
        o.set_u8(MARK_OBJECT + 3, 0)
        self.random = self.kept = 1
        self.asked = []  # cue, object and flags of what the program wants to play in this tick
        self.backs, self.returned = [], o.allocate(16)  # where a function of the sound returns to
        o.write(self.returned, b'\x90' * 16)
        self.hook(self.returned, self.leaves)
        for name in 'play_sound', 'slide_voice', 'update_voices', 'step_ambient_sounds', 'start_level_music':
            self.hook(FUNCTION[name], self.enters)
        self.hook(VOICE_IS_NEW, self.name_voice)
        self.hook(SIDE_BEGINS, self.keep_random)
        self.hook(SAMPLE_CHOSEN, self.forget_random)
        self.hook(SIDE_CHOSEN, self.forget_random)
        self.hook(OPEN_BANK, self.opens_drums)
        self.hook(CLOSE_BANK, lambda: self.answer(0, 4))
        self.hook(COUNT_SAMPLES, lambda: self.answer(len(self.mixer.banks[DRUM_BANK].samples) - 1, 4))
        self.hook(DRAW, lambda: self.mark(True))
        o.cpu.ctl_flush_tb()
        self.frame, self.picture.frame = self.picture.frame, self.sounding_frame
        for name, end in NOT_SEEN.items():
            o.write(FUNCTION[name], end)
        self.started, self.left = collections.Counter(), False

    def hook(self, at, action):
        self.o.cpu.hook_add(UC_HOOK_CODE, lambda *_: action(), begin=at, end=at)

    def answer(self, result, pop=0):
        """Let the function that begins now return at once."""
        cpu = self.o.cpu
        stack = cpu.reg_read(UC_X86_REG_ESP)
        cpu.reg_write(UC_X86_REG_EAX, result)
        cpu.reg_write(UC_X86_REG_ESP, stack + 4 + pop)
        cpu.reg_write(UC_X86_REG_EIP, self.o.u32(stack))

    # Random numbers of the sound only
    def swap(self):
        at = address('cosmetic_random')
        self.random, other = self.o.u32(at), self.random
        self.o.set_u32(at, other)

    def enters(self):
        o, cpu = self.o, self.o.cpu
        stack = cpu.reg_read(UC_X86_REG_ESP)
        back = o.u32(stack)
        if cpu.reg_read(UC_X86_REG_EIP) == FUNCTION['play_sound']:
            thing, cue = o.u32(stack + 4), o.u16(stack + 8)
            number = o.u16(thing + offset('object', 'id')) if thing else 0
            if number and cue in ONLY_ONE and self.sounds(number):
                return self.answer(0)
            self.asked.append([cue, number, o.u16(stack + 12)])
            self.keep_random()
        if not self.backs:
            self.swap()
            if cpu.reg_read(UC_X86_REG_EIP) == FUNCTION['play_sound']:
                self.keep_random()
        self.backs.append(back)
        o.set_u32(stack, self.returned)

    def leaves(self):
        self.o.cpu.reg_write(UC_X86_REG_EIP, self.backs.pop())
        if not self.backs:
            self.swap()

    def keep_random(self): self.kept = self.o.u32(address('cosmetic_random'))
    def forget_random(self): self.o.set_u32(address('cosmetic_random'), self.kept)

    def name_voice(self):
        cpu = self.o.cpu
        voice, cue = cpu.reg_read(UC_X86_REG_ESI), cpu.reg_read(UC_X86_REG_EBP)
        self.o.set_u16(voice + offset('voice', 'cue'), cue)

    def opens_drums(self):
        self.mixer.drums(self.o.text(self.o.u32(DRUM_FILE)))
        self.answer(DRUM_BANK)

    # Voices
    def voices(self):
        """Records of the voices, the newest first."""
        at = self.o.u32(address('voices'))
        while at:
            record = self.o.read(at, size('voice'))
            yield at, record
            at = struct.unpack_from('<I', record)[0]

    def sounds(self, number):
        return any(value('voice', 'object', record) == number for _, record in self.voices())

    def mark(self, on):
        """Whether the drawing sees the marks of objects that sound."""
        o = self.o
        for number in {value('voice', 'object', record) for _, record in self.voices()} - {0}:
            at = o.u32(OBJECTS + 4 * number) + offset('object', 'flags4')
            o.set_u32(at, o.u32(at) & ~PLAYING | (PLAYING if on else 0))

    def tick(self, keys=(), calls=()):
        self.browser.look = self.land > 0 and self.ticks % self.land == 0
        return super().tick(keys, calls)

    def sounding_frame(self, milliseconds):
        self.swap()
        self.mixer.log.clear()
        self.asked = []
        self.mixer.step()
        self.swap()
        self.picture.turning = not self.browser.look
        self.frame(milliseconds)
        self.mark(False)

    def compare(self, _, ours):
        theirs, left = self.sound(), self.left
        self.left = left or self.o.u8(address('interface_state_3')) in LEAVING
        if left:  # theirs is a picture of the menus already
            theirs = {name: theirs[name] for name in ('voices', 'log', 'random')}
        self.started.update(cue for what, cue, *_ in theirs['log'] if what == 'play')
        for all_sounds in ours, theirs:
            all_sounds['log'].sort(key=lambda one: one[1] == 'music')
        found = [f'{name}: {theirs[name]} -> {ours[name]}' for name in theirs if theirs[name] != ours[name]]
        if left and not found:
            raise Left
        return found and [*found, f'asked: {self.asked} -> {ours["asked"]}']

    def sound(self):
        """What tests/original/sound.ts tells of ours, from the original."""
        o, voices = self.o, []
        for _, record in self.voices():
            get = lambda name: value('voice', name, record)
            flags, circle = get('flags'), struct.unpack_from('<I', record, 0x20)[0]
            placed = get('object') and not flags & 5
            voices.append(dict(
                cue=get('cue'), object=get('object'), sample=get('sample') if get('handle') and not flags & 8 else 0,
                waits=bool(flags & 8), over=bool(flags & 0x20), fades=bool(flags & 0x200), full=get('base_volume'),
                volume=get('volume'), side=get('pan') if placed else None,
                near=get('distance_volume') if placed else None,
                angle=o.u16(circle + 0xC) if circle else 0, started=get('started'),
                frame=o.u8(o.u32(OBJECTS + 4 * get('object')) + offset('object', 'frame')) if placed else 0))
        found = dict(voices=voices, log=self.mixer.log, random=self.random,
                     screen=[o.u8(address(name)) for name in ('draw_mode', 'world_view_step', 'interface_state')])
        if self.land:
            counts = struct.unpack('<6H', o.read(HEARD, 12))
            found['heard'] = [*counts[:4], counts[4] > 0, counts[5] > 0]
        return found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--mission', type=int, default=1)
    parser.add_argument('--ticks', type=int, default=2000)
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--more', type=player.habits, default={})
    parser.add_argument('--land', type=int, default=4)
    parser.add_argument('--picture', type=int, default=player.FRAME)
    parser.add_argument('--show', action='store_true')
    options = parser.parse_args()
    player.FRAME = options.picture
    pair = SoundPair(options.game, options.mission, options.land)
    try:
        found = player.play(pair, player.Hands(pair, options.seed), options.ticks, options.show, options.more)
    except Left:
        found = []
    except (Halt, RuntimeError) as error:
        found = [str(error)[:600]]
    result = f'tick {pair.ticks}, turn {pair.picture.turn}: different' if found else \
        f'the same for {pair.ticks} ticks, to turn {pair.picture.turn}' + ', where the player leaves' * pair.left
    print(f'mission {options.mission} seed {options.seed}: {result}, {pair.started.total()} samples '
          f'of {len(pair.started)} cues')
    print(*(f'  {line}' for line in found[:20]), sep='\n', end='\n' if found else '')
    if options.show:
        print(' ', ' '.join(f'{cue}:{count}' for cue, count in pair.started.most_common()))
    sys.exit(bool(found))


if __name__ == '__main__':
    main()
