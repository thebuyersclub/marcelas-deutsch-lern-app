/* Einmalige, kontogebundene Übernahme. Keine Passwörter werden gespeichert. */
(function(){
 'use strict';
 const c=window.MARCELA_CONFIG,legacyProject='marcela-deutsch-test',legacyKey='AIzaSyBMmpVE3H2h_LPkeanfmCqJBtDe8L2mZK4';
 const legacyIds={'ab268c88-64e1-4bd9-ad76-764445c059e1':'pNj7pvNO9GdiOKBujyKhbL4VxWK2','c67fe2c2-dfbf-461f-921f-496a52c8d465':'1MPycSV12USFHcf8amSctuCfKKY2'};
 async function ensure(password){
   const u=window.marcelaAuth.user(),h={apikey:c.supabasePublishableKey,...await window.marcelaAuth.headers(),'Content-Type':'application/json'};
   if(!u?.verified||!Object.hasOwn(legacyIds,u.uid))throw new Error('Dieses Konto ist nicht freigegeben.');
   const url=c.supabaseUrl+'/rest/v1/learning_progress?user_id=eq.'+encodeURIComponent(u.uid);
   const current=await fetch(url+'&select=user_id,data,revision',{headers:h,signal:AbortSignal.timeout(15000)});
   if(!current.ok)throw new Error('Lernstand kann noch nicht geprüft werden.');
   const existing=await current.json();
   if(existing.length){
     const row=existing[0],data=row.data,oldUid=legacyIds[u.uid];
     const mismatch=()=>{throw new Error('Vorhandener Lernstand benötigt einen geprüften Abgleich.');};
     if(existing.length!==1||row.user_id!==u.uid||window.marcelaAuth.user()?.uid!==u.uid||
        !data||typeof data!=='object'||Array.isArray(data))mismatch();
     const matches=m=>m?.firebaseProject===legacyProject&&m.firebaseUid===oldUid;
     if(data._migration!=null){
       if(!matches(data._migration))mismatch();
     }else{
       // A stale tab could omit the import receipt. Only evidence from this
       // account's server row counts, never browser data or another account.
       const records=Object.values(data._sync||{});
       const receipts=records.map(r=>r?.local?._migration).filter(m=>m!=null);
       if(receipts.some(m=>!matches(m)))mismatch();
       if(receipts.length){
         const canonical=window.marcelaContent.canonical;
         if(!Number.isSafeInteger(row.revision)||receipts.some(m=>canonical(m)!==canonical(receipts[0])))mismatch();
         const repaired={...data,_migration:receipts[0]};
         const response=await fetch(url+'&revision=eq.'+row.revision,{method:'PATCH',
           headers:{...h,Prefer:'return=representation'},signal:AbortSignal.timeout(15000),
           body:JSON.stringify({data:repaired,revision:row.revision+1})});
         const saved=response.ok?await response.json():[];
         if(saved.length!==1||saved[0].user_id!==u.uid||saved[0].revision!==row.revision+1||
            canonical(saved[0].data)!==canonical(repaired))
           throw new Error('Lernstand wurde nicht bestätigt. Bitte erneut anmelden.');
       }else{
         // The two accounts verified at cutover may have only current Supabase
         // saves left. Do not invent a Firebase receipt or reimport old data.
         const stats=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.values(s).every(n=>Number.isFinite(n)&&n>=0);
         if(!Number.isSafeInteger(row.revision)||row.revision<2||!stats(data.stats)||
            !records.some(r=>Number.isSafeInteger(r?.sequence)&&r.sequence>0&&stats(r.local?.stats)))mismatch();
         return;
       }
     }
     await importPending(u.uid,oldUid,h);return;
   }
   if(!password)throw new Error('Bitte einmal erneut anmelden, um deinen bisherigen Lernstand zu übernehmen.');
   const auth=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+legacyKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:u.email,password,returnSecureToken:true}),signal:AbortSignal.timeout(15000)});
   const session=await auth.json();
   if(!auth.ok||session.localId!==legacyIds[u.uid])throw new Error('Zur Lernstandübernahme wird das bisherige App-Passwort benötigt. Bitte im Feld „Bisheriges Passwort“ eingeben.');
   const base='https://firestore.googleapis.com/v1/projects/'+legacyProject+'/databases/(default)/documents';
   async function read(path){const r=await fetch(base+path,{headers:{Authorization:'Bearer '+session.idToken},signal:AbortSignal.timeout(15000)});if(r.status===404)return null;if(!r.ok)throw new Error('Bisheriger Lernstand konnte nicht gesichert werden.');return r.json();}
   const [personal,historical]=await Promise.all([read('/progress/'+session.localId),u.role==='learner'?read('/app/stats'):null]);
   const original=personal?JSON.parse(personal.fields.data.stringValue):{},data=JSON.parse(JSON.stringify(original));
   if(u.role==='learner'&&!data.legacyImported&&historical){data.stats={...(data.stats||{})};for(const [day,seconds] of Object.entries(JSON.parse(historical.fields?.stats?.stringValue||'{}')))if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(seconds)&&seconds>=0)data.stats[day]=Math.max(Number(data.stats[day]||0),seconds);data.legacyImported=true;}
   data._migration={firebaseProject:legacyProject,firebaseUid:session.localId,sourceUpdateTime:personal?.updateTime||null,importedAt:new Date().toISOString(),originalProgress:original,historicalStats:historical?.fields||null};
   const save=await fetch(c.supabaseUrl+'/rest/v1/learning_progress',{method:'POST',headers:h,body:JSON.stringify({user_id:u.uid,data,revision:1}),signal:AbortSignal.timeout(15000)});
   if(!save.ok&&save.status!==409)throw new Error('Lernstandübernahme fehlgeschlagen. Originaldaten bleiben erhalten.');
   const check=await fetch(url+'&select=data',{headers:h,signal:AbortSignal.timeout(15000)});const rows=await check.json();
   if(!check.ok||rows.length!==1||window.marcelaContent.canonical(rows[0].data)!==window.marcelaContent.canonical(data))throw new Error('Lernstandübernahme konnte nicht vollständig bestätigt werden. Bitte Administration verständigen.');
   await importPending(u.uid,session.localId,h);
 }
 async function importPending(uid,oldUid,headers){
   const prefix='marcela_test_v1_'+legacyProject+'_'+oldUid+'_pending',keys=[];
   for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(prefix)&&!key.endsWith('_supabase_sicherung')&&localStorage.getItem(key))keys.push(key);}
   for(const key of keys){
     const raw=localStorage.getItem(key),p=JSON.parse(raw);
     if(!p?.progressClient||!Number.isInteger(p.progressSequence)||!p.progress||!p.progressBase||!window.marcelaProgress)throw new Error('Ein älterer lokaler Lernstand muss zuerst gesichert und geprüft werden. Er bleibt auf diesem Gerät erhalten.');
     let done=false;
     for(let attempt=0;attempt<4&&!done;attempt++){
       const url=c.supabaseUrl+'/rest/v1/learning_progress?user_id=eq.'+encodeURIComponent(uid);
       const r=await fetch(url+'&select=data,revision',{headers,signal:AbortSignal.timeout(15000)}),rows=await r.json();
       if(!r.ok||rows.length!==1)throw new Error('Lokaler Lernstand konnte nicht abgeglichen werden.');
       const current=rows[0],prior=current.data._sync?.[p.progressClient];
       if(prior&&prior.sequence>=p.progressSequence){done=true;break;}
       const baseline=prior&&prior.sequence>Number(p.progressBaseSequence||0)?prior.local:p.progressBase;
       const merged={...current.data,...window.marcelaProgress.merge(current.data,baseline,p.progress),_sync:{...(current.data._sync||{}),[p.progressClient]:{sequence:p.progressSequence,local:p.progress}}};
       const w=await fetch(url+'&revision=eq.'+current.revision,{method:'PATCH',headers:{...headers,Prefer:'return=representation'},body:JSON.stringify({data:merged,revision:current.revision+1}),signal:AbortSignal.timeout(15000)});
       if(w.status===409)continue;const saved=await w.json();
       if(!w.ok)throw new Error('Lokaler Lernstand bleibt gesichert und wird beim nächsten Anmelden erneut versucht.');
       if(!saved.length)continue;
       if(window.marcelaContent.canonical(saved[0].data)!==window.marcelaContent.canonical(merged))throw new Error('Lernstandprüfung fehlgeschlagen.');done=true;
     }
     if(!done)throw new Error('Der Lernstand wird gerade auf einem anderen Gerät geändert. Bitte erneut anmelden.');
     // Original lokal behalten; erst bestätigte Übernahmen aus der alten Warteschlange nehmen.
     localStorage.setItem(key+'_supabase_sicherung',raw);
     if(localStorage.getItem(key)===raw)localStorage.removeItem(key);
   }
 }
 window.marcelaLegacyMigration=Object.freeze({ensure});
})();
