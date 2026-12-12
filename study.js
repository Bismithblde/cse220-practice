import entries from './cheat-data.js'

export function openSheet(lang){
  const dialog=document.getElementById('sheet')
  const search=dialog.querySelector('input')
  const results=dialog.querySelector('#references')
  const tabs=dialog.querySelectorAll('[data-reference]')
  function render(){
    for(const tab of tabs) tab.ariaPressed=String(tab.dataset.reference===lang)
    const words=search.value.toLowerCase().trim().split(/\s+/)
    results.replaceChildren()
    for(const item of entries){
      const text=(item.title+' '+item.body).toLowerCase()
      if(item.lang!==lang || !words.every(word=>text.includes(word)))continue
      const title=document.createElement('h3')
      title.textContent=item.title
      const body=document.createElement('pre')
      body.textContent=item.body
      results.append(title,body)
    }
    if(!results.childElementCount)results.textContent='No matching entries.'
    results.scrollTop=0
  }
  for(const tab of tabs)tab.onclick=()=>{lang=tab.dataset.reference;render()}
  search.oninput=render
  search.value=''
  render()
  dialog.showModal()
  search.focus()
}

export function customPanel({panel,problem,add,action,read,save,notify}){
  const storage='files:'+problem.id
  const first=problem.examples[0]
  const original={args:first.args,fixture:first.fixture}
  let draft=read(storage,original)
  const saved=read(storage+':saved',[])
  const form=add(panel,'div',null,'fixtures')
  function update(){save(storage,draft)}
  function render(){
    form.replaceChildren()
    const bar=add(form,'div',null,'row')
    const select=add(bar,'select')
    select.ariaLabel='Load a case'
    select.add(new Option('Load a case',''))
    const options=[...problem.examples,...saved]
    options.forEach((entry,i)=>select.add(new Option(entry.name||'Example '+(i+1),i)))
    select.onchange=()=>{
      if(!select.value)return
      const entry=options[Number(select.value)]
      draft={args:[...entry.args],fixture:entry.fixture,name:entry.name}
      update()
      render()
    }
    const name=add(bar,'input')
    name.placeholder='Case name'
    name.ariaLabel='Case name'
    name.value=draft.name||''
    name.maxLength=60
    name.oninput=()=>{draft.name=name.value;update()}
    action(bar,'Save',()=>{
      const label=name.value.trim()
      if(!label){name.focus();return}
      const index=saved.findIndex(entry=>entry.name===label)
      const entry={...draft,name:label}
      if(index<0)saved.push(entry)
      else saved[index]=entry
      save(storage+':saved',saved)
      render()
      notify('Saved '+label)
    })
    if(saved.some(entry=>entry.name===draft.name))action(bar,'Delete',()=>{
      const index=saved.findIndex(entry=>entry.name===draft.name)
      if(index<0)return
      saved.splice(index,1)
      save(storage+':saved',saved)
      draft={...draft,name:''}
      update()
      render()
    })
    const header=add(form,'div',null,'row')
    add(header,'strong','argc = '+(draft.args.length+1))
    action(header,'+ Argument',()=>{
      draft={...draft,args:[...draft.args,'']}
      update()
      render()
      form.querySelectorAll('.argument input')[draft.args.length-1].focus()
    }).disabled=draft.args.length>=16
    draft.args.forEach((arg,i)=>{
      const row=add(form,'div',null,'row argument')
      const label=add(row,'label','argv['+(i+1)+']')
      const field=add(row,'input')
      field.id='arg'+i
      label.htmlFor=field.id
      field.placeholder='Empty string'
      field.value=arg
      field.oninput=()=>{
        const args=[...draft.args]
        args[i]=field.value
        draft={...draft,args}
        update()
      }
      action(row,'−',()=>{
        draft={...draft,args:draft.args.filter((_,j)=>j!==i)}
        update()
        render()
      }).ariaLabel='Remove argument '+(i+1)
    })
    const fileRow=add(form,'div',null,'row')
    const checkbox=(title,checked)=>{
      const label=add(fileRow,'label',null,'row')
      const box=add(label,'input')
      box.type='checkbox'
      box.checked=checked
      label.append(title)
      return box
    }
    const exists=checkbox('input.txt',draft.fixture!==undefined)
    exists.onchange=()=>{
      draft=exists.checked ? {...draft,fixture:draft.previous??''} :
        {...draft,previous:draft.fixture,fixture:undefined}
      update()
      render()
    }
    if(exists.checked){
      const newline=checkbox('Final newline',draft.fixture.endsWith('\n'))
      const file=add(form,'textarea')
      file.id='stdin'
      file.ariaLabel='input.txt contents'
      file.rows=5
      file.spellcheck=false
      file.value=draft.fixture
      file.oninput=()=>{
        draft={...draft,fixture:file.value}
        newline.checked=file.value.endsWith('\n')
        update()
      }
      newline.onchange=()=>{
        file.value=newline.checked ? file.value+'\n' : file.value.replace(/\n+$/,'')
        file.oninput()
      }
    }
  }
  render()
  update()
}

export function difference(parent,actual,expected,add){
  const a=actual.split('\n'), b=expected.trimEnd().split('\n')
  const i=Array.from({length:Math.max(a.length,b.length)},(_,i)=>i).find(i=>a[i]!==b[i])
  if(i===undefined)return
  let j=0
  if(a[i]!=null && b[i]!=null)while(a[i][j]===b[i][j])j++
  add(parent,'div','First difference · line '+(i+1)+' · column '+(j+1),'field-label')
  for(const [label,line] of [['Got',a[i]],['Expected',b[i]]]){
    const row=add(parent,'pre',label+'  ','mismatch')
    if(line==null){add(row,'mark','missing line');continue}
    const visible=s=>s.replaceAll(' ','·').replaceAll('\t','→')
    row.append(visible(line.slice(0,j)))
    add(row,'mark',visible(line[j]||'↵'))
    row.append(visible(line.slice(j+1)))
  }
}
