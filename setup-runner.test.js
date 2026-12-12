import assert from 'node:assert/strict'
import {chmod, mkdtemp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {prepareRunner, runnerReady} from './setup-runner.js'

async function fakePodman(t) {
  const dir = await mkdtemp(join(tmpdir(), 'practice220-test-'))
  const saved = {PATH: process.env.PATH, TMPDIR: process.env.TMPDIR}
  t.after(async () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await rm(dir, {recursive: true, force: true})
  })

  const temp = join(dir, 'tmp')
  const log = join(dir, 'commands')
  const ready = join(dir, 'image-ready')
  const podman = join(dir, 'podman')
  await mkdir(temp)
  await writeFile(podman, `#!/bin/sh
printf '%s\\n' "$*" >> "${log}"
case "$1" in
  --version) exit 0 ;;
  image) test -f "${ready}" ;;
  *) exit 99 ;;
esac
`)
  await chmod(podman, 0o755)
  process.env.PATH = dir
  process.env.TMPDIR = temp
  return {log, ready, temp}
}

test('readiness tracks the runner image and setup reuses it without downloading', {
  skip: process.platform !== 'linux'
}, async t => {
  const {log, ready, temp} = await fakePodman(t)
  assert.equal(await runnerReady(), false)
  await writeFile(ready, '')
  assert.equal(await runnerReady(), true)

  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    assert.fail('An existing image should not require a download')
  })
  const messages = []
  await prepareRunner(message => messages.push(message))
  assert.equal(fetch.mock.callCount(), 0)
  assert.equal(messages.at(-1), 'Runner ready.')
  assert.deepEqual(await readdir(temp), [])
  assert.match(await readFile(log, 'utf8'), /image exists localhost\/practice220:2/)
})

test('a corrupt simulator blocks the build, cleans the temporary context, and allows retry', {
  skip: process.platform !== 'linux'
}, async t => {
  const {log, ready, temp} = await fakePodman(t)
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, 'https://github.com/dpetersanderson/MARS/releases/download/v.4.5.1/Mars4_5.jar')
    const [scratch] = await readdir(temp)
    const context = join(temp, scratch, 'build')
    assert.deepEqual((await readdir(context)).sort(), ['.containerignore', '.runtime', 'Containerfile', 'Trace.java', 'run.sh'])
    return new Response('corrupt download')
  })
  await assert.rejects(prepareRunner(() => {}), /SHA-256 verification failed for Mars4_5.jar/)
  assert.doesNotMatch(await readFile(log, 'utf8'), /^build /m)
  assert.deepEqual(await readdir(temp), [])

  await writeFile(ready, '')
  await prepareRunner(() => {})
  assert.equal(await runnerReady(), true)
})
