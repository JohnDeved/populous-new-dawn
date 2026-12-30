"""Lets the original's film player run by a clock, and prints when it shows pictures and plays sounds.

python tests/original/films-clock.py GAME_FOLDER [--film outro] [--pictures 200] [--timer 15.6] [--decoding 12]

Its main loop (0057a9a0), its thread for the sound (0057dc80) and the reader of the file run as they are.
The clock, DirectSound with its buffer, and the drawing are ours. A picture belongs to the sound with the
same number: tests/page/films-page.ts measures our page in the same way.
"""
import argparse
import struct
from pathlib import Path

from host import STACK, STOP, WINDOWS, Original
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EDX, UC_X86_REG_EIP, UC_X86_REG_ESP

PLAY, SOUND_THREAD = 0x57AE00, 0x57DC80
PICTURE, BEGIN_THREAD, CREATE_BUFFER = 0x57C1E0, 0x57DFA0, 0x57E030
# Window, screen, palette and the end
NOT_NEEDED = (0x57B900, 0x57AE40, 0x57B3C0, 0x57A800)
SETTINGS, FLAGS = 0x98D350, 0x0BA4264C  # as play_video gives them
SOUND_FORMAT = 7
BUFFER = 0x8000  # bytes of sound, played in a circle
BYTES = 88.2  # in a millisecond
MILLISECONDS = 40  # of a picture


