/* Explicit paper mistakes enter the existing same-chapter weak practice queue.
 * No raw answers, new timer, automatic import, or independent persistence. */
(function(root){'use strict';
 const api=()=>root.foxlyWorksheet;
 const prepared=new WeakMap();
 const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
 const uid=()=>{const u=root.marcelaAuth?.user?.();return (u?.verified||u?.offline)&&u.uid?u.uid:null;};
 const activeState=()=>typeof _cache==='object'&&_cache?_cache:null;
 const chapterKey=x=>x?.chId||x?._chapterId;
 const paper=x=>x?.type==='paper'||x?.ptype==='paper';
 const keyOf=(chapterId,code)=>JSON.stringify([chapterId,'paper',code]);
 function context(chapter,state){
  const owner=uid();
  if(!owner||!state||state!==activeState())throw Error('Bitte melde dich erneut an.');
  const ch=Array.isArray(state.chapters)?state.chapters.find(c=>c.id===chapter?.id):null;
  if(!ch)throw Error('Das Kapitel ist nicht mehr verfügbar.');
  return {owner,ch};
 }
 function parse(codes){
  const list=String(Array.isArray(codes)?codes.join('+'):codes??'').trim().toUpperCase().split(/[\s,+;]+/).filter(Boolean);
  if(list.length>50||list.some(c=>!/^F2-[A-F0-9]{16}$/.test(c)))throw Error('Ungültiger Lerncode. Gib nur die F2-Codes der falschen Aufgaben ein.');
  return [...new Set(list)];
 }
 function catalog(ch){
  if(!api())throw Error('Papierübungen sind noch nicht geladen.');
  return new Map(api().catalog(ch,{includeClock:true}).map(t=>[t.code,t]));
 }
 function resolve(codes,ch){
  if(!codes.length)return [];
  const map=catalog(ch);
  return codes.map(code=>{const task=map.get(code);if(!task)throw Error('Lerncode nicht in diesem Kapitel verfügbar: '+code);return task;});
 }
 function prepare(codes,chapter,state){
  const {owner,ch}=context(chapter,state),list=parse(codes);
  // Resolve every code before offering any mutation, including mixed or old codes.
  const tasks=Object.freeze(resolve(list,ch).map(t=>Object.freeze({...t})));
  prepared.set(tasks,{owner,chapterId:ch.id,state,codes:list});
  return tasks;
 }
 function record(tasks,chapter,state){
  const {owner,ch}=context(chapter,state),receipt=prepared.get(tasks);
  if(!receipt||receipt.owner!==owner||receipt.state!==state||receipt.chapterId!==ch.id)
   throw Error('Bitte prüfe die Lerncodes erneut.');
  // Content may have refreshed while the confirmation dialog was open.
  const canonical=resolve(receipt.codes,ch),weak=state.weak||{},entries=Object.entries(weak);
  let added=0,existing=0;
  const pending=[];
  for(const t of canonical){
   const key=keyOf(ch.id,t.code);
   if(own(weak,key)||entries.some(([,w])=>paper(w)&&chapterKey(w)===ch.id&&w.code===t.code)){
    existing++;continue;
   }
   pending.push([key,{type:'paper',ptype:'paper',mode:'paper',code:t.code,id:t.id,chId:ch.id,_chapterId:ch.id,rightStreak:0,lastErrorAt:Date.now()}]);
   added++;
  }
  if(added){if(!state.weak)state.weak=weak;for(const [k,v] of pending)Object.defineProperty(weak,k,{value:v,enumerable:true,writable:true,configurable:true});}
  // Caller performs exactly the app's existing save(state) when added > 0.
  return {added,existing};
 }
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])).replace(/\r?\n/g,'<br>');
 function el(tag,text,cls){const node=root.document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
 function button(text,action,cls='btn-check'){const b=el('button',text,cls);b.type='button';b.onclick=action;return b;}
 function shuffle(tokens){const a=tokens.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}if(a.length>1&&a.every((x,i)=>x===tokens[i]))a.push(a.shift());return a;}
 function render(item,c){
  if(!paper(item))return false;
  const state=activeState(),owner=uid(),ch=state?.chapters?.find(x=>x.id===chapterKey(item));
  const nowItem=()=>typeof _pQ!=='undefined'&&typeof _pI!=='undefined'?_pQ[_pI]:null;
  const isCurrent=()=>!!owner&&uid()===owner&&activeState()===state&&typeof _pMode!=='undefined'&&_pMode==='weak'&&nowItem()===item&&typeof _curChId!=='undefined'&&_curChId===chapterKey(item);
  const stored=()=>{const w=state?.weak?.[item._weakKey];return paper(w)&&chapterKey(w)===chapterKey(item)&&w.code===item.code?w:null;};
  if(!owner||!isCurrent())return true; // never render another owner's practice
  c.replaceChildren();let finished=false;
  const goNext=()=>{if(!finished&&isCurrent()){finished=true;root.nextCard?.();}};
  const base=(topic,prompt)=>{const box=el('div',undefined,'typing-q');box.append(el('div',topic,'tq-badge'),el('div',prompt,'tq-word'));c.append(box);return box;};
  let task=null;
  try{if(ch)task=catalog(ch).get(item.code)||null;}catch{}
  if(!stored()||!task){
   base('Papierübung','Diese Aufgabe ist nicht mehr verfügbar.');
   if(stored()){
    c.append(el('p','Sie wurde möglicherweise geändert oder aus dem Kurs entfernt. Du kannst diesen offenen Lerncode entfernen, ohne andere Fehler zu verändern.','p-hint'));
    c.append(button('Nicht mehr verfügbare Aufgabe entfernen',()=>{
     if(finished||!isCurrent()||!stored())return;
     // Explicit dismissal of this one archived code, not a scored right answer.
     delete state.weak[item._weakKey];root.save?.(state);root.updateWeakCount?.();goNext();
    }));
   }else c.append(button('Weiter',goNext));
   return true;
  }
  task=api().variant(task,Math.random,Number(stored().rightStreak||0)%2===1);
  const box=base(task.topic+' · Papierübung',task.tokens?task.orderLabel:task.prompt);
  box.append(el('div','Lerncode: '+item.code,'p-hint'));
  // showFeedback captures the current queue item and calls handleWeakResult once.
  // The existing next-card overlay controls navigation; no duplicate save/timer.
  const feedback=(ok,answer,tip,controls=[])=>{
   if(finished||!isCurrent()||!stored())return;
   finished=true;for(const node of controls)node.disabled=true;
   if(ok&&typeof _pScore==='number')_pScore++;
   root.showFeedback?.(!!ok,esc(answer));
   if(ok&&tip){const out=root.document.getElementById('fb-answer');if(out)out.append(el('br'),root.document.createTextNode(tip));}
  };
  if(task.choices?.length>1){
   const bank=el('div',undefined,'fill-chips'),label=el('p','Wähle eine Antwort · Vyber odpověď','p-hint');
   let selected='';
   const check=button('Prüfen · Zkontrolovat',()=>{
    if(!selected)return;
    const result=api().answer(task,selected);
    feedback(result.correct,result.example,'',[...buttons,check]);
   });
   check.disabled=true;
   const buttons=task.choices.map(value=>{
    const b=button(value,()=>{
     if(finished||!isCurrent())return;
     selected=value;check.disabled=false;label.textContent='Gewählt · Vybráno: '+value;
     buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    },'chip-btn');
    b.setAttribute('aria-pressed','false');b.style.whiteSpace='normal';return b;
   });
   bank.append(...buttons);c.append(label,bank,check);return true;
  }
  if(task.self){
   // Open questions may have many valid answers: an explicit self-check is better
   // than treating a reference answer as the only possible correct answer.
   const input=el('textarea',undefined,'big-in');input.rows=2;input.placeholder='Deine Antwort (freiwillig, wird nicht gespeichert)';input.autocomplete='off';
   const area=el('div',undefined,'in-area');area.append(input);c.append(area);
   const result=el('div',undefined,'p-hint');result.hidden=true;
   result.append(el('p','Mögliche Antwort:'),el('p',task.answer));const actions=el('div');result.append(actions);
   const yes=button('Meine Antwort passt',()=>feedback(true,task.answer,'',[input,yes,no,reveal]));
   const no=button('Noch nicht sicher',()=>feedback(false,task.answer,'',[input,yes,no,reveal]),'btn-skip');actions.append(yes,no);
   const reveal=button('Beispiellösung ansehen',()=>{if(finished||!isCurrent())return;reveal.disabled=true;result.hidden=false;});
   c.append(reveal,result);return true;
  }
  if(task.tokens?.length){
   // Click tokens instead of retyping long word/sentence order tasks. Indexes
   // distinguish repeated words; a learner can undo selections before checking.
   const tokens=shuffle(task.tokens),picked=[],choices=el('div',undefined,'in-area'),answer=el('div',undefined,'typing-q');c.append(choices,answer);
   const checks=[],check=button('Prüfen',()=>{
    if(picked.length!==tokens.length)return;
    const value=picked.map(i=>tokens[i]).join(task.sentenceOrder?'\n':' '),result=api().answer(task,value);
    feedback(result.correct,result.example,result.correct&&result.feedback!=='Richtig!'?result.feedback:'',[...checks,check,undo,reset]);
   });
   const redraw=()=>{answer.textContent=picked.map(i=>tokens[i]).join(task.sentenceOrder?'\n':' ');checks.forEach((b,i)=>b.disabled=picked.includes(i));check.disabled=picked.length!==tokens.length;undo.disabled=!picked.length;reset.disabled=!picked.length;};
   const undo=button('Letztes zurücknehmen',()=>{if(!finished&&isCurrent()){picked.pop();redraw();}},'btn-skip');
   const reset=button('Neu ordnen',()=>{if(!finished&&isCurrent()){picked.length=0;redraw();}},'btn-skip');
   tokens.forEach((token,i)=>{const b=button(token,()=>{if(!finished&&isCurrent()&&!picked.includes(i)){picked.push(i);redraw();}},'teacher-button secondary');checks.push(b);choices.append(b);});
   c.append(undo,reset,check);redraw();return true;
  }
  const area=el('div',undefined,'in-area'),input=el('textarea',undefined,'big-in');input.rows=2;input.autocomplete='off';input.autocorrect='off';input.autocapitalize='none';input.placeholder='Antwort eingeben …';area.append(input);c.append(area);
  const check=button('Prüfen',()=>{if(!input.value.trim())return;const result=api().answer(task,input.value);
   if(!finished&&isCurrent()&&stored())input.classList.add(result.correct?'ok':'bad');
   feedback(result.correct,result.example,result.correct&&result.feedback!=='Richtig!'?result.feedback:'',[input,check]);});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();check.click();}});c.append(check);return true;
 }
 const moduleApi=Object.freeze({prepare,record,render});
 if(typeof module==='object')module.exports=moduleApi;else root.foxlyWorksheetWeak=moduleApi;
})(typeof window==='object'?window:globalThis);
