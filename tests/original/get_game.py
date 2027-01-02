"""Downloads the original game and unpacks its files. The installer never runs.

python tests/original/get_game.py [FOLDER]     default: .tools/game
"""
import hashlib
import io
import sys
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

from refinery.lib.inno.archive import InnoArchive

URL = 'https://the-beginning.b-cdn.net/wp-content/downloads/other/PopulousTB-Setup.zip'
SHA256 = '6aa6c366809ea1d9575ec1d31a24527a95c7332f0a1d2ab692f7a602e7e10702'
INSTALLER = 'setup_populous_the_beginning.exe'
BASE_GAME = ('', 'Component0')
EXPANSION, LEVELS = 'Component1', 'levluw/'  # only its levels. Other files of it have the names of the base game


def files(archive):
    """Yield (path, content) of each file of the base game, and of the levels of the expansion."""
    for entry in archive.files:
        if not entry.path.startswith('data/{app}/'):
            continue
        name = entry.path.removeprefix('data/{app}/').lstrip('/').lower()
        part = entry.setup.Condition.Components
        if part in BASE_GAME or part == EXPANSION and name.startswith(LEVELS):
            path = PurePosixPath(name)
            if '..' in path.parts or '\\' in str(path):
                raise SystemExit(f'Unsafe path in the installer: {path}')
            yield path, archive.read_file_and_check(entry)


def main():
    target = Path(sys.argv[1] if len(sys.argv) > 1 else '.tools/game')
    if target.exists():
        raise SystemExit(f'{target} exists already')
    print('Downloading 320 MB ...', flush=True)
    with urllib.request.urlopen(URL) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise SystemExit('The download is not the expected file')
    with zipfile.ZipFile(io.BytesIO(data)) as package:
        name = next(n for n in package.namelist() if n.lower().endswith(INSTALLER))
        archive = InnoArchive(bytearray(package.read(name)))
    partial = target.with_name(target.name + '.partial')  # renamed when complete
    for path, content in files(archive):
        (partial / path).parent.mkdir(parents=True, exist_ok=True)
        (partial / path).write_bytes(content)
    partial.rename(target)
    print(f'The game is in {target}')


if __name__ == '__main__':
    main()
