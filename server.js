import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {judge} from './runner.js'

import {catalog,preview,verifyAndSave} from './catalog.js'
import {parseBatch} from './imports.js'

function validText(value,limit){
  return typeof value==='string' && !value.includes('\0') && Buffer.byteLength(value)<=limit
}

export async function makeServer(port, launcher) {
  const bundle = launcher && !launcher.fromSource ? await readFile('public/bundle.js') :
    (await (await import('esbuild')).build({entryPoints:['app.js'],bundle:true,write:false,minify:true})).outputFiles[0].contents
  let busy=false
  const assets={'/exam.css':['exam.css','text/css'],'/debugger.css':['debugger.css','text/css'],'/api/prompt':['prompt.txt','text/plain'],'/':['public/index.html','text/html'],'/style.css':['public/style.css','text/css']}
  return createServer(async(req,res)=>{
    const json=(body,status=200)=>{
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify(body))
    }
    const fail=(error,status=400)=>json({error},status)
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    const {host,origin}=req.headers
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(host)||origin&&origin!=='http://'+host)return fail('Forbidden',403)
    try{
      if(launcher) {
        launcher.touch()
        if(req.url==='/api/launcher'){
          res.setHeader('X-Practice-Launcher','1')
          if(req.method==='GET')return json(launcher.status())
          if(req.method!=='POST'||origin!=='http://'+host||req.headers['content-type']!=='application/json')return fail('Forbidden',403)
          return json(launcher.start())
        }
        if(req.method==='POST' && ['/api/import','/api/run','/api/trace'].includes(req.url) && launcher.status().state!=='ready'){
          return fail('Complete code runner setup before running code.',503)
        }
      }
      if(req.method==='GET'){
        if(req.url==='/api/problems')return json(catalog.map(({tests,...p})=>p))
        if(req.url==='/api/export'){
          res.setHeader('Content-Disposition','attachment; filename="practice220.json"')
          return json({problems:catalog.filter(p=>p.custom).map(({id,custom,...p})=>p)})
        }
        if(req.url==='/bundle.js'){

          res.setHeader('Content-Type','text/javascript')
          return res.end(bundle)
        }
        if(Object.hasOwn(assets,req.url)){
          const [path,type]=assets[req.url]
          res.setHeader('Content-Type',type+'; charset=utf-8')
          return res.end(await readFile(path))
        }
      }
      if(req.method!=='POST'||!['/api/run','/api/trace','/api/preview','/api/import'].includes(req.url))return fail('Not found',404)
      if(req.headers['content-type']?.split(';')[0]!=='application/json')return fail('JSON required',415)
      const chunks=[]
      let size=0
      for await(const chunk of req){
        if((size+=chunk.length)>(req.url==='/api/run'?98304:3*1024*1024))return fail('Request too large',413)
        chunks.push(chunk)
      }
      let data
      try{ data=JSON.parse(Buffer.concat(chunks).toString()) }catch{return fail('Invalid JSON')}
      if(req.url==='/api/import'||req.url==='/api/preview'){
        if(typeof data?.raw!=='string') return fail('Paste a JSON question or batch.')
        let batch
        try{batch=parseBatch(data.raw,catalog)}catch(e){return fail(e.message)}
        if(req.url==='/api/preview') return json({problems:preview(batch)})
        if(busy)return fail('Runner busy. Try again shortly.',429)
        busy=true
        try{
          const result=await verifyAndSave(batch,()=>res.destroyed)
          return json(result,result.error?422:200)
        }finally{busy=false}
      }
      const {id,lang,code,mode,input=''}=data??{}
      if(typeof code!=='string'||code.includes('\0')||Buffer.byteLength(code)>49152||typeof input!=='string'||Buffer.byteLength(input)>16384)return fail('Use up to 48 KiB of code and 16 KiB of input')
      if(req.url==='/api/trace'){
        if(busy)return fail('Runner busy. Try again shortly.',429)
        busy=true
        try {
          const {trace}=await import('./trace.js')
          return json(await trace(code,input))
        } finally { busy=false }
      }
      const p=catalog.find(p=>p.id===id)
      if(!p||!['c','mips'].includes(lang)||!Object.hasOwn(p.starter,lang)||!['custom','run','submit'].includes(mode))return fail('Invalid problem, language or mode')
      const custom = mode==='custom' && p.examples[0].args
      const args = custom ? data.args : undefined
      const fixture = custom ? data.fixture : undefined
      if(custom && (!Array.isArray(args) || args.length>16 || args.some(arg=>!validText(arg,1024))))return fail('Use up to 16 arguments of at most 1 KiB each.')
      if(fixture!==undefined && !validText(fixture,16384))return fail('Use a file of at most 16 KiB.')
      const diagnostics = lang==='c' && mode!=='submit' && data.diagnostics===true
      if(busy)return fail('Runner busy. Try again shortly.',429)
      busy=true
      try{return json(await judge(p,{lang,code,mode,input,args,fixture,diagnostics}))}finally{busy=false}
    }catch(e){
      console.error(e)
      if(launcher) launcher.check()
      fail(launcher ? 'Code runner unavailable. Check setup and retry.' : 'Local service unavailable. Check the terminal and run npm run setup.',500)
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4220)
  const server = await makeServer(port)
  server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
}
