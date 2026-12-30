import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Run the shared notebook beside the actual lab, omitting the separate presentation toolbar.
const source=readFileSync(new URL('../records.js',import.meta.url),'utf8');
const boundary='\n(() => {';
const notebook=source.slice(0,source.indexOf(boundary))+source.slice(source.lastIndexOf(boundary));

export function attachNotebook(lab,{document,window}){
  const button=document.getElementById('lang');
  const listeners=[button.onclick??button.click],parts={};
  const lang={addEventListener(name,listener){
    assert.equal(name,'click');
    listeners.push(listener);
  }};
  const element=()=>({
    children:[],append(...nodes){this.children.push(...nodes);},
    replaceChildren(){this.children=[];},setAttribute(){}
  });
  const record={querySelector:selector=>parts[selector]??=element()};
  const controls={lang,record};
  const {restoreExperiment,readExperiment}=window.occNotebook;
  let restores=0;
  runInNewContext(notebook,{
    document:{documentElement:document.documentElement,currentScript:{dataset:{lab},hasAttribute:()=>false},
      getElementById:id=>controls[id],createElement:element},
    window:{confirm:window.confirm,occNotebook:{...window.occNotebook,restoreExperiment(values){restores++;return restoreExperiment(values);}}}
  });
  const rows=()=>parts['#occ-rows'].children;
  const language=()=>Promise.all(listeners.map(listener=>listener()));
  const evidence=()=>rows().map(row=>row.children[0].textContent);
  return {
    record:()=>parts['#occ-add'].onclick(),language,evidence,
    load(text){
      const input=parts['#occ-file'];
      input.files=[{size:100,text}];
      return input.onchange();
    },
    note:()=>parts['#occ-conclusion'].value,
    message:()=>parts['#occ-msg'].textContent,
    replay:index=>rows()[index].children[1].onclick(),
    async checkTranslation(expected){
      const state=readExperiment(),count=restores,original=evidence();
      await language();
      assert.equal(restores,count,'language changes must never replay the notebook');
      assert.deepEqual(readExperiment(),state);
      assert.match(evidence()[0],expected);
      await language();
      assert.equal(restores,count);
      assert.deepEqual(readExperiment(),state);
      assert.deepEqual(evidence(),original);
    }
  };
}
