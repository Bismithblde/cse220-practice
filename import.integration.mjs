import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {parseBatch} from './imports.js'

test('reject a bad batch atomically and persist a verified prompt example across reloads',async t=>{
  process.env.PRACTICE_DATA = await mkdtemp(join(tmpdir(),'practice220-'))
  t.after(()=>rm(process.env.PRACTICE_DATA,{recursive:true,force:true}))
  const {verifyAndSave,catalog}=await import('./catalog.js')
  const prompt=await readFile('prompt.txt','utf8')
  const example=prompt.slice(prompt.lastIndexOf('{"problems":'))
  const [p]=parseBatch(example,catalog)
  const bad=structuredClone(p)
  bad.title='Inconsistent answer'
  bad.tests[0].output='incorrect'
  const before=catalog.length
  const result=await verifyAndSave([p,bad],()=>false)
  assert.match(result.error,/Inconsistent answer · C · test 1 · Wrong Answer/)
  assert.equal(catalog.length,before)
  assert.equal((await import('./catalog.js?failed')).catalog.length,before)
  const {ids}=await verifyAndSave([p],()=>false)
  assert.deepEqual(ids,[1001])
  const saved=(await import('./catalog.js?success')).catalog.at(-1)
  assert.deepEqual(saved,{...p,id:1001,custom:true})
  assert.throws(()=>parseBatch(example,[saved]),/duplicate title/)
})
