#!/usr/bin/env python3
"""Collect adopted exits for one foreground Linux test command."""
import os
from pathlib import Path
import signal
import sys


def run(command):
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from shared_execution import require_child_subreaper

    require_child_subreaper()
    # Consume notifications synchronously. A child exiting between waitpid
    # and sigwait leaves SIGCHLD pending, even when several exits coalesce.
    watched = {signal.SIGCHLD, signal.SIGINT, signal.SIGTERM, signal.SIGHUP}
    previous = signal.pthread_sigmask(signal.SIG_BLOCK, watched)
    for sig in watched:
        signal.signal(sig, signal.SIG_DFL)
    child = os.posix_spawnp(command[0], command, os.environ, setsigmask=previous,
                            setsigdef=(signal.SIGPIPE, signal.SIGXFSZ))
    result = None
    interrupted = 0
    while True:
        try:
            pid, status = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            break
        if pid:
            if pid == child and result is None:
                result = os.waitstatus_to_exitcode(status)
            continue
        sig = signal.sigwait(watched)
        if sig != signal.SIGCHLD:
            interrupted = interrupted or sig
            if result is None:
                # The direct child has not been reaped, so its PID cannot
                # have been reused. Never signal an adopted child or group.
                try:
                    os.kill(child, sig)
                except ProcessLookupError:
                    pass

    if result is None:
        raise RuntimeError('Missing direct command status')
    signal.pthread_sigmask(signal.SIG_SETMASK, previous)
    return result or -interrupted


def main(args):
    if len(args) < 2 or args[0] != '--':
        raise SystemExit('usage: python3 -IB scripts/orchestration/test-subreaper.py -- COMMAND [ARG ...]')
    if sys.platform != 'linux':
        raise SystemExit('The foreground subreaper requires Linux')
    try:
        result = run(args[1:])
    except (OSError, ValueError) as error:
        print(f'test-subreaper: {error}', file=sys.stderr)
        return 127 if isinstance(error, FileNotFoundError) else 126
    if result < 0:
        # Keep the actual terminating signal visible to the caller.
        sig = -result
        if sig != signal.SIGKILL:
            signal.signal(sig, signal.SIG_DFL)
        signal.pthread_sigmask(signal.SIG_UNBLOCK, {sig})
        signal.raise_signal(sig)
        return 128 + sig
    return result


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
