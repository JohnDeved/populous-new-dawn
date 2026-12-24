#!/usr/bin/env python3
"""Foreground owner for one ephemeral local-render run on Linux."""
import json
import math
import os
from pathlib import Path
import signal
import stat
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent / 'orchestration'))
from shared_execution import require_child_subreaper

MS = 1_000_000
SETUP_MS, CLEANUP_MS, GRACE_MS, REAP_MS = 30_000, 20_000, 2_000, 2_000


def reserve_output(args):
    keys = args[::2]
    if (len(args) % 2 or keys.count('--output') != 1 or len(set(keys)) != len(keys)
            or any(not value or value.startswith('--') for value in args[1::2])):
        raise ValueError('Supply --output once and use distinct option/value pairs')
    if '--profile' in keys or '--profile-correspondence' in keys:
        raise ValueError('Supervised runs require an ephemeral browser')
    path = Path(args[2 * keys.index('--output') + 1]).absolute()
    if path != path.resolve() or 'local-render-profiles' in path.parts:
        raise ValueError('Use a nonsymlink output outside private profiles')
    path.mkdir(mode=0o700, parents=True, exist_ok=False)
    return path


class Deadline:
    """Compare Linux CLOCK_MONOTONIC samples from Node and this process."""
    def __init__(self):
        self.started = time.monotonic_ns()
        self.until = self.started + SETUP_MS * MS
        self.phase = 'setup'
        self.events = []

    def read(self, fd):
        try:
            data = os.read(fd, 16384)
        except BlockingIOError:
            return
        # The child writes at most three atomic pipe records, each <= PIPE_BUF.
        for line in data.splitlines():
            row = json.loads(line)
            event, at = row['event'], int(row['atNs'])
            previous = int(self.events[-1]['atNs']) if self.events else self.started
            if not previous <= at <= time.monotonic_ns():
                raise ValueError('Inconsistent owner clock')
            if event == 'start' and self.phase == 'setup':
                timeout = row['timeoutMs']
                if not math.isfinite(timeout) or not 1000 <= timeout <= 2**31 - 1:
                    raise ValueError('Unsupported work deadline')
                next_phase, next_limit = 'work', at + int(timeout * MS)
            elif event in ('passed', 'failed') and self.phase == 'work':
                next_phase, next_limit = 'cleanup', at + CLEANUP_MS * MS
            elif event == 'complete' and self.phase == 'cleanup' and self.events[-1]['event'] == 'passed':
                next_phase, next_limit = 'exit', self.until
            else:
                raise ValueError('Unexpected owner event')
            self.events.append(row)
            if at >= self.until:
                raise TimeoutError(f'{self.phase} deadline exceeded')
            self.phase, self.until = next_phase, next_limit


def reap(child):
    # Only the dedicated owner's own children. On forced exit this includes
    # the adopted namespace init. ECHILD proves completion, a sent signal cannot.
    until = time.monotonic_ns() + REAP_MS * MS
    while time.monotonic_ns() < until:
        if child is not None and child.poll() is None:
            time.sleep(0.01)
            continue
        try:
            pid, _ = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            return True
        if not pid:
            time.sleep(0.01)
    return False


def supervise(args, output):
    interrupted = None

    def cancel(number, frame):
        nonlocal interrupted
        interrupted = signal.Signals(number).name

    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, cancel)

    # A private PID namespace contains even setsid() descendants. Its init
    # dies with this exact unshare child and the kernel tears down the namespace.
    read_fd, write_fd = os.pipe()
    os.set_blocking(read_fd, False)
    command = [
        'unshare', '--map-current-user', '--pid', '--fork', '--kill-child=KILL', '--mount-proc',
        '--', 'node', str(HERE / 'supervised.mjs'), str(write_fd), *args,
    ]
    clock = Deadline()
    child = pidfd = None
    forced = False
    failures = []
    try:
        try:
            child = subprocess.Popen(command, start_new_session=True, pass_fds=(write_fd,),
                                     stdin=subprocess.PIPE)
            pidfd = os.pidfd_open(child.pid)
        finally:
            os.close(write_fd)
        while True:
            code = child.poll()
            clock.read(read_fd)
            if interrupted:
                failures.append(interrupted)
                if code is None:
                    try:
                        os.write(child.stdin.fileno(), b'!')
                    except BrokenPipeError:
                        pass
                break
            if time.monotonic_ns() >= clock.until:
                failures.append(f'{clock.phase} deadline exceeded')
                break
            if code is not None:
                break
            time.sleep(0.01)
    except (OSError, ValueError, TypeError, KeyError) as error:
        failures.append(str(error))
    finally:
        stopped = time.monotonic_ns()
        if child is not None:
            child.stdin.close()
            # Preserve cooperative timeout diagnostics. A late return never
            # extends the work deadline or reverses the outer failure.
            if child.poll() is None:
                try:
                    child.wait(timeout=GRACE_MS / 1000)
                except subprocess.TimeoutExpired:
                    forced = True
                    try:
                        if pidfd is not None:
                            signal.pidfd_send_signal(pidfd, signal.SIGKILL)
                        else:
                            # pidfd_open failed. The unreaped direct child is
                            # still pinned by our sole Popen and its wait status.
                            child.kill()
                    except ProcessLookupError:
                        pass
                    except OSError as error:
                        failures.append(str(error))
        if pidfd is not None:
            os.close(pidfd)
        os.close(read_fd)
    cleanup = reap(child)
    if not cleanup:
        failures.append('Owned cleanup unverified')
    if interrupted and interrupted not in failures:
        failures.append(interrupted)
    code = child.returncode if child else None
    if code != 0:
        failures.append(f'Launcher exit {code}')
    receipt = output / 'receipt.json'
    try:
        info = receipt.lstat()
        present = stat.S_ISREG(info.st_mode) and info.st_size > 0
    except OSError:
        present = False
    if not present or clock.phase != 'exit':
        failures.append('No completed success receipt')
    return {
        'status': 'failed' if failures else 'passed', 'failures': failures,
        'workEvents': clock.events, 'launcherExit': code, 'forced': forced,
        'receiptPresent': present, 'cleanupVerified': cleanup,
        'startedNs': str(clock.started), 'stoppedNs': str(stopped),
        'elapsedMs': (time.monotonic_ns() - clock.started) / MS,
        'setupMs': SETUP_MS, 'cleanupMs': CLEANUP_MS, 'graceMs': GRACE_MS, 'reapMs': REAP_MS,
    }


def main(args):
    if sys.platform != 'linux' or not hasattr(os, 'pidfd_open') or not hasattr(signal, 'pidfd_send_signal'):
        raise ValueError('Linux PID namespaces and pidfds required')
    signal.signal(signal.SIGCHLD, signal.SIG_DFL)
    require_child_subreaper()
    output = reserve_output(args)
    with (output / 'supervision.json').open('x') as stream:
        result = supervise(args, output)
        json.dump(result, stream, indent=2)
        stream.write('\n')
    print(f"{result['status']}: {output / 'supervision.json'}", file=sys.stderr)
    return int(result['status'] != 'passed')


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except (OSError, ValueError) as error:
        sys.exit(str(error))
