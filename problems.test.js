import assert from 'node:assert/strict';
import test from 'node:test';
import problems from './problems.js';

const sum = values => values.reduce((total, value) => total + value, 0);

// Small inputs let us check the recursive and linear solutions by brute force.
function bestSubset(values) {
  let best = 0;
  for (let mask = 1; mask < 2 ** values.length; mask++) {
    if (mask & (mask << 1)) continue;
    best = Math.max(best, sum(values.filter((_, i) => mask & (1 << i))));
  }
  return best;
}

function balanced(text) {
  let previous;
  do {
    previous = text;
    text = text.replace(/\(\)|\[\]/g, '');
  } while (previous !== text);
  return text.length === 0;
}

function expected(id, input) {
  const line = input.slice(0, -1);
  const [n, ...a] = line.split('\n').map(Number);
  if ([3, 6, 10].includes(id)) assert.equal(n, a.length);
  switch (id) {
    case 1: return n.toString(2).replaceAll('0', '').length;
    case 2: return Int8Array.of(n)[0];
    case 3: return a.filter((v, i) => v > a[i - 1] && v > a[i + 1]).length;
    case 4: return line.match(/[a-z]+/gi)?.length ?? 0;
    case 5: return Math.max(...(n >>> 0).toString(2).split('0').map(run => run.length));
    case 6: return a.findIndex((_, i) => sum(a.slice(0, i)) === sum(a.slice(i + 1)));
    case 7: return /^[0-9a-f]+$/i.test(line) ? Number.parseInt(line, 16) : -1;
    case 8:
      for (let d = Math.max(n, a[0]); d > 0; d--) {
        if (n % d === 0 && a[0] % d === 0) return d;
      }
      break;
    case 9: return Number(balanced(line));
    case 10: return bestSubset(a);
  }
  assert.fail(`Missing answer check for problem ${id}`);
}

test('catalog has stable IDs and distinct titles', () => {
  assert.deepEqual(problems.map(p => p.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(problems[0].title, 'Count Set Bits');
  assert.equal(new Set(problems.map(p => p.title)).size, problems.length);
});

for (const p of problems) {
  test(p.title, () => {
    assert.ok(['Easy', 'Medium', 'Hard'].includes(p.difficulty));
    assert.ok(p.constraints.length && p.hints.length >= 3);
    for (const text of [p.title, p.topic, p.description, ...p.constraints, ...p.hints]) {
      assert.equal(typeof text, 'string');
      assert.ok(text.trim());
    }
    assert.match(p.hints.join(' '), /\bC\b/);
    assert.match(p.hints.join(' '), /\bMIPS\b/);
    for (const lang of ['c', 'mips']) {
      assert.match(p.starter[lang], /TODO/);
      assert.doesNotMatch(p.solution[lang], /TODO/);
      for (const program of [p.starter, p.solution]) {
        assert.match(program[lang], lang === 'c' ? /int main\(/ : /^main:/m);
      }
    }
    assert.equal(p.examples.length, 2);
    assert.ok(p.tests.length >= 3 && p.tests.length <= 5);
    const cases = [...p.examples, ...p.tests];
    assert.equal(new Set(cases.map(c => c.input)).size, cases.length);
    for (const { input, output } of cases) {
      assert.match(input, /\n$/);
      assert.equal(output, expected(p.id, input) + '\n', JSON.stringify(input));
    }
  });
}
