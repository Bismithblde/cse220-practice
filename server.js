import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {build} from 'esbuild'
import {judge} from './runner.js'

let busy=false
async function bank(){
  const problems=[]
  for(const file of ['problems.js','debugging.js']){
    const info=await stat(file).catch(()=>null)
    if(info) problems.push(...(await import('./'+file+'?v='+info.mtimeMs)).default)
  }
  return problems
}
const assets={'/':['public/index.html','text/html'],'/style.css':['public/style.css','text/css']}
createServer(async(req,res)=>{
  const json=(body,status=200)=>{
    res.writeHead(status,{'Content-Type':'application/json'})
    res.end(JSON.stringify(body))
  }
  const fail=(error,status=400)=>json({error},status)
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  const {host,origin}=req.headers
  if(!['127.0.0.1:4220','localhost:4220'].includes(host)||origin&&origin!=='http://'+host)return fail('Forbidden',403)
  try{
    if(req.method==='GET'){
      if(req.url==='/api/problems')return json((await bank()).map(({tests,...p})=>p))
      if(req.url==='/bundle.js'){
        const b=await build({entryPoints:['app.js'],bundle:true,write:false,minify:true})
        res.setHeader('Content-Type','text/javascript')
        return res.end(b.outputFiles[0].contents)
      }
      if(Object.hasOwn(assets,req.url)){
        const [path,type]=assets[req.url]
        res.setHeader('Content-Type',type+'; charset=utf-8')
        return res.end(await readFile(path))
      }
    }
    if(req.method!=='POST'||req.url!=='/api/run')return fail('Not found',404)
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return fail('JSON required',415)
    const chunks=[]
    let size=0
    for await(const chunk of req){
      if((size+=chunk.length)>98304)return fail('Request too large',413)
      chunks.push(chunk)
    }
    let data
    try{ data=JSON.parse(Buffer.concat(chunks).toString()) }catch{return fail('Invalid JSON')}
    const {id,lang,code,mode,input=''}=data??{}
    const p=(await bank()).find(p=>p.id===id)
    if(!p||!['c','mips'].includes(lang)||!['custom','run','submit'].includes(mode))return fail('Invalid problem, language or mode')
    if(typeof code!=='string'||code.includes('\0')||Buffer.byteLength(code)>49152||typeof input!=='string'||Buffer.byteLength(input)>16384)return fail('Use up to 48 KiB of code and 16 KiB of input')
    if(busy)return fail('Runner busy. Try again shortly.',429)
    busy=true
    try{return json(await judge(p,{lang,code,mode,input}))}finally{busy=false}
  }catch(e){
    console.error(e)
    fail('Local service unavailable. Check the terminal and run npm run setup.',500)
  }
}).listen(4220,'127.0.0.1',()=>console.log('http://127.0.0.1:4220'))
