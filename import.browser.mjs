import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';

const baseURL = new URL(process.env.PRACTICE_URL || 'http://localhost:4221');
const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH;

async function catalog(page) {
  const response = await page.request.get('/api/problems');
  assert.equal(response.status(), 200);
  return response.json();
}

async function selectProblem(page, problem) {
  await page.getByRole('button', { name: 'Problem List', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Problem List' });
  await dialog.getByRole('button', { name: `${problem.id}. ${problem.title}, Unsolved`, exact: true }).click();
  await page.getByRole('heading', { name: `${problem.id}. ${problem.title}`, exact: true }).waitFor();
}

function expectResponse(page, path, click, timeout = 10_000) {
  return Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === path, { timeout }),
    click(),
  ]).then(([response]) => response);
}

test('previews and confirms a two-problem import, then practices from the saved bank', { timeout: 150_000 }, async t => {
  assert.ok(['localhost', '127.0.0.1'].includes(baseURL.hostname) && baseURL.port === '4221',
    'run against the isolated test server on port 4221 with a temporary PRACTICE_DATA directory');
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL: baseURL.href, viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  page.setDefaultTimeout(10_000);

  const initial = await catalog(page);
  assert.ok(initial.length >= 2 && initial.every(problem => !problem.custom), 'start with an empty custom bank');
  const tests = [
    [{ input: '7\n', output: '3\n' }, { input: '16\n', output: '1\n' }],
    [{ input: '255\n', output: '-1\n' }, { input: '0\n', output: '0\n' }],
  ];
  const literal = '<strong>shown literally</strong>';
  const fixtures = initial.slice(0, 2).map(({ id, ...problem }, index) => ({
    ...problem,
    title: `Import smoke ${index + 1} ${problem.title}`,
    description: index === 1 ? `${problem.description}\n\n${literal}` : problem.description,
    tests: tests[index],
  }));
  const raw = '```json\n' + JSON.stringify(fixtures, null, 2) + '\n```';
  const executionRequests = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && ['/api/import', '/api/run'].includes(path)) executionRequests.push(path);
  });

  await page.goto('/');
  await page.getByRole('heading', { name: `${initial[0].id}. ${initial[0].title}`, exact: true }).waitFor();
  const promptResponse = await expectResponse(page, '/api/prompt', () =>
    page.getByRole('button', { name: 'Import', exact: true }).click());
  assert.equal(promptResponse.status(), 200);
  assert.match(promptResponse.headers()['content-type'], /^text\/plain\b/);
  const prompt = await promptResponse.text();
  assert.match(prompt, /ask a short set of questions/i);
  const dialog = page.getByRole('dialog', { name: 'Import problems' });
  await dialog.getByRole('button', { name: 'Copy prompt' }).click();
  await dialog.getByText('Prompt copied', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), prompt);

  const paste = dialog.getByRole('textbox', { name: 'Problem JSON' });
  const preview = dialog.getByRole('button', { name: 'Preview', exact: true });
  await paste.fill('Which topics should these questions cover?');
  const invalid = await expectResponse(page, '/api/preview', () => preview.click());
  assert.equal(invalid.status(), 400);
  await dialog.getByRole('alert').getByText(/Invalid JSON/).waitFor();

  await paste.fill(raw);
  const previewResponse = await expectResponse(page, '/api/preview', () => preview.click());
  const previewBody = await previewResponse.json();
  assert.equal(previewResponse.status(), 200, previewBody.error);
  for (const [index, problem] of fixtures.entries()) {
    assert.equal(previewBody.problems[index].title, problem.title);
    assert.equal(previewBody.problems[index].tests, problem.tests.length);
    assert.equal(previewBody.problems[index].hints, problem.hints.length);
  }
  await dialog.getByRole('heading', { name: 'Review 2 problems' }).waitFor();
  assert.deepEqual(executionRequests, [], 'preview never calls an execution endpoint');
  assert.equal((await catalog(page)).length, initial.length, 'preview leaves the bank untouched');

  const importedResponse = await expectResponse(page, '/api/import', () =>
    dialog.getByRole('button', { name: 'Verify & import' }).click(), 90_000);
  assert.equal(importedResponse.status(), 200, 'confirmed import succeeded');
  assert.deepEqual(executionRequests, ['/api/import']);
  await page.getByRole('heading', { name: `1001. ${fixtures[0].title}`, exact: true }).waitFor();
  const added = (await catalog(page)).filter(problem => problem.custom);
  assert.deepEqual(added.map(({ id, title }) => ({ id, title })),
    fixtures.map(({ title }, index) => ({ id: 1001 + index, title })));

  await selectProblem(page, added[1]);
  await page.getByText(literal, { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Hints', exact: true }).click();
  await page.getByRole('button', { name: /^Reveal hint 1 / }).click();
  await page.getByText(added[1].hints[0], { exact: true }).waitFor();
  await page.locator('#editor .cm-content').fill(added[1].solution.c);
  const submit = await expectResponse(page, '/api/run', () =>
    page.getByRole('button', { name: 'Submit', exact: true }).click(), 45_000);
  assert.equal(submit.status(), 200);
  assert.equal((await submit.json()).status, 'Accepted');
  await page.getByRole('heading', { name: 'Accepted', exact: true }).waitFor();

  await page.reload();
  await page.getByRole('heading', { name: `${added[1].id}. ${added[1].title}`, exact: true }).waitFor();
  await page.getByRole('button', { name: `C · 1 / ${initial.filter(p=>p.starter.c).length + 2} Solved`, exact: true }).waitFor();
  await selectProblem(page, added[0]);
  await page.getByRole('button', { name: 'Hints', exact: true }).click();
  await page.getByRole('button', { name: /^Reveal hint 1 / }).click();
  await page.getByText(added[0].hints[0], { exact: true }).waitFor();

  const exported = await page.request.get('/api/export');
  assert.equal(exported.status(), 200);
  assert.match(exported.headers()['content-disposition'], /^attachment\b/);
  assert.deepEqual((await exported.json()).problems, fixtures);
});
