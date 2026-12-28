/* Getrennte Lerninhalte, Ergänzungen und persönlicher Fortschritt. */
(function () {
  'use strict';
  const config=window.MARCELA_CONFIG;
  const root='projects/'+config.firebaseProjectId+'/databases/(default)/documents';
  const base='https://firestore.googleapis.com/v1/'+root;
  let baseVersion=null, baseSignature=null, progressSignature=null, saving=Promise.resolve();
  let pollStarted=false, dirty=false, conflicted=false;
  let syncing=false;
  let progressClient='',progressSequence=0,progressAckSequence=0,progressAck=null;
  let localRevision=0, memoryPending=null, draining=false, accountId=null, homeSync=null;
  let signOut=null,ackWitness=null; // explicit logout gate; ordinary background flow unchanged
  const readPending=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(_){return null;}};
  const writeLocal=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch(_){return false;}};
  const clearPending=key=>{try{localStorage.removeItem(key);}catch(_){}};
  const activePending=()=>memoryPending||readPending(pendingKey());
  const clone=value=>JSON.parse(JSON.stringify(value));
  const canonical=v=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'):JSON.stringify(v);
  const user=()=>window.marcelaAuth.user();
  const pendingKey=()=>LS_KEY+'_pending'+(progressClient?'_'+progressClient:'');
  const signOutActive=()=>!!signOut&&signOut.owner===accountId&&signOut.owner===user()?.uid&&signOut.storageKey===LS_KEY;
  const compactLocal=({studyMemory,learningEvidence,_migration,...rest})=>rest;
  const snapshotLocal=snapshot=>compactLocal(snapshot.progress);
  const matchesAck=(personal,snapshot)=>{const a=personal?._sync?.[snapshot.progressClient];return a?.sequence===snapshot.progressSequence&&canonical(compactLocal(a.local))===canonical(snapshotLocal(snapshot));};
  function rememberAck(snapshot){ackWitness={client:snapshot.progressClient,sequence:snapshot.progressSequence,local:canonical(snapshotLocal(snapshot))};}
  function rememberRemoteAck(personal){const a=personal?._sync?.[progressClient];ackWitness=a?{client:progressClient,sequence:a.sequence,local:canonical(a.local)}:null;}
  function progressClientForTab(){
    const key=LS_KEY+'_progress_tab';
    try{let id=sessionStorage.getItem(key);if(!id){id=crypto.randomUUID();sessionStorage.setItem(key,id);}return id;}
    catch(_){return progressClient||crypto.randomUUID();}
  }
  const statusId='marcela-save-status';
  let refreshWarning=null, statusTimer=null, lastWarning=null, lastWarningAt=0;
  function hideStatus(reset=false){
    if(statusTimer!==null){clearTimeout(statusTimer);statusTimer=null;}
    const box=document.getElementById(statusId);
    if(box){box.textContent='';box.hidden=true;}
    if(reset){lastWarning=null;lastWarningAt=0;refreshWarning=null;}
  }
  function status(message,error=false) {
    // Successful background connections and saves must never interrupt learning.
    if(!error){hideStatus(true);return false;}
    // Failed automatic retries must not keep the notice on screen indefinitely.
    const now=Date.now();
    if(lastWarning===message&&now-lastWarningAt<60000)return false;
    lastWarning=message;lastWarningAt=now;refreshWarning=null;
    if(statusTimer!==null)clearTimeout(statusTimer);
    let box=document.getElementById(statusId);
    if(!box){box=document.createElement('div');box.id=statusId;box.setAttribute('role','status');box.setAttribute('aria-live','polite');
      box.style.cssText='position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);left:12px;right:12px;max-width:436px;margin-inline:auto;z-index:20000;background:#fff9e8;border:1px solid #e8843d;border-radius:12px;padding:10px 14px;box-shadow:0 2px 14px #0002;font:700 13px Nunito,system-ui;pointer-events:none';document.body.append(box);}
    box.hidden=false;
    box.textContent=message;box.style.color='#b42318';
    statusTimer=setTimeout(()=>hideStatus(),3500);
    return true;
  }
  function clearRefreshWarning(kind='personal'){
    if(refreshWarning?.kind===kind && lastWarning===refreshWarning.message)hideStatus(true);
  }
  async function request(path,options={},missingAllowed=false) {
    if(config.provider==='supabase')return window.marcelaSupabaseTransport.request(path,options,missingAllowed);
    if(!window.marcelaTestEnvironment.ready() || !user()?.verified) throw new Error('Bitte zuerst mit bestätigtem Konto anmelden.');
    const response=await fetch(base+path,{...options,headers:{'Content-Type':'application/json',...await window.marcelaAuth.headers(),...options.headers},signal:AbortSignal.timeout(15000)});
    if(missingAllowed&&response.status===404)return null;
    const result=await response.json();
    if(!response.ok){
      const conflict=response.status===409||result.error?.status==='FAILED_PRECONDITION';
      const error=new Error(conflict?'Die Inhalte wurden inzwischen auf einem anderen Gerät geändert. Deine Änderungen bleiben lokal erhalten.':'Cloud-Zugriff fehlgeschlagen. Bitte Verbindung und Kontorechte prüfen.');
      if(conflict)error.code='CONFLICT';throw error;
    }
    return result;
  }
  const studyEvidence=()=>typeof module==='object'?require('./learning-evidence.js'):window.marcelaEvidence;
  function durableStudy(data){
    const evidence=studyEvidence();
    return evidence?evidence.mergeStudyMemory(data.studyMemory,evidence.memoryFromEvents(data.learningEvidence)):data.studyMemory||{};
  }
  function progressOf(data){return {stats:data.stats||{},streak:data.streak||0,weak:data.weak||{},examRecords:data.examRecords||{},resets:data.resets||{},learningEvidence:data.learningEvidence||{},studyMemory:data.studyMemory||{},legacyImported:data.legacyImported===true,...(data._migration?{_migration:data._migration}:{})};}
  function mergeProgress(remote,baseline,local){
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    function merge(r,b,l){
      if(same(l,b))return clone(r===undefined?null:r);
      if(same(r,b)||r===undefined)return l===undefined?undefined:clone(l);
      if(l===undefined)return r; // Gleichzeitig erneut falsch beantwortete Einträge bleiben erhalten.
      if(r&&l&&typeof r==='object'&&typeof l==='object'&&!Array.isArray(r)&&!Array.isArray(l)){
        if(Number.isFinite(r.ts)&&Number.isFinite(l.ts))return clone(l.ts>r.ts?l:r);
        const out={};for(const key of new Set([...Object.keys(r),...Object.keys(b||{}),...Object.keys(l)])){
          const v=merge(r[key],b?.[key],l[key]);if(v!==undefined)Object.defineProperty(out,key,{value:v,enumerable:true,writable:true,configurable:true});
        }return out;
      }
      return clone(r); // Gleichzeitige widersprüchliche Änderungen nicht blind ersetzen.
    }
    const out=merge(progressOf(remote),progressOf(baseline),progressOf(local));out.stats={...(remote.stats||{})};
    // Import provenance belongs to the account, never to a tab's editable state.
    if(remote._migration!=null)out._migration=clone(remote._migration);
    else delete out._migration;
    for(const day of new Set([...Object.keys(baseline.stats||{}),...Object.keys(local.stats||{})])){
      const delta=Number(local.stats?.[day]||0)-Number(baseline.stats?.[day]||0);
      const reset=local.resets?.[day],oldReset=baseline.resets?.[day];
      if(reset?.id&&reset.id!==oldReset?.id&&Number(reset.ts)>Number(remote.resets?.[day]?.ts||0))out.stats[day]=Number(local.stats?.[day]||0);
      else if(delta>0)out.stats[day]=Number(remote.stats?.[day]||0)+delta;
    }
    const observations=new Map();
    for(const ledger of [remote.learningEvidence,local.learningEvidence])for(const event of Object.values(ledger||{})){
      if(event&&event.version===1&&typeof event.id==='string'&&Number.isFinite(event.ts)&&!observations.has(event.id))observations.set(event.id,event);
    }
    const helper=studyEvidence();
    out.studyMemory=helper?helper.mergeStudyMemory(durableStudy(remote),durableStudy(local)):{...remote.studyMemory,...local.studyMemory};
    out.learningEvidence=Object.fromEntries([...observations.values()].sort((a,b)=>b.ts-a.ts||a.id.localeCompare(b.id)).slice(0,500).map(e=>[e.id,e]));
    out.legacyImported=!!(remote.legacyImported||local.legacyImported);
    out.streak=0;const date=new Date();
    for(let i=0;i<730;i++){
      const day=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
      if(Number(out.stats[day]||0)<5400)break;out.streak++;date.setDate(date.getDate()-1);
    }
    return out;
  }
  async function persistProgress(snapshot,recovering=false){
    for(let attempt=0;attempt<4;attempt++){
      if(user()?.uid!==snapshot.owner)throw new Error('Das Lernkonto wurde gewechselt.');
      const path='/progress/'+encodeURIComponent(snapshot.owner),doc=await request(path,{progressClient:snapshot.progressClient},true);
      if(user()?.uid!==snapshot.owner)throw new Error('Das Lernkonto wurde gewechselt.');
      const remote=doc?JSON.parse(doc.fields?.data?.stringValue||'{}'):{};
      const previous=remote._sync?.[snapshot.progressClient];
      if(previous&&previous.sequence>=snapshot.progressSequence){
        if(signOutActive()&&!matchesAck(remote,snapshot))throw new Error('Lernstand-Bestätigung stimmt nicht überein.');
        if(recovering)return;
        rememberAck(snapshot);progressAck=clone(snapshot.progress);progressAckSequence=snapshot.progressSequence;progressSignature=JSON.stringify(snapshot.progress);return;
      }
      const baseline=previous&&previous.sequence>snapshot.progressBaseSequence?previous.local:snapshot.progressBase;
      if(recovering){
        // Never replay across a different manual timer reset.
        for(const day of Object.keys(snapshot.progress.stats||{})){
          if(snapshot.progress.stats[day]!==baseline?.stats?.[day] &&
             (remote.resets?.[day]?.id!==baseline?.resets?.[day]?.id ||
              snapshot.progress.resets?.[day]?.id!==baseline?.resets?.[day]?.id))
            throw new Error('Zeitkonflikt nach Tagesreset');
        }
      }
      const merged=mergeProgress(remote,baseline||{},snapshot.progress);
      // The monotonic study summary is merged independently, so it need not
      // be duplicated in every device's acknowledged progress snapshot.
      const baselineProgress=snapshotLocal(snapshot);
      merged._sync={...(remote._sync||{}),[snapshot.progressClient]:{sequence:snapshot.progressSequence,local:baselineProgress}};
      const condition=doc?'currentDocument.updateTime='+encodeURIComponent(doc.updateTime):'currentDocument.exists=false';
      try{
        await request(path+'?'+condition,{method:'PATCH',progressClient:snapshot.progressClient,body:JSON.stringify({fields:{data:{stringValue:JSON.stringify(merged)},syncVersion:{integerValue:'2'}}})});
        if(user()?.uid!==snapshot.owner||accountId!==snapshot.owner)throw new Error('Das Lernkonto wurde gewechselt.');
        if(signOutActive()){
          const check=await request(path,{progressClient:snapshot.progressClient,verify:true},true);
          if(user()?.uid!==snapshot.owner||accountId!==snapshot.owner||!check||!matchesAck(JSON.parse(check.fields?.data?.stringValue||'{}'),snapshot))
            throw new Error('Lernstand konnte nicht bestätigt werden.');
        }
        if(recovering)return;
        rememberAck(snapshot);progressAck=clone(snapshot.progress);progressAckSequence=snapshot.progressSequence;progressSignature=JSON.stringify(snapshot.progress);return;
      }catch(error){if(error.code!=='CONFLICT')throw error;}
    }
    throw new Error('Der Lernstand wird gerade auf einem anderen Gerät gespeichert. Deine Änderungen bleiben lokal erhalten; bitte erneut versuchen.');
  }
  function baseChapters(data){return (data.chapters||[]).filter(ch=>!ch._dictionaryAdditions).map(ch=>{const clean={...ch};for(const field of ['vocab','sentences','lessons'])if(Array.isArray(ch[field]))clean[field]=ch[field].filter(item=>!item._chapterAdditionPending);return clean;});}
  async function getBase() {
    const doc=await request('/app/data',{},true);
    return {doc,chapters:doc?JSON.parse(doc.fields?.chapters?.stringValue||'[]'):[]};
  }
  async function listAdditions() {
    const docs=[];let pageToken='';
    do {
      const page=await request('/dictionaryAdditions?pageSize=100'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
      docs.push(...(page.documents||[]));pageToken=page.nextPageToken||'';
    } while(pageToken);
    return docs;
  }
  function withAdditions(chapters,docs){
    if(!docs.length)return chapters;
    for(const doc of docs){
      const f=doc.fields||{},type=f.type?.stringValue,chapterId=f.chapterId?.stringValue;
      if(!['vocab','sentence'].includes(type)||!chapterId)continue;
      const ch=chapters.find(c=>c.id===chapterId);if(!ch)continue;
      const item={id:doc.name.split('/').pop(),de:f.de?.stringValue||'',cz:f.cz?.stringValue||'',example:f.example?.stringValue||'',lessonName:'Standard',_chapterAdditionPending:true};
      const field=type==='vocab'?'vocab':'sentences';ch[field]=ch[field]||[];
      if(!ch[field].some(x=>x.id===item.id))ch[field].push(item);
      if(type==='sentence'){ch.lessons=ch.lessons||[];const id='m-order-from-'+item.id;if(!ch.lessons.some(x=>x.id===id))ch.lessons.push({id,type:'order',correct:item.de.split(/\s+/),cz:item.cz,lessonName:'Standard',_chapterAdditionPending:true});}
    }
    return chapters;
  }
  let retryRecovery=false;
  async function recoverOtherTabs(uid){
    if(config.provider!=='supabase')return;
    retryRecovery=false;
    const prefix=LS_KEY+'_pending_',keys=[];
    try{
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key?.startsWith(prefix)&&key!==pendingKey())keys.push(key);
      }
    }catch(_){return false;}
    for(const key of keys){
      if(user()?.uid!==uid||accountId!==uid)return false;
      try{
        const raw=localStorage.getItem(key);
        if(!raw)continue;
        const p=JSON.parse(raw);
        if(p?.owner!==uid||!p.progressClient||key!==prefix+p.progressClient)continue;
        if(!p.progress?.stats||!p.progressBase?.stats||
           !Number.isSafeInteger(p.progressSequence)||!Number.isSafeInteger(p.progressBaseSequence)||
           p.progressBaseSequence<0||p.progressSequence<=p.progressBaseSequence)
          throw new Error('Unbekannte Sicherung');
        await persistProgress(p,true);
        // Keep any newer snapshot written while the request was in flight.
        if(user()?.uid!==uid||accountId!==uid)return false;
        if(localStorage.getItem(key)===raw)clearPending(key);
      }catch(_){retryRecovery=true;}
    }
    return !retryRecovery;
  }
  async function load() {
    const uid=user().uid;
    await saving;
    signOut=null;
    if(accountId&&accountId!==uid){memoryPending=null;dirty=false;conflicted=false;progressClient='';progressSequence=0;}
    accountId=uid;
    if(!progressClient)progressClient=progressClientForTab();
    if(user()?.offline){
      const cached=readPending(LS_KEY);
      if(!cached?.chapters?.length||user()?.uid!==uid)throw new Error('Offline-Daten fehlen');
      // Continue the most recent unsent journal with its original baseline.
      const prefix=LS_KEY+'_pending_';
      const journals=Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>readPending(k))
        .filter(p=>p?.owner===uid&&p.progressClient&&p.progress?.stats&&p.progressBase?.stats&&Number.isSafeInteger(p.progressSequence))
        .sort((a,b)=>(b.writtenAt||0)-(a.writtenAt||0));
      const p=journals.find(p=>p.progressClient===progressClient)||journals[0];
      if(p){
        progressClient=p.progressClient;progressSequence=p.progressSequence;memoryPending=p;dirty=true;
        progressAck=clone(p.progressBase);progressAckSequence=p.progressBaseSequence||0;
      }else{
        progressClient=crypto.randomUUID();progressSequence=0;progressAckSequence=0;
        progressAck=clone(progressOf(cached));
      }
      sessionStorage.setItem(LS_KEY+'_progress_tab',progressClient);
      _cache={...cached,...(p?.progress||{})};// A cached journal has not yet been acknowledged, even after restart.
      progressSignature=p?null:JSON.stringify(progressOf(_cache));
      retryRecovery=true;
      return;
    }
    const recovered=await recoverOtherTabs(uid);
    if(user()?.uid!==uid)throw new Error('Konto gewechselt');
    const additions=await listAdditions();
    const [remote,progress]=await Promise.all([getBase(),request('/progress/'+encodeURIComponent(uid),{progressClient},true)]);
    baseVersion=remote.doc?.updateTime||null;baseSignature=JSON.stringify(remote.chapters);
    let personal=progress?JSON.parse(progress.fields?.data?.stringValue||'{}'):{};
    progressAck=clone(progressOf(personal));progressAckSequence=personal._sync?.[progressClient]?.sequence||0;rememberRemoteAck(personal);
    progressSequence=Math.max(progressSequence,progressAckSequence);
    progressSignature=JSON.stringify(progressOf(personal));
    let importLegacy=false;
    if(user().role==='learner'&&!personal.legacyImported){
      const archive=await request('/app/stats',{},true);
      if(archive){
        const historical=JSON.parse(archive.fields?.stats?.stringValue||'{}');
        personal.stats={...(personal.stats||{})};
        for(const [date,seconds] of Object.entries(historical)){
          if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(seconds)&&seconds>=0)
            personal.stats[date]=Math.max(personal.stats[date]||0,seconds);
        }
        personal.legacyImported=true;importLegacy=true;
      }
    }
    let chapters=remote.chapters;
    let pending=activePending(),legacyKey=null;
    if(!pending){legacyKey=LS_KEY+'_pending';pending=readPending(legacyKey);}
    if(pending?.owner&&pending.owner!==uid)pending=null;
    if(pending?.progressClient&&personal._sync?.[pending.progressClient]?.sequence>=pending.progressSequence){
      clearPending(legacyKey||pendingKey());memoryPending=null;pending=null;dirty=false;
    }
    if(pending){
      if(pending.progressClient){progressClient=pending.progressClient;progressSequence=Math.max(progressSequence,pending.progressSequence||0);progressAck=pending.progressBase||progressAck;progressAckSequence=pending.progressBaseSequence||0;}
      // Lokale Änderungen behalten. Ein Konflikt wird niemals automatisch überschrieben.
      memoryPending={...pending,owner:uid,legacyKey:pending.legacyKey||legacyKey};
      personal=pending.progress;
      if(config.provider!=='supabase'&&user().role==='admin')chapters=pending.chapters;
      dirty=true;conflicted=config.provider!=='supabase'&&user().role==='admin'&&pending.baseVersion!==baseVersion&&JSON.stringify(pending.chapters)!==baseSignature;
      if(conflicted)status('Lokale Änderungen und Cloud-Stand unterscheiden sich. Bitte vor weiteren Änderungen abgleichen.',true);
    }
    _cache={...progressOf(personal),chapters:withAdditions(chapters,additions)};
    if(typeof window.normalizeAppDataSeniorQA==='function')window.normalizeAppDataSeniorQA();
    writeLocal(LS_KEY,_cache);
    if(!pending){hideStatus(true);if(importLegacy)await save(_cache);}
    else if(!conflicted)void drainPending();
    if(recovered===false)status('Lokaler Lernstand noch nicht vollständig abgeglichen. Sicherung bleibt erhalten.',true);
  }
  async function persistSnapshot(snapshot){
    const sig=JSON.stringify(snapshot.chapters),psig=JSON.stringify(snapshot.progress);
    // Ohne Adminrolle gibt es keinen Schreibaufruf auf gemeinsame Inhalte.
    // Supabase content is read-only. Display normalization must never block personal saves.
    if(config.provider!=='supabase'&&user().role==='admin'&&sig!==baseSignature){
      const condition=baseVersion?'currentDocument.updateTime='+encodeURIComponent(baseVersion):'currentDocument.exists=false';
      const result=await request('/app/data?'+condition,{method:'PATCH',body:JSON.stringify({fields:{chapters:{stringValue:sig}}})});
      baseVersion=result.updateTime;baseSignature=sig;
    }
    if(psig!==progressSignature){
      await persistProgress(snapshot);
    }
  }
  function clearMatchingJournal(key,snapshot){
    try{const raw=localStorage.getItem(key);if(!raw)return;const p=JSON.parse(raw);
      if((!p?.owner||p.owner===snapshot.owner)&&p?.progressClient===snapshot.progressClient&&p?.progressSequence===snapshot.progressSequence&&canonical(p.progress)===canonical(snapshot.progress)&&localStorage.getItem(key)===raw)clearPending(key);
    }catch(_){}
  }
  // Der Server ist das Ziel; lokaler Speicher ist nur eine zusätzliche Sicherung.
  function drainPending(){
    if(user()?.offline||navigator.onLine===false){
      if(memoryPending&&!memoryPending.backedUp)status('Gerätespeicher voll. App geöffnet lassen und Internet verbinden.',true);
      return Promise.resolve(false);
    }
    if(draining||conflicted||!memoryPending)return saving;
    draining=true;
    saving=(async()=>{
      try{
        while(memoryPending&&!conflicted&&memoryPending.owner===user()?.uid){
          const snapshot=memoryPending,key=pendingKey();
          await persistSnapshot(snapshot);
          if(user()?.uid!==snapshot.owner||accountId!==snapshot.owner)return false;
          if(snapshot.legacyKey){if(signOutActive())clearMatchingJournal(snapshot.legacyKey,snapshot);else clearPending(snapshot.legacyKey);}
          if(memoryPending===snapshot){
            if(signOutActive())clearMatchingJournal(key,snapshot);else clearPending(key);memoryPending=null;dirty=false;hideStatus(true);
          }
        }
        return !memoryPending;
      }catch(error){
        if(error.code==='CONFLICT')conflicted=true;
        status(memoryPending?.backedUp?'Noch nicht online gespeichert. Die App versucht es erneut.':'Noch nicht online gespeichert. Bitte die App geöffnet lassen, bis die Verbindung wieder da ist.',true);
        return false;
      }finally{draining=false;}
    })();
    return saving;
  }
  function save(data){
    const owner=user()?.uid;
    if(!owner||owner!==accountId)return Promise.resolve(false);
    localRevision++;
    const previous=activePending();
    const snapshot={owner,writtenAt:Date.now(),chapters:config.provider==='supabase'?[]:clone(baseChapters(data)),progress:clone(progressOf(data)),baseVersion:conflicted&&previous?previous.baseVersion:baseVersion,
      progressClient,progressSequence:++progressSequence,progressBase:clone(progressAck||{}),progressBaseSequence:progressAckSequence,legacyKey:previous?.legacyKey};
    memoryPending=snapshot;dirty=true;
    let protectedJournal=false;
    if(signOutActive())try{const raw=localStorage.getItem(pendingKey());if(raw){const p=JSON.parse(raw);protectedJournal=!p||p.owner!==owner||p.progressClient!==progressClient;}}catch(_){protectedJournal=true;}
    snapshot.backedUp=!protectedJournal&&writeLocal(pendingKey(),{...snapshot,backedUp:true});
    writeLocal(LS_KEY,data);
    if(conflicted){status('Lokale Änderungen müssen mit dem Cloud-Stand abgeglichen werden.',true);return Promise.resolve(false);}
    return drainPending();
  }
  async function retryPending(){
    await saving;
    const pending=activePending();
    if(!pending){hideStatus(true);return true;}
    if(pending.owner&&pending.owner!==user()?.uid)return false;
    if(conflicted){
      const remote=await getBase(),sig=JSON.stringify(remote.chapters);
      if(user().role==='admin'&&sig!==JSON.stringify(pending.chapters)){
        status('Die Datenbank wurde auf einem anderen Gerät geändert. Bitte lokale Änderungen sichern und die Administration verständigen.',true);return false;
      }
      baseVersion=remote.doc?.updateTime||null;baseSignature=sig;
      pending.baseVersion=baseVersion;conflicted=false;
    }
    memoryPending={...pending,owner:user()?.uid};
    return drainPending();
  }
  // A return to either learner home flushes the existing account-scoped
  // journal. No new record, learning event or server write for an unchanged
  // snapshot. A conflicting or offline journal stays locally recoverable.
  function syncHome(){
    const account=user();
    if(!account?.verified||account.uid!==accountId)return Promise.resolve(false);
    const owner=account.uid;
    if(homeSync?.owner===owner)return homeSync.promise;
    const task=(async()=>{
      await saving;
      if(user()?.uid!==owner||accountId!==owner||!user()?.verified)return false;
      const pending=activePending();
      if(pending){
        if(pending.owner&&pending.owner!==owner)return false;
        if(conflicted)return false; // Never replace newer cloud content blindly.
        memoryPending={...pending,owner};
        return drainPending();
      }
      if(JSON.stringify(progressOf(_cache))!==progressSignature)return save(_cache);
      return true;
    })().catch(()=>{
      if(user()?.uid===owner&&accountId===owner)status('Lernstand noch nicht online gespeichert. Ferilo versucht es erneut.',true);
      return false;
    });
    const entry={owner,promise:task};homeSync=entry;
    void task.then(()=>{if(homeSync===entry)homeSync=null;});
    return task;
  }
  // Explicit logout must not discard a journal merely because a request was
  // started. The caller freezes learning/timers while this gate is active.
  const logoutFailure=reason=>({ok:false,reason});
  const signOutOwner=t=>!!t&&signOut===t&&user()?.verified&&user().uid===t.owner&&accountId===t.owner&&LS_KEY===t.storageKey&&progressClient===t.client;
  function pendingForSignOut(t){
    // Account-specific key prefix. Never delete or replay a foreign journal.
    const prefix=t.storageKey+'_pending';
    try{
      const keys=[prefix,pendingKey()];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(prefix+'_'))keys.push(k);}
      for(const key of new Set(keys)){const raw=localStorage.getItem(key);if(!raw)continue;let p;try{p=JSON.parse(raw);}catch(_){return true;}
        if(!p||!p.owner||p.owner===t.owner)return true; // unknown/own unconfirmed journal
      }
      return false;
    }catch(_){return true;}
  }
  function cancelSignOut(){
    const t=signOut;
    if(signOutOwner(t)&&t.phase==='cleared'){
      // If the auth logout itself fails, resume with the same verified snapshot
      // and tab identity (never replace a snapshot from another tab).
      try{if(t.clearedSnapshot&&localStorage.getItem(t.storageKey)===null)writeLocal(t.storageKey,_cache);}catch(_){}
      try{if(t.clearedTab&&sessionStorage.getItem(t.storageKey+'_progress_tab')===null)sessionStorage.setItem(t.storageKey+'_progress_tab',t.client);}catch(_){}
    }
    signOut=null;
  }
  // A legacy or interrupted journal can outlive a successful save. Resolve
  // only an exact, same-account duplicate against a fresh server response.
  async function confirmDuplicateJournals(t){
    if(config.provider!=='supabase'||!signOutOwner(t)||dirty||memoryPending||draining||conflicted)return;
    const prefix=t.storageKey+'_pending', candidates=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key!==prefix&&!key?.startsWith(prefix+'_'))continue;
      const raw=localStorage.getItem(key);
      let p;try{p=JSON.parse(raw);}catch(_){continue;}
      if(p?.owner!==t.owner||!p.progress?.stats||typeof p.progress.stats!=='object'||
         (p.chapters!=null&&(!Array.isArray(p.chapters)||p.chapters.length))||
         (key!==prefix&&(!p.progressClient||key!==prefix+'_'+p.progressClient)))continue;
      if(p.progressSequence==null&&p.progressBase&&canonical(p.progressBase)!==canonical(p.progress))continue;
      if(canonical(p.progress)!==canonical(progressOf(_cache)))continue;
      candidates.push({key,raw,p});
    }
    if(!candidates.length)return;
    const doc=await request('/progress/'+encodeURIComponent(t.owner),{progressClient:t.client,verify:true},true);
    if(!doc||!signOutOwner(t)||dirty||memoryPending||draining||conflicted)return;
    const remote=JSON.parse(doc.fields.data.stringValue),confirmed=canonical(progressOf(remote));
    if(confirmed!==canonical(progressOf(_cache)))return;
    for(const {key,raw,p} of candidates){
      if(p.progressSequence!=null&&(!p.progressClient||!Number.isSafeInteger(p.progressSequence)||
         !(remote._sync?.[p.progressClient]?.sequence>=p.progressSequence)))continue;
      if(confirmed===canonical(p.progress)&&localStorage.getItem(key)===raw)clearPending(key);
    }
  }
  async function prepareSignOut(){
    const owner=user()?.uid;
    if(!owner||!user()?.verified||accountId!==owner||!progressClient)return logoutFailure('Bitte erneut anmelden.');
    if(signOutActive())return logoutFailure('Abmeldung wird bereits vorbereitet.');
    const t={owner,storageKey:LS_KEY,client:progressClient,phase:'preparing'};signOut=t;
    const fail=reason=>{if(signOut===t)signOut=null;return logoutFailure(reason);};
    try{
      if(pendingForSignOut(t))await confirmDuplicateJournals(t);
      // A malformed or foreign current-tab journal cannot be safely replaced
      // by the final save; leave it intact and require a verified retry.
      const raw=localStorage.getItem(pendingKey());
      if(raw){let p;try{p=JSON.parse(raw);}catch(_){return fail('Die lokale Sicherung ist nicht lesbar.');}if(!p||p.owner!==owner||p.progressClient!==t.client)return fail('Lokale Sicherung gehört nicht eindeutig zum aktuellen Konto.');}
      // A home flush may have started before stopTimer queued the final seconds.
      if(homeSync?.owner===owner)await homeSync.promise;
      await saving;
      if(!signOutOwner(t))return fail('Konto oder Sitzung hat sich geändert.');
      if(!await syncHome()||!signOutOwner(t)||dirty||conflicted||memoryPending||draining)return fail('Lernstand ist noch nicht sicher gespeichert.');
      // Recover only known same-account journals. This also verifies their own
      // remote acknowledgement before deletion while the logout gate is active.
      if(config.provider==='supabase'&&await recoverOtherTabs(owner)===false)return fail('Andere lokale Lernstände sind noch nicht abgeglichen.');
      if(!signOutOwner(t)||dirty||conflicted||memoryPending||draining||pendingForSignOut(t))return fail('Es gibt noch nicht bestätigte lokale Änderungen.');
      const revision=localRevision,signature=JSON.stringify(progressOf(_cache));
      if(signature!==progressSignature)return fail('Es gibt neue lokale Änderungen.');
      const doc=await request('/progress/'+encodeURIComponent(owner),{progressClient,verify:true},true);
      if(!signOutOwner(t)||dirty||conflicted||memoryPending||draining||localRevision!==revision||signature!==JSON.stringify(progressOf(_cache))||pendingForSignOut(t))return fail('Lernstand hat sich während der Prüfung geändert.');
      const remote=doc?JSON.parse(doc.fields?.data?.stringValue||'{}'):null;
      if(progressAckSequence>0){const a=remote?._sync?.[t.client];
        if(!ackWitness||ackWitness.client!==t.client||ackWitness.sequence!==progressAckSequence||a?.sequence!==ackWitness.sequence||canonical(a.local)!==ackWitness.local)return fail('Cloud-Bestätigung des Lernstands fehlt.');
      }else if(!remote){
        // A brand-new account may have no personal document, but only if its
        // current state matches the empty progress baseline exactly.
        if(canonical(progressOf(_cache))!==canonical(progressOf({})))return fail('Cloud-Lernstand fehlt.');
      }
      t.phase='ready';t.revision=revision;t.signature=signature;t.sequence=progressAckSequence;
      try{const raw=localStorage.getItem(t.storageKey);if(raw&&canonical(JSON.parse(raw))===canonical(_cache))t.cacheRaw=raw;}catch(_){}
      return {ok:true};
    }catch(e){
      if(e?.name==='SecurityError'||e?.name==='QuotaExceededError')return fail('Der lokale Speicher ist nicht verfügbar.');
      return fail('Lernstand konnte nicht abschließend online bestätigt werden.');
    }
  }
  function clearSignOutCache(){
    const t=signOut;
    if(!signOutOwner(t)||t.phase!=='ready'||dirty||conflicted||memoryPending||draining||localRevision!==t.revision||progressAckSequence!==t.sequence||JSON.stringify(progressOf(_cache))!==t.signature||pendingForSignOut(t))return logoutFailure('Lernstand hat sich geändert. Bitte nochmals abgleichen.');
    let clearedSnapshot=false,clearedTab=false;
    // Only the acknowledged account snapshot, if still byte-for-byte identical.
    // A changed snapshot (e.g. another tab) or inaccessible storage stays intact.
    try{if(t.cacheRaw&&localStorage.getItem(t.storageKey)===t.cacheRaw){localStorage.removeItem(t.storageKey);clearedSnapshot=localStorage.getItem(t.storageKey)===null;}}catch(_){}
    try{const key=t.storageKey+'_progress_tab';if(!localStorage.getItem(pendingKey())&&sessionStorage.getItem(key)===t.client){sessionStorage.removeItem(key);clearedTab=sessionStorage.getItem(key)===null;}}catch(_){}
    t.phase='cleared';t.clearedSnapshot=clearedSnapshot;t.clearedTab=clearedTab;
    return {ok:true,clearedSnapshot,clearedTab};
  }
  function localBackup(){return {savedAt:new Date().toISOString(),projectId:config.supabaseProjectId||config.firebaseProjectId,data:clone(_cache),pending:activePending()};}
  async function addEntry(type,de,cz,example='',chapterId){
    if(!chapterId||!baseChapters(_cache).some(ch=>ch.id===chapterId))throw new Error('Bitte zuerst ein gültiges Kapitel wählen.');
    de=de.trim();cz=cz.trim();example=example.trim();
    if(type==='vocab'&&(/[!?]$/.test(de)||/\b(ich|du|wir|ihr|sie)\s+(bin|bist|ist|sind|seid|habe|hast|hat|haben|habt|wohne|wohnst|wohnt|wohnen|heiße|heißt|heißen)\b/i.test(de)))type='sentence';
    if(!['vocab','sentence'].includes(type)||!de||!cz||de.length>2000||cz.length>2000||example.length>4000)throw new Error('Bitte gültige deutsche und tschechische Texte eingeben.');
    const id=crypto.randomUUID();
    await request(':commit',{method:'POST',body:JSON.stringify({writes:[{
      update:{name:root+'/dictionaryAdditions/'+id,fields:{type:{stringValue:type},de:{stringValue:de},cz:{stringValue:cz},example:{stringValue:example},chapterId:{stringValue:chapterId},createdBy:{stringValue:user().uid}}},
      currentDocument:{exists:false},updateTransforms:[{fieldPath:'createdAt',setToServerValue:'REQUEST_TIME'}]
    }]})});
    const additions=await listAdditions();
    const name=root+'/dictionaryAdditions/'+id;
    if(!additions.some(doc=>doc.name.split('/').pop()===id))additions.push({name,fields:{type:{stringValue:type},chapterId:{stringValue:chapterId},de:{stringValue:de},cz:{stringValue:cz},example:{stringValue:example}}});
    _cache.chapters=withAdditions(baseChapters(_cache),additions);
    writeLocal(LS_KEY,_cache);
    return id;
  }
  function chaptersFromBackup(input){
    const doc=(input.documents||[]).find(d=>d.name?.endsWith('/app/data'));
    const chapters=doc?JSON.parse(doc.fields?.chapters?.stringValue||'null'):null;
    if(!Array.isArray(chapters)||!chapters.length)throw new Error('Diese Datei enthält keine Kapitel-Sicherung.');
    const ids=new Set();
    for(const ch of chapters){
      if(!ch||typeof ch.id!=='string'||typeof ch.name!=='string'||ids.has(ch.id))throw new Error('Ungültige oder doppelte Kapitelkennung.');
      ids.add(ch.id);
      for(const key of ['vocab','sentences','grammar','lessons'])if(ch[key]!==undefined&&!Array.isArray(ch[key]))throw new Error('Ungültiger Kapitelinhalt.');
    }
    return chapters;
  }
  async function importBackup(input){
    if(user()?.role!=='admin')throw new Error('Nur für die Administration verfügbar.');
    const chapters=chaptersFromBackup(input);
    if((await getBase()).doc)throw new Error('Es sind bereits Inhalte vorhanden. Der Import überschreibt keine Daten.');
    await request('/app/data?currentDocument.exists=false',{method:'PATCH',body:JSON.stringify({fields:{chapters:{stringValue:JSON.stringify(chapters)}}})});
    const check=await getBase();
    if(JSON.stringify(check.chapters)!==JSON.stringify(chapters))throw new Error('Die Kontrolle der übertragenen Inhalte ist fehlgeschlagen.');
    await load();window.renderAdminList();
    return chapters;
  }
  async function appendChapterPackage(input){
    if(user()?.role!=='admin')throw new Error('Nur für die Administration verfügbar.');
    if(dirty)throw new Error('Bitte zuerst offene Änderungen speichern oder sichern.');
    if(input?.format!=='marcela-chapter-package-v1'||!Array.isArray(input.chapters)||!input.chapters.length)throw new Error('Ungültiges Kapitelpaket.');
    const incoming=clone(input.chapters),ids=new Set();
    for(const ch of incoming){
      if(!ch||!/^[-a-z0-9]+$/.test(ch.id)||ids.has(ch.id)||typeof ch.name!=='string'||!ch.name.trim())throw new Error('Ungültige oder doppelte Kapitelkennung.');
      ids.add(ch.id);
      if(ch.specialGroup&&(!/^[-a-z0-9]+$/.test(ch.specialGroup.id)||typeof ch.specialGroup.nameDe!=='string'||typeof ch.specialGroup.nameCz!=='string'))throw new Error('Sonderkapitel-Bezeichnung fehlt.');
      for(const key of ['vocab','sentences','grammar','lessons'])if(!Array.isArray(ch[key]))throw new Error('Ungültiger Kapitelinhalt.');
    }
    const current=await getBase();
    if(!current.doc)throw new Error('Die vorhandene Datenbank konnte nicht geladen werden.');
    const existing=new Map(current.chapters.map(ch=>[ch.id,ch]));
    for(const ch of incoming){
      if(existing.has(ch.id)&&JSON.stringify(existing.get(ch.id))!==JSON.stringify(ch))throw new Error('Ein Kapitel mit dieser Kennung existiert bereits mit anderem Inhalt. Es wird nichts überschrieben.');
    }
    const additions=incoming.filter(ch=>!existing.has(ch.id));
    if(!additions.length){status('Dieses Sonderkapitel ist bereits vollständig vorhanden.');return 0;}
    const merged=[...current.chapters,...additions];
    await request('/app/data?currentDocument.updateTime='+encodeURIComponent(current.doc.updateTime),{method:'PATCH',body:JSON.stringify({fields:{chapters:{stringValue:JSON.stringify(merged)}}})});
    const check=await getBase();
    if(config.provider==='supabase'?!(await window.marcelaSupabaseTransport.contentMatches(merged)):JSON.stringify(check.chapters)!==JSON.stringify(merged))throw new Error('Die Kontrolle nach dem Import ist fehlgeschlagen. Bitte Lerninhalte sichern und prüfen.');
    await load();window.renderAdminList();
    status('Sonderkapitel gespeichert und geprüft: '+additions.length+' neue Kapitel.');
    return additions.length;
  }
  async function verifyAndArchive(input){
    if(user()?.role!=='admin')throw new Error('Nur für die Administration verfügbar.');
    const original=chaptersFromBackup(input),current=await getBase();
    if(JSON.stringify(original)!==JSON.stringify(current.chapters))throw new Error('Die Kapitel unterscheiden sich. Es wurde nichts übertragen; bitte zuerst abgleichen.');
    const stats=(input.documents||[]).find(d=>d.name?.endsWith('/app/stats'));
    const stable=value=>JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))));
    if(stats){
      const existing=await request('/app/stats',{},true);
      if(existing&&stable(existing.fields)!==stable(stats.fields))throw new Error('Es existiert bereits ein anderer historischer Lernstand. Es wird nichts überschrieben.');
      if(!existing)await request('/app/stats?currentDocument.exists=false',{method:'PATCH',body:JSON.stringify({fields:stats.fields})});
      const check=await request('/app/stats');
      if(stable(check.fields)!==stable(stats.fields))throw new Error('Kontrolle des historischen Lernstands fehlgeschlagen.');
    }
    status('Alle Kapitel stimmen mit der Sicherung überein. Historischer Lernstand ist gesichert.');
    return true;
  }
  async function exportContent(){
    if(user()?.role!=='admin')throw new Error('Nur für die Administration verfügbar.');
    const [shared,additions,stats]=await Promise.all([getBase(),listAdditions(),request('/app/stats',{},true)]);
    return {exportedAt:new Date().toISOString(),projectId:config.supabaseProjectId||config.firebaseProjectId,
      documents:[shared.doc,stats,...additions].filter(Boolean)};
  }
  // A slow chapter download must not hold up the personal five-second sync.
  let readingContent=false;
  async function refreshContent(){
    if(user()?.offline||navigator.onLine===false)return;
    const uid=user()?.uid;
    if(signOutActive()||readingContent||document.hidden||!uid||accountId!==uid||!user()?.verified||dirty)return;
    readingContent=true;
    const revision=localRevision;
    let rendering=false;
    try{
      const [remote,additions]=await Promise.all([getBase(),listAdditions()]);
      if(signOutActive()||user()?.uid!==uid||accountId!==uid||dirty||revision!==localRevision)return;
      baseVersion=remote.doc?.updateTime||null;baseSignature=JSON.stringify(remote.chapters);
      _cache.chapters=withAdditions(remote.chapters,additions);
      writeLocal(LS_KEY,_cache);
      rendering=true;
      const view=document.querySelector('.view.active')?.id;
      if(view==='home')window.renderAdminList();
      if(view==='learn-home')window.renderLearnList();
      clearRefreshWarning('content');
    }catch(_){
      if(user()?.uid===uid&&accountId===uid&&!dirty&&!conflicted&&revision===localRevision){
        const message=rendering?'Anzeige konnte nicht aktualisiert werden. Ferilo versucht es erneut.':'Lerninhalte konnten nicht aktualisiert werden. Ferilo versucht es erneut.';
        if(status(message,true))refreshWarning={message,kind:'content'};
      }
    }finally{readingContent=false;}
  }
  async function refreshFromCloud(){
    const uid=user()?.uid;
    const active=()=>!signOutActive()&&uid&&accountId===uid&&user()?.uid===uid&&user()?.verified;
    if(syncing||document.hidden||!active()||conflicted)return;
    syncing=true;
    try{
      // Flush outstanding changes first, including changes made between saves.
      if(!await syncHome()||!active()||dirty||conflicted)return;
      const revision=localRevision;
      if(retryRecovery)await recoverOtherTabs(uid);
      if(!active()||dirty||revision!==localRevision)return;
      const doc=await request('/progress/'+encodeURIComponent(uid),{progressClient},true);
      if(!active()||dirty||revision!==localRevision||conflicted)return;
      if(JSON.stringify(progressOf(_cache))!==progressSignature){await save(_cache);return;}
      if(!doc){
        if(Object.values(_cache.stats||{}).some(s=>s>0))throw new Error('Lernstand fehlt');
        clearRefreshWarning();return;
      }
      const personal=JSON.parse(doc.fields.data.stringValue);
      // A decrease is valid only after an explicit, newer timer reset.
      for(const [day,seconds] of Object.entries(_cache.stats||{})){
        if(Number(seconds)>Number(personal.stats?.[day]||0)){
          const reset=personal.resets?.[day],prior=_cache.resets?.[day];
          if(!reset?.id||reset.id===prior?.id||!(reset.ts>(prior?.ts||0))){
            status('Abweichende Lernzeit. Ferilo behält den lokalen Stand und prüft erneut.',true);
            return;
          }
        }
      }
      const next=progressOf(personal),signature=JSON.stringify(next);
      progressAckSequence=personal._sync?.[progressClient]?.sequence||0;rememberRemoteAck(personal);
      progressSequence=Math.max(progressSequence,progressAckSequence);
      if(signature!==progressSignature){
        Object.assign(_cache,next);progressAck=clone(next);progressSignature=signature;
        writeLocal(LS_KEY,_cache);
        window.refreshStats?.();window.refreshTimers?.();
      }
      clearRefreshWarning();
    }catch(_){
      if(active()&&!dirty){
        const message='Lernstand noch nicht abgeglichen. Ferilo versucht es erneut.';
        if(status(message,true))refreshWarning={message,kind:'personal'};
      }
    }finally{syncing=false;}
  }
  function poll(){
    if(pollStarted)return;pollStarted=true;
    setInterval(refreshFromCloud,5000);
    setInterval(refreshContent,30000);
    const resume=()=>{if(!document.hidden){void refreshFromCloud();void refreshContent();}};
    const flush=()=>{
      if(signOutActive()||!accountId||accountId!==user()?.uid||!user()?.verified||conflicted)return;
      if(JSON.stringify(progressOf(_cache))!==progressSignature&&!memoryPending)void save(_cache);
      else if(memoryPending)void drainPending();
    };
    document.addEventListener?.('visibilitychange',()=>document.hidden?flush():resume());
    window.addEventListener?.('pagehide',flush);
    window.addEventListener?.('pageshow',resume);
    window.addEventListener?.('online',resume);
    window.addEventListener?.('ferilo-reconnected',resume);
  }
  window.marcelaData=Object.freeze({load,save,retryPending,syncHome,refreshProgress:refreshFromCloud,prepareSignOut,clearSignOutCache,cancelSignOut,localBackup,addEntry,importBackup,appendChapterPackage,verifyAndArchive,exportContent,chaptersFromBackup,status});
  window.loadData=load;
  window.cloudLoad=load;
  window.cloudSave=save;
  window.save=function(data){_cache=data;return save(data);};
  window.startLiveSync=poll;
})();


