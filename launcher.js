import {existsSync} from 'node:fs'
import {execFile, spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {join} from 'node:path'
import {makeServer} from './server.js'
import {prepareRunner, runnerReady} from './setup-runner.js'

const terminal = process.argv.includes('--dev')
const fromSource = terminal && !existsSync('public/bundle.js')
if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('Install Node.js 24 from https://nodejs.org/ and reopen Terminal.')
  process.exit(1)
}
if (fromSource && !existsSync('node_modules/esbuild/bin/esbuild')) {
  console.log('Installing the browser dependencies from package-lock.json…')
  const install = spawnSync(process.execPath,
    [process.env.npm_execpath, 'ci', '--omit=dev', '--no-audit', '--no-fund'],
    {stdio:'inherit'})
  if (install.status !== 0) process.exit(1)
}
const port = terminal ? Number(process.env.PORT || 4220) : 4224
const url = 'http://127.0.0.1:' + port
let lastRequest = Date.now()
let status = {state:'checking', message:'Checking code runner…'}

async function check() {
  if (status.state === 'installing') return
  status = {state:'checking', message:'Checking code runner…'}
  const ready = await runnerReady().catch(() => false)
  status = ready ? {state:'ready', message:''} :
    {state:'missing', message:'Set up the code runner to run C and MIPS on this computer.'}
}

function start() {
  if (!['missing','error'].includes(status.state)) return status
  const progress = message => { status = {state:'installing', message} }
  progress('Preparing code runner…')
  prepareRunner(progress).then(() => {
    status = {state:'ready', message:''}
  }).catch(error => {
    console.error(error)
    status = {state:'error', message:error.message}
  })
  return status
}

function openBrowser() {
  const windows = process.platform === 'win32'
  const opener = windows ? join(process.env.SystemRoot,'System32','rundll32.exe') :
    process.platform === 'darwin' ? '/usr/bin/open' : 'xdg-open'
  const args = windows ? ['url.dll,FileProtocolHandler',url] : [url]
  execFile(opener,args,{windowsHide:true},error=>{
    if(error) console.error('Open '+url+' in your browser.', error)
  })
}

const server = await makeServer(port, {
  fromSource, status:()=>status, start, check, touch:()=>{lastRequest=Date.now()}
})
try {
  server.listen(port,'127.0.0.1')
  await once(server,'listening')
  check()
  if (!terminal) setInterval(()=>{
    if(status.state!=='installing' && Date.now()-lastRequest>30*60*1000) server.close()
  },60000).unref()
} catch(error) {
  if(error.code!=='EADDRINUSE') throw error
  const response = await fetch(url+'/api/launcher',{redirect:'error',signal:AbortSignal.timeout(3000)})
  if(response.headers.get('X-Practice-Launcher')!=='1') throw error
  await response.text()
}
if (terminal) console.log('CSE 220 Practice is running at '+url+'. Keep this terminal open.')
openBrowser()
