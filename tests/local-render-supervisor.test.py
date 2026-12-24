import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/local-render'))
import supervise as owner


class Protocol(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()

    def test_require_new_ephemeral_output(self):
        out = self.root / 'proof'
        profile = self.root / 'local-render-profiles' / 'case'
        alias = self.root / 'alias'
        alias.symlink_to(self.root, target_is_directory=True)
        for args in [
            [], ['--output', str(out), '--output', str(profile)],
            ['--output', str(out), '--profile', str(profile)],
            ['--profile-correspondence', 'test', '--output', str(out)],
            ['--output', str(profile / 'out')], ['--output', str(alias / 'out')],
            ['--output', '--profile'], ['--output', str(out), '--timeout'],
        ]:
            with self.subTest(args=args), self.assertRaises(ValueError):
                owner.reserve_output(args)
        self.assertFalse(out.exists() or profile.parent.exists())
        self.assertEqual(owner.reserve_output(['--output', str(out)]), out)
        (out / 'receipt.json').write_text('preserve')
        with self.assertRaises(FileExistsError):
            owner.reserve_output(['--output', str(out)])
        self.assertEqual((out / 'receipt.json').read_text(), 'preserve')

    def clock(self):
        with patch.object(time, 'monotonic_ns', return_value=0):
            return owner.Deadline()

    def send(self, clock, event, ms, **details):
        read, write = os.pipe()
        try:
            row = dict(event=event, atNs=str(ms * owner.MS), **details)
            os.write(write, (json.dumps(row) + '\n').encode())
            with patch.object(time, 'monotonic_ns', return_value=(ms + 5) * owner.MS):
                clock.read(read)
        finally:
            os.close(write)
            os.close(read)

    def test_strict_boundaries_and_no_reset_on_completion(self):
        clock = self.clock()
        self.send(clock, 'start', 100, timeoutMs=1000)
        self.send(clock, 'passed', 1099)
        end = clock.until
        self.send(clock, 'complete', 1101)
        self.assertEqual((clock.phase, clock.until), ('exit', end))
        for at in (1100, 1101):
            clock = self.clock()
            self.send(clock, 'start', 100, timeoutMs=1000)
            with self.assertRaisesRegex(TimeoutError, 'work deadline'):
                self.send(clock, 'passed', at)
        clock = self.clock()
        with self.assertRaisesRegex(TimeoutError, 'setup deadline'):
            self.send(clock, 'start', owner.SETUP_MS, timeoutMs=1000)

    def test_invalid_transitions_and_late_receipt(self):
        clock = self.clock()
        for event in ('passed', 'complete'):
            with self.assertRaises(ValueError):
                self.send(clock, event, 0)
        self.send(clock, 'start', 100, timeoutMs=1000)
        for event, at in [('start', 100), ('passed', 99), ('complete', 120)]:
            with self.assertRaises(ValueError):
                self.send(clock, event, at)
        self.send(clock, 'passed', 150)
        with self.assertRaisesRegex(TimeoutError, 'cleanup deadline'):
            self.send(clock, 'complete', 150 + owner.CLEANUP_MS)

    def test_cleanup_requires_no_children(self):
        with patch.object(os, 'waitpid', side_effect=[(29, 0), ChildProcessError()]):
            self.assertTrue(owner.reap(None))
        with patch.object(owner, 'REAP_MS', 0):
            self.assertFalse(owner.reap(None))


# Opt-in kernel exercise. This fixture has a real detached loopback listener,
# no browser, network dependency, shared port or game. Shorten cleanup in this
# test process only. The production command has no limits override.
CHILD = r"""
import { spawn } from 'node:child_process'
import { writeSync, writeFileSync } from 'node:fs'
const [fd, , output] = process.argv.slice(2)
if (process.pid !== 1) throw Error('missing namespace')
const mode = process.env.FIXTURE_MODE
const emit = (event, details) => writeSync(Number(fd), JSON.stringify({
  event, atNs: String(process.hrtime.bigint()), ...details
}) + '\n')
const receipt = () => writeFileSync(output + '/receipt.json', '{"status":"passed"}')
emit('start', { timeoutMs: 1000 })
if (mode === 'ok' || mode === 'missing') {
  emit('passed')
  if (mode === 'ok') receipt()
  emit('complete')
} else {
  const listener = spawn(process.execPath, ['-e', `
    const server = require('node:net').createServer()
    server.listen(0, '127.0.0.1', () => console.log(server.address().port))
    setTimeout(() => process.exit(1), 8000)
  `], { detached: true })
  listener.stdout.once('data', data => {
    writeFileSync(output + '/port', data)
    if (mode === 'earlier') emit('failed', { failure: 'initial error' })
    else if (mode === 'cleanup') emit('passed')
    else if (mode === 'late') setTimeout(() => {
      receipt()
      emit('passed')
      emit('complete')
      process.exit(0)
    }, 1050)
  })
}
"""


class Kernel(unittest.TestCase):
    def exercise(self, mode, interrupt=None):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            (root / 'supervised.mjs').write_text(CHILD)
            out = root / 'evidence'
            run = subprocess.Popen(
                [sys.executable, '-IB', __file__, '--fixture', str(root)],
                env={**os.environ, 'FIXTURE_MODE': mode}, start_new_session=True)
            port = out / 'port'
            if interrupt:
                until = time.monotonic() + 5
                while run.poll() is None and not port.exists() and time.monotonic() < until:
                    time.sleep(0.01)
                if port.exists():
                    run.send_signal(interrupt)
            code = run.wait(timeout=10)
            result = json.loads((out / 'supervision.json').read_text())
            self.assertTrue(result['cleanupVerified'])
            self.assertEqual(code, int(mode != 'ok'))
            self.assertEqual(result['status'], 'passed' if mode == 'ok' else 'failed')
            if mode not in ('ok', 'missing'):
                with socket.socket() as check:
                    check.bind(('127.0.0.1', int(port.read_text())))
                    check.listen()
            if mode == 'late':
                self.assertEqual(json.loads((out / 'receipt.json').read_text())['status'], 'passed')
            return result

    def test_require_complete_receipt(self):
        self.assertFalse(self.exercise('ok')['forced'])
        self.assertFalse(self.exercise('missing')['receiptPresent'])
        self.assertIn('work deadline exceeded', self.exercise('late')['failures'])

    def test_stalled_work_cleanup_and_cancellation(self):
        with subprocess.Popen([sys.executable, '-I', '-c', 'input()'], stdin=subprocess.PIPE) as sibling:
            try:
                for mode, phase in [('busy', 'work'), ('cleanup', 'cleanup'), ('earlier', 'cleanup')]:
                    result = self.exercise(mode)
                    self.assertTrue(result['forced'])
                    self.assertIn(f'{phase} deadline exceeded', result['failures'])
                    if mode == 'earlier':
                        self.assertEqual(result['workEvents'][1]['failure'], 'initial error')
                for sig in (signal.SIGINT, signal.SIGTERM):
                    self.assertIn(sig.name, self.exercise('busy', sig)['failures'])
                self.assertIsNone(sibling.poll())
            finally:
                sibling.communicate(b'\n', timeout=2)
            self.assertEqual(sibling.returncode, 0)


if __name__ == '__main__':
    if sys.argv[1:2] == ['--fixture']:
        owner.HERE = Path(sys.argv[2])
        owner.CLEANUP_MS = 350
        owner.GRACE_MS = 1200 if os.environ['FIXTURE_MODE'] == 'late' else 350
        sys.exit(owner.main(['--output', str(owner.HERE / 'evidence')]))
    live = sys.argv[1:] == ['--live']
    unittest.main(argv=[sys.argv[0], 'Protocol', *(['Kernel'] if live else [])])
