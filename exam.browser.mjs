import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';

const baseURL = 'http://127.0.0.1:4238';
const wrongAnswer = '#include <stdio.h>\nint main(void) { puts("wrong answer"); return 0; }\n';

async function openExam(page) {
  await page.getByRole('button', { name: 'Mock exam', exact: true }).click();
  const exam = page.getByRole('dialog', { name: 'Mock practical' });
  await exam.waitFor();
  return exam;
}

function problemPicker(exam, number) {
  return exam.getByRole('combobox', { name: `Problem for question ${number}`, exact: true });
}

function selectedTitle(picker) {
  return picker.evaluate(select => select.selectedOptions[0].textContent);
}

async function finishExam(page, exam, attempts) {
  const confirmation = page.waitForEvent('dialog').then(async dialog => {
    const message = dialog.message();
    await dialog.accept();
    return message;
  });
  const [message] = await Promise.all([
    confirmation,
    exam.getByRole('button', { name: 'Finish', exact: true }).click(),
  ]);
  assert.match(message, new RegExp(`${attempts}/${attempts} attempted`));
  await exam.getByRole('button', { name: 'New exam', exact: true }).waitFor({ timeout: 45_000 });
}

test('grades the default mock exam, restores drafts and review, and retries the missed question', { timeout: 120_000 }, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(10_000);

  const response = await page.request.get('/api/problems');
  assert.equal(response.status(), 200);
  const catalog = await response.json();
  assert.ok(catalog.length && catalog.every(problem => !problem.custom),
    'start the isolated server on port 4238 with an empty PRACTICE_DATA directory');

  await page.goto('/');
  const exam = await openExam(page);
  const languages = ['c', 'c', 'mips'];
  assert.equal(await exam.getByRole('combobox', { name: /^Language for question / }).count(), 3);
  const questions = [];
  for (const [index, lang] of languages.entries()) {
    const number = index + 1;
    const language = exam.getByRole('combobox', { name: `Language for question ${number}`, exact: true });
    assert.equal(await language.inputValue(), lang);
    const title = await selectedTitle(problemPicker(exam, number));
    const problem = catalog.find(problem => problem.title === title);
    assert.ok(problem?.solution[lang], `question ${number} has a ${lang} reference solution`);
    questions.push(problem);
  }
  assert.equal(new Set(questions.map(problem => problem.id)).size, 3);

  await exam.getByRole('button', { name: 'Start exam', exact: true }).click();
  await exam.getByRole('timer').getByText(/^\d+:\d{2}$/).waitFor();
  const answers = [wrongAnswer, questions[1].solution.c, questions[2].solution.mips];
  const answer = lang => exam.getByRole('textbox', { name: `${lang.toUpperCase()} answer`, exact: true });
  const questionTab = number => exam.getByRole('button', { name: new RegExp(`^Q${number}( ✓)?$`) });
  for (const [index, code] of answers.entries()) {
    await questionTab(index + 1).click();
    await exam.getByRole('heading', { name: questions[index].title, exact: true }).waitFor();
    const field = answer(languages[index]);
    assert.equal(await field.inputValue(), '');
    await field.fill(code);
  }
  await exam.getByText('3/3 attempted', { exact: true }).waitFor();

  await page.reload();
  await openExam(page);
  assert.equal(await questionTab(3).getAttribute('aria-pressed'), 'true');
  await exam.getByText('3/3 attempted', { exact: true }).waitFor();
  assert.equal(await answer('mips').inputValue(), answers[2]);
  for (const index of [0, 1]) {
    await questionTab(index + 1).click();
    assert.equal(await answer('c').inputValue(), answers[index]);
  }

  await finishExam(page, exam, 3);
  assert.equal(await exam.getByRole('heading').first().textContent(), '2 / 3 accepted');
  for (const [index, problem] of questions.entries()) {
    const card = exam.locator('.mx-result').filter({ has: page.getByRole('heading', { name: problem.title, exact: true }) });
    const status = await card.locator('strong').textContent();
    if (index === 0) {
      assert.match(status, /^Wrong Answer · 0\/[1-9]\d* tests$/);
      await card.getByText(/Your output\s+wrong answer/).waitFor();
    } else {
      assert.match(status, /^Accepted · ([1-9]\d*)\/\1 tests$/);
    }
  }

  await page.reload();
  await openExam(page);
  await exam.getByRole('heading', { name: '2 / 3 accepted', exact: true }).waitFor();
  await exam.getByRole('button', { name: 'Retry mistakes', exact: true }).click();
  assert.equal(await exam.getByRole('combobox', { name: /^Problem for question / }).count(), 1);
  assert.equal(await exam.getByRole('combobox', { name: 'Language for question 1', exact: true }).inputValue(), 'c');
  assert.equal(await selectedTitle(problemPicker(exam, 1)), questions[0].title);
  await exam.getByRole('button', { name: 'Start exam', exact: true }).click();
  assert.equal(await answer('c').inputValue(), '');
  await answer('c').fill(questions[0].solution.c);
  await finishExam(page, exam, 1);
  assert.equal(await exam.getByRole('heading').first().textContent(), '1 / 1 accepted');
  assert.equal(await exam.getByRole('button', { name: 'Retry mistakes', exact: true }).count(), 0);
});
