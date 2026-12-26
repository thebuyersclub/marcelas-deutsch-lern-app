/* Private recap from recorded results. Only the server can authorize mail delivery. */
(function(root){'use strict';
 const skills={
  clock:'Uhrzeiten',vocabulary:'Vokabeln',grammar:'Grammatik',grammar_table:'Grammatiktabellen',
  writing:'Schreiben auf Deutsch',word_order:'Satzbau',sentence_order:'Satzreihenfolge',
  gap:'Lückentexte',question:'Frage und Antwort',recognition:'Antworten auswählen',
  self_report:'Karteikarten und Wiederholung',foxly:'Ferilo-Übungen'
 };
 const list=new Intl.ListFormat('de-AT',{style:'long',type:'conjunction'});
 const vienna=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna'});
 const dayAt=at=>vienna.format(new Date(at));
 function duration(seconds){
  const n=Math.floor(seconds), h=Math.floor(n/3600), m=Math.floor(n/60)%60, s=n%60;
  return list.format([h? h+(h===1?' Stunde':' Stunden'):'',m?m+(m===1?' Minute':' Minuten'):'',s?s+(s===1?' Sekunde':' Sekunden'):''].filter(Boolean));
 }
 function studyGroups(ledger,day){
  const tasks=new Map(),groups=new Map();
  const recent=Object.values(ledger||{}).filter(e=>e&&Number.isFinite(e.ts)&&Math.abs(e.ts)<8.64e15&&dayAt(e.ts)===day)
   .sort((a,b)=>a.ts-b.ts);
  for(const e of recent){
   if(typeof e.correct!=='boolean'||!Object.hasOwn(skills,e.dimension)||typeof e.chapterId!=='string')continue;
   const k=JSON.stringify([e.chapterId,e.table,e.contentId,e.dimension,e.direction,e.fingerprint]);
   const old=tasks.get(k);
   tasks.set(k,{chapterId:e.chapterId,skill:e.dimension,correct:e.correct,missed:!e.correct||!!old?.missed});
  }
  for(const e of tasks.values()){
   const k=JSON.stringify([e.chapterId,e.skill]);
   const g=groups.get(k)||{chapterId:e.chapterId,skill:e.skill,practised:0,open:0,improved:0};
   g.practised++;
   if(e.skill!=='self_report'){
    if(!e.correct)g.open++;
    if(e.correct&&e.missed)g.improved++;
   }
   groups.set(k,g);
  }
  return [...groups.values()];
 }
 function build({seconds,goal=5400,day,ledger,chapters,foxly}){
  if(!Number.isFinite(seconds)||seconds<goal)return null;
  const rows=[...studyGroups(ledger,day),...(foxly?.day===day&&Array.isArray(foxly.groups)?foxly.groups:[])];
  const names=new Map((chapters||[]).filter(c=>c?.id&&typeof c.name==='string').map(c=>[c.id,c.name.trim()]));
  const topics=new Map();
  for(const r of rows){
   if(!r||!Object.hasOwn(skills,r.skill)||!(r.practised>0))continue;
   const g=topics.get(r.skill)||{count:0,open:0,improved:0};
   g.count+=r.practised;g.open+=Number(r.open)||0;g.improved+=Number(r.improved)||0;
   topics.set(r.skill,g);
  }
  const rank=[...topics].sort((a,b)=>b[1].count-a[1].count);
  const titleNames=[...new Set(rows.map(r=>names.get(r?.chapterId)).filter(Boolean))].slice(0,4);
  const topicNames=rank.map(([k])=>skills[k]);
  const open=rank.filter(([,g])=>g.open>0).sort((a,b)=>b[1].open-a[1].open);
  const improved=rank.filter(([,g])=>g.improved>0&&g.open===0);
  const paragraphs=['Heute habe ich '+duration(seconds)+' Deutsch gelernt und mein Tagesziel von '+Math.floor(goal/60)+' Minuten erreicht.'];
  if(topicNames.length){
   paragraphs.push('Geübt habe ich '+list.format(topicNames)+'.'+(titleNames.length?' Meine Kapitel dazu: '+list.format(titleNames.map(n=>'„'+n+'“'))+'.':''));
   if(open.length)paragraphs.push('Beim nächsten Mal möchte ich diese Themen noch einmal üben: '+list.format(open.slice(0,4).map(([k])=>skills[k]))+'. Da sind noch Aufgaben offen.');
   else if(rank.some(([k])=>k!=='self_report'))paragraphs.push('Bei den erfassten bewerteten Aufgaben ist keine offene Schwierigkeit zu sehen.');
   else paragraphs.push('Bei meinen Wiederholungen wurde keine Antwort bewertet. Deshalb kann ich daraus noch keinen Übungsbedarf ableiten.');
   if(improved.length)paragraphs.push('Nach etwas Übung hat es bei diesen Themen besser geklappt: '+list.format(improved.slice(0,3).map(([k])=>skills[k]))+'.');
  }else paragraphs.push('Meine Lernzeit wurde erfasst. Welche Themen ich geübt habe und wo ich noch weiterüben kann, ist heute aus den verfügbaren Ergebnissen nicht ersichtlich.');
  paragraphs.push('Liebe Grüße Marcela');
  return paragraphs;
 }

 if(typeof module==='object'){module.exports={build,studyGroups,dayAt};return;}
 const doc=root.document;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e;};
 const panel=node('aside'),header=node('div'),heading=node('strong','Mein Lernrückblick');
 const close=node('button','Schließen'),content=node('div'),status=node('small'),reopen=node('button','Lernrückblick öffnen');
 const style=node('style');
 style.textContent='#daily-learning-report{position:fixed;z-index:850;inset:max(10px,env(safe-area-inset-top)) 12px auto auto;width:min(380px,calc(100vw - 24px));max-height:42dvh;overflow:auto;box-sizing:border-box;padding:13px 15px;border:1px solid var(--bg2,#888);border-radius:16px;background:var(--sur,#fff);color:var(--text,#222);box-shadow:0 12px 30px #0003;font:inherit;overscroll-behavior:contain}#daily-learning-report header,#daily-learning-report .daily-head{display:flex;justify-content:space-between;align-items:center;gap:12px}#daily-learning-report p{margin:9px 0;font-size:14px;line-height:1.45}#daily-learning-report small{display:block;color:var(--text2,#555);font-size:12px}#daily-learning-report small:empty{display:none}#daily-learning-report button,#daily-learning-report-open{font:inherit;font-size:13px;border:1px solid var(--bg2,#aaa);border-radius:9px;padding:6px 9px;color:var(--text,#222);background:var(--sur2,#eee)}#daily-learning-report-open{margin-top:7px}';
 panel.id='daily-learning-report';heading.id='daily-learning-report-heading';panel.setAttribute('aria-labelledby',heading.id);
 panel.hidden=true;header.className='daily-head';header.append(heading,close);panel.append(header,content,status);
 reopen.id='daily-learning-report-open';reopen.hidden=true;
 close.type=reopen.type='button';
 doc.head.append(style);doc.body.append(panel);
 doc.querySelector('#goal-banner .goal-banner-sub')?.after(reopen);

 let key='',remote=null,requestedAt=0,pending=null,opened=new Set(),allowedOwner='',previous='',statusText='';
 const clock=()=>Math.floor(Date.now()/1000);
 // Use a separate authenticated dispatch operation. Closing the private recap
 // doesn't affect the test or create a second send on refresh.
 const testDelivery=new Map();
 function maybeDeliverTestRecap(user,seconds,at){
  if(!user?.verified||!user.uid||seconds<5400||
     root.navigator.onLine===false||!root.MARCELA_CONFIG?.teacherEndpoint)return;
  const day=dayAt(at),id=user.uid+':'+day;
  const previousAttempt=testDelivery.get(id);
  if(previousAttempt?.done||previousAttempt?.pending||at-(previousAttempt?.at||0)<60000)return;
  for(const key of testDelivery.keys())if(key!==id)testDelivery.delete(key);
  const attempt={at,pending:true,done:false};
  testDelivery.set(id,attempt);
  (async()=>{
   try{
    const headers=await root.marcelaAuth.headers();
    if(root.marcelaAuth.user()?.uid!==user.uid||dayAt(Date.now())!==day)return;
    const response=await root.fetch(root.MARCELA_CONFIG.teacherEndpoint,{method:'POST',
     headers:{...headers,'Content-Type':'application/json'},
     body:JSON.stringify({operation:'daily_test_recap_email'}),
     signal:AbortSignal.timeout(35000),cache:'no-store'});
    if(!response.ok)return;
    const {delivery}=await response.json();
    attempt.done=['sent','already_sent','delivery_unknown','no_consent','disabled','not_configured'].includes(delivery);
   }catch(_){/* retry later; the transport deduplicates all attempted sends */}
   finally{attempt.pending=false;}
  })();
 }
 // The initialized in-memory cache is account-scoped; don't open during signin.
 root.addEventListener('pagehide',()=>{panel.hidden=true;});
 function reset(next){key=next;remote=null;requestedAt=0;pending?.abort();pending=null;previous='';statusText='';panel.hidden=true;content.replaceChildren();status.textContent='';}
 function fetchFoxly(){
  if(pending||!root.MARCELA_CONFIG?.teacherEndpoint||root.navigator.onLine===false)return;
  requestedAt=clock();const account=key,controller=new AbortController();pending=controller;
  const timeout=root.setTimeout(()=>controller.abort(),9000);
  statusText=remote?'':'Ferilo-Ergebnisse werden geladen …';
  (async()=>{
   try{
    const headers=await root.marcelaAuth.headers();
    if(controller.signal.aborted||account!==key)return;
    const response=await root.fetch(root.MARCELA_CONFIG.teacherEndpoint,{method:'POST',headers:{...headers,'Content-Type':'application/json'},
     body:JSON.stringify({operation:'daily_progress'}),signal:controller.signal,cache:'no-store'});
    if(!response.ok)throw Error('state');
    const data=await response.json();
    if(!Object.hasOwn(data,'dailyProgress'))throw Error('dailyProgress');
    if(account===key&&pending===controller){remote=data.dailyProgress||{groups:[]};statusText='';}
   }catch(_){if(account===key&&pending===controller)statusText=remote?'':'Ferilo-Ergebnisse sind gerade nicht verfügbar.';}
   finally{root.clearTimeout(timeout);if(pending===controller){pending=null;update();}}
  })();
 }
 function update(){
  const user=root.marcelaAuth?.user(),data=typeof _cache==='undefined'?null:_cache;
  const day=typeof root.todayKey==='function'?root.todayKey():dayAt(Date.now());
  const goal=typeof GOAL_SECS==='number'?GOAL_SECS:5400;
  const seconds=Number(data?.stats?.[day]||0);
  if(!user?.verified||!user.uid||user.uid!==allowedOwner||!(seconds>=goal)){
   if(key)reset('');reopen.hidden=true;return;
  }
  const id=user.uid+':'+day;
  if(key!==id)reset(id);
  reopen.hidden=false;
  if(doc.hidden)return;
  maybeDeliverTestRecap(user,seconds,Date.now());
  if(!opened.has(id)){
   opened.add(id);
   const storageKey='marcela.daily-recap.seen.'+user.uid;
   let seen=false;
   try{seen=root.localStorage.getItem(storageKey)===day;root.localStorage.setItem(storageKey,day);}catch(_){}
   if(!seen)panel.hidden=false;
  }
  if(panel.hidden)return;
  if(clock()-requestedAt>=45)fetchFoxly();
  const lines=build({day,seconds,goal,ledger:data.learningEvidence,chapters:data.chapters,foxly:remote});
  const signature=JSON.stringify(lines);
  if(signature!==previous){content.replaceChildren(...lines.map(text=>node('p',text)));previous=signature;}
  const requiredWarning=root.navigator.onLine===false&&!remote?'Offline: Ferilo-Ergebnisse sind noch nicht geladen.':statusText;
  if(status.textContent!==requiredWarning)status.textContent=requiredWarning;
 }
 close.onclick=()=>{panel.hidden=true;};
 reopen.onclick=()=>{panel.hidden=false;requestedAt=0;update();close.focus();};
 const load=root.loadData;
 if(typeof load==='function')root.loadData=async function(){
  const uid=root.marcelaAuth?.user()?.uid;
  const result=await load.apply(this,arguments);
  if(uid&&root.marcelaAuth?.user()?.uid===uid)allowedOwner=uid;
  update();
  return result;
 };
 const refresh=root.refreshTimers;
 if(typeof refresh==='function')root.refreshTimers=function(){const result=refresh.apply(this,arguments);try{update();}catch(_){/* Recap must never interrupt the timer. */}return result;};
 root.setInterval(update,4000);
 doc.addEventListener('visibilitychange',update);
})(typeof window==='object'?window:globalThis);
