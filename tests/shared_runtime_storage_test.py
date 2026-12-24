import errno
import importlib.util
import io
import json
import os
import signal
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest import mock

HELPER = Path(__file__).resolve().parents[1] / 'scripts/orchestration/shared_runtime.py'
sys.path.insert(0, str(HELPER.parent))
spec = importlib.util.spec_from_file_location('shared_runtime', HELPER)
storage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(storage)


class PhysicalPathTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()

    def test_one_no_follow_lookup_per_component(self):
        path = self.root / 'parent' / 'child'
        path.mkdir(parents=True)
        calls = []
        original_stat = os.stat

        def observe(name, *, follow_symlinks=True):
            calls.append((Path(name), follow_symlinks))
            return original_stat(name, follow_symlinks=follow_symlinks)

        # pathlib may use stat(follow_symlinks=False) or lstat directly.
        with mock.patch.object(os, 'stat', observe), \
                mock.patch.object(os, 'lstat', lambda name: observe(name, follow_symlinks=False)):
            self.assertEqual(storage.physical(path), path)
        self.assertEqual(calls, [(p, False) for p in [*reversed(path.parents), path]])

    def test_missing_components_are_optional_only_when_requested(self):
        missing = self.root / 'missing'
        nested = missing / 'child'
        with self.assertRaises(ValueError) as error:
            storage.physical(nested)
        self.assertEqual(str(error.exception), f'Missing physical path: {missing}')
        self.assertEqual(storage.physical(nested, absent=True), nested)
        self.assertFalse(missing.exists())

    def test_absence_does_not_allow_a_file_or_a_link_to_a_directory(self):
        file = self.root / 'file'
        file.touch()
        link = self.root / 'link'
        link.symlink_to(self.root, target_is_directory=True)
        for component, reason in [(file, 'Not a physical directory'), (link, 'Symlink path component')]:
            for path in (component, component / 'child'):
                with self.subTest(path=path):
                    with self.assertRaises(ValueError) as error:
                        storage.physical(path, absent=True)
                    self.assertEqual(str(error.exception), f'{reason}: {component}')

    def test_next_walk_rejects_replacement_by_a_dangling_link(self):
        parent = self.root / 'parent'
        parent.mkdir()
        child = parent / 'missing'
        self.assertEqual(storage.physical(child, absent=True), child)
        parent.rmdir()
        parent.symlink_to(self.root / 'gone', target_is_directory=True)
        for absent in (True, False):
            with self.assertRaises(ValueError) as error:
                storage.physical(child, absent=absent)
            self.assertEqual(str(error.exception), f'Symlink path component: {parent}')

    def test_allowed_absence_does_not_mask_other_errors(self):
        for error in (PermissionError(errno.EACCES, 'denied'), OSError(errno.EIO, 'read error')):
            with self.subTest(error=error), mock.patch.object(Path, 'lstat', side_effect=error):
                with self.assertRaises(OSError) as caught:
                    storage.physical(self.root, absent=True)
                self.assertIs(caught.exception, error)


class SharedRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='pnd-shared-runtime-test-')
        self.root = Path(self.tmp.name)
        self.source = self.root / 'source'
        self.source.mkdir()
        (self.source / 'public/original/sub').mkdir(parents=True)
        (self.source / 'public/original/sub/game.bin').write_bytes(b'verified original game asset\x00\xff')
        (self.source / 'app').mkdir()
        (self.source / 'app/main.js').write_text('export const game = 1;\n')
        (self.source / 'package.json').write_text('{"name":"fixture","private":true}\n')
        (self.source / '.gitignore').write_text('work/\nnode_modules/\n')
        self.git('init', '--quiet')
        self.git('add', '.')
        self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        self.pool = self.root / 'pool'
        self.runtime = self.root / 'runtime'

    def tearDown(self):
        self.tmp.cleanup()

    def git(self, *args):
        return subprocess.check_output(['git', '-C', str(self.source), *args], stderr=subprocess.PIPE).decode()

    def commit(self):
        self.git('-c', 'user.name=Storage fixture', '-c', 'user.email=fixture@localhost', 'commit', '--quiet', '-m', 'Fixture')

    def prepare(self, runtime=None):
        return storage.prepare(self.source, self.revision, self.pool, runtime or self.runtime, 1024 * 1024)

    def verify(self):
        return storage.verify(self.source, self.revision, self.pool, self.runtime)

    def asset_blob(self):
        return self.pool / 'blobs' / storage.digest(b'verified original game asset\x00\xff')

    def allocation_plan(self):
        state = storage.source_state(self.source, self.revision)
        records = []
        reader = storage.Blobs(self.source)
        try:
            for entry in state['entries']:
                records.append({**entry, 'sha256': storage.digest(reader.read(entry))})
        finally:
            reader.close()
        assets = [e for e in records if e['path'].startswith(storage.ASSETS + '/')]
        reused = storage.asset_reuse(self.pool, assets)
        missing = any(e['sha256'] not in reused for e in assets)
        snapshots = storage.check_allocation_filesystems(self.pool, self.runtime, state['assetTree'], missing)
        return storage.allocation_budget(state, self.pool, self.runtime, 'build', records,
                                         reused, 1024 * 1024, snapshots)

    def legacy_view(self):
        """Construct the retired v1 layout only inside an isolated test fixture."""
        self.prepare()
        manifest_path = self.runtime / storage.MANIFEST
        manifest = json.loads(manifest_path.read_bytes())
        tree = self.pool / 'trees' / manifest['assetTree']
        tree.mkdir(parents=True)
        for entry in manifest['entries']:
            if entry['path'].startswith(storage.ASSETS + '/'):
                target = tree / entry['path'][len(storage.ASSETS) + 1:]
                target.parent.mkdir(parents=True, exist_ok=True)
                target.symlink_to(os.path.relpath(self.pool / 'blobs' / entry['sha256'], target.parent))
        link = self.runtime / storage.ASSETS
        link.unlink()
        link.symlink_to(os.path.relpath(tree, link.parent), target_is_directory=True)
        manifest['version'] = 1
        del manifest['assetLayout']
        manifest_path.write_bytes(storage.encoded(manifest))
        # Remove only this TemporaryDirectory fixture's staging v2 links. The
        # migration test must construct v2 beside a genuinely v1-only pool.
        shutil.rmtree(self.pool / storage.ASSET_TREES)
        return tree

    def test_two_views_share_assets_but_not_mutable_caches_or_git_state(self):
        before = self.git('status', '--porcelain')
        a = self.prepare()
        other = self.root / 'runtime-2'
        b = self.prepare(other)
        self.assertEqual(a['sharedAssetBytes'], 30)
        self.assertEqual(a['assetTree'], b['assetTree'])
        asset = self.runtime / 'public/original/sub/game.bin'
        self.assertEqual(asset.resolve(), (other / 'public/original/sub/game.bin').resolve())
        self.assertEqual(asset.resolve().name, 'game.bin')
        self.assertFalse(asset.is_symlink())
        self.assertTrue(asset.samefile(self.asset_blob()))
        self.assertTrue((self.runtime / storage.ASSETS).is_symlink())
        self.assertEqual(a['assetLayout'], storage.ASSET_LAYOUT)
        self.assertEqual(len(list((self.pool / 'blobs').iterdir())), 1)
        for runtime in [self.runtime, other]:
            (runtime / 'work/build-cache/node_modules/.vite').mkdir(parents=True)
            (runtime / 'node_modules/.vite-temp').mkdir(parents=True)
        (self.runtime / 'node_modules/.vite-temp/one').write_text('private')
        self.assertFalse((other / 'node_modules/.vite-temp/one').exists())
        self.assertEqual(self.verify()['status'], 'verified')
        self.assertFalse((self.runtime / '.git').exists())
        self.assertEqual(self.git('status', '--porcelain'), before)

    def test_wrong_revision_refused_before_materialization(self):
        with self.assertRaises(ValueError):
            storage.prepare(self.source, '0' * 40, self.pool, self.runtime, 1024)
        self.assertFalse(self.runtime.exists())

    def test_source_modification_refused(self):
        self.prepare()
        (self.source / 'app/main.js').write_text('changed')
        with self.assertRaisesRegex(ValueError, 'clean'):
            self.verify()

    def test_source_new_commit_refused(self):
        self.prepare()
        (self.source / 'app/main.js').write_text('changed')
        self.git('add', '.'); self.commit()
        with self.assertRaisesRegex(ValueError, 'HEAD'):
            self.verify()

    def test_pool_mutation_refused(self):
        self.prepare()
        self.asset_blob().write_bytes(b'evil' * 8)
        with self.assertRaises(ValueError):
            self.verify()

    def test_manifest_cannot_authenticate_changed_asset(self):
        self.prepare()
        blob = self.asset_blob()
        blob.write_bytes(b'evil' * 8)
        manifest = self.runtime / storage.MANIFEST
        value = json.loads(manifest.read_text())
        entry = next(e for e in value['entries'] if e['path'].startswith('public/original/'))
        entry['oid'] = storage.blob_oid(blob.read_bytes())
        entry['sha256'] = storage.digest(blob.read_bytes())
        entry['bytes'] = blob.stat().st_size
        manifest.write_text(json.dumps(value))
        with self.assertRaisesRegex(ValueError, 'Git objects'):
            self.verify()

    def test_runtime_source_mutation_refused(self):
        self.prepare()
        (self.runtime / 'app/main.js').write_text('changed')
        with self.assertRaises(ValueError):
            self.verify()

    def test_runtime_link_swap_refused_even_for_same_bytes(self):
        self.prepare()
        link = self.runtime / storage.ASSETS
        link.unlink()
        link.symlink_to(self.source / storage.ASSETS, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'asset link'):
            self.verify()

    def test_asset_link_escape_refused(self):
        result = self.prepare()
        link = self.pool / storage.ASSET_TREES / result['assetTree'] / 'sub/game.bin'
        link.unlink()
        link.symlink_to(self.source / 'public/original/sub/game.bin')
        with self.assertRaisesRegex(ValueError, 'regular hardlink'):
            self.verify()

    def test_asset_copied_bytes_are_not_shared_cas_identity(self):
        self.prepare()
        target = self.runtime / 'public/original/sub/game.bin'
        target.unlink()
        target.write_bytes(self.asset_blob().read_bytes())
        with self.assertRaisesRegex(ValueError, 'declared CAS hardlink'):
            self.verify()

    def test_asset_symlink_to_correct_cas_is_not_loader_safe(self):
        self.prepare()
        target = (self.runtime / 'public/original/sub/game.bin').resolve()
        target.unlink()
        target.symlink_to(os.path.relpath(self.asset_blob(), target.parent))
        with self.assertRaisesRegex(ValueError, 'regular hardlink'):
            self.verify()

    def test_asset_cas_execute_mode_change_refused_without_repair(self):
        self.prepare()
        self.asset_blob().chmod(0o755)
        with self.assertRaisesRegex(ValueError, 'mode changed'):
            self.verify()
        self.assertEqual(self.asset_blob().stat().st_mode & 0o777, 0o755)

    def test_executable_asset_refused_before_materialization(self):
        (self.source / 'public/original/sub/game.bin').chmod(0o755)
        self.git('add', '.'); self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        with self.assertRaisesRegex(ValueError, 'non-executable data'):
            self.prepare()
        self.assertFalse(self.runtime.exists())
        self.assertFalse(self.pool.exists())

    def test_v1_is_verification_only_and_is_not_rewritten_by_v2(self):
        tree = self.legacy_view()
        manifest = (self.runtime / storage.MANIFEST).read_bytes()
        target = tree / 'sub/game.bin'
        legacy_target = os.readlink(target)
        legacy_inode = target.lstat().st_ino
        cas = self.asset_blob()
        info = cas.stat()
        cas_identity = (info.st_dev, info.st_ino, info.st_mode, cas.read_bytes())
        self.assertFalse((self.pool / storage.ASSET_TREES).exists())
        self.assertEqual(self.verify()['status'], 'verified')
        other = self.root / 'v2-runtime'
        result = self.prepare(other)
        self.assertEqual(result['assetLayout'], storage.ASSET_LAYOUT)
        self.assertEqual((self.runtime / storage.MANIFEST).read_bytes(), manifest)
        self.assertEqual(target.lstat().st_ino, legacy_inode)
        self.assertEqual(os.readlink(target), legacy_target)
        info = cas.stat()
        self.assertEqual((info.st_dev, info.st_ino, info.st_mode, cas.read_bytes()), cas_identity)
        self.assertEqual(self.verify()['status'], 'verified')
        target.unlink(); target.symlink_to(self.source / 'public/original/sub/game.bin')
        with self.assertRaisesRegex(ValueError, 'target changed'):
            self.verify()

    def test_unknown_asset_layout_refused(self):
        self.prepare()
        path = self.runtime / storage.MANIFEST
        manifest = json.loads(path.read_bytes())
        manifest['assetLayout'] = 'extensionless-aliases'
        path.write_bytes(storage.encoded(manifest))
        with self.assertRaisesRegex(ValueError, 'Unknown asset layout'):
            self.verify()

    def test_real_vite_resolves_json_modules_css_and_declared_binary_types(self):
        assets = self.source / 'public/original/sub'
        (assets / 'nested').mkdir()
        selector = self.source / 'public/original/world-selector/text'
        selector.mkdir(parents=True)
        (selector / 'runtime.json').write_bytes(b'{"version":1,"name":"runtime"}\n')
        (selector / 'provenance.json').write_bytes(b'{"version":2,"name":"provenance"}\n')
        files = {
            'same-bytes.txt': b'{"version":1,"name":"runtime"}\n',
            'nested/label.json': b'{"label":"relative-json"}\n',
            'module.mjs': b'import value from "./nested/label.json"; export default value.label;\n',
            'style.css': b'@import "./nested/theme.css"; .image { background: url("./pixel.png"); }\n',
            'nested/theme.css': b'.nested { color: rgb(11, 22, 33); }\n',
            # The bundler must emit these bytes with their declared types, not decode them.
            'pixel.png': b'\x89PNG\r\n\x1a\nfixture-png',
            'sound.wav': b'RIFFfixture-wav',
            'sound.m4a': b'fixture-m4a',
            'movie.webm': b'\x1a\x45\xdf\xa3fixture-webm',
        }
        for name, data in files.items():
            (assets / name).write_bytes(data)
        (self.source / 'app/main.js').write_text('''
import runtime from '../public/original/world-selector/text/runtime.json';
import provenance from '../public/original/world-selector/text/provenance.json';
import label from '../public/original/sub/module.mjs';
import raw from '../public/original/sub/same-bytes.txt?raw';
import '../public/original/sub/style.css';
import png from '../public/original/sub/pixel.png';
import wav from '../public/original/sub/sound.wav';
import m4a from '../public/original/sub/sound.m4a';
import webm from '../public/original/sub/movie.webm';
import bin from '../public/original/sub/game.bin?url';
globalThis.sharedAssetResult = { runtime, provenance, label, raw, png, wav, m4a, webm, bin };
''')
        (self.source / 'app/legacy.js').write_text('''
import runtime from '../public/original/world-selector/text/runtime.json';
import provenance from '../public/original/world-selector/text/provenance.json';
globalThis.sharedAssetResult = { runtime, provenance };
''')
        self.git('add', '.'); self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        self.legacy_view()
        candidate = self.root / 'v2-runtime'
        self.prepare(candidate)
        root = candidate / 'public/original/sub'
        json_asset = candidate / 'public/original/world-selector/text/runtime.json'
        self.assertTrue(json_asset.samefile(root / 'same-bytes.txt'))
        self.assertNotEqual(json_asset.resolve(), (root / 'same-bytes.txt').resolve())
        before = storage.verify(self.source, self.revision, self.pool, candidate)
        fixture = Path(__file__).with_name('shared-runtime-bundler-fixture.mjs')
        vite = os.environ.get('PND_SHARED_RUNTIME_VITE_ENTRY',
                              str(HELPER.parents[2] / 'node_modules/vite/dist/node/index.js'))
        result = subprocess.run(['node', str(fixture), str(candidate), str(self.runtime), vite],
                                capture_output=True, text=True, timeout=60)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(json.loads(result.stdout)['status'], 'passed')
        print(result.stdout.strip(), flush=True)
        self.assertEqual(before, storage.verify(self.source, self.revision, self.pool, candidate))
        self.assertEqual(self.verify()['status'], 'verified')

    def test_asset_validation_does_not_read_a_whole_asset_into_memory(self):
        target = self.source / 'public/original/sub/game.bin'
        data = bytes(range(256)) * 300
        target.write_bytes(data)
        self.git('add', '.')
        self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        asset_sha = storage.digest(data)
        self.prepare()
        old_read = Path.read_bytes

        def forbid_whole_asset(path):
            if path.name in (target.name, asset_sha):
                self.fail('validation buffered an entire asset')
            return old_read(path)

        with mock.patch.object(Path, 'read_bytes', forbid_whole_asset):
            result = self.verify()
        self.assertEqual(result['status'], 'verified')
        self.assertTrue((self.runtime / 'public/original/sub/game.bin')
                        .samefile(self.pool / 'blobs' / asset_sha))

    def test_asset_hash_refuses_file_growing_after_descriptor_check(self):
        self.prepare()
        blob = self.asset_blob()
        info = blob.stat()
        fstat = os.fstat
        changed = False

        def grow_after_observing(fd):
            nonlocal changed
            current = fstat(fd)
            if (not changed and current.st_dev == info.st_dev
                    and current.st_ino == info.st_ino):
                changed = True
                with blob.open('ab') as out:
                    out.write(b'x')
            return current

        with mock.patch.object(os, 'fstat', grow_after_observing):
            with self.assertRaisesRegex(ValueError, 'File size changed'):
                self.verify()
        self.assertTrue(changed)

    def test_asset_hash_tolerates_new_hardlink_to_same_immutable_blob(self):
        self.prepare()
        blob = self.asset_blob()
        info = blob.stat()
        new_link = self.root / 'parallel-view-hardlink'
        fstat = os.fstat

        def link_after_observing(fd):
            current = fstat(fd)
            if (not new_link.exists() and current.st_dev == info.st_dev
                    and current.st_ino == info.st_ino):
                os.link(blob, new_link)
            return current

        with mock.patch.object(os, 'fstat', link_after_observing):
            self.assertEqual(self.verify()['status'], 'verified')
        self.assertTrue(new_link.samefile(blob))

    def test_asset_hash_refuses_same_inode_content_change_after_streaming(self):
        self.prepare()
        blob = self.asset_blob()
        info = blob.stat()
        fstat = os.fstat
        seen = 0

        def mutate_before_final_observation(fd):
            nonlocal seen
            current = fstat(fd)
            if current.st_dev == info.st_dev and current.st_ino == info.st_ino:
                seen += 1
                if seen == 2:
                    with blob.open('r+b') as out:
                        out.write(b'x')
                    os.utime(blob, ns=(info.st_atime_ns, info.st_mtime_ns + 2_000_000_000))
                    self.assertEqual(blob.stat().st_ino, info.st_ino)
                    return fstat(fd)
            return current

        with mock.patch.object(os, 'fstat', mutate_before_final_observation):
            with self.assertRaisesRegex(ValueError, 'File changed while reading'):
                self.verify()
        self.assertEqual(seen, 2)

    def test_asset_hash_requires_nofollow_and_nonblocking_open_support(self):
        self.prepare()
        for flag in ('O_NOFOLLOW', 'O_NONBLOCK'):
            with self.subTest(flag=flag), mock.patch.object(os, flag, 0):
                with self.assertRaisesRegex(ValueError, 'requires O_NOFOLLOW and O_NONBLOCK'):
                    self.verify()

    def test_planning_digest_requires_canonical_framing_and_verified_status(self):
        data = b'known object'
        oid = storage.blob_oid(data)
        expected = {'oid': oid, 'bytes': len(data)}
        header = f'{oid} blob {len(data)}\n'.encode()

        def run(response, *, status=0, entry=expected):
            request = io.BytesIO()
            reader = storage.Blobs.__new__(storage.Blobs)
            reader.proc = SimpleNamespace(
                stdin=request, stdout=io.BytesIO(response), stderr=io.BytesIO(),
                wait=mock.Mock(return_value=status), terminate=mock.Mock(), kill=mock.Mock())
            try:
                digest = reader.planning_digest(entry)
                self.assertEqual(request.getvalue(), (entry['oid'] + '\n').encode())
                return digest
            finally:
                reader.close()
                self.assertTrue(all(getattr(reader.proc, name).closed
                                    for name in ('stdin', 'stdout', 'stderr')))

        self.assertEqual(run(header + data + b'\n'), storage.digest(data))
        empty = {'oid': storage.blob_oid(b''), 'bytes': 0}
        self.assertEqual(run(f"{empty['oid']} blob 0\n\n".encode(), entry=empty), storage.digest(b''))
        for bad_header in (
            b'0' * 40 + header[40:],
            header.replace(b' blob ', b' tree '),
            header.replace(b' blob ', b'  blob '),
            header.replace(b' blob ', b' blob +'),
            header.replace(b' blob ', b' blob 0'),
            header.replace(b' blob ', b' blob 1'),
            b'x' * 256 + b'\n',
        ):
            with self.subTest(header=bad_header), self.assertRaisesRegex(ValueError, 'Git object identity'):
                run(bad_header + data + b'\n')
        for payload in (data[:-1], data + b'x'):
            with self.subTest(payload=payload), self.assertRaisesRegex(ValueError, 'Truncated Git object'):
                run(header + payload)
        with self.assertRaisesRegex(ValueError, 'Git object content mismatch'):
            run(header + b'x' + data[1:] + b'\n')
        with self.assertRaisesRegex(ValueError, 'Git object reader failed'):
            run(header + data + b'\n', status=7)

    @unittest.skipUnless(os.name == 'posix' and hasattr(os, 'killpg'),
                         'requires an isolated POSIX process group for the watchdog')
    def test_planning_digest_reaps_an_owned_overproducer(self):
        # The watchdog can clean up only this test-owned group, even if a
        # regression leaves the inner reader waiting for a pipe-blocked child.
        fixture = r'''
import importlib.util
import signal
import subprocess
import sys
spec = importlib.util.spec_from_file_location('runtime', sys.argv[1])
storage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(storage)
data = b'expected object'
oid = storage.blob_oid(data)
producer = r"""
import signal, sys
signal.signal(signal.SIGTERM, signal.SIG_IGN)
assert sys.stdin.buffer.readline() == sys.argv[1].encode() + b'\n'
sys.stdout.buffer.write(b'0' * 40 + b' blob 67108864\n')
sys.stdout.buffer.flush()
for _ in range(1024):
    sys.stdout.buffer.write(bytes(65536))
    sys.stdout.buffer.flush()
"""
reader = storage.Blobs.__new__(storage.Blobs)
reader.proc = subprocess.Popen([sys.executable, '-c', producer, oid],
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
try:
    try:
        reader.planning_digest({'oid': oid, 'bytes': len(data)})
    finally:
        reader.close()
except ValueError as issue:
    assert 'Git object identity changed' in str(issue), issue
    assert not getattr(issue, '__notes__', ()), issue.__notes__
else:
    raise AssertionError('noncanonical header accepted')
assert reader.proc.returncode == -signal.SIGKILL, reader.proc.returncode
assert all(pipe.closed for pipe in (reader.proc.stdin, reader.proc.stdout, reader.proc.stderr))
'''
        p = subprocess.Popen([sys.executable, '-B', '-c', fixture, str(HELPER)],
                             stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, start_new_session=True)
        try:
            out, err = p.communicate(timeout=20)
        except subprocess.TimeoutExpired:
            try:
                os.killpg(p.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            p.communicate(timeout=5)
            self.fail('planning reader did not reap the owned child before the watchdog')
        self.assertEqual(p.returncode, 0, (out + err).decode(errors='replace'))

    def test_blob_oid_matches_canonical_git_header_and_bytes(self):
        for data in (b'', b'\x00\xff', bytes(range(256)) * 300):
            with self.subTest(size=len(data)):
                expected = self.git_hash_bytes(data)
                self.assertEqual(storage.blob_oid(data), expected)

    def git_hash_bytes(self, data):
        return subprocess.check_output(['git', '-C', str(self.source), 'hash-object', '--stdin'],
                                       input=data).decode().strip()

    def test_corrupt_materialization_read_never_publishes_that_asset(self):
        second = self.source / 'public/original/sub/second.bin'
        second.write_bytes(b'a second verified asset')
        self.git('add', '.')
        self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        tree_id = self.git('rev-parse', self.revision + ':' + storage.ASSETS).strip()
        expected = second.read_bytes()
        original = storage.Blobs.read
        corrupt_payload = bytes([expected[0] ^ 1]) + expected[1:]

        class CorruptedRead:
            def __init__(self, stream):
                self.stream = stream

            def __getattr__(self, name):
                return getattr(self.stream, name)

            def read(self, count):
                value = self.stream.read(count)
                return corrupt_payload if count == len(expected) and value == expected else value

        def intercept(reader, entry):
            self.assertTrue((self.pool / '.writer-lock').exists())
            if entry['path'] != 'public/original/sub/second.bin':
                return original(reader, entry)
            stream = reader.proc.stdout
            reader.proc.stdout = CorruptedRead(stream)
            try:
                return original(reader, entry)
            finally:
                reader.proc.stdout = stream

        with mock.patch.object(storage.Blobs, 'read', intercept), self.assertRaisesRegex(
                ValueError, 'Git object content mismatch'):
            self.prepare()
        self.assertEqual(second.read_bytes(), expected)
        self.assertTrue(self.asset_blob().exists())
        self.assertFalse((self.pool / 'blobs' / storage.digest(expected)).exists())
        self.assertFalse((self.pool / 'blobs' / storage.digest(corrupt_payload)).exists())
        self.assertFalse((self.pool / storage.ASSET_TREES / tree_id).exists())
        self.assertFalse((self.runtime / storage.ASSETS).is_symlink())
        self.assertFalse((self.pool / '.writer-lock').exists())

    def test_asset_undeclared_file_refused(self):
        result = self.prepare()
        (self.pool / storage.ASSET_TREES / result['assetTree'] / 'extra').write_text('not declared')
        with self.assertRaisesRegex(ValueError, 'undeclared'):
            self.verify()

    def test_runtime_extra_input_refused(self):
        self.prepare()
        (self.runtime / '.pnpmfile.cjs').write_text('evil hooks')
        with self.assertRaisesRegex(ValueError, 'Undeclared'):
            self.verify()

    def test_store_root_symlink_refused(self):
        real_pool = self.root / 'real-pool'; real_pool.mkdir()
        self.pool.symlink_to(real_pool, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'Symlink'):
            self.prepare()

    def test_tracked_symlink_refused(self):
        (self.source / 'app/link').symlink_to('main.js')
        self.git('add', '.'); self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        with self.assertRaisesRegex(ValueError, 'symlink'):
            self.prepare()

    def test_missing_asset_refused(self):
        self.prepare()
        self.asset_blob().unlink()
        with self.assertRaises((ValueError, OSError)):
            self.verify()

    def test_runtime_cache_link_refused(self):
        self.prepare()
        (self.runtime / 'node_modules').symlink_to(self.source, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'Symlink'):
            self.verify()

    def test_nested_cache_link_refused(self):
        self.prepare()
        (self.runtime / 'work').mkdir()
        (self.runtime / 'work/cache').symlink_to(self.source, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'Mutable cache'):
            self.verify()

    def test_hardlinked_mutable_outputs_are_refused(self):
        self.prepare()
        other = self.root / 'other-runtime-cache'; other.write_text('shared writable bytes')
        for name in ('work', 'dist', '.wrangler', '.next', '.vinext', '.fallow'):
            with self.subTest(root=name):
                folder = self.runtime / name; folder.mkdir(exist_ok=True)
                path = folder / 'shared'
                os.link(other, path)
                with self.assertRaisesRegex(ValueError, 'private/physical'):
                    self.verify()
                path.unlink()

    def test_budget_refused_without_creation(self):
        with self.assertRaisesRegex(ValueError, 'capacity'):
            storage.prepare(self.source, self.revision, self.pool, self.runtime, 10**20)
        self.assertFalse(self.pool.exists())

    def test_destination_pool_pressure_refuses_before_asset_or_runtime_creation(self):
        for field in ('f_bavail', 'f_favail'):
            with self.subTest(field=field):
                self.pool = self.root / f'pressure-pool-{field}'
                self.runtime = self.root / f'pressure-runtime-{field}'
                self.pool.mkdir()

                def snapshot(path):
                    values = dict(f_frsize=4096, f_bavail=10**9, f_favail=500,
                                  f_files=1000, f_flag=0)
                    if path == self.pool:
                        values[field] = 1
                    return SimpleNamespace(**values)

                with mock.patch.object(storage.os, 'statvfs', side_effect=snapshot):
                    with self.assertRaisesRegex(ValueError, 'Insufficient destination (capacity|inodes)'):
                        self.prepare()
                self.assertFalse(self.runtime.exists())
                self.assertEqual(list(self.pool.iterdir()), [])
                self.assertEqual(self.git('status', '--porcelain'), '')

    def test_locked_inode_drop_and_fragment_drift_refuse_before_copy(self):
        for loss, message in (('f_favail', 'inodes after publication lock'),
                              ('f_frsize', 'geometry changed')):
            with self.subTest(loss=loss):
                self.pool = self.root / f'locked-pool-{loss}'
                self.runtime = self.root / f'locked-runtime-{loss}'
                self.pool.mkdir()

                def snapshot(path):
                    values = dict(f_frsize=4096, f_bavail=10**9, f_favail=500,
                                  f_files=1000, f_flag=0)
                    if (self.pool / '.writer-lock').exists():
                        values[loss] = 0 if loss == 'f_favail' else 8192
                    return SimpleNamespace(**values)

                with mock.patch.object(storage.os, 'statvfs', side_effect=snapshot):
                    with self.assertRaisesRegex(ValueError, message):
                        self.prepare()
                self.assertFalse(self.runtime.exists())
                self.assertEqual(list(self.pool.iterdir()), [])

    def test_reports_fresh_common_device_capacity_without_changing_method(self):
        budget = self.prepare()['budget']
        self.assertEqual(budget['method'], 'verified-cas-new-allocation-v1')
        self.assertEqual(budget.get('capacityAccounting'), 'same-device-minimum-blocks-and-inodes-v1')
        devices = budget['allocationDevices']
        self.assertEqual({x['device'] for x in devices}, {self.runtime.stat().st_dev})
        self.assertEqual(min(x['availableBytes'] for x in devices), budget['availableBytes'])
        self.assertGreaterEqual(budget['availableInodes'], budget['newInodeEstimate'])

    def test_readonly_allocation_parents_refuse_before_any_publication(self):
        original = os.statvfs
        for name in ('runtime-parent', 'pool-parent'):
            with self.subTest(target=name):
                folder = self.root / name
                (folder / 'runtime-parent').mkdir(parents=True)
                (folder / 'pool-parent').mkdir()
                self.runtime = folder / 'runtime-parent/runtime'
                self.pool = folder / 'pool-parent/pool'
                target = folder / name
                def readonly(path):
                    value = original(path)
                    return SimpleNamespace(f_frsize=value.f_frsize, f_bavail=value.f_bavail,
                                       f_favail=value.f_favail, f_files=value.f_files,
                                           f_flag=os.ST_RDONLY if path == target else 0)
                with mock.patch.object(storage.os, 'statvfs', side_effect=readonly):
                    with self.assertRaisesRegex(ValueError, 'Read-only allocation filesystem'):
                        self.prepare()
                self.assertFalse(self.runtime.exists())
                self.assertFalse(self.pool.exists())

    def test_readonly_existing_allocation_roots_preserve_the_pool(self):
        self.prepare()
        (self.source / 'public/original/sub/new.bin').write_bytes(b'new content needs a blob and tree')
        self.git('add', '.'); self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        original = os.statvfs
        roots = (self.pool, self.pool / 'blobs', self.pool / storage.ASSET_TREES)
        for i, target in enumerate(roots):
            with self.subTest(target=target):
                runtime = self.root / f'readonly-runtime-{i}'
                before = {str(p): (p.lstat().st_ino, p.lstat().st_mode, p.lstat().st_nlink,
                                  p.read_bytes() if p.is_file() else None)
                          for p in [self.pool, *self.pool.rglob('*')]}
                def readonly(path):
                    value = original(path)
                    return SimpleNamespace(f_frsize=value.f_frsize, f_bavail=value.f_bavail,
                                       f_favail=value.f_favail, f_files=value.f_files,
                                           f_flag=os.ST_RDONLY if path == target else 0)
                with mock.patch.object(storage.os, 'statvfs', side_effect=readonly):
                    with self.assertRaisesRegex(ValueError, 'Read-only allocation filesystem'):
                        self.prepare(runtime)
                self.assertFalse(runtime.exists())
                after = {str(p): (p.lstat().st_ino, p.lstat().st_mode, p.lstat().st_nlink,
                                 p.read_bytes() if p.is_file() else None)
                         for p in [self.pool, *self.pool.rglob('*')]}
                self.assertEqual(after, before)

    def test_allocation_flags_fail_closed_when_missing_or_invalid(self):
        for i, flags in enumerate((None, '0', False, -1, 'absent')):
            with self.subTest(flags=flags):
                self.pool = self.root / f'invalid-pool-{i}'
                self.runtime = self.root / f'invalid-runtime-{i}'
                fields = dict(f_frsize=4096, f_bavail=10**12)
                if flags != 'absent':
                    fields['f_flag'] = flags
                with mock.patch.object(storage.os, 'statvfs', return_value=SimpleNamespace(**fields)):
                    with self.assertRaisesRegex(ValueError, 'Filesystem flags are unavailable'):
                        self.prepare()
                self.assertFalse(self.pool.exists())
                self.assertFalse(self.runtime.exists())
        self.pool = self.root / 'unknown-flag-pool'
        self.runtime = self.root / 'unknown-flag-runtime'
        with mock.patch.object(storage.os, 'ST_RDONLY', None):
            with self.assertRaisesRegex(ValueError, 'Read-only filesystem flag is unavailable'):
                self.prepare()
        self.assertFalse(self.pool.exists())

    def test_readonly_reused_blobs_refuse_new_tree_hardlinks(self):
        self.prepare()
        original_asset = self.source / 'public/original/sub/game.bin'
        (original_asset.parent / 'duplicate.bin').write_bytes(original_asset.read_bytes())
        self.git('add', '.'); self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        original = os.statvfs
        original_links = self.asset_blob().stat().st_nlink
        original_trees = list((self.pool / storage.ASSET_TREES).iterdir())
        runtime = self.root / 'new-tree-runtime'
        def readonly(path):
            value = original(path)
            return SimpleNamespace(f_frsize=value.f_frsize, f_bavail=value.f_bavail,
                                       f_favail=value.f_favail, f_files=value.f_files,
                                   f_flag=os.ST_RDONLY if path == self.pool / 'blobs' else 0)
        with mock.patch.object(storage.os, 'statvfs', side_effect=readonly):
            with self.assertRaisesRegex(ValueError, 'Read-only allocation filesystem'):
                self.prepare(runtime)
        self.assertFalse(runtime.exists())
        self.assertEqual(self.asset_blob().stat().st_nlink, original_links)
        self.assertEqual(list((self.pool / storage.ASSET_TREES).iterdir()), original_trees)
        self.assertFalse((self.pool / '.writer-lock').exists())

    def test_writable_selected_mounts_do_not_inherit_source_or_ancestor_flags(self):
        (self.root / 'runtime-parent').mkdir()
        (self.root / 'pool-parent').mkdir()
        self.runtime = self.root / 'runtime-parent/runtime'
        self.pool = self.root / 'pool-parent/pool'
        result = self.prepare()
        self.runtime = self.root / 'runtime-parent/second-runtime'
        original = os.statvfs
        queried = []
        readonly = (self.root, self.source, self.pool.parent, self.pool / 'blobs',
                    self.pool / storage.ASSET_TREES,
                    self.pool / storage.ASSET_TREES / result['assetTree'])
        def writable(path):
            queried.append(path)
            value = original(path)
            return SimpleNamespace(f_frsize=value.f_frsize, f_bavail=value.f_bavail,
                                       f_favail=value.f_favail, f_files=value.f_files,
                                   f_flag=os.ST_RDONLY if path in readonly else 0)
        with mock.patch.object(storage.os, 'statvfs', side_effect=writable):
            self.assertEqual(self.prepare()['status'], 'verified')
        for path in readonly:
            self.assertNotIn(path, queried)
        self.assertIn(self.runtime.parent, queried)

    def test_readonly_change_after_lock_refuses_before_materialization(self):
        original = os.statvfs
        def readonly_after_lock(path):
            value = original(path)
            return SimpleNamespace(f_frsize=value.f_frsize, f_bavail=value.f_bavail,
                                       f_favail=value.f_favail, f_files=value.f_files,
                                   f_flag=os.ST_RDONLY if (self.pool / '.writer-lock').exists() else 0)
        with mock.patch.object(storage.os, 'statvfs', side_effect=readonly_after_lock):
            with self.assertRaisesRegex(ValueError, 'Read-only allocation filesystem'):
                self.prepare()
        self.assertFalse(self.runtime.exists())
        self.assertEqual(list(self.pool.iterdir()), [])

    def test_new_readonly_blob_root_after_lock_is_checked(self):
        original_statvfs, original_mkdir = os.statvfs, Path.mkdir
        def mkdir(path, *args, **kwargs):
            result = original_mkdir(path, *args, **kwargs)
            if path == self.pool / '.writer-lock':
                (self.pool / 'blobs').mkdir()
            return result
        def readonly(path):
            value = original_statvfs(path)
            return SimpleNamespace(f_frsize=value.f_frsize, f_bavail=value.f_bavail,
                                       f_favail=value.f_favail, f_files=value.f_files,
                                   f_flag=os.ST_RDONLY if path == self.pool / 'blobs' else 0)
        with mock.patch.object(Path, 'mkdir', mkdir), \
             mock.patch.object(storage.os, 'statvfs', side_effect=readonly):
            with self.assertRaisesRegex(ValueError, 'Read-only allocation filesystem'):
                self.prepare()
        self.assertFalse(self.runtime.exists())
        self.assertEqual(list(self.pool.iterdir()), [self.pool / 'blobs'])
        self.assertEqual(list((self.pool / 'blobs').iterdir()), [])

    def test_verified_warm_cas_only_discounts_content_not_metadata_or_reserve(self):
        cold = self.allocation_plan()
        result = self.prepare()
        warm = self.allocation_plan()
        self.assertEqual(cold['method'], 'verified-cas-new-allocation-v1')
        self.assertEqual(cold['missingBlobCount'], 1)
        self.assertEqual(cold['verifiedReusedBlobCount'], 0)
        self.assertEqual(warm['missingBlobCount'], 0)
        self.assertEqual(warm['verifiedReusedBlobCount'], 1)
        self.assertEqual(warm['verifiedReusedContentBytes'], 30)
        self.assertEqual(warm['allocations']['missingCasBytes'], 0)
        self.assertEqual(cold['newAllocationEstimateBytes'] - warm['newAllocationEstimateBytes'],
                         cold['allocations']['missingCasBytes'])
        for name, value in cold['allocations'].items():
            if name != 'missingCasBytes':
                self.assertGreater(value, 0)
                self.assertEqual(value, warm['allocations'][name])
        self.assertEqual(cold['fullCopyEstimateBytes'], warm['fullCopyEstimateBytes'])
        self.assertEqual(cold['reserveBytes'], warm['reserveBytes'])
        self.assertEqual(result['budget']['newAllocationEstimateBytes'], cold['newAllocationEstimateBytes'])

    def test_duplicate_asset_names_charge_one_missing_blob_and_each_hardlink(self):
        original = self.source / 'public/original/sub/game.bin'
        (original.parent / 'same-bytes.txt').write_bytes(original.read_bytes())
        self.git('add', '.'); self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        plan = self.allocation_plan()
        block = plan['allocationBlockBytes']
        self.assertEqual(plan['missingBlobCount'], 1)
        self.assertEqual(plan['allocations']['missingCasBytes'], 2 * block)
        self.assertEqual(plan['allocations']['assetHardlinkMetadataBytes'], 2 * block)
        self.prepare()
        root = self.runtime / 'public/original/sub'
        self.assertTrue((root / 'game.bin').samefile(root / 'same-bytes.txt'))
        self.assertEqual(len(list((self.pool / 'blobs').iterdir())), 1)

    def test_missing_cas_cannot_receive_a_reuse_discount(self):
        plan = self.allocation_plan()
        available = plan['newAllocationEstimateBytes'] + plan['reserveBytes'] - plan['allocations']['missingCasBytes']
        fs = SimpleNamespace(f_frsize=4096, f_bavail=available // 4096, f_flag=0, f_favail=500, f_files=1000)
        with mock.patch.object(storage.os, 'statvfs', return_value=fs):
            with self.assertRaisesRegex(ValueError, 'capacity'):
                self.prepare()
        self.assertFalse(self.pool.exists())
        self.assertFalse(self.runtime.exists())

    def test_capacity_boundary_and_locked_recheck_preserve_reserve(self):
        plan = self.allocation_plan()
        required = plan['newAllocationEstimateBytes'] + plan['reserveBytes']
        enough = SimpleNamespace(f_frsize=4096, f_bavail=required // 4096, f_flag=0, f_favail=500, f_files=1000)
        short = SimpleNamespace(f_frsize=4096, f_bavail=required // 4096 - 1, f_flag=0, f_favail=500, f_files=1000)
        with mock.patch.object(storage.os, 'statvfs', return_value=short):
            with self.assertRaisesRegex(ValueError, 'capacity'):
                self.prepare()
        self.assertFalse(self.pool.exists())
        def capacity_after_lock(path):
            return short if (self.pool / '.writer-lock').exists() else enough
        with mock.patch.object(storage.os, 'statvfs', side_effect=capacity_after_lock):
            with self.assertRaisesRegex(ValueError, 'after publication lock'):
                self.prepare()
        self.assertFalse(self.runtime.exists())
        self.assertFalse((self.pool / '.writer-lock').exists())
        self.assertFalse((self.pool / 'blobs').exists())
        with mock.patch.object(storage.os, 'statvfs', return_value=enough):
            result = self.prepare()
        self.assertEqual(result['budget']['availableBytes'], required)
        self.assertEqual(result['budget']['reserveBytes'], 1024 * 1024)

    def test_post_prepare_reserve_shortfall_is_not_a_pass(self):
        plan = self.allocation_plan()
        required = plan['newAllocationEstimateBytes'] + plan['reserveBytes']
        enough = SimpleNamespace(f_frsize=4096, f_bavail=required // 4096, f_flag=0, f_favail=500, f_files=1000)
        short = SimpleNamespace(f_frsize=4096, f_bavail=plan['reserveBytes'] // 4096 - 1, f_flag=0, f_favail=500, f_files=1000)
        def capacity_after_creation(path):
            return short if self.runtime.exists() else enough
        with mock.patch.object(storage.os, 'statvfs', side_effect=capacity_after_creation):
            with self.assertRaisesRegex(ValueError, 'reserve was consumed'):
                self.prepare()
        self.assertTrue(self.runtime.exists())  # Preserve partial output, never erase it.
        self.assertFalse((self.pool / '.writer-lock').exists())

    def test_failed_hardlink_publication_leaves_final_tree_retryable(self):
        (self.source / 'public/original/sub/second.bin').write_bytes(b'more asset')
        self.git('add', '.')
        self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        tree_id = self.git('rev-parse', self.revision + ':' + storage.ASSETS).strip()
        final = self.pool / storage.ASSET_TREES / tree_id
        real_link = storage.os.link

        def interrupted(src, dst, *args, **kwargs):
            if dst.name == 'second.bin':
                raise OSError(errno.ENOSPC, 'injected hardlink failure')
            # A competing publisher cannot reach the tree while the lock is held.
            with self.assertRaises(FileExistsError):
                self.prepare(self.root / 'concurrent')
            self.assertFalse((self.root / 'concurrent').exists())
            return real_link(src, dst, *args, **kwargs)

        with mock.patch.object(storage.os, 'link', side_effect=interrupted):
            with self.assertRaises(OSError) as failure:
                self.prepare()
        self.assertEqual(failure.exception.errno, errno.ENOSPC)
        self.assertFalse(final.exists())
        self.assertFalse((self.pool / '.writer-lock').exists())
        staging, = final.parent.glob(f'.{tree_id}.staging-*')
        self.assertEqual(sorted(p.name for p in (staging / 'sub').iterdir()), ['game.bin'])
        self.assertEqual(len(list((self.pool / 'blobs').iterdir())), 2)

        retry = self.root / 'retry'
        self.prepare(retry)
        self.assertEqual((retry / storage.ASSETS).resolve(), final)
        storage.verify(self.source, self.revision, self.pool, retry)
        self.assertEqual(sorted(p.name for p in (staging / 'sub').iterdir()), ['game.bin'])

    def test_repeated_asset_stage_failures_stop_before_runtime_allocation(self):
        (self.source / 'public/original/sub/second.bin').write_bytes(b'more asset')
        self.git('add', '.')
        self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        tree_id = self.git('rev-parse', self.revision + ':' + storage.ASSETS).strip()
        final = self.pool / storage.ASSET_TREES / tree_id
        real_link = storage.os.link

        def interrupted(src, dst, *args, **kwargs):
            if dst.name == 'second.bin':
                raise OSError(errno.ENOSPC, 'injected hardlink failure')
            return real_link(src, dst, *args, **kwargs)

        for slot in (1, 2):
            with mock.patch.object(storage.os, 'link', side_effect=interrupted):
                with self.assertRaises(OSError) as failure:
                    self.prepare(self.root / f'failed-{slot}')
                self.assertEqual(failure.exception.errno, errno.ENOSPC)
        stages = sorted(final.parent.glob(f'.{tree_id}.staging-*'))
        self.assertEqual(len(stages), 2)
        held = [((stage / 'sub/game.bin').stat().st_ino,
                 (stage / 'sub/game.bin').read_bytes()) for stage in stages]
        refused = self.root / 'third-attempt'
        with self.assertRaisesRegex(ValueError, 'Asset tree staging limit reached'):
            self.prepare(refused)
        self.assertFalse(final.exists())
        self.assertFalse(refused.exists())
        self.assertFalse((self.pool / '.writer-lock').exists())
        self.assertEqual(sorted(final.parent.glob(f'.{tree_id}.staging-*')), stages)
        self.assertEqual([((stage / 'sub/game.bin').stat().st_ino,
                           (stage / 'sub/game.bin').read_bytes()) for stage in stages], held)

    def test_existing_incomplete_or_corrupt_canonical_tree_is_not_replaced(self):
        self.prepare()
        final = (self.runtime / storage.ASSETS).resolve()
        leaf = final / 'sub/game.bin'
        held = self.root / 'held.bin'
        leaf.rename(held)
        with self.assertRaisesRegex(ValueError, 'undeclared or missing'):
            self.prepare(self.root / 'retry-missing')
        self.assertFalse(leaf.exists())
        leaf.write_bytes(b'corrupt')
        before = (leaf.stat().st_ino, leaf.read_bytes(), held.stat().st_ino, held.read_bytes())
        with self.assertRaisesRegex(ValueError, 'declared CAS hardlink'):
            self.prepare(self.root / 'retry-corrupt')
        self.assertEqual((leaf.stat().st_ino, leaf.read_bytes(), held.stat().st_ino, held.read_bytes()), before)

    def test_invalid_cas_is_rejected_before_creation_not_discounted_or_repaired(self):
        original = self.source / 'public/original/sub/game.bin'
        expected = original.read_bytes()
        for kind in ('symlink', 'size', 'hash', 'executable'):
            with self.subTest(kind=kind):
                pool = self.root / ('bad-pool-' + kind)
                blobs = pool / 'blobs'; blobs.mkdir(parents=True)
                target = blobs / storage.digest(expected)
                if kind == 'symlink':
                    target.symlink_to(original)
                else:
                    target.write_bytes(b'x' if kind == 'size' else b'x' * len(expected) if kind == 'hash' else expected)
                    if kind == 'executable':
                        target.chmod(0o755)
                before = (target.lstat(), target.read_bytes())
                runtime = self.root / ('bad-runtime-' + kind)
                with self.assertRaises(ValueError):
                    storage.prepare(self.source, self.revision, pool, runtime, 1024 * 1024)
                self.assertFalse(runtime.exists())
                self.assertFalse((pool / storage.ASSET_TREES).exists())
                after = target.lstat()
                self.assertEqual((after.st_dev, after.st_ino, after.st_mode, target.read_bytes()),
                                 (before[0].st_dev, before[0].st_ino, before[0].st_mode, before[1]))

    def test_source_and_cas_races_after_planning_fail_before_materialization(self):
        self.prepare()
        original_mkdir = Path.mkdir
        for kind in ('source', 'cas'):
            with self.subTest(kind=kind):
                target = self.source / 'app/main.js' if kind == 'source' else self.asset_blob()
                prior = target.read_bytes()
                def mkdir(path, *args, **kwargs):
                    result = original_mkdir(path, *args, **kwargs)
                    if path == self.pool / '.writer-lock':
                        target.write_bytes(b'changed after preflight')
                    return result
                runtime = self.root / ('raced-runtime-' + kind)
                with mock.patch.object(Path, 'mkdir', mkdir):
                    with self.assertRaises(ValueError):
                        self.prepare(runtime)
                self.assertFalse(runtime.exists())
                self.assertEqual(target.read_bytes(), b'changed after preflight')
                self.assertFalse((self.pool / '.writer-lock').exists())
                target.write_bytes(prior)

    def test_same_bytes_cas_inode_swap_after_planning_is_refused(self):
        self.prepare()
        blob = self.asset_blob()
        original_mkdir = Path.mkdir
        def mkdir(path, *args, **kwargs):
            result = original_mkdir(path, *args, **kwargs)
            if path == self.pool / '.writer-lock':
                data = blob.read_bytes()
                blob.rename(self.pool / 'retained-original')
                blob.write_bytes(data)
            return result
        runtime = self.root / 'swapped-runtime'
        with mock.patch.object(Path, 'mkdir', mkdir):
            with self.assertRaisesRegex(ValueError, 'CAS inventory changed'):
                self.prepare(runtime)
        self.assertFalse(runtime.exists())
        self.assertTrue((self.pool / 'retained-original').is_file())

    def test_existing_pool_on_another_filesystem_is_refused_before_budgeting(self):
        self.pool.mkdir()
        original_stat = Path.stat
        def stat(path, *args, **kwargs):
            value = original_stat(path, *args, **kwargs)
            if path == self.pool:
                fields = list(value)
                fields[2] += 1  # st_dev, retaining real directory type and other fields.
                return os.stat_result(fields)
            return value
        with mock.patch.object(Path, 'stat', stat):
            with self.assertRaisesRegex(ValueError, 'one filesystem'):
                self.prepare()
        self.assertFalse(self.runtime.exists())
        self.assertFalse((self.pool / '.writer-lock').exists())

    def test_writer_lock_is_never_stolen(self):
        self.pool.mkdir(); (self.pool / '.writer-lock').mkdir()
        with self.assertRaises(FileExistsError):
            self.prepare()
        self.assertTrue((self.pool / '.writer-lock').is_dir())

    def test_run_lock_is_never_stolen(self):
        self.prepare()
        (self.runtime / 'work/.shared-runtime-run-lock').mkdir(parents=True)
        with self.assertRaises(FileExistsError):
            storage.execute(self.source, self.revision, self.pool, self.runtime, self.root / 'receipt.json', [sys.executable, '-c', 'pass'])
        self.assertTrue((self.runtime / 'work/.shared-runtime-run-lock').is_dir())

    def test_execution_invalidates_mid_run_asset_mutation(self):
        self.prepare()
        code = "from pathlib import Path; Path('public/original/sub/game.bin').write_bytes(b'changed')"
        result = storage.execute(self.source, self.revision, self.pool, self.runtime, self.root / 'receipt.json', [sys.executable, '-c', code])
        self.assertEqual(result['exitCode'], 0)
        self.assertEqual(result['status'], 'invalidated')

    def test_execution_receipt_binds_exact_source_and_assets(self):
        self.prepare()
        result = storage.execute(self.source, self.revision, self.pool, self.runtime, self.root / 'receipt.json', [sys.executable, '-c', "print('executed')"])
        self.assertEqual(result['status'], 'passed')
        self.assertEqual(result['dependenciesBefore']['kind'], 'none')
        self.assertEqual(result['dependenciesBefore']['entries'], 0)
        self.assertEqual(result['sourceBefore']['revision'], self.revision)
        self.assertEqual((self.root / 'receipt.json.stdout').read_text(), 'executed\n')
        self.assertEqual(result['logs']['stdout']['sha256'], storage.digest(b'executed\n'))
        self.assertEqual(result['logs']['stderr']['sha256'], storage.digest(b''))
        self.assertEqual(json.loads((self.root / 'receipt.json').read_text()), result)

    def test_runtime_raw_log_budget_rejects_output_beyond_allowance(self):
        self.prepare()
        receipt = self.root / 'budget.json'
        with mock.patch.dict(os.environ, {'PND_RUNTIME_MAX_RAW_BYTES': '4'}):
            result = storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                     [sys.executable, '-c', "import os; os.write(1, b'12345')"])
        self.assertNotEqual(result['status'], 'passed')
        self.assertEqual(Path(str(receipt) + '.stdout').read_bytes(), b'1234')
        self.assertEqual(Path(str(receipt) + '.stderr').read_bytes(), b'')
        self.assertIn('raw output budget', result['capture']['error'])
        self.assertFalse(result['capture']['complete'])
        self.assertEqual(result['capture']['storedBytes'], 4)
        self.assertEqual(result['capture']['streams']['stdout']['observedBytes'], 5)
        self.assertEqual(json.loads(receipt.read_text()), result)

    def test_runtime_raw_log_budget_invalid_value_fails_before_launch_or_evidence(self):
        self.prepare()
        receipt = self.root / 'invalid-budget.json'
        with mock.patch.dict(os.environ, {'PND_RUNTIME_MAX_RAW_BYTES': '-1'}):
            with self.assertRaisesRegex(ValueError, 'PND_RUNTIME_MAX_RAW_BYTES'):
                storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                 [sys.executable, '-c', 'pass'])
        self.assertFalse(receipt.exists())
        self.assertFalse(Path(str(receipt) + '.stdout').exists())

    def capture_fixture(self, code, budget, name='capture.json'):
        receipt = self.root / name
        with storage.OwnedEvidence(receipt) as evidence:
            evidence.write_receipt({'status': 'unknown'})
            capture = storage.capture_command([sys.executable, '-c', code], self.root,
                                              dict(os.environ), evidence, budget)
            logs = evidence.logs()
        for stream in ('stdout', 'stderr'):
            data = Path(str(receipt) + '.' + stream).read_bytes()
            self.assertEqual(logs[stream]['bytes'], capture['streams'][stream]['storedBytes'])
            self.assertEqual(logs[stream]['sha256'], storage.digest(data))
        self.assertLessEqual(capture['storedBytes'], budget)
        self.assertEqual(capture['storedBytes'], sum(x['storedBytes'] for x in capture['streams'].values()))
        self.assertEqual(capture['observedBytes'], sum(x['observedBytes'] for x in capture['streams'].values()))
        return capture, receipt

    def test_runtime_raw_log_budget_configuration(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual(storage.raw_output_limit(), 64 * 1024 * 1024)
        with mock.patch.dict(os.environ, {'PND_RUNTIME_MAX_RAW_BYTES': '7'}):
            self.assertEqual(storage.raw_output_limit(), 7)
            self.assertEqual(storage.raw_output_limit(3), 3)
        for invalid in ('', ' ', '-1', '+1', '1.5', '1e3', '１２', '9007199254740992',
                        '1' * 100, -1, 0.5, True, False):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                storage.raw_output_limit(invalid)

    def test_runtime_raw_log_budget_exact_combined_binary_bytes_and_plus_one(self):
        code = "import os; os.write(1, b'\\xff\\x00a'); os.write(2, b'\\xfe\\x00b')"
        exact, receipt = self.capture_fixture(code, 6, 'exact.json')
        self.assertTrue(exact['complete'])
        self.assertEqual(exact['exitCode'], 0)
        self.assertEqual(exact['storedBytes'], 6)
        self.assertEqual(Path(str(receipt) + '.stdout').read_bytes(), b'\xff\x00a')
        self.assertEqual(Path(str(receipt) + '.stderr').read_bytes(), b'\xfe\x00b')
        overflow, _ = self.capture_fixture(code, 5, 'overflow.json')
        self.assertFalse(overflow['complete'])
        self.assertEqual(overflow['storedBytes'], 5)
        self.assertEqual(overflow['observedBytes'], 6)
        self.assertEqual(sum(x['droppedBytes'] for x in overflow['streams'].values()), 1)
        self.assertIn('raw output budget', overflow['error'])
        self.assertEqual(Path(str(receipt) + '.stdout').read_bytes(), b'\xff\x00a')

    def test_runtime_raw_log_budget_zero_allows_only_empty_output(self):
        empty, _ = self.capture_fixture('pass', 0, 'empty.json')
        self.assertTrue(empty['complete'])
        nonempty, _ = self.capture_fixture("import os; os.write(2,b'x')", 0, 'nonempty.json')
        self.assertFalse(nonempty['complete'])
        self.assertEqual(nonempty['storedBytes'], 0)
        self.assertEqual(nonempty['streams']['stderr']['droppedBytes'], 1)

    def test_runtime_raw_log_capture_drains_both_flooding_streams_in_fixed_chunks(self):
        original = os.read
        reads = []
        def read(fd, count):
            reads.append(count)
            return original(fd, count)
        code = "import os\nfor i in range(32):\n os.write(1,b'o'*4096)\n os.write(2,b'e'*4096)"
        with mock.patch.object(storage.os, 'read', side_effect=read):
            result, receipt = self.capture_fixture(code, 256 * 1024)
        self.assertTrue(result['complete'])
        self.assertEqual(result['exitCode'], 0)
        self.assertLessEqual(max(reads), 64 * 1024)
        self.assertEqual(Path(str(receipt) + '.stdout').read_bytes(), b'o' * (128 * 1024))
        self.assertEqual(Path(str(receipt) + '.stderr').read_bytes(), b'e' * (128 * 1024))

    def test_runtime_raw_log_short_writes_count_actual_retained_bytes(self):
        original = os.write
        with mock.patch.object(storage.os, 'write', side_effect=lambda fd, data: original(fd, data[:3])):
            result, receipt = self.capture_fixture("import os; os.write(1,b'abcdefghijkl')", 10)
        self.assertEqual(result['storedBytes'], 10)
        self.assertEqual(result['streams']['stdout']['droppedBytes'], 2)
        self.assertEqual(Path(str(receipt) + '.stdout').read_bytes(), b'abcdefghij')
        self.assertFalse(result['complete'])

    def test_runtime_raw_log_sink_failure_preserves_prefix_and_reaps_owned_child(self):
        original = os.write
        writes = 0
        def write(fd, data):
            nonlocal writes
            writes += 1
            if writes > 1:
                raise OSError('fixture disk write failure')
            return original(fd, data[:3])
        code = "import os,time; os.write(1,b'abcdefgh'); time.sleep(20)"
        with mock.patch.object(storage.os, 'write', side_effect=write):
            result, receipt = self.capture_fixture(code, 100)
        self.assertFalse(result['complete'])
        self.assertIn('persist raw stdout', result['error'])
        self.assertTrue(result['cleanup']['exitObserved'])
        self.assertEqual(result['exitCode'], -signal.SIGTERM)
        self.assertEqual(result['storedBytes'], 3)
        self.assertEqual(Path(str(receipt) + '.stdout').read_bytes(), b'abc')

    def test_runtime_raw_log_read_failure_is_nonpassing_and_reaps_owned_child(self):
        original = os.read
        def read(fd, count):
            if count == storage.RAW_READ_BYTES:
                raise OSError('fixture pipe read failure')
            return original(fd, count)
        with mock.patch.object(storage.os, 'read', side_effect=read):
            result, _ = self.capture_fixture("import os,time; os.write(1,b'x'); time.sleep(20)", 100)
        self.assertFalse(result['complete'])
        self.assertIn('read raw stdout', result['error'])
        self.assertTrue(result['cleanup']['exitObserved'])

    def test_runtime_raw_log_selector_failure_is_nonpassing_and_reaps_owned_child(self):
        original = storage.selectors.DefaultSelector
        def selector():
            result = original()
            result.select = mock.Mock(side_effect=OSError('fixture selector failure'))
            return result
        with mock.patch.object(storage.selectors, 'DefaultSelector', side_effect=selector):
            result, _ = self.capture_fixture('import time; time.sleep(20)', 100)
        self.assertFalse(result['complete'])
        self.assertIn('drain raw output', result['error'])
        self.assertTrue(result['cleanup']['exitObserved'])

    def test_runtime_raw_log_denied_signals_leave_unknown_without_claiming_exit(self):
        original = subprocess.Popen
        owned = []
        def launch(*args, **kwargs):
            proc = original(*args, **kwargs)
            owned.append((proc, proc.kill))
            proc.terminate = mock.Mock(side_effect=PermissionError('fixture TERM denied'))
            proc.kill = mock.Mock(side_effect=PermissionError('fixture KILL denied'))
            return proc
        started = time.monotonic()
        try:
            with mock.patch.object(storage.subprocess, 'Popen', side_effect=launch), \
                    mock.patch.object(storage, 'RAW_CLEANUP_SECONDS', 0.05):
                with self.assertRaisesRegex(storage.UnreapedRuntimeCommand, 'exit was not observed'):
                    self.capture_fixture("import os,time; os.write(1,b'12345'); time.sleep(20)", 4)
            self.assertLess(time.monotonic() - started, 3)
            proc = owned[0][0]
            self.assertIsNone(proc.poll())
            proc.terminate.assert_called_once()
            proc.kill.assert_called_once()
            self.assertEqual(json.loads((self.root / 'capture.json').read_text())['status'], 'unknown')
            self.assertEqual((self.root / 'capture.json.stdout').read_bytes(), b'1234')
        finally:
            # Only the test-created direct child is cleaned up, via its saved real handle.
            for proc, kill in owned:
                if proc.poll() is None:
                    kill()
                proc.wait(timeout=3)

    def test_runtime_raw_log_unobserved_child_retains_runtime_run_lock(self):
        self.prepare()
        receipt = self.root / 'unreaped.json'
        with mock.patch.object(storage, 'capture_command', side_effect=storage.UnreapedRuntimeCommand('fixture unreaped')):
            with self.assertRaises(storage.UnreapedRuntimeCommand):
                storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                 [sys.executable, '-c', 'pass'])
        self.assertTrue((self.runtime / 'work/.shared-runtime-run-lock').is_dir())
        self.assertEqual(json.loads(receipt.read_text())['status'], 'unknown')

    def test_runtime_raw_log_cleanup_wait_error_closes_pipes_and_retains_run_lock(self):
        self.prepare()
        receipt = self.root / 'wait-error.json'
        original = subprocess.Popen
        owned = []
        def launch(command, *args, **kwargs):
            proc = original(command, *args, **kwargs)
            if command[0] == sys.executable:
                owned.append((proc, proc.kill, proc.wait))
                proc.terminate = mock.Mock(side_effect=PermissionError('fixture TERM denied'))
                proc.kill = mock.Mock(side_effect=PermissionError('fixture KILL denied'))
                proc.wait = mock.Mock(side_effect=OSError('fixture wait failed'))
            return proc
        try:
            with mock.patch.object(storage.subprocess, 'Popen', side_effect=launch), \
                    mock.patch.object(storage, 'toolchain_identity', return_value={}), \
                    mock.patch.object(storage, 'RAW_CLEANUP_SECONDS', 0.05):
                with self.assertRaisesRegex(storage.UnreapedRuntimeCommand, 'exit was not observed'):
                    storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                    [sys.executable, '-c', "import os,time; os.write(1,b'12345'); time.sleep(20)"], 4)
            proc = owned[0][0]
            self.assertTrue(proc.stdout.closed)
            self.assertTrue(proc.stderr.closed)
            self.assertTrue((self.runtime / 'work/.shared-runtime-run-lock').is_dir())
            self.assertEqual(json.loads(receipt.read_text())['status'], 'unknown')
        finally:
            for proc, kill, wait in owned:
                if proc.poll() is None:
                    kill()
                wait(timeout=3)

    def test_runtime_raw_log_overflow_escalates_ignored_term_only_for_owned_child(self):
        code = "import os,signal,time; signal.signal(signal.SIGTERM,signal.SIG_IGN); os.write(1,b'12345'); time.sleep(20)"
        with mock.patch.object(storage, 'RAW_CLEANUP_SECONDS', 0.1):
            result, _ = self.capture_fixture(code, 4)
        self.assertFalse(result['complete'])
        self.assertEqual(result['exitCode'], -signal.SIGKILL)
        self.assertTrue(result['cleanup']['terminateAttempted'])
        self.assertTrue(result['cleanup']['killAttempted'])

    def test_runtime_raw_log_held_descendant_pipe_is_incomplete_without_signaling_descendant(self):
        # The descendant finishes itself promptly. It is never signaled by capture.
        marker = self.root / 'descendant-finished'
        child = f"import time; from pathlib import Path; time.sleep(0.5); Path({str(marker)!r}).write_text('finished')"
        code = f"import subprocess,sys; subprocess.Popen([sys.executable,'-c',{child!r}])"
        with mock.patch.object(storage, 'RAW_CLEANUP_SECONDS', 0.1):
            result, _ = self.capture_fixture(code, 10)
        self.assertFalse(result['complete'])
        self.assertEqual(result['exitCode'], 0)
        self.assertIn('pipes remained open', result['error'])
        self.assertFalse(result['cleanup']['terminateAttempted'])
        self.assertFalse(result['cleanup']['killAttempted'])
        deadline = time.monotonic() + 3
        while not marker.exists() and time.monotonic() < deadline:
            time.sleep(0.02)
        self.assertEqual(marker.read_text(), 'finished')

    def test_runtime_raw_log_no_output_failure_and_signal_keep_observed_returncode(self):
        failed, _ = self.capture_fixture('raise SystemExit(7)', 0, 'failed-empty.json')
        self.assertTrue(failed['complete'])
        self.assertEqual(failed['exitCode'], 7)
        killed, _ = self.capture_fixture('import os,signal; os.kill(os.getpid(),signal.SIGTERM)', 0, 'signal.json')
        self.assertTrue(killed['complete'])
        self.assertEqual(killed['exitCode'], -signal.SIGTERM)

    def test_command_failure_keeps_trustworthy_receipt_and_logs(self):
        self.prepare()
        receipt = self.root / 'failed.json'
        code = "import sys; print('out'); print('err', file=sys.stderr); sys.exit(7)"
        result = storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                 [sys.executable, '-c', code])
        self.assertEqual(result['status'], 'failed')
        self.assertEqual(result['exitCode'], 7)
        self.assertEqual(json.loads(receipt.read_text()), result)
        for name, data in [('stdout', b'out\n'), ('stderr', b'err\n')]:
            self.assertEqual(Path(str(receipt) + '.' + name).read_bytes(), data)
            self.assertEqual(result['logs'][name]['sha256'], storage.digest(data))

    def test_receipt_and_log_replacements_never_overwrite_source_or_finalize(self):
        self.prepare()
        source = self.source / 'app/main.js'
        original_source = source.read_bytes()
        code = """
import os, sys
from pathlib import Path
target, saved, source = map(Path, sys.argv[1:4])
print('owned stdout', flush=True)
print('owned stderr', file=sys.stderr, flush=True)
target.rename(saved)
if sys.argv[4] == 'regular':
    target.write_bytes(b'replacement bytes')
elif sys.argv[4] == 'symlink':
    target.symlink_to(source)
else:
    os.link(source, target)
"""
        for suffix in ('', '.stdout', '.stderr'):
            for kind in ('regular', 'symlink', 'hardlink'):
                with self.subTest(output=suffix or 'receipt', kind=kind):
                    receipt = self.root / f'replaced-{suffix}-{kind}.json'
                    target = Path(str(receipt) + suffix)
                    saved = Path(str(target) + '.original')
                    with self.assertRaisesRegex(ValueError, 'Evidence .* identity/link'):
                        storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                        [sys.executable, '-c', code, str(target), str(saved), str(source), kind])
                    self.assertEqual(source.read_bytes(), original_source)
                    self.assertEqual((self.runtime / 'app/main.js').read_bytes(), original_source)
                    expected = b'replacement bytes' if kind == 'regular' else original_source
                    self.assertEqual(target.read_bytes(), expected)
                    owned_receipt = saved if not suffix else receipt
                    self.assertEqual(json.loads(owned_receipt.read_text())['status'], 'unknown')
                    for name in ('stdout', 'stderr'):
                        path = saved if suffix == '.' + name else Path(str(receipt) + '.' + name)
                        self.assertEqual(path.read_bytes(), ('owned ' + name + '\n').encode())
        self.assertEqual(self.git('status', '--porcelain'), '')

    def test_extra_hardlinks_to_owned_receipt_or_logs_refuse_finalization(self):
        self.prepare()
        for suffix in ('', '.stdout', '.stderr'):
            with self.subTest(output=suffix or 'receipt'):
                receipt = self.root / f'linked-{suffix}.json'
                target = Path(str(receipt) + suffix)
                alias = Path(str(target) + '.alias')
                code = "import os,sys; print('out'); print('err',file=sys.stderr); os.link(sys.argv[1],sys.argv[2])"
                with self.assertRaisesRegex(ValueError, 'Evidence .* identity/link'):
                    storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                    [sys.executable, '-c', code, str(target), str(alias)])
                self.assertEqual(alias.read_bytes(), target.read_bytes())
                self.assertEqual(json.loads(receipt.read_text())['status'], 'unknown')
                self.assertEqual(Path(str(receipt) + '.stdout').read_bytes(), b'out\n')
                self.assertEqual(Path(str(receipt) + '.stderr').read_bytes(), b'err\n')

    def test_parent_and_ancestor_substitution_never_finalizes_or_writes_replacement(self):
        self.prepare()
        source = self.source / 'app/main.js'
        original_source = source.read_bytes()
        code = """
import os, sys
from pathlib import Path
parent, saved, replacement, source = map(Path, sys.argv[1:5])
print('owned stdout', flush=True)
print('owned stderr', file=sys.stderr, flush=True)
parent.rename(saved)
if sys.argv[5] == 'symlink':
    replacement.mkdir()
    parent.symlink_to(replacement, target_is_directory=True)
else:
    parent.mkdir()
leaf_parent = parent / sys.argv[6]
leaf_parent.mkdir(exist_ok=True)
for suffix in ('', '.stdout', '.stderr'):
    os.link(source, leaf_parent / ('receipt.json' + suffix))
"""
        for level in ('parent', 'ancestor'):
            for kind in ('directory', 'symlink'):
                with self.subTest(level=level, kind=kind):
                    parent = self.root / f'evidence-{level}-{kind}'
                    nested = 'nested' if level == 'ancestor' else '.'
                    (parent / nested).mkdir(parents=True)
                    receipt = parent / nested / 'receipt.json'
                    saved = self.root / f'original-{level}-{kind}'
                    replacement = self.root / f'replacement-{level}-{kind}'
                    with self.assertRaisesRegex(ValueError, 'Evidence parent'):
                        storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                        [sys.executable, '-c', code, str(parent), str(saved), str(replacement),
                                         str(source), kind, nested])
                    self.assertEqual(source.read_bytes(), original_source)
                    self.assertEqual((self.runtime / 'app/main.js').read_bytes(), original_source)
                    for suffix in ('', '.stdout', '.stderr'):
                        self.assertEqual(Path(str(receipt) + suffix).read_bytes(), original_source)
                    self.assertEqual(json.loads((saved / nested / 'receipt.json').read_text())['status'], 'unknown')
                    self.assertEqual((saved / nested / 'receipt.json.stdout').read_bytes(), b'owned stdout\n')
                    self.assertEqual((saved / nested / 'receipt.json.stderr').read_bytes(), b'owned stderr\n')

    def test_preexisting_receipt_and_log_paths_never_overwritten(self):
        self.prepare()
        for suffix in ('', '.stdout', '.stderr'):
            for kind in ('regular', 'symlink', 'hardlink'):
                with self.subTest(output=suffix or 'receipt', kind=kind):
                    receipt = self.root / f'preexisting-{suffix}-{kind}.json'
                    target = Path(str(receipt) + suffix)
                    source = self.source / 'app/main.js'
                    original_source = source.read_bytes()
                    if kind == 'regular':
                        target.write_bytes(b'existing evidence')
                    elif kind == 'symlink':
                        target.symlink_to(source)
                    else:
                        os.link(source, target)
                    with self.assertRaises(FileExistsError):
                        storage.execute(self.source, self.revision, self.pool, self.runtime, receipt,
                                        [sys.executable, '-c', "raise AssertionError('must not launch')"])
                    self.assertEqual(source.read_bytes(), original_source)
                    self.assertEqual(target.read_bytes(), b'existing evidence' if kind == 'regular' else original_source)

    def ready_fixture(self, *, package=True):
        self.prepare()
        store = self.root / 'pnpm-store/v11'
        (store / 'files').mkdir(parents=True)
        modules = self.runtime / 'node_modules'
        virtual = modules / '.pnpm'
        virtual.mkdir(parents=True)
        lock = b"lockfileVersion: '9.0'\nimporters:\n  .: {}\n"
        (self.runtime / 'pnpm-lock.yaml').write_bytes(lock)
        (virtual / 'lock.yaml').write_bytes(lock)
        (modules / '.modules.yaml').write_text(json.dumps({
            'packageManager': 'pnpm@11.25.0', 'nodeLinker': 'isolated',
            'storeDir': str(store), 'virtualStoreDir': '.pnpm',
        }))
        if package:
            target = virtual / 'example@1/node_modules/example'
            target.mkdir(parents=True)
            (target / 'index.js').write_text('export const fixture = true;\n')
            (modules / 'example').symlink_to('.pnpm/example@1/node_modules/example')
        return store

    def ready(self, store):
        return storage.verify_ready(self.source, self.revision, self.pool, self.runtime, store)

    def test_readiness_rejects_absent_dependencies_without_creating_them(self):
        self.prepare()
        store = self.root / 'store'
        (store / 'files').mkdir(parents=True)
        with self.assertRaisesRegex(ValueError, 'Missing physical path'):
            self.ready(store)
        self.assertFalse((self.runtime / 'node_modules').exists())

    def test_readiness_rejects_missing_virtual_store_even_with_modules(self):
        self.prepare()
        (self.runtime / 'node_modules').mkdir()
        store = self.root / 'store'
        (store / 'files').mkdir(parents=True)
        with self.assertRaisesRegex(ValueError, 'Missing physical path.*[.]pnpm'):
            self.ready(store)
        self.assertFalse((self.runtime / 'node_modules/.pnpm').exists())

    def test_readiness_rejects_broken_package_link(self):
        store = self.ready_fixture()
        link = self.runtime / 'node_modules/missing'
        link.symlink_to('.pnpm/absent/node_modules/absent')
        with self.assertRaises(FileNotFoundError):
            self.ready(store)
        self.assertTrue(link.is_symlink())

    def test_readiness_rejects_metadata_only_empty_dependencies(self):
        store = self.ready_fixture(package=False)
        with self.assertRaisesRegex(ValueError, 'No installed package files'):
            self.ready(store)

    def test_readiness_requires_explicit_store(self):
        self.prepare()
        with self.assertRaisesRegex(ValueError, 'explicit --dependency-store'):
            self.ready(None)

    def test_readiness_qualified_valid_layout_is_not_build_or_sharing_proof(self):
        store = self.ready_fixture()
        result = self.ready(store)
        self.assertEqual(result['kind'], 'shared-runtime-readiness')
        self.assertEqual(result['status'], 'verified')
        self.assertEqual(result['source']['revision'], self.revision)
        self.assertEqual(result['installation']['dependencyIdentity']['kind'], 'pnpm')
        self.assertEqual(result['installation']['packageFiles'], 1)
        self.assertEqual(result['installation']['sharedFiles'], 0)
        self.assertIn('not dependency compatibility', result['scope'])
        self.assertIn('RAM acceptance', result['scope'])
        self.assertFalse((self.runtime / 'work').exists())

    def test_readiness_rechecks_source_assets_after_installation_audit(self):
        store = self.ready_fixture()
        original = storage.verify
        calls = 0
        def verify(*args):
            nonlocal calls
            calls += 1
            if calls == 2:
                (self.runtime / 'app/main.js').write_text('changed during audit')
            return original(*args)
        with mock.patch.object(storage, 'verify', side_effect=verify):
            with self.assertRaises(ValueError):
                self.ready(store)
        self.assertEqual(calls, 2)

    def test_readiness_cli_requires_store_before_emitting_success(self):
        self.prepare()
        args = [str(HELPER), 'ready', '--source', str(self.source),
                '--revision', self.revision, '--pool', str(self.pool), '--runtime', str(self.runtime)]
        with mock.patch.object(sys, 'argv', args):
            with self.assertRaisesRegex(ValueError, 'explicit --dependency-store'):
                storage.main()

    def test_pnpm_directory_links_inside_private_virtual_store_supported(self):
        self.prepare()
        modules = self.runtime / 'node_modules'
        package = modules / '.pnpm/example@1/node_modules/example'
        package.mkdir(parents=True)
        (package / 'index.js').write_text('original package bytes')
        (modules / 'example').symlink_to('.pnpm/example@1/node_modules/example', target_is_directory=True)
        a = storage.dependency_identity(self.runtime)
        self.assertEqual(a['kind'], 'pnpm')
        self.assertEqual(a['entries'], 6)
        (package / 'index.js').write_text('modified package bytes')
        self.assertNotEqual(a['inventorySha256'], storage.dependency_identity(self.runtime)['inventorySha256'])

    def test_dependency_symlink_escape_refused(self):
        self.prepare()
        modules = self.runtime / 'node_modules'; modules.mkdir()
        (modules / 'outside').symlink_to(self.source, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'escapes'):
            storage.dependency_identity(self.runtime)

    def test_assume_unchanged_source_cannot_hide_edits(self):
        self.prepare()
        self.git('update-index', '--assume-unchanged', 'app/main.js')
        (self.source / 'app/main.js').write_text('hidden edit')
        self.assertEqual(self.git('status', '--porcelain'), '')
        with self.assertRaisesRegex(ValueError, 'index flags'):
            self.verify()

    def test_sparse_absence_is_supported_but_hidden_materialized_edits_are_not(self):
        self.git('sparse-checkout', 'set', '--no-cone', '/*', '!/public/original/')
        self.assertFalse((self.source / 'public/original/sub/game.bin').exists())
        self.assertGreater(self.prepare()['sourceSparseOmittedFiles'], 0)
        (self.source / 'public/original/sub').mkdir(parents=True)
        (self.source / 'public/original/sub/game.bin').write_bytes(b'hidden changed bytes')
        with self.assertRaises(ValueError):
            self.verify()

    def partial_clone(self, *, omit_asset=False, offline=True):
        """Tiny local promisor remote; no external network or package runtime."""
        (self.source / 'docs').mkdir()
        (self.source / 'docs/omitted.txt').write_text('excluded research bytes\n')
        self.git('add', '.'); self.commit()
        self.revision = self.git('rev-parse', 'HEAD').strip()
        self.git('config', 'uploadpack.allowFilter', 'true')
        origin = self.root / 'origin'
        self.source.rename(origin)
        subprocess.check_output(['git', '-c', 'protocol.file.allow=always', 'clone',
                                 '--quiet', '--filter=blob:none', '--no-checkout',
                                 origin.as_uri(), str(self.source)], stderr=subprocess.PIPE)
        patterns = ['/*', '!/docs/']
        if omit_asset:
            patterns.append('!/public/original/')
        self.git('sparse-checkout', 'set', '--no-cone', *patterns)
        self.git('checkout', '--quiet', 'HEAD')
        omitted_oid = self.git('rev-parse', 'HEAD:docs/omitted.txt').strip()
        self.assertIn('?' + omitted_oid, self.git('rev-list', '--objects', '--missing=print', 'HEAD'))
        if offline:
            origin.rename(self.root / 'offline-origin')
        return omitted_oid

    def test_build_partial_clone_does_not_fetch_excluded_blobs(self):
        omitted = self.partial_clone()
        objects = self.source / '.git/objects'
        before = {p.relative_to(objects): p.read_bytes() for p in objects.rglob('*') if p.is_file()}
        trace = self.root / 'git.trace'
        with mock.patch.dict(os.environ, {'GIT_TRACE': str(trace)}):
            result = self.prepare()
            self.assertEqual(self.verify()['status'], 'verified')
        self.assertEqual(result['sourceSparseOmittedFiles'], 1)
        self.assertFalse((self.runtime / 'docs').exists())
        self.assertIn('?' + omitted, self.git('rev-list', '--objects', '--missing=print', 'HEAD'))
        self.assertEqual(before, {p.relative_to(objects): p.read_bytes()
                                  for p in objects.rglob('*') if p.is_file()})
        self.assertNotIn('fetch', trace.read_text())

    def test_selected_sparse_asset_still_fetches_and_authenticates(self):
        omitted = self.partial_clone(omit_asset=True, offline=False)
        result = self.prepare()
        self.assertEqual(result['sharedAssetBytes'], 30)
        self.assertEqual(self.verify()['status'], 'verified')
        self.assertIn('?' + omitted, self.git('rev-list', '--objects', '--missing=print', 'HEAD'))
        record = next(e for e in json.loads((self.runtime / storage.MANIFEST).read_text())['entries']
                      if e['path'].startswith(storage.ASSETS + '/'))
        self.assertEqual(record['bytes'], 30)
        self.assertEqual(record['oid'], storage.blob_oid(self.asset_blob().read_bytes()))

    def test_unavailable_selected_partial_clone_blob_refuses_before_outputs(self):
        self.partial_clone(omit_asset=True)
        with self.assertRaises((ValueError, subprocess.CalledProcessError)):
            self.prepare()
        self.assertFalse(self.pool.exists())
        self.assertFalse(self.runtime.exists())

    def test_full_scope_does_not_silently_drop_missing_research(self):
        self.partial_clone()
        with self.assertRaises((ValueError, subprocess.CalledProcessError)):
            storage.prepare(self.source, self.revision, self.pool, self.runtime, 1024 * 1024, 'full')
        self.assertFalse(self.pool.exists())
        self.assertFalse(self.runtime.exists())

    def test_present_excluded_sparse_file_is_still_authenticated(self):
        self.partial_clone()
        (self.source / 'docs').mkdir()
        (self.source / 'docs/omitted.txt').write_text('hidden changed research bytes\n')
        with self.assertRaises(ValueError):
            self.prepare()
        self.assertFalse(self.pool.exists())
        self.assertFalse(self.runtime.exists())

    def test_all_dependency_cache_root_and_nested_links_are_refused(self):
        self.prepare()
        modules = self.runtime / 'node_modules'; modules.mkdir()
        for name in ('.vite', '.vite-temp', '.cache'):
            with self.subTest(cache=name, level='root'):
                root = modules / name
                root.symlink_to(self.source, target_is_directory=True)
                with self.assertRaises(ValueError):
                    self.verify()
                with self.assertRaises(ValueError):
                    storage.dependency_identity(self.runtime)
                root.unlink()
            with self.subTest(cache=name, level='nested'):
                root.mkdir()
                nested = root / 'escape'
                nested.symlink_to(self.source, target_is_directory=True)
                with self.assertRaises(ValueError):
                    self.verify()
                with self.assertRaises(ValueError):
                    storage.dependency_identity(self.runtime)
                nested.unlink(); root.rmdir()

    def test_dependency_cache_hardlinks_are_refused_by_standalone_verification(self):
        self.prepare()
        for name in ('.vite', '.vite-temp', '.cache'):
            with self.subTest(cache=name):
                root = self.runtime / 'node_modules' / name
                root.mkdir(parents=True)
                os.link(self.source / 'app/main.js', root / 'shared')
                with self.assertRaisesRegex(ValueError, 'Dependency cache'):
                    self.verify()
                with self.assertRaisesRegex(ValueError, 'Dependency cache'):
                    storage.dependency_identity(self.runtime)
                (root / 'shared').unlink()

    def test_local_output_and_lock_symlinks_refused_without_dependencies(self):
        self.prepare()
        for name in ('tsconfig.tsbuildinfo', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'):
            path = self.runtime / name
            with self.subTest(name=name):
                path.symlink_to(self.source / 'package.json')
                with self.assertRaisesRegex(ValueError, 'private regular'):
                    self.verify()
                path.unlink()

    def test_changed_dependency_executable_mode_invalidates_inventory(self):
        self.prepare()
        modules = self.runtime / 'node_modules'; modules.mkdir()
        binary = modules / 'tool'; binary.write_bytes(b'fake binary')
        before = storage.dependency_identity(self.runtime)
        binary.chmod(0o755)
        self.assertNotEqual(before, storage.dependency_identity(self.runtime))

    def test_path_traversal_refused(self):
        for name in ('../escape', '/absolute', 'x/../../escape', 'x\\evil', '.git/config'):
            with self.assertRaises(ValueError):
                storage.safe_relative(name)

class OwnedEvidenceCleanupTests(unittest.TestCase):
    """Exercise receipt cleanup without Git, pnpm or a child process."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='pnd-evidence-cleanup-test-')
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.runtime = self.root / 'runtime'
        self.runtime.mkdir()
        self.receipt = self.root / 'receipt.json'
        self.lock = self.runtime / 'work/.shared-runtime-run-lock'
        self.before = {'source': str(self.root / 'source'), 'runtime': str(self.runtime),
                       'pool': str(self.root / 'pool')}
        self.opened = []
        self.enterContext(mock.patch.object(subprocess, 'Popen',
                          side_effect=AssertionError('Cleanup fixtures must not launch subprocesses')))
        for name, value in [('verify', self.before), ('dependency_identity', {}),
                            ('toolchain_identity', {})]:
            self.enterContext(mock.patch.object(storage, name, return_value=value))

    def execute(self, capture_error=None, cleanup_error=None):
        original = storage.OwnedEvidence
        opened = self.opened
        class FixtureEvidence(original):
            def __enter__(self):
                result = super().__enter__()
                opened.append(self)
                if cleanup_error is not None:
                    def fail_close():
                        raise cleanup_error
                    self.stack.callback(fail_close)
                return result
        with mock.patch.object(storage, 'OwnedEvidence', FixtureEvidence), \
                mock.patch.object(storage, 'capture_command', side_effect=capture_error,
                                  return_value={'exitCode': 0, 'complete': True}) as capture:
            try:
                return storage.execute(self.before['source'], '0' * 40, self.before['pool'],
                                       self.runtime, self.receipt, ['not-executed'])
            finally:
                capture.assert_called_once()
                self.assertEqual(len(opened), 1)
                self.assertTrue(all(stream.closed for _, stream, _ in opened[0].files.values()))

    def test_unreaped_capture_and_close_failure_retain_lock_and_both_errors(self):
        unreaped = storage.UnreapedRuntimeCommand('supplied unknown child exit')
        close_error = OSError('supplied evidence close failure')
        with self.assertRaises(storage.UnreapedRuntimeCommand) as raised:
            self.execute(unreaped, close_error)
        self.assertIs(raised.exception, unreaped)
        self.assertIs(unreaped.__cause__, close_error)
        self.assertTrue(self.lock.is_dir())
        self.assertEqual(json.loads(self.receipt.read_text())['status'], 'unknown')
        self.assertEqual(Path(str(self.receipt) + '.stdout').read_bytes(), b'')
        self.assertEqual(Path(str(self.receipt) + '.stderr').read_bytes(), b'')

    def test_baseexception_close_failure_does_not_erase_unreaped_marker(self):
        unreaped = storage.UnreapedRuntimeCommand('supplied unknown child exit')
        close_error = KeyboardInterrupt('supplied cleanup interruption')
        with self.assertRaises(storage.UnreapedRuntimeCommand) as raised:
            self.execute(unreaped, close_error)
        self.assertIs(raised.exception, unreaped)
        self.assertIs(unreaped.__cause__, close_error)
        self.assertTrue(self.lock.is_dir())
        self.assertEqual(json.loads(self.receipt.read_text())['status'], 'unknown')

    def test_unreaped_capture_without_close_failure_retains_identity(self):
        unreaped = storage.UnreapedRuntimeCommand('supplied unknown child exit')
        with self.assertRaises(storage.UnreapedRuntimeCommand) as raised:
            self.execute(unreaped)
        self.assertIs(raised.exception, unreaped)
        self.assertIsNone(unreaped.__cause__)
        self.assertTrue(self.lock.is_dir())
        self.assertEqual(json.loads(self.receipt.read_text())['status'], 'unknown')

    def test_same_unreaped_cleanup_error_does_not_chain_to_itself(self):
        unreaped = storage.UnreapedRuntimeCommand('supplied unknown child exit')
        with self.assertRaises(storage.UnreapedRuntimeCommand) as raised:
            self.execute(unreaped, unreaped)
        self.assertIs(raised.exception, unreaped)
        self.assertIsNone(unreaped.__cause__)
        self.assertTrue(self.lock.is_dir())

    def test_close_failure_after_observed_completion_still_raises(self):
        close_error = OSError('supplied evidence close failure')
        with self.assertRaises(OSError) as raised:
            self.execute(cleanup_error=close_error)
        self.assertIs(raised.exception, close_error)
        self.assertFalse(self.lock.exists())

    def test_successful_evidence_cleanup_preserves_normal_result(self):
        result = self.execute()
        self.assertEqual(result['status'], 'passed')
        self.assertEqual(json.loads(self.receipt.read_text()), result)
        self.assertFalse(self.lock.exists())


if __name__ == '__main__':
    unittest.main()
