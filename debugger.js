import {createElement, Bug, X, SkipBack, StepBack, StepForward, Play, RotateCw} from 'lucide';

const names = 'zero at v0 v1 a0 a1 a2 a3 t0 t1 t2 t3 t4 t5 t6 t7 s0 s1 s2 s3 s4 s5 s6 s7 t8 t9 k0 k1 gp sp fp ra'.split(' ');
const hex = n => '0x' + (n >>> 0).toString(16).padStart(8, '0');

export function openDebugger({code, input = ''}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'mips-debug';
  dialog.setAttribute('aria-label', 'MIPS debugger');
  dialog.innerHTML = `
    <div class="db-head">
      <strong>MIPS debugger</strong>
      <button class="db-close" aria-label="Close debugger" title="Close (Esc)"></button>
    </div>
    <div class="db-controls">
      <button class="db-first" title="First step" aria-label="First step"></button>
      <button class="db-back" title="Step back (Left)">Back</button>
      <button class="db-step" title="Step forward (Right)">Step</button>
      <button class="db-run" title="Run to next breakpoint or end (F8)">Run</button>
      <span class="db-count" aria-live="polite"></span>
      <input type="range" min="0" value="0" aria-label="Trace position">
    </div>
    <div class="db-message" role="status"></div>
    <div class="db-body">
      <div class="db-source">
        <div class="db-bar"><strong>Source</strong><button class="db-clear" title="Clear all breakpoints" hidden></button>
          <span class="db-pc"></span></div>
        <div class="db-lines" aria-label="Source code"></div>
      </div>
      <div class="db-inspector">
        <div class="db-bar">
          <button aria-pressed="true">Registers</button>
          <button aria-pressed="false">Stack</button>
          <button aria-pressed="false">Data</button>
          <select aria-label="Value format"><option>Hex</option><option>Signed</option><option>Unsigned</option></select>
        </div>
        <div class="db-values" tabindex="0"></div>
      </div>
      <div class="db-io">
        <div><div class="db-bar"><strong>Stdin</strong><button class="db-reload">Rerun</button></div>
          <textarea aria-label="Stdin" spellcheck="false"></textarea></div>
        <div><div class="db-bar"><strong>Trace output</strong></div><pre tabindex="0"></pre></div>
      </div>
    </div>`;
  const get = selector => dialog.querySelector(selector);
  for (const [selector, icon] of Object.entries({
    '.db-head strong':Bug, '.db-close':X, '.db-first':SkipBack, '.db-back':StepBack,
    '.db-step':StepForward, '.db-run':Play, '.db-reload':RotateCw,
  })) get(selector).prepend(createElement(icon, {'aria-hidden':'true'}));

  const lines = get('.db-lines');
  const clear = get('.db-clear');
  const breaks = new Set();
  function toggle(line) {
    if (breaks.has(line)) breaks.delete(line);
    else breaks.add(line);
    lines.children[line-1].firstChild.setAttribute('aria-pressed', breaks.has(line));
    clear.hidden = !breaks.size;
    clear.textContent = `Clear (${breaks.size})`;
  }
  clear.onclick = () => breaks.forEach(toggle);
  // Keep long programs to one tab stop. Arrow keys move within the gutter.
  lines.onkeydown = event => {
    if (event.target === lines || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const row = event.target.parentElement;
    const next = event.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
    next?.firstChild.focus();
  };
  code.split(/\r\n?|\n/).forEach((text, index) => {
    const line = index + 1;
    const row = document.createElement('div');
    const gutter = document.createElement('button');
    gutter.tabIndex = index ? -1 : 0;
    gutter.onfocus = () => {
      lines.querySelector('button[tabindex="0"]').tabIndex = -1;
      gutter.tabIndex = 0;
    };
    gutter.textContent = line;
    gutter.title = `Toggle breakpoint on line ${line}`;
    gutter.setAttribute('aria-label', gutter.title);
    gutter.setAttribute('aria-pressed', 'false');
    gutter.onclick = () => toggle(line);
    row.append(gutter, text);
    lines.append(row);
  });

  const values = get('.db-values');
  const tabs = [...dialog.querySelectorAll('.db-inspector button')];
  const format = get('select');
  let frames = [], index = 0, tab = 0;
  function word(n) {
    return [hex(n), n | 0, n >>> 0][format.selectedIndex];
  }
  function inspect() {
    values.replaceChildren();
    values.classList.toggle('db-registers', tab === 0);
    const frame = frames[index], prev = frames[index-1];
    if (!frame) return;
    function entry(label, value, old) {
      const row = document.createElement('div');
      const key = document.createElement('span');
      key.textContent = label;
      row.append(key, String(word(value)));
      if (prev && (old == null || (old >>> 0) !== (value >>> 0))) {
        row.className = 'db-changed';
        row.title = old == null ? 'New in this frame' : `Previous value: ${word(old)}`;
      }
      values.append(row);
    }
    if (!tab) {
      names.forEach((name, i) => entry('$'+name, frame.regs[i], prev?.regs[i]));
      entry('HI', frame.hi, prev?.hi);
      entry('LO', frame.lo, prev?.lo);
    } else {
      const old = new Map(prev?.memory);
      const stack = tab === 1;
      const memory = frame.memory.filter(([address]) => ((address >>> 0) >= 0x70000000) === stack);
      memory.sort(([a],[b]) => stack ? b-a : a-b);
      for (const [address, value] of memory) {
        const sp = (address >>> 0) === (frame.regs[29] >>> 0);
        entry(hex(address) + (sp ? '  $sp' : ''), value, old.get(address));
      }
      if (!memory.length) values.textContent = 'No words captured';
    }
  }
  tabs.forEach((button, i) => button.onclick = () => {
    tab = i;
    tabs.forEach(item => item.setAttribute('aria-pressed', item === button));
    inspect();
    values.scrollTop = 0;
  });
  format.onchange = inspect;

  const range = get('input'), first = get('.db-first'), back = get('.db-back');
  const step = get('.db-step'), run = get('.db-run');
  let active;
  function show(position) {
    index = position;
    const frame = frames[index];
    const focused = document.activeElement;
    first.disabled = back.disabled = !index;
    step.disabled = run.disabled = index >= frames.length-1;
    if ([back, first, step, run].includes(focused) && focused.disabled && frames.length > 1)
      (index ? back : step).focus();
    range.disabled = frames.length < 2;
    range.max = Math.max(0, frames.length-1);
    range.value = index;
    get('.db-count').textContent = frame ? `${index+1} / ${frames.length}` : '—';
    get('.db-source strong').textContent = frame ? 'After line ' + frame.line : 'Source';
    get('.db-pc').textContent = frame ? 'PC ' + hex(frame.pc) : '';
    active?.removeAttribute('aria-current');
    active = lines.children[frame?.line-1];
    if (active) {
      active.setAttribute('aria-current','step');
      if (active.offsetTop < lines.scrollTop || active.offsetTop + active.offsetHeight > lines.scrollTop + lines.clientHeight)
        lines.scrollTop = active.offsetTop - lines.clientHeight / 3;
    }
    inspect();
  }
  range.oninput = () => show(range.valueAsNumber);
  first.onclick = () => show(0);
  back.onclick = () => show(index-1);
  step.onclick = () => show(index+1);
  run.onclick = () => {
    let next = index+1;
    while (next < frames.length-1 && !breaks.has(frames[next].line)) next++;
    show(next);
  };
  dialog.onkeydown = event => {
    if (event.target.matches('input,select,textarea') || event.altKey || event.metaKey || event.ctrlKey) return;
    const button = {ArrowLeft:back, ArrowRight:step, F8:run}[event.key];
    if (button instanceof HTMLButtonElement) {
      event.preventDefault();
      button.click();
    }
  };

  const stdin = get('textarea'), reload = get('.db-reload'), message = get('.db-message');
  const controller = new AbortController();
  stdin.value = input;
  async function trace() {
    reload.disabled = stdin.disabled = true;
    frames = [];
    show(0);
    message.textContent = 'Recording trace…';
    get('pre').textContent = '';
    try {
      const response = await fetch('/api/trace', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({code, input:stdin.value}), signal:controller.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Trace failed (HTTP ${response.status})`);
      frames = result.frames || [];
      get('pre').textContent = result.output || '';
      message.textContent = [result.error, result.truncated && 'Trace truncated',
        !frames.length && !result.error && 'No instructions recorded'].filter(Boolean).join(' · ');
      show(0);
    } catch (error) {
      message.textContent = error.message;
    } finally {
      reload.disabled = stdin.disabled = false;
    }
  }
  reload.onclick = trace;
  get('.db-close').onclick = () => dialog.close();
  dialog.onclose = () => {
    controller.abort();
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  trace();
}
