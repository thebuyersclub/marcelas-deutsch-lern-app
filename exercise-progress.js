/* Foxly · chapter mastery stars. Existing learning evidence is the source
   of saved knowledge; this module does not collect typed answers. */
(function(root){
  'use strict';
  const MODES=['flashcard','mc','order','sentences','sentorder','fill','typing','qa','clock','grammar','lessoncheck','weak'];
  const FIXED_MODES=new Set(['flashcard','mc','order','sentences','sentorder','fill','typing','qa','grammar']);
  const isMasteryMode=mode=>FIXED_MODES.has(mode==='gtable'?'grammar':mode);
  // Calculate the actual share of the content pool. Keep two decimal places
  // so a single card out of a large chapter is visible and not rounded to 1%.
  const exactPercent=(right,total)=>total>0?Math.max(0,Math.min(100,right/total*100)):null;
  const percent=(right,total)=>{
    const value=exactPercent(right,total);
    if(value===null)return null;
    return Math.min(right>=total?100:99.99,Math.round(value*100)/100);
  };
  const formatter=new Intl.NumberFormat('de-AT',{maximumFractionDigits:2});
  const formatPercent=value=>value===null?'—':formatter.format(value)+' %';
  const result=(right=0,total=0)=>({right,total,percent:percent(right,total)});
  const identityKey=(chapterId,table,id,dimension,fingerprint)=>
    JSON.stringify([chapterId,table,String(id),dimension,fingerprint]);
  function observations(evidence,cache){
    if(!evidence||!cache)return [];
    return evidence.memoryObservations(evidence.mergeStudyMemory(cache.studyMemory,evidence.memoryFromEvents(cache.learningEvidence)));
  }
  function historyScore(evidence,rows,chapter,mode,items){
    if(!evidence||!chapter)return result();
    if(mode==='clock'){
      const matching=rows.filter(e=>e.chapterId===chapter.id&&e.dimension==='clock'&&e.table==='clock');
      return result(matching.filter(e=>e.correct).length,matching.length);
    }
    // Count each content item once, including unseen or not-yet-mastered
    // items. Direction/attempt repetitions never increase the denominator.
    const keys=new Set();
    let unidentified=0;
    for(const item of items||[]){
      const source=evidence.identity(item,chapter.id);
      const dimension=evidence.dimension(item,mode==='grammar'?'gtable':mode);
      if(source&&dimension)keys.add(identityKey(chapter.id,source.table,source.id,dimension,evidence.fingerprint(item)));
      else unidentified++;
    }
    const matching=rows.filter(e=>keys.has(identityKey(e.chapterId,e.table,e.contentId,e.dimension,e.fingerprint)));
    if(!isMasteryMode(mode))return result(matching.filter(e=>e.correct).length,matching.length);
    // Latest verdict across directions for the same card. A later error
    // removes the card from the mastered count until it is answered correctly.
    const latest=new Map();
    for(const e of matching){
      const key=identityKey(e.chapterId,e.table,e.contentId,e.dimension,e.fingerprint);
      const old=latest.get(key);
      if(!old||e.ts>old.ts||(e.ts===old.ts&&!e.correct&&old.correct))latest.set(key,e);
    }
    return result([...latest.values()].filter(e=>e.correct).length,keys.size+unidentified);
  }
  function examScore(record){
    if(!record||!Number.isFinite(Number(record.score))||!Number.isFinite(Number(record.total))||Number(record.total)<=0)return result();
    const total=Number(record.total),right=Math.min(total,Math.max(0,Number(record.score)));
    return result(right,total);
  }
  function install(){
    const doc=root.document;
    if(!doc||root.foxlyExerciseProgressInstalled)return;
    const practice=doc.getElementById('practice'),menu=doc.getElementById('mode-select');
    const original=practice?.querySelector('.foxly-daily .foxly-streak');
    if(!original||!menu)return;
    root.foxlyExerciseProgressInstalled=true;
    const byId=id=>doc.getElementById(id);
    const evidence=root.marcelaEvidence;
    const db=()=>typeof _cache!=='undefined'?_cache:null;
    const chapter=()=>typeof getCh==='function'?getCh():null;
    const active=()=>practice.classList.contains('active');
    const mode=()=>typeof _pMode!=='undefined'?_pMode:'';
    const currentItem=()=>typeof _pQ!=='undefined'&&typeof _pI!=='undefined'?_pQ[_pI]:null;
    let counts=result(),seen=new WeakMap(),wasActive=false;
    function createStar(){
      const el=doc.createElement('span');
      el.className='foxly-accuracy';
      el.setAttribute('role','img');
      const badge=doc.createElement('span');
      badge.className='foxly-accuracy-star foxly-streak-star';
      badge.setAttribute('aria-hidden','true');
      const value=doc.createElement('strong');
      value.className='foxly-accuracy-value';
      value.setAttribute('aria-hidden','true');
      el.append(badge,value);return el;
    }
    function paint(el,stats,context){
      const value=stats.percent;
      const formatted=formatPercent(value);
      const label=value===null?'Noch nicht bewertet':stats.right+' von '+stats.total+(context.includes('Lernstand')?' Aufgaben beherrscht (':' richtig (')+formatted+')';
      el.setAttribute('aria-label',context+': '+label);
      el.title=label;
      const badge=el.querySelector('.foxly-accuracy-star');
      // The visible fill uses the unrounded fraction of the actual deck.
      badge.style.setProperty('--foxly-star-cut',(100-(exactPercent(stats.right,stats.total)??0))+'%');
      el.classList.toggle('has-decimals',value!==null&&!Number.isInteger(value));
      el.querySelector('.foxly-accuracy-value').textContent=formatted;
    }
    const practiceStar=createStar();
    original.replaceChildren(practiceStar);
    original.classList.add('foxly-accuracy-slot');
    paint(practiceStar,result(),'Trefferquote');
    function allItems(ch,m){
      if(!ch)return [];
      if(m==='weak')return typeof currentChapterWeak==='function'?Object.values(currentChapterWeak()):[];
      if(m==='grammar'||m==='gtable')return (ch.grammarTables||[]).map(t=>({...t,ptype:'gtable'}));
      if(m==='clock')return [];
      return typeof root.__seniorItemsForMode==='function'?root.__seniorItemsForMode(ch,m):[];
    }
    function stored(ch,m,rows,items){
      if(m==='lessoncheck'){
        const records=db()?.examRecords;
        return examScore(records?.lessonChecks?.[ch.id]);
      }
      return historyScore(evidence,rows,ch,m,items??allItems(ch,m));
    }
    function ensureCardStar(card,stats,m){
      let star=card.querySelector('.foxly-accuracy');
      if(!star){star=createStar();card.append(star);card.classList.add('foxly-has-accuracy');}
      paint(star,stats,isMasteryMode(m)?'Lernstand':'Bisherige Trefferquote');
    }
    function updateOverview(){
      const ch=chapter();
      if(!ch||!evidence||(!menu.classList.contains('active')&&!byId('lesson-select')?.classList.contains('active')))return;
      const rows=observations(evidence,db());
      if(menu.classList.contains('active')){
        for(const m of MODES){
          const card=byId('mode-'+m);
          if(card)ensureCardStar(card,stored(ch,m,rows),m);
        }
      }
      const list=byId('lesson-select-list');
      if(list&&byId('lesson-select')?.classList.contains('active')){
        for(const card of list.querySelectorAll('[data-mode][data-lesson]')){
          const m=card.dataset.mode,lesson=card.dataset.lesson;
          const items=allItems(ch,m).filter(i=>!lesson||String(i.lessonName||i.lesson||'')===lesson);
          ensureCardStar(card,stored(ch,m,rows,items),m);
        }
      }
    }
    function storedPracticeScore(){
      const ch=chapter(),m=mode();
      if(!ch||!evidence)return result();
      const rows=observations(evidence,db());
      // The practice star represents the entire selected chapter, even when
      // the active queue is limited to 20 cards or a particular lesson.
      return stored(ch,m==='gtable'?'grammar':m,rows);
    }
    function updatePractice(){
      if(!active())return;
      if(isMasteryMode(mode()))paint(practiceStar,storedPracticeScore(),'Lernstand im Kapitel');
      else paint(practiceStar,counts.total?counts:storedPracticeScore(),counts.total?'Trefferquote dieser Übung':'Bisherige Trefferquote');
    }
    function reset(){
      counts=result();seen=new WeakMap();
      updatePractice();
    }
    function transition(){
      const now=active();
      if(now&&!wasActive)reset();
      wasActive=now;
      updateOverview();
    }
    // Count an actual evaluated response once per queue position; revealing,
    // skipping or revisiting the overview cannot change the live percentage.
    function record(ok){
      if(!active()||!currentItem()||!Array.isArray(_pQ))return;
      let indices=seen.get(_pQ);
      if(!indices){indices=new Set();seen.set(_pQ,indices);}
      if(indices.has(_pI))return;
      indices.add(_pI);
      counts=result(counts.right+(ok?1:0),counts.total+1);
      // For fixed decks, repaint after the existing evidence hook has saved
      // the new verdict; never substitute the current round's hit rate.
      if(!isMasteryMode(mode()))updatePractice();
    }
    for(const name of ['fcResult','showFeedback']){
      const fn=root[name];if(typeof fn!=='function')continue;
      root[name]=function(ok){
        record(!!ok);
        const value=fn.apply(this,arguments);
        if(active())updatePractice();
        return value;
      };
    }
    // Standalone grammar tables do not call the usual feedback hook.
    // Record a fully correct table as a single mastered exercise, using the
    // existing grammar-table evidence for both the overview and practice.
    const check=root.checkGrammarTablePractice;
    if(typeof check==='function')root.checkGrammarTablePractice=function(asCard){
      const value=check.apply(this,arguments);
      if(!asCard&&active()&&mode()==='gtable'){
        const inputs=Array.from(practice.querySelectorAll('.gt-practice-table input'));
        if(inputs.length){
          const right=inputs.filter(el=>el.classList.contains('ok')).length;
          counts=result(right,inputs.length);
          const item=currentItem(),ch=chapter(),cache=db();
          const user=root.marcelaAuth?.user();
          if(item&&ch&&cache&&evidence&&user?.uid&&user.verified&&root.crypto?.randomUUID){
            const event=evidence.observe({item:{...item,ptype:'gtable'},chapterId:ch.id,mode:'gtable',correct:right===inputs.length,id:root.crypto.randomUUID()});
            if(event){
              cache.learningEvidence=evidence.merge({[event.id]:event},cache.learningEvidence);
              cache.studyMemory=evidence.mergeStudyMemory(cache.studyMemory,evidence.memoryFromEvents(cache.learningEvidence));
              root.save(cache);
            }
          }
          updatePractice();
        }
      }
      return value;
    };
    // These callbacks run after the legacy view/router functions. Existing
    // splash, chapter and administrator streaks are never modified.
    const show=root.showView;
    if(typeof show==='function')root.showView=function(id){
      const value=show.apply(this,arguments);
      transition();return value;
    };
    // A repeat button can start a new exercise while the practice view stays
    // active. Reset only when a new queue was actually created.
    for(const name of ['startPractice','startWeakPractice','startLessonCheck','startGlobalLessonCheck','startGrammarTablePractice']){
      const fn=root[name];if(typeof fn!=='function')continue;
      root[name]=function(){
        const previous=typeof _pQ!=='undefined'?_pQ:null;
        const value=fn.apply(this,arguments);
        if(active()&&typeof _pQ!=='undefined'&&_pQ!==previous)reset();
        return value;
      };
    }
    const stats=root.refreshStats;
    if(typeof stats==='function')root.refreshStats=function(){
      const value=stats.apply(this,arguments);
      updateOverview();return value;
    };
    const menuObserver=new MutationObserver(transition);
    menuObserver.observe(practice,{attributes:true,attributeFilter:['class']});
    menuObserver.observe(menu,{attributes:true,attributeFilter:['class']});
    // Lesson select can be generated dynamically.
    const lessonObserver=new MutationObserver(()=>updateOverview());
    const lessonView=()=>byId('lesson-select');
    function observeLesson(){
      const view=lessonView();
      if(view&&!view.dataset.foxlyAccuracyObserved){
        view.dataset.foxlyAccuracyObserved='1';
        lessonObserver.observe(view,{attributes:true,attributeFilter:['class']});
        const list=byId('lesson-select-list');if(list)lessonObserver.observe(list,{childList:true});
      }
    }
    const open=root.openLessonSelect;
    if(typeof open==='function')root.openLessonSelect=function(){
      const value=open.apply(this,arguments);observeLesson();updateOverview();return value;
    };
    observeLesson();transition();
  }
  const api={percent,exactPercent,formatPercent,result,observations,historyScore,examScore,isMasteryMode,install};
  if(typeof module==='object')module.exports=api;
  else install();
})(typeof window==='object'?window:globalThis);
