import {mkdir, readFile, rename, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {judge} from './runner.js'
import problems from './problems.js'
import practical from './practical.js'
import fileLab from './file-lab.js'
import cTrack from './c-track.js'
import mipsTrack from './mips-track.js'

const folder = process.env.PRACTICE_DATA || '.practice'
const file = join(folder, 'questions.json')
export const catalog = [...problems, ...practical, ...cTrack, ...mipsTrack, ...fileLab]
try {
  catalog.push(...JSON.parse(await readFile(file, 'utf8')))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

export function preview(batch) {
  return batch.map(({title,difficulty,topic,examples,tests,hints,solution,starter})=>({
    title,difficulty,topic,examples:examples.length,tests:tests.length,hints:hints.length,solution,starter
  }))
}

export async function verifyAndSave(batch, cancelled) {
  for (const p of batch) {
    for (const lang of ['c','mips']) {
      if (cancelled()) return {error:'Import cancelled'}
      const result = await judge(p, {mode:'submit', lang, code:p.solution[lang]})
      const failed = result.cases.findIndex(c => !c.ok)
      if (failed >= 0) {
        const c = result.cases[failed]
        const label = failed < p.examples.length ? 'example '+(failed+1) : 'test '+(failed+1-p.examples.length)
        const message = c.error || 'Expected '+JSON.stringify(c.expected.trimEnd())+', got '+JSON.stringify(c.actual)
        return {error:p.title+' · '+lang.toUpperCase()+' · '+label+' · '+result.status+'\n'+message.slice(0,1200)}
      }
    }
  }
  if (cancelled()) return {error:'Import cancelled'}
  const saved = catalog.filter(p=>p.custom)
  const first = Math.max(1000,saved.at(-1)?.id ?? 0)+1
  const added = batch.map((p,i)=>({...p,id:first+i,custom:true}))
  await mkdir(folder,{recursive:true,mode:0o700})
  const temp = file+'.'+process.pid+'.tmp'
  await writeFile(temp, JSON.stringify([...saved,...added]),{mode:0o600,flush:true})
  await rename(temp,file)
  catalog.push(...added)
  return {ids:added.map(p=>p.id)}
}
