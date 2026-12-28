(()=>{
'use strict';
const one=(s,root=document)=>root.querySelector(s);
const pages={flashcard:'4.2',mc:'4.3',order:'4.4',sentences:'4.5',sentorder:'4.6',fill:'4.7',typing:'4.8',qa:'4.9',clock:'4.10',grammar:'5.1',lessoncheck:'5.5',weak:'8.1',translate:'4.1'};
const sheets={'Archiv':'10.4','Erneut drucken':'10.3','Fehlerverlauf':'8.3','Prüfungsverlauf':'6.3','Nachprüfung':'6.4','Üben':'8.2','Arbeitsblatt':'8.5','Prüfungs-Simulation':'6.1'};
const topics={'splash':'2.1','learn-home':'3.1','mode-select':'3.2','lesson-select':'3.3','translator-view':'4.1','foxly-weak-chapters':'8.1','foxly-weak-menu':'8.4','chapter-detail':'3.1',home:'3.1'};
const plain=el=>el?.firstChild?.textContent.trim()||'';
function modeOf(v){
 if(v.id==='lesson-select')return one('[data-mode]',v)?.dataset.mode;
 if(v.id==='translator-view')return 'translate';
 if(v.id==='grammar-view'||one('.vc',v))return 'grammar';
 if(v.id==='practice'&&typeof _pMode==='string')return _pMode==='gtable'?'grammar':_pMode;
}
function context(v){
 if(v.id==='teacher-view'){
  const title=one('#foxly-title').textContent;
  return one('.foxly-help:not([hidden])',v)?'7.2':title.includes('Prüfung')?'7.4':title.includes('Übersetzer')?'9.1':'7.1';
 }
 if(v.id==='grammar-view'){
  const title=one('#gv-title').textContent;
  return title.includes('Praxis')?'5.3':title.endsWith('— Grammatik')?'5.1':'5.2';
 }
 if(v.id==='foxly-worksheet'){
  const title=plain(one('.navbar-title',v));
  if(title==='Archiv'&&one('.fh-admin',v))return one('.fh-admin + details[open]',v)?'13.1':'12.2';
  if(title==='Archiv'&&one('details[open]',v))return '10.5';
  if(title==='Prüfungs-Simulation'&&!one('.ferilo-mix-chapter',v))return '6.2';
  return sheets[title]||'8.5';
 }
 if(v.id==='practice'){
  if(modeOf(v)==='grammar')return '5.4';
  if(one('.result-wrap',v))return '6.4';
  if(plain(one('#p-mode-lbl')).includes('Prüfungs-Simulation'))return '6.2';
  return pages[modeOf(v)]||'3.2';
 }
 return topics[v.id]||'2.1';
}
function help(getTopic){
 const b=document.createElement('button');
 b.type='button';b.className='fn-help';b.title='Hilfe · Nápověda';
 b.setAttribute('aria-label',b.title);b.setAttribute('aria-haspopup','dialog');
 b.onclick=()=>window.feriloHelp.topic(getTopic());
 return b;
}
function line(text,icon){
 const row=document.createElement('span'),label=document.createElement('span');
 row.className='fn-line';label.textContent=text;label.title=text;
 if(icon){icon.setAttribute('aria-hidden','true');row.append(icon)}
 row.append(label);return row;
}
function heading(v,bar){
 const mode=modeOf(v),picker=v.id==='lesson-select',practice=v.id==='practice';
 const title=one('.navbar-title,.topbar-title,#foxly-title',bar);
 const raw=plain(title)||title?.textContent||'';
 const global=practice&&plain(one('#p-mode-lbl')).includes('Prüfungs-Simulation');
 const ch=(picker||practice||['mode-select','grammar-view','translator-view'].includes(v.id))&&!global&&typeof getCh==='function'?getCh():null;
 const name=ch?.name||'';
 const key=JSON.stringify([v.id,mode,raw,name,global,ch?.id]);
 if(bar.dataset.fnKey===key)return;
 bar.dataset.fnKey=key;
 const box=one('.fn-heading',bar);box.replaceChildren();
 const card=mode==='translate'?one('#mode-select .mode-card'):document.getElementById('mode-'+mode);
 if(name||v.id==='learn-home'){
  const icon=document.createElement('span');icon.className='fn-chapter foxly-section-art--learning';
  if(ch){
   const tile=[...document.querySelectorAll('#learn-ch-list [data-chapter-id]')].find(t=>t.dataset.chapterId===String(ch.id));
   const img=tile?getComputedStyle(tile,'::before').backgroundImage:one('#foxly-current-chapter-art').style.backgroundImage;
   if(img&&img!=='none')icon.style.backgroundImage=img;
   if(tile?.classList.contains('foxly-pregnancy-card'))icon.style.transform='scaleX(-1)';
  }
  const chapter=line(name.split(' / ')[0].replace(/^[ABC][12] *- */,'')||'Lernen!',icon);
  if(name)chapter.lastChild.title=name;
  box.append(chapter);
 }
 if(picker||practice||mode==='translate'||mode==='grammar'){
  const icon=card?.querySelector('.mode-ico svg')?.cloneNode(true)||document.createElement('span');
  icon.classList.add('fn-mode');
  if(card&&!icon.matches('svg'))icon.style.backgroundImage=getComputedStyle(one('.mode-ico',card)).backgroundImage;
  let label=mode==='flashcard'?'Karteikarten':card?.querySelector('.mode-name')?.textContent||raw.split(' · ')[0]||plain(one('#p-mode-lbl')).split(' · ')[0];
  if(global)label='Prüfungs-Simulation';
  if(v.id==='grammar-view'&&!raw.endsWith('— Grammatik'))label=raw.replace(name+' — ','');
  box.append(line(label,icon));
 }else if(!box.children.length){
  box.append(line(raw||'Ferilo'));
  const cz=one('.foxly-nav-cz',title||bar);
  if(cz&&cz.textContent!==raw)box.append(line(cz.textContent));
 }
 if(picker&&!one('.fn-prompt',v)){
  const prompt=document.createElement('h2');prompt.className='fn-prompt';prompt.textContent='Lektion wählen';
  one('#lesson-select-list').before(prompt);
 }
}
function refresh(){
 const login=one('#marcela-sign-in .foxly-login-actions');
 if(login&&!one('.fn-help',login))one('[type=submit]',login).before(help(()=>one('details[open]',login)?'1.2':'1.1'));
 const home=one('.foxly-home-header');
 if(home&&!one('.fn-help',home))home.append(help(()=> '2.1'));
 for(const d of document.querySelectorAll('dialog[open]:not(.fh),.overlay.open')){
  if(!one('.fn-help',d))(one('h2,.modal',d)||d).prepend(help(()=>one('#foxly-signout-title',d)?'11.1':d.matches('.foxly-competence')?'7.3':d.matches('.foxly-exam-history')?'6.3':d.id==='ferilo-credit'?'2.2':'11.2'));
 }
 const v=one('.view.active');
 if(!v||v.id==='splash')return;
 let bar=one(':scope > .navbar,:scope > .topbar,.foxly-bar,:scope > .fn-bar',v);
 if(!bar&&v.id==='practice'){
  bar=document.createElement('header');bar.className='fn-bar';v.prepend(bar);
  bar.append(one('#practice-back'));
 }
 if(!bar)return;
 if(!one('.fn-heading',bar)){
  // Preserve the editing controls on the chapter management screens.
  if(v.id==='home'||v.id==='chapter-detail'){
   const actions=one(v.id==='home'?'.topbar-row>div:last-child':':scope>div:last-child',bar);
   if(actions){actions.classList.add('fn-editor');one(':scope>.scroll',v).prepend(actions)}
  }
  const back=v.id==='home'?one('.fn-editor .btn-inline',v):one('.btn-back,.btn-inline,#foxly-back',bar);
  if(!back)return;
  bar.classList.add('fn-bar');
  const box=document.createElement('div');box.className='fn-heading';box.setAttribute('role','heading');box.setAttribute('aria-level','1');
  back.classList.add('fn-back');
  if(!back.hasAttribute('aria-label'))back.setAttribute('aria-label',back.textContent.includes('Start')?'Start':'Zurück');
  bar.append(box,help(()=>context(v)),back);
 }
 heading(v,bar);
}
let pending=false;
new MutationObserver(records=>{
 if(pending||records.every(r=>r.target.closest?.('#ferilo-guide,.fn-heading')))return;
 pending=true;requestAnimationFrame(()=>{pending=false;refresh()});
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','open']});
refresh();
})();
