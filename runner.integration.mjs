import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execute,judge} from './runner.js'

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

test('passes real argv and preserves exact fixture bytes when judging a report', async ()=>{
  const code = String.raw`
#include <stdio.h>

int main(int argc, char *argv[]) {
    FILE *in = fopen("input.txt", "rb");
    FILE *out = fopen("report.txt", "w");
    if (!out) return 1;
    fprintf(out, "%d\n", argc);
    for (int i = 1; i < argc; i++) fprintf(out, "<%s>\n", argv[i]);
    if (!in) {
        fputs("missing", out);
    } else {
        int c;
        while ((c = fgetc(in)) != EOF) fprintf(out, "%02x ", (unsigned int)c);
        fclose(in);
    }
    puts("This is stdout");
    return fclose(out) == EOF;
}`;
  const examples = [
    {input:'',args:['two words','', '"quoted"','$(false)'],fixture:' a\nB',
      output:'5\n<two words>\n<>\n<"quoted">\n<$(false)>\n20 61 0a 42'},
    {input:'',args:[],fixture:'',output:'1'},
    {input:'',args:[],output:'1\nmissing'},
  ];
  const result = await judge({examples,outputFile:true},{mode:'run',lang:'c',code});
  assert.equal(result.status,'Accepted',JSON.stringify(result.cases));

  const missing = await execute('c','int main(void){return 0;}','',{outputFile:true});
  assert.equal(missing.status,'Runtime Error');
  assert.match(missing.error,/did not create report.txt/);
});

test('diagnostics preserve successful warnings and catch a leaked allocation', async()=>{
  const ok=await execute('c','int main(void){ int unused; return 0; }','',{diagnostics:true})
  assert.match(ok.warnings,/unused variable/)
  const leak=await execute('c','#include <stdlib.h>\nint main(void){ char *p=malloc(20); p[0]=1; }','',{diagnostics:true})
  assert.equal(leak.status,'Runtime Error')
  assert.match(leak.error,/LeakSanitizer/)
  assert.match(leak.error,/main.c:2/)
})

test('MARS trace records real register changes and stack writes',async()=>{
  const {trace}=await import('./trace.js')
  const result=await trace(`.text
main: li $t0, 0
  addiu $t0, $t0, 42
  sw $t0, 0($sp)
  li $v0, 10
  syscall`,'')
  assert.equal(result.error,undefined)
  assert.equal(result.frames[0].regs[8],0)
  const last=result.frames.at(-1)
  assert.equal(last.regs[8],42)
  assert.ok(last.memory.some(([address,value])=>address===last.regs[29] && value===42))
})
