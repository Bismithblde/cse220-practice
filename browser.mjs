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
  await page.getByRole('button', { name: /^1 \/ \d+ Solved$/ }).waitFor();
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
  assert.equal(await tests.getByRole('button', { name: 'Custom', exact: true }).count(), 0);

  const code = problem.solution.c;
  await page.locator('#editor .cm-content').fill(code);
  const result = await checkExecution(page, problem, { action: 'Run', lang: 'c', mode: 'run', code, status: 'Accepted' });
  assert.deepEqual(result.cases[0].args, problem.examples[0].args);
  assert.equal(result.cases[0].actual, problem.examples[0].output.trimEnd());

  await page.getByRole('button', { name: 'Problem List', exact: true }).click();
  await page.getByRole('button', { name: `${problems[0].id}. ${problems[0].title}, Unsolved`, exact: true }).click();
  assert.equal(await language.inputValue(), 'mips');
});
