import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const baseURL = process.env.PRACTICE_URL || 'http://localhost:4220';
const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH;
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath });
});
after(async () => {
  await browser?.close();
});

async function openPractice(t) {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 1000 } });
  t.after(() => page.context().close());
  page.setDefaultTimeout(10_000);
  const [response] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/api/problems'),
    page.goto('/'),
  ]);
  assert.equal(response.status(), 200, 'problem catalog HTTP status');
  const problems = await response.json();
  assert.ok(Array.isArray(problems) && problems.length >= 2, 'problem catalog has multiple entries');
  return { page, problems };
}

function descriptionHeading(page, problem) {
  return page.getByRole('heading', { name: `${problem.id}. ${problem.title}`, exact: true });
}

async function checkExecution(page, problem, { action, lang, mode, code, status, input }) {
  const [response] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/api/run'
      && response.request().method() === 'POST', { timeout: 45_000 }),
    page.getByRole('button', { name: action, exact: true }).click(),
  ]);
  const payload = response.request().postDataJSON();
  assert.equal(payload.id, problem.id, `${action} selected problem`);
  assert.equal(payload.lang, lang, `${action} selected language`);
  assert.equal(payload.mode, mode, `${action} mode`);
  assert.ok(payload.code === code, `${action} sent the editor contents`);
  if (input !== undefined) assert.equal(payload.input, input, `${action} custom stdin`);
  assert.equal(response.status(), 200, `${action} HTTP status`);
  const result = await response.json();
  assert.equal(result.status, status, `${action} ${lang} verdict`);
  await page.getByRole('region', { name: 'Tests' }).getByRole('heading', { name: status, exact: true }).waitFor();
  return result;
}

const wrongC = '#include <stdio.h>\nint main(void) { puts("browser-smoke-wrong"); }\n';
const echoC = '#include <stdio.h>\nint main(void) { char line[80]; if (fgets(line, sizeof line, stdin)) fputs(line, stdout); }\n';

