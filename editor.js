import {basicSetup} from 'codemirror'
import {EditorView,keymap} from '@codemirror/view'
import {EditorState,Prec} from '@codemirror/state'
import {indentWithTab} from '@codemirror/commands'
import {StreamLanguage,indentUnit} from '@codemirror/language'
import {cpp} from '@codemirror/lang-cpp'
import {oneDark} from '@codemirror/theme-one-dark'

const mips=StreamLanguage.define({
  token(s){
    if(s.eatSpace()) return null
    if(s.match(/^#.*/))return 'comment'
    if(s.match(/^"([^"\\]|\\.)*"/))return 'string'
    if(s.match(/^\$\w+/))return 'variableName.special'
    if(s.match(/^-?(0x[\da-f]+|\d+)/i))return 'number'
    if(s.match(/^\.\w+/))return 'meta'
    if(s.match(/^\w+:/))return 'labelName'
    if(s.match(/^\w+/))return 'keyword'
    s.next()
    return null
  },
  languageData:{commentTokens:{line:'#'}}
})
export function createEditor(parent,{lang,code,onChange,onRun,onSubmit}){
  function state(doc,language){
    return EditorState.create({doc,extensions:[basicSetup,oneDark,language==='c'?cpp():mips,
      EditorState.tabSize.of(4),indentUnit.of('    '),
      Prec.high(keymap.of([indentWithTab,{key:'Mod-Enter',run:()=>{onRun();return true}},
        {key:'Mod-Shift-Enter',run:()=>{onSubmit();return true}}])),
      EditorView.updateListener.of(u=>{if(u.docChanged)onChange(u.state.doc.toString())}),
      EditorView.theme({'&':{height:'100%',backgroundColor:'#1e1e1e'},
        '.cm-scroller':{overflow:'auto',fontFamily:'Consolas, "Liberation Mono", monospace',fontSize:'14px',lineHeight:'1.6'},
        '.cm-gutters':{backgroundColor:'#1e1e1e',border:'none'},
        '.cm-content':{padding:'12px 0'},'.cm-line':{paddingLeft:'12px'}})
    ]})
  }
  const view=new EditorView({parent,state:state(code,lang)})
  return {getCode:()=>view.state.doc.toString(),setCode:(doc,l)=>view.setState(state(doc,l)),focus:()=>view.focus(),destroy:()=>view.destroy()}
}
