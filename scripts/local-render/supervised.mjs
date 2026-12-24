// Private child of supervise.py. Only short lifecycle messages cross the pipe.
import { fstatSync, writeSync } from 'node:fs'
import { runCli } from './harness.mjs'

const fd = Number(process.argv[2])
if (process.platform !== 'linux' || process.pid !== 1 || fd < 3 || !fstatSync(fd).isFIFO())
  throw Error('Use supervise.py with a private PID namespace')

function report(event, at, fields) {
  const line = Buffer.from(JSON.stringify({ event, atNs: String(at), ...fields }) + '\n')
  if (line.length > 4096 || writeSync(fd, line) !== line.length)
    throw Error('Incomplete owner notification')
}

// The foreground owner receives terminal signals. Reuse the harness's normal
// cancellation handler while it is active, even in a separate session.
process.stdin.once('data', () => {
  if (!process.emit('SIGTERM')) process.exitCode = 1
})
process.stdin.unref()
try {
  await runCli(process.argv.slice(3), report)
  report('complete', process.hrtime.bigint())
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
