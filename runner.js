import {spawn} from 'node:child_process'

export function execute(lang,code,input,{args=[],fixture,outputFile=false,diagnostics=false}={}) {
  return new Promise((resolve,reject)=>{
    const outputLimit = lang==='trace' ? 3*1024*1024 : 32768
    const entry = lang==='trace' ? 'trace' : lang==='c' ? 'c' : 'asm'
    const proc=spawn('podman',['run','--rm','--log-driver=none','--pull=never','--network=none','--read-only',
      '--read-only-tmpfs=false','--tmpfs=/tmp:rw,exec,nosuid,nodev,size=32m,mode=1777',
      '--cap-drop=all','--security-opt=no-new-privileges','--memory=256m','--memory-swap=256m',
      '--pids-limit=64','--cpus=1','--timeout=8','--ulimit=nofile=128:128','-i','--env','SOURCE',
      '--env','PRACTICE_FIXTURE','--env','PRACTICE_HAS_FIXTURE','--env','PRACTICE_REPORT',
      '--env','PRACTICE_CHECK','localhost/practice220:2',entry,...args],{
      env:{...process.env,SOURCE:code,PRACTICE_CHECK:diagnostics?'1':'0',PRACTICE_FIXTURE:fixture??'',
        PRACTICE_HAS_FIXTURE:fixture===undefined?'0':'1',PRACTICE_REPORT:outputFile?'1':'0'},
      windowsHide:true,timeout:15000
    })
    let size=0,out='',err=''
    for(const stream of [proc.stdout,proc.stderr]) stream.setEncoding('utf8').on('data',data=>{
      size+=Buffer.byteLength(data)
      if(size<=outputLimit) {
        if(stream===proc.stdout) out+=data
        else err+=data
      }
    })
    proc.on('error',reject)
    proc.stdin.on('error',()=>{})
    proc.stdin.end(input && !input.endsWith('\n')?input+'\n':input)
    proc.on('close',exit=>{
      err=err.replace(/^.*java.util.prefs.FileSystemPreferences.*\nINFO: Created user preferences directory\.\n/,"")
      const actual=out.replaceAll('\r\n','\n').trimEnd()
      if(exit===125) return reject(new Error(err))
      let status
      if(size>outputLimit) status='Output Limit Exceeded'
      else if(exit===124||exit===137||exit===null||lang==='mips'&&/maximum step/i.test(err)) status='Time Limit Exceeded'
      else if(exit===100) status='Compile Error'
      else if(exit!==0) status='Runtime Error'
      resolve({actual,status,warnings:!status && lang==='c' && err.trim() || undefined,error:status && (err.trim()||status+' (exit '+exit+')')})
    })
  })
}

export async function judge(problem,{mode,lang,code,input,args,fixture,diagnostics}){
  const start=Date.now()
  const tests=mode==='custom'?[{input,args,fixture}]:mode==='run'?problem.examples:[...problem.examples,...problem.tests]
  const cases=[]
  let status
  for(let i=0;i<tests.length&&!status;i+=3){
    const results=await Promise.all(tests.slice(i,i+3).map(t=>execute(lang,code,t.input,{...t,outputFile:problem.outputFile,diagnostics})))
    results.forEach((r,j)=>{
      const {input,args,fixture,output:expected}=tests[i+j]
      const ok=!r.status&&(expected===undefined||r.actual===expected.trimEnd())
      cases.push({input,args,fixture,expected,actual:r.actual,warnings:r.warnings,error:r.error,ok})
      status ||= r.status
    })
  }
  const passed=cases.filter(c=>c.ok).length
  status ||= mode==='custom'?'Finished':passed===tests.length?'Accepted':'Wrong Answer'
  return {status,passed,total:tests.length,ms:Date.now()-start,cases,error:cases.find(c=>c.error)?.error}
}
