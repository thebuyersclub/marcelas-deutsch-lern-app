/* Only presentation and routing. No change to the stored learner data model. */
(function(){
 'use strict';
 const byId=id=>document.getElementById(id);
 // This is a presentation-only stable partition. It never mutates the
 // shared curriculum order or the learner's current chapter.
 window.foxlyIsPregnancyChapter=function(chapter){
  const name=String(chapter?.name||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return /^(schwangerschaft\b|tehotenstvi\b)/.test(name);
 };
 window.foxlyOrderedChapters=function(chapters){
  if(!Array.isArray(chapters))return [];
  const normal=[],special=[];
  for(const chapter of chapters)(window.foxlyIsPregnancyChapter(chapter)?special:normal).push(chapter);
  return normal.concat(special);
 };
 // Select a real chapter before entering the existing chapter-scoped weak mode.
 window.foxlyOpenWeakChapters=function(){
  const list=byId('foxly-weak-list');
  if(!list)return;
  list.replaceChildren();
  const state=typeof _cache==='object'&&_cache?_cache:{};
  const chapters=window.foxlyOrderedChapters(state.chapters);
  const weak=Object.values(state.weak||{});
  if(!chapters.length){
   const empty=document.createElement('p');empty.className='no-ch';
   empty.textContent='Noch keine Kapitel · Zatím žádné kapitoly';list.append(empty);
  }
  for(const chapter of chapters){
   const count=weak.filter(w=>w&&(w._chapterId||w.chId)===chapter.id).length;
   const button=document.createElement('button');button.type='button';button.className='ch-card foxly-weak-chapter';
   const body=document.createElement('span');body.className='ch-body';
   const name=document.createElement('strong');name.className='ch-name';name.textContent=window.foxlyWorksheetLabels?.chapterCaption(chapter)||chapter.name||'Kapitel';
   const sub=document.createElement('span');sub.className='ch-meta';sub.textContent=window.foxlyWorksheetLabels?.countCaption(count)||(count?count+' offene '+(count===1?'Frage':'Fragen'):'Keine offenen Fehler');
   body.append(name,sub);button.append(body);
   const arrow=document.createElement('span');arrow.textContent=count?'›':'✓';arrow.setAttribute('aria-hidden','true');button.append(arrow);
   // Re-check the chapter on click; never combine or infer a foreign chapter.
   button.addEventListener('click',()=>{
    if(!(_cache.chapters||[]).some(c=>c.id===chapter.id))return;
    _curChId=chapter.id;
    if(window.foxlyPrintMenu)return window.foxlyPrintMenu(chapter.id,'foxly-weak-chapters');
    startModeSelect();
    startWeakPractice();
   });
   list.append(button);
  }
  showView('foxly-weak-chapters');
 };
 function init(){
  const input=byId('foxly-quick-input'),out=byId('foxly-quick-output'),form=byId('foxly-quick-form'),
   direction=byId('foxly-quick-direction'),submit=byId('foxly-quick-submit');
  if(!form||!input||!out||!direction||!submit)return;
  let dir='de-cz',request=0,owner=null;
  const uid=()=>window.marcelaAuth?.user()?.uid||null;
  const reset=()=>{
   request++;out.textContent='Übersetzung';submit.disabled=false;submit.textContent='Übersetzen';
  };
  const labels=()=>{
   byId('foxly-quick-source-label').textContent=dir==='de-cz'?'Deutsch':'Tschechisch';
   byId('foxly-quick-target-label').textContent=dir==='de-cz'?'Tschechisch':'Deutsch';
   direction.firstChild.textContent=dir==='de-cz'?'Deutsch · Tschechisch ':'Tschechisch · Deutsch ';
   input.placeholder=dir==='de-cz'?'Wort oder Satz …':'Slovo nebo věta …';
  };
  const account=()=>{
   const next=uid();
   if(owner!==next){owner=next;input.value='';reset();}
  };
  direction.addEventListener('click',()=>{account();dir=dir==='de-cz'?'cz-de':'de-cz';labels();reset();});
  input.addEventListener('input',()=>{if(owner!==uid()){account();return;}reset();});
  form.addEventListener('submit',async e=>{
   e.preventDefault();account();
   const text=input.value.trim(),user=uid(),token=++request;
   if(!text){input.focus();return;}
   if(!user||!window.marcelaAuth?.user()?.verified){out.textContent='Bitte anmelden.';return;}
   submit.disabled=true;submit.textContent='Übersetze …';out.textContent='Překládám …';
   try{
    const value=await window.marcelaTranslator.translate(text,dir);
    if(token!==request||user!==uid())return;
    out.textContent=value||'Keine Übersetzung erhalten.';
   }catch{
    if(token===request&&user===uid())out.textContent='Übersetzung fehlgeschlagen. Bitte erneut versuchen.';
   }finally{
    if(token===request&&user===uid()){submit.disabled=false;submit.textContent='Übersetzen';}
   }
  });
  // An account change must never retain another learner's quick translation.
  const splash=byId('splash');
  if(splash)new MutationObserver(()=>{if(splash.classList.contains('active'))account();}).observe(splash,{attributes:true,attributeFilter:['class']});
  account();labels();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

{
 const games=document.createElement('script');
 games.src='pairs.js?v=1';
 document.head.append(games);
}
