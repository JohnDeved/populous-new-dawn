"""Foreground Linux subreaper tests. Run with python3 -IB tests/test-subreaper.test.py."""
import os
from pathlib import Path
import signal
import subprocess
import sys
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


if __name__ == '__main__':
    unittest.main()
