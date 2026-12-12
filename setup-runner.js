import {execFile} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createWriteStream} from 'node:fs'
import {access, copyFile, mkdir, mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {delimiter, join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {setTimeout as delay} from 'node:timers/promises'
import {promisify} from 'node:util'

const exec = promisify(execFile)
const image = 'localhost/practice220:2'
const machineName = 'podman-machine-default'
const release = 'https://github.com/podman-container-tools/podman/releases/download'
const installers = {
  'win32-x64': ['v6.2.1', 'podman-installer-windows-amd64.msi', 'f53a29fccb6ff1ae999c293c20f340bdc13f7dfb1e6359fe7e67e7d2da5fa23c'],
  'darwin-arm64': ['v5.8.4', 'podman-installer-macos-arm64.pkg', 'f8d0ac1b08fae52bebfcb23fb9b0aea63da7048c2698dc93770751688c9440c8'],
  'darwin-x64': ['v5.8.4', 'podman-installer-macos-amd64.pkg', '6773f3ac414e7963a77ea9d0904839e4dd71197359007f3c6a972f2ef1462c95']
}
const mars = {
  url: 'https://github.com/dpetersanderson/MARS/releases/download/v.4.5.1/Mars4_5.jar',
  hash: 'ac340b676ba2b62246b9df77e62f81ad4447bcfd329ab539716bcd09950b7096'
}

function run(file, args, timeout = 15_000) {
  return exec(file, args, {timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024})
}

async function works(file, args) {
  try {
    await run(file, args)
    return true
  } catch {
    return false
  }
}

async function exists(file) {
  try {
    await access(file)
    return true
  } catch {
    return false
  }
}

async function findPodman() {
  if (await works('podman', ['--version'])) return true
  const dirs = process.platform === 'win32'
    ? [process.env.ProgramW6432, process.env.ProgramFiles,
        process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')]
        .filter(Boolean).map(dir => join(dir, 'Podman'))
    : ['/opt/podman/bin', '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']
  const executable = process.platform === 'win32' ? 'podman.exe' : 'podman'
  for (const dir of new Set(dirs)) {
    const file = join(dir, executable)
    if (await exists(file) && await works(file, ['--version'])) {
      process.env.PATH = [dir, process.env.PATH].filter(Boolean).join(delimiter)
      return true
    }
  }
  return false
}

async function download(url, hash, destination) {
  const response = await fetch(url, {signal: AbortSignal.timeout(600_000)})
  if (!response.ok || !response.body) {
    await response.body?.cancel()
    throw new Error(`Download failed (${response.status}) for ${url}`)
  }

  const digest = createHash('sha256')
  await pipeline(response.body, async function* (chunks) {
    for await (const chunk of chunks) {
      digest.update(chunk)
      yield chunk
    }
  }, createWriteStream(destination, {flags: 'wx', mode: 0o600}))
  if (digest.digest('hex') !== hash) {
    throw new Error(`SHA-256 verification failed for ${url.split('/').pop()}`)
  }
}

async function installLinux(progress) {
  const managers = [
    ['/usr/bin/apt-get', 'install', '-y'],
    ['/usr/bin/dnf', 'install', '-y'],
    ['/usr/bin/zypper', '--non-interactive', 'install'],
    ['/usr/bin/pacman', '-S', '--needed', '--noconfirm']
  ]
  for (const [manager, ...args] of managers) {
    if (!await exists(manager)) continue
    const pkexec = '/usr/bin/pkexec'
    if (!await exists(pkexec)) throw new Error('Podman setup on Linux requires pkexec for administrator approval.')
    progress('Approve the administrator prompt to install Podman.')
    await run(pkexec, ['--disable-internal-agent', manager, ...args, 'podman'], 1_200_000)
    return
  }
  throw new Error('Automatic Podman installation is unavailable for this Linux distribution.')
}

function windowsSystem(...parts) {
  return join(process.env.SystemRoot || 'C:\\Windows', 'System32', ...parts)
}

async function installPodman(temp, progress) {
  if (process.platform === 'linux' && process.arch === 'x64') return installLinux(progress)
  const installer = installers[`${process.platform}-${process.arch}`]
  if (!installer) throw new Error('Automatic Podman installation is unavailable for this platform.')
  const [version, name, hash] = installer
  const file = join(temp, name)
  progress('Downloading and verifying the Podman installer…')
  await download(`${release}/${version}/${name}`, hash, file)

  progress('Approve the administrator prompt to install Podman.')
  if (process.platform === 'win32') {
    try {
      await run(windowsSystem('msiexec.exe'), ['/i', file, '/passive', '/norestart', 'ALLUSERS=1'], 1_200_000)
    } catch (error) {
      if ([1641, 3010].includes(error.code)) {
        throw new Error('Restart Windows, then open the app and run setup again.')
      }
      throw error
    }
  } else {
    await run('/usr/bin/osascript', ['-e', [
      'on run argv',
      'do shell script ("/usr/sbin/installer -target / -pkg " & quoted form of (item 1 of argv)) with administrator privileges',
      'end run'
    ].join('\n'), file], 1_200_000)
  }
}

async function wslCurrent(wsl) {
  try {
    const {stdout} = await run(wsl, ['--version'])
    const version = stdout.replaceAll('\0', '').split(/\r?\n/)[0].match(/(\d+)\.(\d+)\.(\d+)/)
    if (!version) return false
    const [, major, minor, patch] = version.map(Number)
    return major > 2 || (major === 2 && (minor > 5 || (minor === 5 && patch >= 1)))
  } catch {
    return false
  }
}

async function ensureWsl(progress) {
  const wsl = windowsSystem('wsl.exe')
  const enabled = await works(wsl, ['--status'])
  if (enabled && await wslCurrent(wsl)) return
  progress(enabled ? 'Approve the administrator prompt to update WSL.' : 'Approve the administrator prompt to enable WSL.')
  const args = enabled ? '--update --web-download' : '--install --no-distribution --web-download'
  const powershell = windowsSystem('WindowsPowerShell', 'v1.0', 'powershell.exe')
  const script = `$ErrorActionPreference = 'Stop'; $p = Start-Process -FilePath (Join-Path ([Environment]::SystemDirectory) 'wsl.exe') -ArgumentList '${args}' -Verb RunAs -Wait -PassThru; exit $p.ExitCode`
  try {
    await run(powershell, ['-NoProfile', '-NonInteractive', '-Command', script], 1_200_000)
  } catch (error) {
    if (![1641, 3010].includes(error.code)) throw error
    throw new Error('Restart Windows to finish setting up WSL, then run setup again.')
  }
  if (!await works(wsl, ['--status'])) {
    throw new Error('Restart Windows to finish setting up WSL, then run setup again.')
  }
  if (!await wslCurrent(wsl)) {
    throw new Error('Podman requires WSL 2.5.1 or later. WSL could not be updated.')
  }
}

async function ensureMachine(progress) {
  const info = ['info', '--format', '{{.Host.Arch}}']
  if (await works('podman', info)) return

  const {stdout} = await run('podman', ['machine', 'list', '--format', 'json'])
  const machines = JSON.parse(stdout) ?? []
  const machine = machines.find(item => item.Default) ??
    machines.find(item => item.Name === machineName) ?? machines[0]

  const provider = machine?.VMType || process.env.CONTAINERS_MACHINE_PROVIDER || 'wsl'
  if (process.platform === 'win32' && provider.toLowerCase() === 'wsl') await ensureWsl(progress)
  if (!machine) {
    progress('Creating the Podman virtual machine…')
    await run('podman', ['machine', 'init', machineName], 1_200_000)
  }
  if (!machine?.Running && !machine?.Starting) {
    progress('Starting the Podman virtual machine…')
    await run('podman', ['machine', 'start', machine?.Name ?? machineName], 300_000)
  }
  if (machine?.Starting) {
    progress('Waiting for the Podman virtual machine to start…')
    for (let attempt = 0; attempt < 10; attempt++) {
      if (await works('podman', info)) return
      await delay(1000)
    }
  }
  await run('podman', info)
}

async function imageExists() {
  try {
    await run('podman', ['image', 'exists', image])
    return true
  } catch (error) {
    if (error.code === 1) return false
    throw error
  }
}

async function buildImage(temp, progress) {
  const context = join(temp, 'build')
  const runtime = join(context, '.runtime')
  await mkdir(runtime, {recursive: true})
  await Promise.all(['Containerfile', 'Trace.java', 'run.sh', '.containerignore'].map(name =>
    copyFile(new URL(name, import.meta.url), join(context, name))
  ))
  progress('Downloading and verifying the MARS simulator…')
  await download(mars.url, mars.hash, join(runtime, 'Mars.jar'))
  progress('Building the runner image. This can take several minutes…')
  await run('podman', ['build', '-t', image, '-f', join(context, 'Containerfile'), context], 2_700_000)
  if (!await imageExists()) throw new Error('Podman did not report the runner image after building it.')
}

export async function runnerReady() {
  try {
    return await findPodman() && await imageExists()
  } catch {
    return false
  }
}

async function prepare(progress) {
  const temp = await mkdtemp(join(tmpdir(), 'practice220-'))
  try {
    progress('Checking Podman…')
    if (!await findPodman()) {
      await installPodman(temp, progress)
      if (!await findPodman()) throw new Error('The Podman executable could not be found after installation.')
    }

    if (process.platform === 'darwin' || process.platform === 'win32') await ensureMachine(progress)
    if (!await imageExists()) await buildImage(temp, progress)
    progress('Runner ready.')
  } catch (error) {
    const detail = [error.stderr, error.stdout].filter(Boolean).join('\n').replaceAll('\0', '').trim().slice(-2000)
    throw detail ? new Error(detail, {cause: error}) : error
  } finally {
    await rm(temp, {recursive: true, force: true, maxRetries: 3})
  }
}

let pending
export async function prepareRunner(progress) {
  pending ??= prepare(progress).finally(() => { pending = undefined })
  return pending
}
