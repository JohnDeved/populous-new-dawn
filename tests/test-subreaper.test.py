"""Foreground Linux subreaper tests. Run with python3 -IB tests/test-subreaper.test.py."""
from pathlib import Path
import select
import signal
import subprocess
import sys
import tempfile
import unittest

PARENT = Path(__file__).resolve().parents[1] / 'scripts/orchestration/test-subreaper.py'
PYTHON = [sys.executable, '-IB']
WRAPPED = [*PYTHON, str(PARENT), '--']


@unittest.skipUnless(sys.platform == 'linux', 'Linux child subreaper')
class ForegroundTests(unittest.TestCase):
    def test_direct_command_keeps_argv_stdio_and_failure(self):
        script = """
import os, sys
os.write(1, b'|'.join(os.fsencode(s) for s in sys.argv[1:]) + sys.stdin.buffer.read())
os.write(2, b'failure\\x00\\xff')
sys.exit(23)
"""
        result = subprocess.run(
            [*WRAPPED, *PYTHON, '-c', script, 'two words', '', '$HOME', '*', '--'],
            input=b'\x00\xfe', capture_output=True, timeout=10)
        self.assertEqual(result.returncode, 23, result.stderr)
        self.assertEqual(result.stdout, b'two words||$HOME|*|--\x00\xfe')
        self.assertEqual(result.stderr, b'failure\x00\xff')

    def test_direct_signal_is_preserved(self):
        result = subprocess.run(
            [*WRAPPED, *PYTHON, '-c', 'import os,signal; os.kill(os.getpid(),signal.SIGTERM)'],
            capture_output=True, timeout=10)
        self.assertEqual(result.returncode, -signal.SIGTERM, result.stderr)

    def start_fixture(self, script, *args, wrapped=True):
        proc = subprocess.Popen(
            [*(WRAPPED if wrapped else []), *PYTHON, '-c', script, *args],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            start_new_session=True)

        def finish():
            if proc.poll() is None:
                proc.kill()
            if not proc.stdout.closed:
                proc.communicate(timeout=10)

        self.addCleanup(finish)
        self.assertTrue(select.select([proc.stdout], [], [], 10)[0], 'fixture did not start')
        self.assertEqual(proc.stdout.readline(), f'{proc.pid}\n'.encode())
        return proc

    def adopted(self, status):
        # The detached process reports its new parent and waits for our pipe.
        # This checks real adoption even if the outer test runner also reaps.
        return self.start_fixture("""
import os, signal, sys, time
leader = os.getpid()
if os.fork():
    os._exit(int(sys.argv[1]))
os.setsid()
signal.alarm(8)
while os.getppid() == leader:
    time.sleep(0.005)
print(os.getppid(), flush=True)
if os.read(0, 1) == b'x':
    print('detached finished')
""", str(status))

    def test_detached_exit_cannot_replace_failed_direct_status(self):
        proc = self.adopted(19)
        self.assertIsNone(proc.poll())
        self.assertEqual(proc.communicate(b'x', timeout=10), (b'detached finished\n', b''))
        self.assertEqual(proc.returncode, 19)

    def test_success_waits_for_live_detached_child(self):
        proc = self.adopted(0)
        with self.assertRaises(subprocess.TimeoutExpired):
            proc.wait(timeout=0.1)
        self.assertEqual(proc.communicate(b'x', timeout=10), (b'detached finished\n', b''))
        self.assertEqual(proc.returncode, 0)

    def test_interrupt_while_waiting_does_not_signal_adoptee_or_sibling(self):
        sibling = self.start_fixture("""
import os, signal
signal.alarm(8)
print(os.getpid(), flush=True)
print(os.read(0, 1).decode())
""", wrapped=False)
        proc = self.adopted(0)
        proc.send_signal(signal.SIGINT)
        with self.assertRaises(subprocess.TimeoutExpired):
            proc.wait(timeout=0.1)
        self.assertEqual(proc.communicate(b'x', timeout=10), (b'detached finished\n', b''))
        self.assertEqual(proc.returncode, -signal.SIGINT)
        self.assertIsNone(sibling.poll())
        self.assertEqual(sibling.communicate(b'y', timeout=10), (b'y\n', b''))
        self.assertEqual(sibling.returncode, 0)

    def test_interrupted_command_cannot_turn_termination_into_success(self):
        proc = self.start_fixture("""
import os, signal, sys
def stop(sig, frame):
    print('received', sig)
    sys.exit(0)
signal.signal(signal.SIGTERM, stop)
signal.alarm(8)
print(os.getppid(), flush=True)
signal.pause()
""")
        proc.terminate()
        self.assertEqual(proc.communicate(timeout=10), (b'received 15\n', b''))
        self.assertEqual(proc.returncode, -signal.SIGTERM)

    def test_setup_refusal_precedes_launch_under_optimization(self):
        # The real verifier checks both PR_SET_CHILD_SUBREAPER and readback.
        driver = """
import runpy, sys
from unittest.mock import patch
answer = int(sys.argv[1])
sys.argv = sys.argv[2:]
with patch('ctypes.CDLL') as library:
    library.return_value.prctl.return_value = answer
    runpy.run_path(sys.argv[0], run_name='__main__')
"""
        for answer, message in [('-1', b'unavailable'), ('0', b'not verified')]:
            with self.subTest(answer=answer):
                result = subprocess.run(
                    [*PYTHON, '-O', '-c', driver, answer, str(PARENT), '--',
                     *PYTHON, '-c', 'print("launched")'],
                    capture_output=True, timeout=10)
                self.assertEqual(result.returncode, 126, result.stderr)
                self.assertIn(message, result.stderr)
                self.assertEqual(result.stdout, b'')

    def test_missing_executable_and_missing_command_fail(self):
        with tempfile.TemporaryDirectory() as folder:
            for name, code in [(folder, 126), (str(Path(folder) / 'absent'), 127)]:
                result = subprocess.run(
                    [*WRAPPED, name], capture_output=True, timeout=10)
                self.assertEqual(result.returncode, code, result.stderr)
        result = subprocess.run(WRAPPED, capture_output=True, timeout=10)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(b'usage:', result.stderr)


if __name__ == '__main__':
    unittest.main()