class Player:
    def __init__(self, game, film, timer, decoding):
        self.film = (game / f'fmv/{film}.tgq').read_bytes()
        self.timer, self.decoding = timer, decoding
        self.at = 0
        self.now = 0.0
        self.sleeps = None
        self.begun = 0.0
        self.pictures, self.sounds = [], []
        self.o = o = Original(game)
        self.threads = {}  # what is asleep: wakes at, state of the processor
        self.sound_thread = None

        WINDOWS.update({
            'mmioOpenA': (3, 1), 'mmioSetBuffer': (4, 0), 'mmioClose': (2, 0), 'mmioDescend': (4, 0),
            'mmioRead': (3, self.read), 'mmioSeek': (3, self.seek),
            'GetTickCount': (0, lambda o: int(self.now)), 'Sleep': (1, lambda o, time: self.sleep(time and max(time, timer))),
        })
        self.buffer = o.allocate(BUFFER)
        sound = self.object({
            8: (1, 0), 0x10: (3, self.position), 0x24: (2, lambda o, this, status: o.set_u32(status, 1)),
            0x2C: (8, self.lock), 0x30: (4, self.play), 0x3C: (2, 0), 0x44: (2, 0), 0x4C: (5, 0), 0x50: (1, 0),
            0xC: (2, lambda o, this, about: o.set_u32(about + 8, BUFFER)),
        })
        system = self.object({0xC: (4, lambda o, this, about, found, outer: o.set_u32(found, sound))})
        o.set_u32(SETTINGS + 4, FLAGS)
        o.set_u32(SETTINGS + 8, SOUND_FORMAT)
        o.set_u32(SETTINGS + 0x54, system)
        o.set_u32(SETTINGS + 0xB0, self.stub(0, lambda o: 0))  # asked for a key
        for address in NOT_NEEDED:
            self.instead(address, lambda: None)
        self.instead(CREATE_BUFFER, lambda: o.set_u32(self.this() + 0x3CC, BUFFER))
        self.instead(PICTURE, self.picture)
        self.instead(BEGIN_THREAD, self.begin_thread)

    # What the program calls --------------------------------------------------
    def stub(self, count, action):
        name = f'film {len(self.o.stubs)}'
        WINDOWS[name] = (count, action)
        return self.o._add_stub('film', name)

    def object(self, methods):
        table, this = self.o.allocate(0x60), self.o.allocate(4)
        for at, (count, action) in methods.items():
            self.o.set_u32(table + at, self.stub(count, action))
        self.o.set_u32(this, table)
        return this

    def this(self): return self.o.cpu.reg_read(UC_X86_REG_ECX)

    def instead(self, address, action):
        def hook(cpu, _address, _size, _data):
            stack = cpu.reg_read(UC_X86_REG_ESP)
            action()
            cpu.reg_write(UC_X86_REG_EAX, 0)
            cpu.reg_write(UC_X86_REG_EIP, self.o.u32(stack))
            cpu.reg_write(UC_X86_REG_ESP, stack + 4)
        self.o.cpu.hook_add(UC_HOOK_CODE, hook, begin=address, end=address)

    def read(self, o, file, target, size):
        found = self.film[self.at:self.at + size]
        self.at += len(found)
        if found:
            o.write(target, found)
        return len(found)

    def seek(self, o, file, distance, begin):
        distance -= (distance & 0x80000000) << 1
        self.at = distance if begin == 0 else self.at + distance
        return self.at

    def sleep(self, time):
        if time:
            self.sleeps = time
            self.o.cpu.emu_stop()

    def picture(self):
        self.pictures.append((self.now, self.o.u32(SETTINGS + 0x94)))
        self.sleep(self.decoding)

    def begin_thread(self):
        self.sound_thread = self.this()
        self.o.set_u32(self.sound_thread + 0x3B8, 1)

    def played(self): return int((self.now - self.begun) * BYTES) // 4 * 4

    def play(self, o, *_): self.begun = self.now

    def position(self, o, this, plays, writes):
        for p in (plays, writes):
            if p:
                o.set_u32(p, self.played() % BUFFER)

    def lock(self, o, this, offset, size, first, first_size, second, second_size, flags):
        played = self.played()
        at = played - played % BUFFER + offset
        if at < played:
            at += BUFFER
        self.sounds.append((self.begun + at / BYTES, size / BYTES))
        fits = min(size, BUFFER - offset)
        for p, value in ((first, self.buffer + offset), (first_size, fits), (second, self.buffer), (second_size, size - fits)):
            o.set_u32(p, value)

    # Its two threads in turns ------------------------------------------------
    def begin(self, name, stack, address, *given):
        """A thread that calls a function with these numbers."""
        cpu = self.o.cpu
        before = cpu.context_save()
        self.o.write(stack, struct.pack(f'<{1 + len(given)}I', STOP, *given))
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.reg_write(UC_X86_REG_EIP, address)
        self.threads[name] = self.now, cpu.context_save()
        cpu.context_restore(before)

    def run(self, count):
        cpu = self.o.cpu
        name = self.o.allocate(16)
        self.o.write(name, b'film.tgq\0')
        cpu.reg_write(UC_X86_REG_ECX, name)
        cpu.reg_write(UC_X86_REG_EDX, 1)
        self.begin('film', STACK + 0x100000, PLAY, name, 1, SETTINGS)
        while len(self.pictures) < count and 'film' in self.threads:
            who = min(self.threads, key=lambda name: self.threads[name][0])
            wakes, state = self.threads.pop(who)
            self.now = max(self.now, wakes)
            self.sleeps = None
            cpu.context_restore(state)
            cpu.emu_start(cpu.reg_read(UC_X86_REG_EIP), STOP)
            if self.o.error:
                raise self.o.error
            if self.sleeps is not None:
                self.threads[who] = self.now + self.sleeps, cpu.context_save()
            if self.sound_thread:
                self.begin('sound', STACK + 0x80000, SOUND_THREAD, self.sound_thread)
                self.sound_thread = None


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('game', type=Path)
    parser.add_argument('--film', nargs='+', default=['blogo', 'p3intro1', 'outro', 'pop3mask'])
    parser.add_argument('--pictures', type=int, default=180)
    parser.add_argument('--timer', type=float, default=0, help='shortest sleep of Windows, in ms')
    parser.add_argument('--decoding', type=float, default=0, help='ms that a picture takes')
    given = parser.parse_args()
    for film in given.film:
        player = Player(given.game, film, given.timer, given.decoding)
        player.run(given.pictures)
        begin = player.sounds[0][0]
        ends = [at + length for at, length in player.sounds]
        breaks = sum(abs(at - end) > 1 for end, (at, _) in zip(ends, player.sounds[1:]))
        apart = [time - begin - MILLISECONDS * number for time, number in player.pictures]
        later = apart[10:]
        print(f'{film}: sound begins {begin - player.pictures[0][0]:.0f} ms after the first picture, {breaks} breaks. '
              f'Picture against the begin of its sound: first {[round(one) for one in apart[:5]]}, from the 11th on '
              f'{min(later):.0f} to {max(later):.0f} ms, mean {sum(later) / len(later):.0f}')


if __name__ == '__main__':
    main()
