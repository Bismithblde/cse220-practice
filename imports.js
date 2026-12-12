const KiB = 1024;

function record(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${path} must be an object.`);
  }
  return value;
}

function list(value, path, min, max) {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw new Error(`${path} must be an array with ${min} to ${max} items.`);
  }
  return value;
}

function text(value, path, max, allowEmpty = false) {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim())) {
    throw new Error(`${path} must be a ${allowEmpty ? 'string' : 'nonempty string'}.`);
  }
  if (value.includes('\0') || !value.isWellFormed()) {
    throw new Error(`${path} contains a null byte or invalid Unicode.`);
  }
  if (Buffer.byteLength(value) > max) {
    throw new Error(`${path} exceeds ${max} UTF-8 bytes.`);
  }
  return value;
}

function titleKey(title) {
  return title.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

function parseProblem(value, index, titles) {
  const path = `Problem ${index + 1}`;
  const p = record(value, path);
  const title = text(p.title, path + '.title', 160).trim();
  const key = titleKey(title);
  if (titles.has(key)) throw new Error(`${path} has a duplicate title “${title}”.`);
  titles.add(key);

  if (!['Easy', 'Medium', 'Hard'].includes(p.difficulty)) {
    throw new Error(`${path}.difficulty must be Easy, Medium or Hard.`);
  }

  function strings(name, min, max) {
    const field = path + '.' + name;
    return list(p[name], field, min, max).map((s, i) =>
      text(s, field + '[' + i + ']', 1024).trim());
  }

  function programs(name) {
    const field = path + '.' + name;
    const code = record(p[name], field);
    return {
      c: text(code.c, field + '.c', 12 * KiB),
      mips: text(code.mips, field + '.mips', 12 * KiB),
    };
  }

  const inputs = new Map();
  function cases(name, min, max) {
    const field = path + '.' + name;
    return list(p[name], field, min, max).map((item, i) => {
      const at = field + '[' + i + ']';
      record(item, at);
      let input = text(item.input, at + '.input', 4 * KiB, true).replace(/\r\n?/g, '\n');
      // Keep blank lines and leading spaces. Empty stdin differs from a blank line.
      if (input && !input.endsWith('\n')) input += '\n';
      if (Buffer.byteLength(input) > 4 * KiB) {
        throw new Error(`${at}.input exceeds 4096 bytes including the final newline.`);
      }
      if (inputs.has(input)) {
        throw new Error(`${at}.input duplicates ${inputs.get(input)}.input.`);
      }
      inputs.set(input, at);
      const output = text(item.output, at + '.output', 4 * KiB).replace(/\r\n/g, '\n');
      const result = { input, output };
      if (name === 'examples' && Object.hasOwn(item, 'explanation')) {
        result.explanation = text(item.explanation, at + '.explanation', 2048).trim();
      }
      return result;
    });
  }

  return {
    title,
    difficulty: p.difficulty,
    topic: text(p.topic, path + '.topic', 96).trim(),
    description: text(p.description, path + '.description', 8 * KiB).trim(),
    constraints: strings('constraints', 1, 12),
    examples: cases('examples', 1, 3),
    tests: cases('tests', 2, 6),
    starter: programs('starter'),
    hints: strings('hints', 3, 5),
    solution: programs('solution'),
  };
}

export function parseBatch(raw, existing = []) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('Paste the JSON reply first.');
  let source = raw.trim();
  if (source.startsWith('```')) {
    const fence = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```$/i.exec(source);
    if (!fence) throw new Error('Paste one complete JSON code block without surrounding prose.');
    source = fence[1];
  }
  let data;
  try {
    data = JSON.parse(source);
  } catch {
    throw new Error('Invalid JSON. Paste only the JSON object or array, optionally in a JSON code block.');
  }
  let batch = data;
  if (!Array.isArray(data)) {
    record(data, 'Reply');
    batch = Object.hasOwn(data, 'problems') ? data.problems : [data];
  }
  const titles = new Set(existing.map(p => titleKey(p.title)));
  return list(batch, 'problems', 1, 10).map((p, index) => parseProblem(p, index, titles));
}
