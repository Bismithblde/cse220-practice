import {EditorView,keymap,lineNumbers,highlightActiveLine} from '@codemirror/view'
import {EditorState,Prec} from '@codemirror/state'
import {indentWithTab,defaultKeymap,history,historyKeymap} from '@codemirror/commands'
import {indentUnit} from '@codemirror/language'

// Plain text, including comments and keywords, for paper exam practice.
export function createEditor(parent,{code,onChange,onRun,onSubmit}){
  function state(doc){
    return EditorState.create({doc,extensions:[
      lineNumbers(),history(),highlightActiveLine(),
      EditorState.tabSize.of(4),indentUnit.of('    '),
      Prec.high(keymap.of([indentWithTab,{key:'Mod-Enter',run:()=>{onRun();return true}},
        {key:'Mod-Shift-Enter',run:()=>{onSubmit();return true}},...historyKeymap,...defaultKeymap])),
      EditorView.updateListener.of(u=>{if(u.docChanged)onChange(u.state.doc.toString())}),
      EditorView.theme({'&':{height:'100%',backgroundColor:'#1e1e1e',color:'#e2e2e2'},
        '.cm-scroller':{overflow:'auto',fontFamily:'Consolas, "Liberation Mono", monospace',fontSize:'14px',lineHeight:'1.6'},
        '.cm-gutters':{backgroundColor:'#1e1e1e',color:'#888',border:'none'},
        '.cm-activeLine':{background:'#ffffff07'},
        '.cm-content':{padding:'12px 0',caretColor:'#fff'},'.cm-line':{paddingLeft:'12px'}} ,{dark:true})
    ]})
  }
  const view=new EditorView({parent,state:state(code)})
  return {
    getCode:()=>view.state.doc.toString(),setCode:doc=>view.setState(state(doc)),
    focus:()=>view.focus(),destroy:()=>view.destroy(),
    jump(line){
      const anchor=view.state.doc.line(Math.max(1,Math.min(view.state.doc.lines,line))).from
      view.dispatch({selection:{anchor},scrollIntoView:true})
      view.focus()
    }
  }
}
