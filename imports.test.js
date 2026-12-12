import assert from 'node:assert/strict';
import test from 'node:test';
import { parseBatch } from './imports.js';
import problems from './problems.js';

const [first, second] = problems;
const parse = (data, existing = []) => parseBatch(JSON.stringify(data), existing);
const withoutIds = problems.map(({ id, ...problem }) => problem);

test('all built-ins round-trip without IDs in either batch format', () => {
  assert.deepEqual(parse(problems), withoutIds);
  assert.deepEqual(parse({ problems }), withoutIds);
  for (const lang of ['json', 'JSON', '']) {
    const raw = '  ```' + lang + '\r\n' + JSON.stringify(first) + '\r\n```  ';
    assert.deepEqual(parseBatch(raw, []), [withoutIds[0]]);
  }
});

test('only allowlisted fields survive at every level', () => {
  const source = structuredClone(first);
  source.custom = true;
  source.starter.js = 'extra';
  source.solution.extra = {};
  source.examples[0].actual = 'forged';
  source.tests[0].explanation = 'hidden';
  source.hints.push('<b>literal text</b>');
  const raw = JSON.stringify(source).replace('{', '{"__proto__":{"custom":true},');
  assert.deepEqual(parseBatch(raw, []), [{ ...withoutIds[0], hints: source.hints }]);
});

test('rejects prose, executable syntax, partial fences and malformed envelopes', () => {
  for (const raw of [null, '', 'null', 'Here is JSON: {}', '({problems: []})', '```json\n{}']) {
    assert.throws(() => parseBatch(raw, []), /JSON|object/);
  }
  for (const problems of [null, {}, [], Array(11).fill(first)]) {
    assert.throws(() => parse({ problems }), /problems.*1 to 10/);
  }
});

test('normalized titles must be unique across the catalog and the entire batch', () => {
  const copy = { ...first, title: '  ＣＯＵＮＴ  set\tBits ' };
  assert.throws(() => parse(copy, [first]), /Problem 1.*duplicate title/);
  assert.throws(() => parse([first, second, copy]), /Problem 3.*duplicate title/);
});

test('stdin preserves whitespace and normalizes line endings before duplicate checks', () => {
  const entry = input => ({ input, output: '0' });
  const source = { ...first, examples: [entry('')], tests: ['\n', ' a ', 'a\r\nb\r\n\r\n'].map(entry) };
  const [p] = parse(source);
  assert.equal(p.examples[0].input, '');
  assert.deepEqual(p.tests.map(t => t.input), ['\n', ' a \n', 'a\nb\n\n']);
  for (const duplicate of ['', ' a \r\n', 'a\nb\n\n']) {
    const tests = [...source.tests, entry(duplicate)];
    assert.throws(() => parse({ ...source, tests }), /tests\[3\].input duplicates/);
  }
});

test('invalid nested fields identify the problem and field', () => {
  for (const [field, value] of Object.entries({
    title: '  ', difficulty: 'easy', description: null, topic: 3,
    constraints: [], examples: Array(4).fill({}), tests: [{}],
    hints: ['one', 'two'], starter: null, solution: { c: 'ok', mips: 'x\0' },
  })) {
    assert.throws(() => parse([first, { ...second, [field]: value }]),
      new RegExp('Problem 2[.]' + field));
  }
  for (const example of [{ input: 5, output: '1' }, { input: '', output: 0 },
    { input: '', output: '1', explanation: ' ' }]) {
    assert.throws(() => parse({ ...first, examples: [example] }), /examples\[0\]/);
  }
});

test('UTF-8 budgets cover programs and normalized case data', () => {
  const code = 'é'.repeat(6144);
  const input = 'x'.repeat(4095);
  const output = 'é'.repeat(2048);
  const source = { ...first, starter: { c: code, mips: code }, examples: [{ input, output }] };
  assert.equal(parse(source)[0].examples[0].input, input + '\n');
  assert.throws(() => parse({ ...source, solution: { c: code, mips: code + 'x' } }), /solution.mips.*12288/);
  assert.throws(() => parse({ ...source, examples: [{ input: input + 'x', output }] }), /input.*4096/);
  assert.throws(() => parse({ ...source, examples: [{ input, output: output + 'x' }] }), /output.*4096/);
});
