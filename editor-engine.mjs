import {EditorState, EditorSelection} from "@codemirror/state";
import {
  EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter,
  highlightSpecialChars, keymap, lineNumbers
} from "@codemirror/view";
import {defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory, redo, undo} from "@codemirror/commands";
import {autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap} from "@codemirror/autocomplete";
import {bracketMatching, defaultHighlightStyle, foldGutter, foldKeymap, syntaxHighlighting} from "@codemirror/language";
import {highlightSelectionMatches, openSearchPanel, search, searchKeymap} from "@codemirror/search";
import {markdown, markdownLanguage} from "@codemirror/lang-markdown";
import {javascriptLanguage} from "@codemirror/lang-javascript";
import {html, htmlLanguage} from "@codemirror/lang-html";
import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import {tex} from "@mdit/plugin-tex";
import katex from "katex";
import mathStyles from "katex/dist/katex.min.css";

export const css=mathStyles;
if(typeof document!=="undefined" && !document.getElementById("occ-math-styles")){
  const style=document.createElement("style");
  style.id="occ-math-styles";
  style.textContent=css;
  document.head.append(style);
}

const md=new MarkdownIt({html:false,linkify:false,typographer:false}).use(footnote);
const escape=md.utils.escapeHtml;
md.use(tex,{
  delimiters:"dollars",
  render(source,displayMode){
    const fallback=()=>'<code class="occ-tex-error">'+escape(source)+'</code>';
    if(source.length>4096)return fallback();
    try{
      return katex.renderToString(source,{
        displayMode,trust:false,strict:"error",throwOnError:true,
        maxSize:15,maxExpand:500,output:"htmlAndMathml"
      });
    }catch{
      return fallback();
    }
  }
});

