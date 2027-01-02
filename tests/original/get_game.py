"""Downloads the original game and its demo, and unpacks their files. Nothing of them runs.

python tests/original/get_game.py [FOLDER]     default: .tools/game
"""
import hashlib
import io
import re
import sys
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

from refinery.lib.inno.archive import InnoArchive

URL = 'https://the-beginning.b-cdn.net/wp-content/downloads/other/PopulousTB-Setup.zip'
SHA256 = '6aa6c366809ea1d9575ec1d31a24527a95c7332f0a1d2ab692f7a602e7e10702'
INSTALLER = 'setup_populous_the_beginning.exe'
BASE_GAME = ('', 'Component0')
# Of the expansion only its levels and texts. Other files of it have the names of the base game
EXPANSION, OWN = 'Component1', ('levluw/', 'language/lang00uw.dat')
DEMO_URL = 'https://the-beginning.b-cdn.net/wp-content/downloads/other/PopulousTB-Demo.zip'
DEMO_SHA256 = '56f9ca6155dc57b6dbdfa15158328c6f3fab49f93a4e4a0387a1a29c7d0d99bd'
# The three missions of the demo, and the files of their computer tribes
DEMO = re.compile(r'levels/(levl20(28|29|30)\.(dat|hdr|ver)|cp(atr|scr)0(42|44|69)\.dat)$')


def files(archive):
    """Yield (path, content) of each file of the base game, and of the levels and texts of the expansion."""
    for entry in archive.files:
        if not entry.path.startswith('data/{app}/'):
            continue
        name = entry.path.removeprefix('data/{app}/').lstrip('/').lower()
        part = entry.setup.Condition.Components
        if part in BASE_GAME or part == EXPANSION and name.startswith(OWN):
            path = PurePosixPath(name)
            if '..' in path.parts or '\\' in str(path):
                raise SystemExit(f'Unsafe path in the installer: {path}')
            yield path, archive.read_file_and_check(entry)


def demo_files(package):
    """Yield (path, content) of each file of the missions of the demo."""
    for name in package.namelist():
        if found := DEMO.search(name.lower()):
            yield PurePosixPath('demo') / found[1], package.read(name)


def download(url, sha256):
    with urllib.request.urlopen(url) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != sha256:
        raise SystemExit(f'{url} is not the expected file')
    return zipfile.ZipFile(io.BytesIO(data))


def main():
    target = Path(sys.argv[1] if len(sys.argv) > 1 else '.tools/game')
    if target.exists():
        raise SystemExit(f'{target} exists already')
    print('Downloading 340 MB ...', flush=True)
    demo = download(DEMO_URL, DEMO_SHA256)
    with download(URL, SHA256) as package:
        name = next(n for n in package.namelist() if n.lower().endswith(INSTALLER))
        archive = InnoArchive(bytearray(package.read(name)))
    partial = target.with_name(target.name + '.partial')  # renamed when complete
    for path, content in (*demo_files(demo), *files(archive)):
        (partial / path).parent.mkdir(parents=True, exist_ok=True)
        (partial / path).write_bytes(content)
    partial.rename(target)
    print(f'The game is in {target}')


if __name__ == '__main__':
    main()