test('runs edited C, submits C and MIPS, and preserves a draft across navigation', { timeout: 150_000 }, async t => {
  const { page, problems: [problem, nextProblem] } = await openPractice(t);
  await descriptionHeading(page, problem).waitFor();
  const editor = page.locator('#editor .cm-content');
  const language = page.getByRole('combobox', { name: 'Programming language' });
  assert.equal(await language.inputValue(), 'c', 'C is selected on initial load');

  await editor.fill(wrongC);
  const wrong = await checkExecution(page, problem, {
    action: 'Run', lang: 'c', mode: 'run', code: wrongC, status: 'Wrong Answer',
  });
  assert.ok(wrong.passed < wrong.total, 'wrong C failed at least one example');

  for (const lang of ['c', 'mips']) {
    await language.selectOption(lang);
    const code = problem.solution[lang];
    await editor.fill(code);
    const result = await checkExecution(page, problem, {
      action: 'Submit', lang, mode: 'submit', code, status: 'Accepted',
    });
    assert.ok(result.total > 0, `${lang} submit judged cases`);
    assert.equal(result.passed, result.total, `${lang} submit passed every case`);
    if (lang === 'c') {
      await language.selectOption('mips');
      assert.match(await page.locator('#count').innerText(), /^MIPS · 0 /);
    }
  }

  await language.selectOption('c');
  await editor.fill(echoC);
  const input = 'browser-smoke-stdin\n';
  await page.getByRole('button', { name: 'Testcase', exact: true }).click();
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill(input);
  const custom = await checkExecution(page, problem, {
    action: 'Run', lang: 'c', mode: 'custom', code: echoC, status: 'Finished', input,
  });
  assert.equal(custom.cases[0].actual.trim(), input.trim(), 'custom execution echoed stdin');
  await page.locator('#console').getByText(input.trim(), { exact: true }).waitFor();

  await page.getByRole('button', { name: 'Next problem' }).click();
  await descriptionHeading(page, nextProblem).waitFor();
  assert.doesNotMatch(await editor.innerText(), /fgets\(line,/, 'next problem loads its own C draft');
  await page.getByRole('button', { name: 'Previous problem' }).click();
  await descriptionHeading(page, problem).waitFor();
  assert.match(await editor.innerText(), /fgets\(line,/, 'returning to the problem restores the C draft');
  await page.reload();
  await descriptionHeading(page, problem).waitFor();
  assert.match(await editor.innerText(), /fgets\(line,/, 'reloading restores the C draft');
  await page.getByRole('button', { name: /^C · 1 \/ \d+ Solved$/ }).waitFor();
  await page.click('[data-section=history]');
  await page.locator('#content summary').first().click();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Restore',exact:true}).click();
  assert.equal(await language.inputValue(),'mips');
  assert.match(await editor.innerText(),/jal solve/);
});

test('reveals each hint for every problem in the catalog', { timeout: 90_000 }, async t => {
  const { page, problems } = await openPractice(t);
  const content = page.locator('#content');
  const reveal = content.getByRole('button', { name: /^Reveal hint / });
  for (const [index, problem] of problems.entries()) {
    assert.ok(Array.isArray(problem.hints) && problem.hints.length > 0, `problem ${problem.id} includes hints`);
    await descriptionHeading(page, problem).waitFor();
    await page.getByRole('button', { name: 'Hints', exact: true }).click();
    for (const [hintIndex, hint] of problem.hints.entries()) {
      assert.ok(typeof hint === 'string' && hint.trim(), `problem ${problem.id} hint ${hintIndex + 1} has text`);
      const heading = content.getByRole('heading', { name: `Hint ${hintIndex + 1}`, exact: true });
      assert.equal(await heading.count(), 0, `problem ${problem.id} hint ${hintIndex + 1} starts hidden`);
      await reveal.click();
      await heading.waitFor();
      await content.getByText(hint, { exact: true }).waitFor();
    }
    assert.equal(await reveal.count(), 0, `problem ${problem.id} has revealed its last hint`);
    if (index < problems.length - 1) await page.getByRole('button', { name: 'Next problem' }).click();
  }
});

test('runs the final C project stage with argv, an input file and a graded report', { timeout: 60_000 }, async t => {
  const { page, problems } = await openPractice(t);
  const problem = problems.find(p => p.outputFile);
  assert.ok(problem, 'catalog includes a report-writing project stage');
  const language = page.getByRole('combobox', { name: 'Programming language' });
  await language.selectOption('mips');

  await page.getByRole('button', { name: 'Problem List', exact: true }).click();
  await page.getByRole('button', { name: `${problem.id}. ${problem.title}, Unsolved`, exact: true }).click();
  await descriptionHeading(page, problem).waitFor();
  assert.equal(await language.inputValue(), 'c');
  const tests = page.getByRole('region', { name: 'Tests' });
  await tests.getByText(/input\.txt/).first().waitFor();
  await tests.getByRole('button', { name: 'Custom', exact: true }).waitFor();

  const code = problem.solution.c;
  await page.locator('#editor .cm-content').fill(code);
  const result = await checkExecution(page, problem, { action: 'Run', lang: 'c', mode: 'run', code, status: 'Accepted' });
  assert.deepEqual(result.cases[0].args, problem.examples[0].args);
  assert.equal(result.cases[0].actual, problem.examples[0].output.trimEnd());
  await page.click('#testcase');
  await tests.getByRole('button',{name:'Custom'}).click();
  await page.getByLabel('input.txt contents').fill('Moon Room|Pixel Fox|100');
  await page.getByLabel('Case name').fill('Unterminated');
  await tests.getByRole('button',{name:'Save',exact:true}).click();
  const custom = await checkExecution(page,problem,{ action:'Run',lang:'c',mode:'custom',code,status:'Finished' });
  assert.equal(custom.cases[0].actual,'Pixel Fox|100\nMatches: 1\nTotal tickets: 100');
  await page.click('#testcase');
  await page.getByLabel('input.txt',{exact:true}).uncheck();
  const missing = await checkExecution(page,problem,{action:'Run',lang:'c',mode:'custom',code,status:'Finished'});
  assert.equal(missing.cases[0].actual,'INPUT UNAVAILABLE');

  await page.getByRole('button', { name: 'Problem List', exact: true }).click();
  await page.getByRole('button', { name: `${problems[0].id}. ${problems[0].title}, Unsolved`, exact: true }).click();
  assert.equal(await language.inputValue(), 'mips');
});

test('reference search, plain editor, filtered navigation and real MIPS stepping', {timeout:45000}, async t=>{
  const {page}=await openPractice(t)
  await page.click('#cheat')
  assert.equal(await page.locator('#references tbody tr').count(),95)
  await page.fill('#sheet input','0x41')
  assert.match(await page.locator('#references').innerText(),/65\s+0x41\s+A/)
  await page.fill('#sheet input','malloc')
  assert.equal(await page.locator('#references').innerText(),'No matching entries.')
  await page.getByRole('button',{name:'Instructions',exact:true}).click()
  assert.equal(await page.locator('.instruction-columns b').count(),60)
  await page.fill('#sheet input','jal')
  assert.match(await page.locator('#references').innerText(),/jal/)
  await page.click('#sheet .close')
  await page.click('#list')
  await page.click('[data-track=mips]')
  await page.fill('#query','byte')
  await page.locator('#items button').first().click()
  await page.click('#next')
  assert.match(await page.locator('h1').innerText(),/Sensor Byte/)
  assert.equal(await page.locator('#lang').inputValue(),'mips')
  const editor=page.locator('#editor .cm-content')
  await editor.fill('.text\nmain: li $t0, 42\nsw $t0, 0($sp)\nli $v0, 10\nsyscall')
  assert.equal(await editor.locator('.cm-line span').count(),0)
  await page.click('#debug')
  await page.waitForSelector('.db-lines [aria-current=step]',{timeout:20000})
  await page.click('.db-step')
  assert.equal(await page.locator('.db-source strong').textContent(),'After line 3')
  await page.click('.db-back')
  assert.equal(await page.locator('.db-source strong').textContent(),'After line 2')
})
