const storageKey = 'practice220:mock:v1';
const languages = {c:'C', mips:'MIPS'};
const clock = ms => {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0');
};

function add(parent, tag, text, cls) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  parent.append(el);
  return el;
}

function button(parent, text, click, cls) {
  const el = add(parent,'button',text,cls);
  el.onclick = click;
  return el;
}

function fold(parent, title, text) {
  const details = add(parent,'details');
  add(details,'summary',title);
  add(details,'pre',text);
}

function inputText(c) {
  if (!Array.isArray(c.args)) return 'Input\n' + c.input;
  return 'Arguments ' + JSON.stringify(c.args) +
    '\ninput.txt\n' + (c.fixture ?? '(missing)');
}

let reopen;
export function openExam(problems) {
  if (reopen) return reopen(problems);
  const dialog = add(document.body,'dialog',null,'mock-exam');
  dialog.ariaLabel = 'Mock practical';
  const top = add(dialog,'div',null,'mx-bar');
  add(top,'strong','Mock practical');
  const timer = add(top,'span',null,'mx-time');
  timer.setAttribute('role','timer');
  button(top,'Close',()=>dialog.close());
  const warning = add(dialog,'div',null,'mx-warning');
  warning.setAttribute('role','alert');
  const body = add(dialog,'div',null,'mx-body');
  let session, interval, grading = false;
  let catalog;
  const problem = q => catalog.get(q.id);
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify(session));
      warning.textContent = '';
    } catch {
      warning.textContent = 'Autosave failed. Keep this page open.';
    }
  }
  function clear() {
    body.replaceChildren();
    body.scrollTop = 0;
    timer.textContent = '';
    timer.classList.remove('mx-warning');
  }

  function setup(retry) {
    clear();
    const options = [];
    for (const p of catalog.values()) {
      for (const lang of Object.keys(languages)) {
        if (Object.hasOwn(p.starter,lang)) options.push({id:p.id,lang});
      }
    }
    const selected = [];
    for (const lang of ['c','c','mips']) {
      const available = options.filter(q=>q.lang === lang && !selected.some(s=>s.id === q.id));
      const choice = available.find(q=>problem(q).exam && Object.keys(problem(q).starter).length === 1)
        ?? available.find(q=>problem(q).exam) ?? available[0];
      if (choice) selected.push(choice);
    }
    const paper = retry ?? selected;
    add(body,'h2',retry ? 'Retry mistakes' : 'Choose your questions');
    if (!paper.length) return add(body,'p','No questions available.');
    add(body,'p','Write complete programs from scratch. The clock keeps running if you close this window. Answers lock at time zero.');
    const picks = [];
    paper.forEach((choice,i)=>{
      const row = add(body,'div',null,'mx-pick');
      add(row,'strong',String(i+1));
      function select(label) {
        const el = add(row,'select');
        el.ariaLabel = label + ' for question ' + (i+1);
        return el;
      }
      const lang = select('Language');
      const topic = select('Topic');
      const question = select('Problem');
      for (const key of new Set(options.map(q=>q.lang))) lang.add(new Option(languages[key],key));
      lang.value = choice.lang;
      function listQuestions() {
        question.replaceChildren();
        options.forEach((q,index)=>{
          const p = problem(q);
          if (lang.value === q.lang && (!topic.value || topic.value === p.topic)) {
            question.add(new Option(p.title,index,false,q.id === choice.id));
          }
        });
      }
      function listTopics() {
        topic.replaceChildren(new Option('All topics',''));
        const matching = options.filter(q=>q.lang === lang.value);
        for (const name of new Set(matching.map(q=>problem(q).topic))) topic.add(new Option(name,name));
        listQuestions();
      }
      lang.onchange = listTopics;
      topic.onchange = listQuestions;
      listTopics();
      picks.push(()=>options[question.value]);
    });
    const actions = add(body,'div',null,'mx-bar');
    const label = add(actions,'label','Minutes ');
    const minutes = add(label,'input');
    Object.assign(minutes,{type:'number',min:1,max:300,required:true,value:30*paper.length});
    if (session) button(actions,'Back to review',review);
    const message = add(body,'p',null,'mx-warning');
    button(actions,'Start exam',()=>{
      if (!minutes.reportValidity()) return;
      const questions = picks.map(pick=>({...pick(),code:'',spent:0}));
      if (new Set(questions.map(q=>q.id)).size !== questions.length) {
        message.textContent = 'Choose a different problem for each question.';
        return;
      }
      const now = Date.now();
      session = {questions,index:0,since:now,end:now + minutes.valueAsNumber*60000};
      save();
      write();
    },'mx-primary');
    if (session) add(body,'small','Starting replaces this review.');
  }

  function account() {
    const now = Math.min(Date.now(),session.end);
    session.questions[session.index].spent += Math.max(0,now-session.since);
    session.since = now;
  }
  function tick() {
    const left = session.end-Date.now();
    timer.textContent = clock(left);
    timer.classList.toggle('mx-warning',left <= 60000);
    if (left <= 0) finish();
    return left > 0;
  }
  function write() {
    clearInterval(interval);
    clear();
    if (!tick()) return;
    interval = setInterval(tick,500);
    const {questions,index} = session;
    const q = questions[index];
    const p = problem(q);
    const nav = add(body,'div',null,'mx-bar');
    const tabs = questions.map((item,i)=>{
      const tab = button(nav,'Q'+(i+1),()=>{
        if (!tick()) return;
        account();
        session.index = i;
        save();
        write();
      });
      tab.ariaPressed = String(index === i);
      return tab;
    });
    const count = add(nav,'small');
    function progress() {
      const answered = questions.filter(item=>item.code.trim()).length;
      count.textContent = answered+'/'+questions.length+' attempted';
      tabs.forEach((tab,i)=>tab.textContent = 'Q'+(i+1)+(questions[i].code.trim() ? ' ✓' : ''));
    }
    progress();
    button(nav,'Finish',()=>{
      if (confirm('Lock and submit all answers? '+count.textContent+'.')) finish();
    },'mx-primary');
    const split = add(body,'div',null,'mx-split');
    const prompt = add(split,'div');
    add(prompt,'small',languages[q.lang]+' · '+p.topic);
    add(prompt,'h2',p.title);
    add(prompt,'p',p.description);
    const list = add(prompt,'ul');
    for (const constraint of p.constraints ?? []) add(list,'li',constraint);
    for (const [index, example] of (p.examples ?? []).entries()) {
      const details = add(prompt,'details');
      add(details,'summary','Example ' + (index + 1));
      add(details,'pre',inputText(example)+'\n'+(p.outputFile?'report.txt':'Output')+'\n'+example.output);
      if(example.explanation)add(details,'p',example.explanation);
    }
    fold(prompt,'Starter code',p.starter[q.lang]);
    const field = add(split,'label',languages[q.lang]+' answer');
    const area = add(field,'textarea');
    Object.assign(area,{value:q.code,spellcheck:false,autocapitalize:'off',autocomplete:'off'});
    area.setAttribute('autocorrect','off');
    area.oninput = ()=>{
      if (!tick()) return;
      q.code = area.value;
      progress();
      save();
    };
  }
  function finish() {
    clearInterval(interval);
    account();
    session.locked = true;
    grade();
  }
  async function grade() {
    if (grading) return;
    session.review = false;
    save();
    grading = true;
    clear();
    const status = add(body,'h2');
    status.setAttribute('role','status');
    for (const [i,q] of session.questions.entries()) {
      if (q.result) continue;
      status.textContent = 'Grading question '+(i+1)+' of '+session.questions.length+'…';
      try {
        const {id,lang,code} = q;
        const response = await fetch('/api/run',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({id,lang,code,mode:'submit'})
        });
        const result = await response.json();
        if (!response.ok || !result.status) throw new Error(result.error || 'Runner unavailable');
        const {status,passed,total,error,cases=[]} = result;
        q.result = {status,passed,total,error,failure:cases.find(c=>!c.ok)};
        delete q.error;
      } catch (err) {
        q.error = err.message;
      }
      save();
    }
    session.review = true;
    save();
    grading = false;
    review();
  }
  function review() {
    clear();
    const questions = session.questions;
    const missed = questions.filter(q=>q.result && q.result.status !== 'Accepted');
    const pending = questions.filter(q=>!q.result).length;
    add(body,'h2',(questions.length-missed.length-pending)+' / '+questions.length+' accepted');
    add(body,'p',clock(questions.reduce((total,q)=>total+q.spent,0))+' elapsed'+(pending?' · '+pending+' ungraded':''));
    for (const q of questions) {
      const p = problem(q);
      const r = q.result;
      const block = add(body,'div',null,'mx-result');
      add(block,'small',languages[q.lang]+' · '+p.topic+' · '+clock(q.spent));
      add(block,'h2',p.title);
      add(block,'strong',r ? r.status+' · '+r.passed+'/'+r.total+' tests' : 'Ungraded',r?.status==='Accepted'?'mx-ok':'mx-warning');
      const c = r?.failure;
      const error = q.error || r?.error || c?.error;
      if (!q.code.trim()) add(block,'p','Left blank');
      if (error) add(block,'pre',error);
      else if (c) add(block,'pre',inputText(c)+'\nExpected\n'+c.expected+'\nYour output\n'+(c.actual||'(empty)'));
      fold(block,'Your answer',q.code);
      fold(block,'Solution',p.solution[q.lang]);
    }
    const actions = add(body,'div',null,'mx-bar');
    if (pending) button(actions,'Retry grading',grade);
    button(actions,'New exam',()=>setup());
    if (missed.length) button(actions,'Retry mistakes',()=>setup(missed),'mx-primary');
  }

  try { session = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  reopen = items=>{
    catalog = new Map(items.map(p=>[p.id,p]));
    dialog.showModal();
    if (grading) return;
    if (!session) setup();
    else if (!session.questions.every(q=>problem(q)?.starter?.[q.lang] != null)) {
      clearInterval(interval);
      clear();
      add(body,'p','A saved question is unavailable.');
      button(body,'Discard saved exam',()=>{
        session = null;
        save();
        setup();
      });
    } else if (session.review) review();
    else if (session.locked) grade();
    else write();
  };
  reopen(problems);
}
