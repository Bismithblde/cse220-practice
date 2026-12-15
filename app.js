import {openDebugger} from './debugger.js'
import {openExam} from './exam.js'
import {customPanel,difference,openSheet} from './study.js'
import {setupImport} from './import-ui.js';
import {createEditor} from './editor.js';
import {
  createElement, List, ChevronLeft, ChevronRight, Play, CloudUpload, Keyboard,
  FileText, Lightbulb, BookOpen, History, CodeXml, Maximize, Minimize, ChevronDown,
  Copy, RotateCcw, SquareCheck, Terminal, X, Search, Tag, CircleCheck, Circle, Plus,
} from 'lucide';

const icons = {List, ChevronLeft, ChevronRight, Play, CloudUpload, Keyboard, FileText,
  Lightbulb, BookOpen, History, CodeXml, Maximize, Minimize, ChevronDown, Copy,
  RotateCcw, SquareCheck, Terminal, X, Search, Tag, CircleCheck, Circle, Plus};
const $ = id => document.getElementById(id);
const main = document.querySelector('main');
const content = $('content');
const panel = $('console');
function icon(name) {
  return createElement(icons[name], {'aria-hidden':'true', 'data-i':name});
}
for (const i of document.querySelectorAll('[data-i]')) i.replaceWith(icon(i.dataset.i));
for (const button of document.querySelectorAll('button[aria-label]')) button.title = button.ariaLabel;
for (const button of document.querySelectorAll('.close')) button.onclick = () => button.closest('dialog').close();
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.onclick = event => {
    if (event.target !== dialog || dialog.dataset.locked) return;
    const {left,top,right,bottom} = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  };
}
function add(parent, tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  parent.append(el);
  return el;
}
function action(parent, text, handler, className) {
  const button = add(parent, 'button', text, className);
  button.onclick = handler;
  return button;
}
let timer;
function notify(message) {
  $('notice').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => $('notice').textContent = '', 2600);
}
async function copy(code) {
  try {
    await navigator.clipboard.writeText(code);
    notify('Code copied');
  } catch { notify('Clipboard access unavailable'); }
}

