import {execute} from './runner.js'

const decode = value => Buffer.from(value, 'base64').toString('utf8')

export async function trace(code, input) {
  const result = {frames: [], output: '', truncated: false}
  let execution
  try {
    execution = await execute('trace', code, input)
    const [header, ...records] = execution.actual.split('\n')
    if (header !== 'MARS_TRACE_V1') throw new Error('Missing MARS trace header')

    // Complete frames remain usable if the container times out between records.
    for (const [index, record] of records.entries()) {
      const message = JSON.parse(record)
      if (Array.isArray(message.regs)) {
        result.frames.push(message)
      } else if (index === records.length - 1 && typeof message.output64 === 'string' &&
                 typeof message.truncated === 'boolean') {
        result.output = decode(message.output64)
        result.truncated = message.truncated
        if (message.error64) result.error = decode(message.error64)
        if (execution.error) result.error ||= execution.error
        return result
      } else {
        throw new Error('Invalid MARS trace record')
      }
    }
    throw new Error('Incomplete MARS trace')
  } catch (error) {
    result.truncated = result.frames.length > 0
    result.error = execution?.error || execution?.status || error.message
    return result
  }
}