function safeLink(href){
  if(!/^https:\/\//i.test(href))return false;
  try{
    const url=new URL(href);
    return url.protocol==="https:" && !url.username && !url.password;
  }catch{
    return false;
  }
}
md.renderer.rules.link_open=(tokens,index)=>{
  const href=tokens[index].attrGet("href");
  if(!safeLink(href))return "<a>";
  return '<a href="'+escape(href)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">';
};
md.renderer.rules.image=(tokens,index)=>{
  const token=tokens[index];
  const key=/^occ:((?:[1-9]|1\d|2[0-4])\.[1-9]\d?|P(?:[1-9]|1\d|2[0-5]))$/.exec(token.attrGet("src"));
  if(key)return '<span data-occ-figure="'+key[1]+'"></span>';
  return escape(token.content);
};
function languageName(info){
  const name=info.trim().split(/\s+/,1)[0].toLowerCase();
  if(name==="javascript")return "js";
  if(name==="htm")return "html";
  return /^[a-z0-9][a-z0-9+_-]{0,31}$/.test(name)?name:"";
}
md.renderer.rules.fence=(tokens,index)=>{
  const {info,content,map}=tokens[index];
  const lang=languageName(info);
  return '<pre data-line="'+(map[0]+2)+'"><code'+(lang?' class="language-'+lang+'"':"")+">"+escape(content)+"</code></pre>\n";
};

export function render(markdownText){
  return md.render(markdownText,{docId:"occ"});
}

const zhPhrases={
  "Find":"查找","Replace":"替换为","next":"下一个","previous":"上一个","all":"全选",
  "match case":"区分大小写","regexp":"正则表达式","by word":"全词匹配",
  "replace":"替换","replace all":"全部替换","close":"关闭","Go to line":"跳到行","go":"跳转",
  "current match":"当前匹配","on line":"位于行","replaced match on line $":"已替换第 $ 行的匹配",
  "replaced $ matches":"已替换 $ 处","Folded lines":"已折叠行","Unfolded lines":"已展开行",
  "folded code":"已折叠代码","to":"至","unfold":"展开","fold":"折叠","Control character":"控制字符",
  "Completions":"补全建议","No completions":"无补全建议"
};
const sourceLanguage=markdown({
  base:markdownLanguage,htmlTagLanguage:html(),
  codeLanguages(info){
    const lang=languageName(info);
    return lang==="js"?javascriptLanguage:lang==="html"?htmlLanguage:null;
  }
});
const theme=EditorView.theme({
  "&":{color:"#153541",background:"#fffdf7",fontSize:"15px"},
  "&.cm-focused":{outline:"none"},
  ".cm-scroller":{fontFamily:'ui-monospace,Consolas,"Microsoft YaHei",monospace',lineHeight:"1.65"},
  ".cm-content":{padding:"12px 0",caretColor:"#b24026"},
  ".cm-line":{padding:"0 12px"},
  ".cm-gutters":{background:"#f5f3ea",color:"#5c6c70",borderRight:"1px solid #dbded4"},
  ".cm-activeLine,.cm-activeLineGutter":{background:"#16756b0e"},
  ".cm-cursor":{borderLeftColor:"#b24026"},
  ".cm-panels":{background:"#f5f3ea",color:"#153541"},
  ".cm-panel.cm-search":{fontFamily:"system-ui,sans-serif",fontSize:"14px",padding:"6px 24px 6px 8px"},
  ".cm-panel.cm-search input[type=text],.cm-panel.cm-search .cm-textfield":{background:"#fffdf7",maxWidth:"100%"},
  ".cm-panel.cm-search button":{color:"#153541",minHeight:"28px",cursor:"pointer"}
});

export function mount(parent,{value="",onChange,lang="zh-CN",javascript=false}={}){
  const english=/^en(?:-|$)/i.test(lang);
  const view=new EditorView({
    parent,doc:value,
    extensions:[
      lineNumbers(),highlightActiveLineGutter(),highlightSpecialChars(),history(),foldGutter(),
      drawSelection(),EditorView.lineWrapping,bracketMatching(),closeBrackets(),autocompletion(),
      javascript?javascriptLanguage:sourceLanguage,syntaxHighlighting(defaultHighlightStyle),highlightActiveLine(),
      search({top:true}),highlightSelectionMatches(),theme,
      EditorState.phrases.of(english?{}:zhPhrases),
      EditorView.contentAttributes.of({
        "aria-label":javascript?"JavaScript":english?"Markdown source":"Markdown 源文稿",lang:english?"en":"zh-CN",spellcheck:"false"
      }),
      keymap.of([
        ...(javascript?[]:[{key:"Mod-b",run:()=>wrap("**","**",english?"bold":"粗体")},
        {key:"Mod-i",run:()=>wrap("*","*",english?"italic":"斜体")}]),
        ...closeBracketsKeymap,...completionKeymap,...historyKeymap,...searchKeymap,
        ...foldKeymap,...defaultKeymap,indentWithTab
      ]),
      EditorView.updateListener.of(update=>{
        if(update.docChanged)onChange?.(update.state.doc.toString());
      })
    ]
  });

  const get=()=>view.state.doc.toString();
  function replace(change){
    view.dispatch({...change,annotations:isolateHistory.of("full"),scrollIntoView:true});
  }
  function set(text){
    if(get()===text)return;
    replace({changes:{from:0,to:view.state.doc.length,insert:text},selection:{anchor:0}});
  }
  function insert(text){
    replace(view.state.replaceSelection(text));
    view.focus();
  }
  function wrap(before,after,placeholder=""){
    const state=view.state;
    replace(state.changeByRange(range=>{
      const body=range.empty?placeholder:state.sliceDoc(range.from,range.to);
      const start=range.from+state.toText(before).length;
      const end=start+state.toText(body).length;
      return {
        changes:{from:range.from,to:range.to,insert:before+body+after},
        range:EditorSelection.range(start,end)
      };
    }));
    view.focus();
    return true;
  }
  function goTo(line){
    const doc=view.state.doc;
    const index=Math.max(1,Math.min(doc.lines,Math.trunc(Number(line))||1));
    const pos=doc.line(index).from;
    view.dispatch({selection:{anchor:pos},effects:EditorView.scrollIntoView(pos,{y:"center"})});
    view.focus();
  }
  return {
    get,set,insert,wrap,goTo,focus:()=>view.focus(),destroy:()=>view.destroy(),
    undo:()=>undo(view),redo:()=>redo(view),search:()=>openSearchPanel(view)
  };
}
