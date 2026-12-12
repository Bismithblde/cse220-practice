import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execute} from './runner.js'

test('compiler vs simulator errors and MARS zero-exit instruction limit',async()=>{
  const compile=await execute('c','int main(void){ return invalid; }','')
  assert.equal(compile.status,'Compile Error')
  assert.match(compile.error,/invalid/)
  const runtime=await execute('mips','main: lw $t0, 1($zero)','')
  assert.equal(runtime.status,'Runtime Error')
  assert.doesNotMatch(runtime.error,/Created user preferences/)
  assert.equal((await execute('mips','main: j main','')).status,'Time Limit Exceeded')
})
test('large C output is bounded', async()=>{
  const result=await execute('c','#include <stdio.h>\nint main(void){for(int i=0;i<50000;i++) putchar(65);}','')
  assert.equal(result.status,'Output Limit Exceeded')
  assert.ok(result.actual.length<=32768)
})
test('C returning 125 is a program error, not a Podman failure',async()=>{
  const result=await execute('c','int main(void){return 125;}','')
  assert.equal(result.status,'Runtime Error')
  assert.match(result.error,/125/)
})
