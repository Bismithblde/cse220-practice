import {judge} from './runner.js'
for(const file of ['problems.js','debugging.js']){
  const {default:bank}=await import('./'+file)
  for(const p of bank){
    if(process.argv[2] && p.id<Number(process.argv[2]))continue
    for(const lang of ['c','mips']){
      const result=await judge(p,{code:p.solution[lang],mode:'submit',lang})
      console.log(p.id,lang,result.status,result.passed+'/'+result.total)
      if(result.status!=='Accepted'){
        console.error(result.cases.find(c=>!c.ok))
        process.exitCode=1
      }
    }
  }
}
