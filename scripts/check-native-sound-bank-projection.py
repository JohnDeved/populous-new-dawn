#!/usr/bin/env python3
"""Compare supplied original SDT banks against shipped Populous PCM WAVs."""
import argparse
import hashlib
import json
import struct
import wave
from pathlib import Path


def check(bank, path, wav_root, manifest):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != manifest['banks'][bank]:
        raise ValueError(f'{bank}: unexpected bank SHA-256')
    count, = struct.unpack_from('<I', data)
    if count != len(manifest['samples'][bank]):
        raise ValueError(f'{bank}: sample count mismatch')
    for sample in range(1, count + 1):
        # 005753d0: index zero is the count; sample IDs select relative offsets.
        offset, = struct.unpack_from('<I', data, sample * 4)
        header, length = struct.unpack_from('<II', data, offset)
        if header != 40 or offset < (count + 1) * 4 or offset + header + length > len(data):
            raise ValueError(f'{bank}:{sample}: invalid selected header')
        pcm = data[offset + header:offset + header + length]
        # 00577680: preserve rate and bit depth; only bit zero means stereo.
        rate, bits, flags = struct.unpack_from('<HBB', data, offset + 24)
        with wave.open(str(wav_root / f'{bank}-{sample}.wav'), 'rb') as wav:
            observed = (wav.getframerate(), wav.getsampwidth() * 8, wav.getnchannels(),
                        wav.readframes(wav.getnframes()))
        if observed != (rate, bits, 1 + (flags & 1), pcm):
            raise ValueError(f'{bank}:{sample}: shipped WAV differs from selected native PCM')
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sound_bank', type=Path)
    parser.add_argument('fight_bank', type=Path)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    manifest = json.loads((args.root / 'app/original-sound.json').read_text(encoding='utf-8'))
    wav_root = args.root / 'public/original/audio'
    for bank, path in [('sound', args.sound_bank), ('fight', args.fight_bank)]:
        print(f'{bank}: {check(bank, path, wav_root, manifest)} bank-indexed PCM WAVs matched')


if __name__ == '__main__':
    main()