const cache = new Map();
function read(key, fallback) {
  if (cache.has(key)) return cache.get(key);
  try { return JSON.parse(localStorage.getItem('220:' + key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  cache.set(key, value);
  try { localStorage.setItem('220:' + key, JSON.stringify(value)); }
  catch { notify('Storage full or unavailable. Changes saved in this tab only.'); }
}
let problems = [], current, editor, section, testView, busy = false;
let lang;
const revealed = new Map();
const results = new Map();
const language = {c:'C', mips:'MIPS'};
const key = () => current.id + ':' + lang;
let track = '';
let route = [];
function solved(id,which){
  const accepted=lang=>read('passed:'+id+':'+lang,false) ||
    read('history:'+id,[]).some(entry=>entry.lang===lang && entry.status==='Accepted');
  return which ? accepted(which) : read('solved:'+id,false) || accepted('c') || accepted('mips');
}
function progress() {
  const available = problems.filter(p=>p.starter[lang]);
  const count = available.filter(p=>solved(p.id,lang)).length;
  $('count').textContent = language[lang]+' · '+count+' / '+available.length+' Solved';
  $('ring').style.setProperty('--percent', count / available.length * 100 + '%');
  if ($('drawer').open) list();
}
function matchingProblems(){
  const query=$('query').value.trim().toLowerCase();
  return problems.filter(p=>(!track || p.starter[track]) &&
    (p.id+' '+p.title+' '+p.topic).toLowerCase().includes(query) &&
    ['topic','difficulty'].every(f=>!$(f).value || $(f).value===p[f]) &&
    (!$('status').value || solved(p.id,track)===($('status').value==='Solved')));
}
function list() {
  const items = $('items');
  items.replaceChildren();
  for(const button of $('tracks').children){
    const value=button.dataset.track;
    const bank=problems.filter(p=>!value||p.starter[value]);
    button.textContent=(language[value]||'All')+'  '+bank.filter(p=>solved(p.id,value)).length+'/'+bank.length;
    button.ariaPressed=String(track===value);
  }
  const matches=matchingProblems();
  for (const p of matches) {
    const done = solved(p.id,track);
    const title = p.id + '. ' + p.title;
    const button = action(items, title, () => {
      route=matches;
      if(track)save('lang',track);
      $('drawer').close();
      choose(p);
    });
    const mark = icon(done ? 'CircleCheck' : 'Circle');
    mark.style.color = done ? 'var(--green)' : '#777';
    button.prepend(mark);
    button.ariaCurrent = String(current === p);
    button.ariaLabel = title + (done ? ', Solved' : ', Unsolved');
    add(button,'span',Object.keys(p.starter).map(l=>language[l]+(solved(p.id,l)?' ✓':'')).join(' · '),'end supported');
    add(button, 'span', p.difficulty, p.difficulty);
  }
  if (!items.childElementCount) add(items, 'p', 'No matching problems.');
}
for(const button of $('tracks').children)button.onclick=()=>{
  track=button.dataset.track;
  $('topic').value='';
  list();
};
$('clearFilters').onclick=()=>{
  for(const id of ['topic','query','status','difficulty'])$(id).value='';
  track='';
  route=problems;
  navigation();
  list();
};
$('drawer').oninput = list;
$('progress').onclick = $('list').onclick = () => {
  list();
  $('drawer').showModal();
  $('query').select();
};
$('keys').onclick = () => $('shortcuts').showModal();
$('prev').onclick = () => choose(route[route.indexOf(current)-1]);
$('next').onclick = () => choose(route[route.indexOf(current)+1]);
function navigation(){
  if(!route.includes(current))route=problems;
  $('prev').disabled = route[0] === current;
  $('next').disabled = route.at(-1) === current;
}
$('mock').onclick=$('drawerExam').onclick=()=>{
  $('drawer').close();
  openExam(problems);
};
$('cheat').onclick=()=>openSheet(lang);
document.addEventListener('keydown',event=>{
  if(event.altKey && event.code==='KeyR' && current && !document.querySelector('dialog[open]')){
    event.preventDefault();
    openSheet(lang);
  }
});
$('debug').onclick=()=>{
  const index=selectedCase.get(current.id)??0;
  const input=index<0 ? read('input:'+current.id,'') : current.examples[index].input;
  openDebugger({code:editor.getCode(),input});
};

function page(name) {
  main.dataset.page = name;
  for (const b of $('mobile').children) b.ariaPressed = String(b.dataset.page === name);
}
for (const b of $('mobile').children) b.onclick = () => page(b.dataset.page);

function loadEditor() {
  const draft = 'draft:' + key();
  const code = read(draft, current.starter[lang]);
  $('memoryCheck').hidden=lang!=='c';
  $('debug').hidden=lang!=='mips';
  $('lang').value = lang;
  $('compiler').textContent = lang === 'c' ? 'GCC C17' : 'MARS 4.5';
  if (editor) editor.setCode(code, lang);
  else editor = createEditor($('editor'), {
    code, lang, onChange: value => save('draft:' + key(), value),
    onRun: () => execute(false), onSubmit: () => execute(true),
  });
  showTests('testcase');
}
function choose(p) {
  if (!p) return;
  current = p;
  for (const option of $('lang').options) {
    option.disabled = !Object.hasOwn(p.starter, option.value);
  }
  const preferred = read('lang', 'c');
  lang = Object.hasOwn(p.starter, preferred) ? preferred : Object.keys(p.starter)[0];
  save('current', p.id);
  document.title = p.title + ' · CSE 220';
  navigation();
  expand(false);
  page('problem');
  loadEditor();
  showSection('description');
  progress();
}
$('lang').onchange = () => {
  lang = $('lang').value;
  save('lang', lang);
  loadEditor();
  progress();
  if (['solution','description'].includes(section)) showSection(section);
};
$('copy').onclick = () => copy(editor.getCode());
$('reset').onclick = () => {
  $('warning').textContent = 'Replace your ' + language[lang] + ' draft for “' + current.title + '” with the starter code?';
  $('confirm').showModal();
};
$('discard').onclick = () => {
  const code = current.starter[lang];
  save('draft:' + key(), code);
  editor.setCode(code, lang);
  $('confirm').close();
  editor.focus();
};

const isProject = problem => Array.isArray(problem.examples[0]?.args);

function stages() {
  const group = problems.filter(p => isProject(p) && p.topic === current.topic);
  if (group.length < 2) return;
  const row = add(content, 'nav', null, 'row');
  row.ariaLabel = 'Project stages';
  group.forEach((p, i) => {
    const button = action(row, 'Stage ' + (i+1), () => choose(p));
    button.title = p.title;
    button.ariaPressed = String(p === current);
  });
}

function quoteArg(arg) {
  return /^[a-zA-Z0-9_./:+-]+$/.test(arg) ? arg : "'" + arg.replaceAll("'", "'\\''") + "'";
}

function inputs({input,args,fixture}, render) {
  if (!Array.isArray(args)) return render('Input', input);
  render('Command', ['./main', ...args.map(quoteArg)].join(' '));
  if (!current.examples.some(example => Object.hasOwn(example, 'fixture'))) return;
  if (fixture == null) return render('input.txt', '(missing)');
  if (!fixture.length) return render('input.txt', '(empty)');
  const bytes = new TextEncoder().encode(fixture).length;
  const ending = fixture.endsWith('\n') ? 'final newline' : 'no final newline';
  render(`input.txt (${bytes} ${bytes === 1 ? 'byte' : 'bytes'}, ${ending})`, fixture, true);
}

function outputLabel(expected = false) {
  if (current.outputFile) return expected ? 'Expected report.txt' : 'report.txt';
  return expected ? 'Expected output' : 'Output';
}

function description() {
  const metadata = add(content, 'div', null, 'row metadata');
  add(metadata, 'span', current.difficulty, 'badge ' + current.difficulty);
  add(metadata, 'span', current.topic, 'badge').prepend(icon('Tag'));
  if (current.custom) add(metadata, 'span', 'Imported', 'badge');
  if (solved(current.id,lang)) add(metadata, 'span', 'Solved', 'row end success').prepend(icon('CircleCheck'));
  if (isProject(current)) stages();
  for (const paragraph of current.description.split(/\n\n+/)) add(content, 'p', paragraph);
  const ul = add(content, 'ul');
  for (const line of current.constraints) add(add(ul,'li'), 'code', line);
  current.examples.forEach((example, i) => {
    const {output,explanation} = example;
    const details = add(content, 'details');
    add(details, 'summary', 'Example ' + (i+1));
    const block = add(details, 'div', null, 'example');
    function line(label, text, raw) {
      const pre = add(block, 'pre');
      add(pre, 'b', label + ':');
      const value = raw ? text : text.replace(/\n$/, '');
      pre.append(value.includes('\n') ? '\n' : ' ', value);
    }
    inputs(example, line);
    line(outputLabel(), output);
    if (explanation) {
      const note = add(block, 'p');
      add(note, 'strong', 'Explanation: ');
      note.append(explanation);
    }
  });
}
function hints() {
  const count = revealed.get(current.id) || 0;
  current.hints.slice(0,count).forEach((text,i) => {
    const block = add(content, 'div', null, 'hint');
    add(block, 'h3', 'Hint ' + (i+1));
    add(block, 'p', text);
  });
  if (count < current.hints.length) {
    const button = action(content, 'Reveal hint ' + (count+1) + ' of ' + current.hints.length, () => {
      revealed.set(current.id, count+1);
      showSection('hints');
      content.scrollTop = content.scrollHeight;
      content.querySelector('button')?.focus();
    });
    button.prepend(icon('Lightbulb'));
  }
}
function solution(selected = lang) {
  const row = add(content, 'div', null, 'row');
  for (const [value,name] of Object.entries(language)) {
    if (!Object.hasOwn(current.solution, value)) continue;
    action(row, name, () => showSection('solution', value)).ariaPressed = String(value === selected);
  }
  action(row, 'Copy', () => copy(current.solution[selected]), 'end').prepend(icon('Copy'));
  add(content,'pre',current.solution[selected]);
}
function historyView() {
  const history = read('history:' + current.id, []);
  if (!history.length) add(content,'p','No submissions yet.');
  for (const entry of history) {
    const details = add(content,'details');
    const summary = add(details,'summary');
    add(summary,'b',entry.status,entry.status === 'Accepted' ? 'success' : 'failure');
    summary.append(' · ' + language[entry.lang] + ' · ' + entry.passed + '/' + entry.total + ' passed');
    add(summary,'small',new Date(entry.date).toLocaleString() + ' · ' + entry.ms + ' ms');
    const actions=add(details,'div',null,'row');
    action(actions,'Copy',()=>copy(entry.code));
    action(actions,'Restore',()=>{
      if(!confirm('Replace your '+language[entry.lang]+' draft with this submission?'))return;
      lang=entry.lang;
      save('lang',lang);
      save('draft:'+key(),entry.code);
      loadEditor();
      page('code');
      progress();
      editor.focus();
    });
    add(details,'pre',entry.code);
  }
}
function showSection(name, selected) {
  section = name;
  for (const b of $('sections').children) b.ariaPressed = String(b.dataset.section === name);
  content.replaceChildren();
  add(content,'h1',current.id + '. ' + current.title);
  const views = {description,hints,solution,history:historyView};
  views[name](selected);
  content.scrollTop = 0;
}
for (const b of $('sections').children) b.onclick = () => showSection(b.dataset.section);

const selectedCase = new Map();
function field(label, value, raw) {
  add(panel,'div',label,'field-label');
  add(panel,'pre',raw ? value : value.replace(/\n$/, '') || '(empty)');
}
function testcases() {
  const row = add(panel,'div',null,'row');
  const selected = selectedCase.get(current.id) ?? 0;
  function tab(label, index) {
    const button = action(row,label,() => {
      selectedCase.set(current.id,index);
      showTests('testcase');
      if (index === -1) $('stdin')?.focus();
    });
    button.ariaPressed = String(selected === index);
    return button;
  }
  current.examples.forEach((_,i) => tab('Case ' + (i+1),i));
  tab('Custom',-1).prepend(icon('Plus'));
  if (selected === -1) {
    if(isProject(current))return customPanel({panel,problem:current,add,action,read,save,notify});
    const storageKey = 'input:' + current.id;
    add(panel,'label','Input').htmlFor = 'stdin';
    const input = add(panel,'textarea');
    input.id = 'stdin';
    input.spellcheck = false;
    input.rows = 4;
    input.value = read(storageKey,'');
    input.oninput = () => save(storageKey,input.value);
  } else {
    const example = current.examples[selected];
    inputs(example, field);
    field(outputLabel(true),example.output);
  }
}
function verdict(index) {
  const result = results.get(key());
  if (!result) return add(panel,'p','No results yet.');
  if (result.pending) return add(panel,'p',result.pending);
  const {status,passed,total,ms,error,cases = []} = result;
  const row = add(panel,'div',null,'row verdict');
  const custom = status === 'Finished';
  add(row,'h2',status,custom ? '' : status === 'Accepted' ? 'success' : 'failure');
  if (total != null) add(row,'small',(custom ? '' : passed + '/' + total + ' passed · ') + ms + ' ms');
  if (error && !cases.length) add(panel,'pre',error,'failure');
  if (!cases.length) return;
  if (index == null) index = Math.max(0,cases.findIndex(c => !c.ok));
  if (!custom) {
    const tabs = add(panel,'div',null,'row');
    cases.forEach((c,i) => {
      const button = action(tabs,'Case ' + (i+1),() => showTests('result',i));
      button.ariaPressed = String(i === index);
      button.ariaLabel = button.textContent + (c.ok ? ', passed' : ', failed');
      const dot = add(button,'span',null,'dot ' + (c.ok ? 'success' : 'failure'));
      button.prepend(dot);
    });
  }
  const c = cases[index];
  if (c.error || c.warnings) {
    const text=c.error||c.warnings;
    const advice=[
      [/LeakSanitizer/,'Check which allocations still need free() on this path.'],
      [/use-after-free/,'A pointer was used after its allocation was freed. Check aliases as well.'],
      [/overflow|out of bounds/,'Check array bounds, buffer capacity and arithmetic ranges at this line.'],
      [/null pointer/,'Check the pointer before dereferencing it.']
    ].find(([pattern])=>pattern.test(text));
    if(advice)add(panel,'p',advice[1]);
    const lines=new Set(Array.from(text.matchAll(/main\.c:(\d+)|main\.asm line (\d+)/g),m=>Number(m[1]||m[2])));
    const links=add(panel,'div',null,'row diagnostic');
    for(const line of lines)action(links,'Line '+line,()=>{page('code');editor.jump(line)});
    add(panel,'pre',text,c.error?'failure':'warnings');
  }
  if(!c.ok && !c.error && c.expected!=null)difference(panel,c.actual,c.expected,add);
  if (!custom) inputs(c, field);
  field(outputLabel(),c.actual);
  if (c.expected != null) field(outputLabel(true),c.expected);
}
function showTests(view,index) {
  for (const name of ['testcase','result']) $(name).ariaPressed = String(name === view);
  panel.replaceChildren();
  testView = view;
  if (view === 'testcase') testcases();
  else verdict(index);
  panel.scrollTop = 0;
}
function collapse(value) {
  $('right').classList.toggle('closed',value);
  $('collapse').title = $('collapse').ariaLabel = value ? 'Expand tests' : 'Collapse tests';
}
$('collapse').onclick = () => collapse(!$('right').classList.contains('closed'));
for (const name of ['testcase','result']) $(name).onclick = () => {
  collapse(false);
  showTests(name);
};

const setup = $('setup');
const startSetup = $('startSetup');
const setupTitles = {
  ready:'',
  disconnected:'Launcher disconnected',
  checking:'Checking the code runner…',
  missing:'One-time setup',
  installing:'Setting up the code runner…',
  error:'Code runner setup failed',
};
let launcherDetected = false, launcherTimer, launcherRequest;
function updateActions() {
  $('debug').disabled = $('run').disabled = $('submit').disabled = busy || !setup.hidden;
}
function showSetup(state, message) {
  const pending = state === 'checking' || state === 'installing';
  if (state === 'ready') {
    if (!setup.hidden) notify(message || 'Code runner ready');
    setup.hidden = true;
  } else {
    setup.dataset.state = state;
    setup.classList.toggle('pending', pending);
    const title = state === 'checking' && message ? message : setupTitles[state];
    if (state === 'checking') message = '';
    if ($('setupTitle').textContent !== title) $('setupTitle').textContent = title;
    if ($('setupMessage').textContent !== message) $('setupMessage').textContent = message;
    startSetup.hidden = pending;
    startSetup.textContent = state === 'missing' ? 'Start setup' : 'Retry';
    setup.hidden = false;
  }
  updateActions();
  if (state !== 'error') launcherTimer = setTimeout(updateLauncher, pending ? 1500 : 60000);
}

async function updateLauncher(install = false) {
  if (launcherRequest) return;
  clearTimeout(launcherTimer);
  launcherRequest = true;
  startSetup.disabled = true;
  if (install) $('setupMessage').textContent = 'Starting setup…';
  try {
    const options = {cache:'no-store', signal:AbortSignal.timeout(15000)};
    if (install) Object.assign(options, {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
    const response = await fetch('/api/launcher', options);
    if (!launcherDetected && response.status === 404) {
      window.removeEventListener('focus', checkLauncher);
      updateActions();
      return;
    }
    const {state, message} = await response.json();
    if ((!response.ok && state !== 'error') || !Object.hasOwn(setupTitles, state)
      || typeof message !== 'string') throw new Error();
    launcherDetected = true;
    showSetup(state, message);
  } catch {
    if (launcherDetected) showSetup('disconnected', 'Reopen the launcher, then retry. You can keep editing here.');
    else {
      updateActions();
      launcherTimer = setTimeout(updateLauncher, 60000);
    }
  } finally {
    launcherRequest = false;
    startSetup.disabled = false;
  }
}
function checkLauncher() { updateLauncher(); }
window.addEventListener('focus', checkLauncher);
startSetup.onclick = () => updateLauncher(setup.dataset.state !== 'disconnected');

async function execute(submit) {
  if ($('run').disabled || !editor) return;
  const id = current.id;
  const target = key();
  const mode = submit ? 'submit' : selectedCase.get(id) === -1 ? 'custom' : 'run';
  const body = {id,lang,code:editor.getCode(),mode};
  if (mode === 'custom') {
    if(isProject(current)){
      const {args,fixture}=read('files:'+id,current.examples[0]);
      Object.assign(body,{args,fixture});
    }else body.input = read('input:' + id,'');
  }
  if(!submit && lang==='c')body.diagnostics=$('checkC').checked;
  busy = true;
  updateActions();
  results.set(target,{pending:submit ? 'Submitting…' : 'Running…'});
  page('tests');
  collapse(false);
  showTests('result');
  try {
    const response = await fetch('/api/run',{
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    results.set(target,result);
    if (submit) {
      const {status,passed,total,ms} = result;
      const historyKey = 'history:' + id;
      const entry = {status,passed,total,ms,lang:body.lang,code:body.code,date:Date.now()};
      save(historyKey,[entry,...read(historyKey,[])].slice(0,50));
      if (status === 'Accepted') save('passed:'+target,true);
      progress();
      if (current.id === id && ['description','history'].includes(section)) {
        const scroll = content.scrollTop;
        showSection(section);
        content.scrollTop = scroll;
      }
    }
  } catch (err) {
    results.set(target,{status:'Request failed',error:err.message});
  } finally {
    busy = false;
    updateActions();
    if (key() === target && testView === 'result') showTests('result');
  }
}
$('run').onclick = () => execute(false);
$('submit').onclick = () => execute(true);

function expand(value) {
  main.classList.toggle('expanded',value);
  $('expand').replaceChildren(icon(value ? 'Minimize' : 'Maximize'));
  $('expand').title = $('expand').ariaLabel = value ? 'Restore workspace' : 'Expand editor';
}
$('expand').onclick = () => expand(!main.classList.contains('expanded'));
for (const divider of document.querySelectorAll('.split')) {
  const vertical = divider.id === 'vertical';
  const property = vertical ? '--left' : '--bottom';
  function resize(ratio) {
    const size = Math.min(100,Math.max(0,ratio*100));
    main.style.setProperty(property,size + '%');
  }
  new ResizeObserver(() => {
    const ratio = vertical ? $('problem').offsetWidth/main.offsetWidth : $('code').offsetHeight/main.offsetHeight;
    if (Number.isFinite(ratio)) divider.ariaValueNow = String(Math.round(ratio*100));
  }).observe(vertical ? $('problem') : $('code'));
  divider.onkeydown = event => {
    const keys = vertical ? ['ArrowLeft','ArrowRight'] : ['ArrowUp','ArrowDown'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const value = Number(divider.ariaValueNow) + (event.key === keys[0] ? -5 : 5);
    resize(vertical ? value/100 : 1-value/100);
  };
  divider.onpointerdown = event => {
    const rect = main.getBoundingClientRect();
    divider.setPointerCapture(event.pointerId);
    divider.onpointermove = e => {
      const ratio = vertical ? (e.clientX-rect.left)/rect.width : (rect.bottom-e.clientY)/rect.height;
      resize(ratio);
    };
    divider.onlostpointercapture = () => divider.onpointermove = null;
  };
  divider.ondblclick = () => main.style.removeProperty(property);
}

async function init() {
  const controls = [document.querySelector('header'), $('mobile'), $('sections'), $('right')];
  for (const control of controls) control.inert = true;
  try {
    const response = await fetch('/api/problems');
    problems = await response.json();
    if (!response.ok || !problems.length) throw new Error(problems.error || 'No problems available.');
    for (const topic of new Set(problems.map(p => p.topic))) $('topic').add(new Option(topic,topic));
    const last = read('current');
    choose(problems.find(p => p.id === last) || problems[0]);
    for (const control of controls) control.inert = false;
  } catch (error) {
    content.textContent = error.message;
    action(content,'Retry',() => location.reload());
  }

}
setupImport({add, onImported(id) {
  save('current', id);
  location.reload();
}});
$('run').disabled = $('submit').disabled = true;
updateLauncher();
init();
