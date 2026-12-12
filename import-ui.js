const $ = id => document.getElementById(id);

export function setupImport({add, onImported}) {
  const dialog = $('importer');
  const raw = $('raw');
  const error = $('importError');
  const pending = $('pending');
  let reviewed;
  let prompt;

  function stage(review) {
    $('review').hidden = $('back').hidden = $('verify').hidden = !review;
    $('compose').hidden = $('preview').hidden = review;
    error.textContent = '';
    dialog.scrollTop = 0;
    if (!review) reviewed = null;
  }
  stage(false);

  $('openImport').onclick = $('addProblems').onclick = () => {
    $('drawer').close();
    dialog.showModal();
    if (!prompt) loadPrompt();
  };

  async function loadPrompt() {
    $('copyPrompt').disabled = true;
    try {
      const response = await fetch('/api/prompt');
      if (!response.ok) throw new Error();
      prompt = await response.text();
      $('template').textContent = prompt;
      $('promptStatus').textContent = '';
    } catch {
      $('promptStatus').textContent = 'Prompt unavailable. Click Copy prompt to retry.';
    } finally {
      $('copyPrompt').disabled = false;
    }
  }
  $('copyPrompt').onclick = async () => {
    if (!prompt) await loadPrompt();
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      $('promptStatus').textContent = 'Prompt copied';
    } catch {
      $('promptDetails').open = true;
      window.getSelection().selectAllChildren($('template'));
      $('promptStatus').textContent = 'Press Ctrl+C or ⌘C to copy the selected prompt.';
    }
  };
  $('browse').onclick = () => $('jsonFile').click();
  $('jsonFile').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    lock(true);
    try {
      raw.value = await file.text();
      error.textContent = '';
    } catch {
      error.textContent = 'Unable to read the file. Try pasting its contents.';
    } finally {
      lock(false);
      raw.focus();
    }
  };
  raw.oninput = () => error.textContent = '';
  $('back').onclick = () => {
    stage(false);
    raw.focus();
  };

  function render(problems) {
    $('batchTitle').textContent = 'Review ' + problems.length + (problems.length === 1 ? ' problem' : ' problems');
    $('batch').replaceChildren();
    for (const p of problems) {
      const item = add($('batch'),'details');
      const summary = add(item,'summary');
      add(summary,'span',p.title);
      add(summary,'small',[p.difficulty,p.topic].join(' · '));
      const counts = ['examples','tests','hints'].map(name =>
        p[name] + ' ' + (p[name] === 1 ? name.slice(0,-1) : name));
      add(summary,'small',counts.join(' · '));
      for (const type of ['solution','starter']) {
        for (const lang of ['c','mips']) {
          const code = add(item,'details');
          add(code,'summary',lang.toUpperCase() + ' ' + type);
          add(code,'pre',p[type][lang]).tabIndex = 0;
        }
      }
    }
  }

  function lock(value) {
    for (const control of dialog.querySelectorAll('button:not(#copyPrompt),textarea')) control.disabled = value;
    if (value) dialog.dataset.locked = 'true';
    else delete dialog.dataset.locked;
  }
  dialog.oncancel = event => {
    if (dialog.dataset.locked) event.preventDefault();
  };

  async function request(verify) {
    const text = verify ? reviewed : raw.value;
    if (!text?.trim()) {
      error.textContent = 'Paste a reply or choose a file first.';
      raw.focus();
      return;
    }
    error.textContent = '';
    lock(true);
    const start = Date.now();
    function update() {
      pending.textContent = verify
        ? 'Verifying C and MIPS… ' + Math.floor((Date.now()-start)/1000) + 's elapsed · About 8s per problem'
        : 'Preparing preview…';
    }
    update();
    pending.scrollIntoView({block:'nearest'});
    const timer = setInterval(update,1000);
    try {
      const response = await fetch(verify ? '/api/import' : '/api/preview', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({raw:text}),
      });
      const data = await response.json();
      if (data.error || !response.ok) throw new Error(data.error || 'Request failed. Please retry.');
      if (verify) {
        onImported(data.ids[0]);
      } else {
        render(data.problems);
        reviewed = text;
        stage(true);
        $('batch').querySelector('summary').focus();
      }
    } catch (err) {
      error.textContent = err.message;
      error.scrollIntoView({block:'nearest'});
    } finally {
      clearInterval(timer);
      pending.textContent = '';
      lock(false);
    }
  }
  $('preview').onclick = () => request(false);
  $('verify').onclick = () => request(true);
}
