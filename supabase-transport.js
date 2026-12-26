/* REST-Transport; die bewährte Lernstand-Zusammenführung bleibt unverändert. */
(function(){
 'use strict';
 const config=window.MARCELA_CONFIG, model=window.marcelaContent;
 const conflict=()=>Object.assign(new Error('Die Daten wurden inzwischen geändert. Deine Änderungen bleiben lokal erhalten.'),{code:'CONFLICT'});
 async function rest(path,options={}){
   if(!window.marcelaAuth.user()?.verified)throw new Error('Bitte zuerst anmelden.');
   const r=await fetch(config.supabaseUrl+'/rest/v1/'+path,{...options,headers:{apikey:config.supabasePublishableKey,'Content-Type':'application/json',...await window.marcelaAuth.headers(),...options.headers},signal:AbortSignal.timeout(20000)});
   const d=r.status===204?null:await r.json();
   if(!r.ok){if(r.status===409||d?.code==='40001')throw conflict();throw new Error('Datenbankzugriff fehlgeschlagen. Bitte Verbindung und Kontorechte prüfen.');}
   return d;
 }
 const rpc=(name,body)=>rest('rpc/'+name,{method:'POST',body:JSON.stringify(body||{})});
 function doc(chapters,version){return {name:'supabase/'+config.supabaseProjectId+'/documents/app/data',updateTime:version,fields:{chapters:{stringValue:JSON.stringify(chapters)}}};}
 async function versionFor(db){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(model.canonical(db)));return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
 async function shared(){
   const result=await rpc('app_content_state'),db=result.tables,version=await versionFor(db);
   return doc(model.chapters(db),version);
 }
 // Keep only the current account and its last confirmed revision in memory.
 let cached=null, lastParts=null;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 function delta(old,next,nested=true){
   const put=Object.create(null),edit=Object.create(null);
   const drop=Object.keys(old).filter(k=>!Object.hasOwn(next,k));
   for(const [k,v] of Object.entries(next)){
     const prior=Object.hasOwn(old,k)?old[k]:undefined;
     if(JSON.stringify(prior)===JSON.stringify(v))continue;
     if(nested&&object(prior)&&object(v)){
       const change=delta(prior,v,false);
       if(Object.keys(change).length)edit[k]=change;
     }else put[k]=v;
   }
   return {...(drop.length?{drop}:{}),...(Object.keys(put).length?{put}:{}),...(Object.keys(edit).length?{edit}:{})};
 }
 const progressDoc=(revision,data)=>({updateTime:String(revision),fields:{data:{stringValue:JSON.stringify(data)}}});
 async function progress(uid,path,options){
   const check=()=>{if(uid!==window.marcelaAuth.user()?.uid)throw new Error('Konto gewechselt.');};
   check();
   if(cached?.uid!==uid){cached=null;lastParts=null;}
   const client=options.progressClient;
   if(options.method==='PATCH'){
     const rev=Number(new URLSearchParams(path.split('?')[1]).get('currentDocument.updateTime')||0);
     if(!client||rev&&cached?.revision!==rev)throw conflict();
     const {_sync,...next}=JSON.parse(JSON.parse(options.body).fields.data.stringValue);
     const {_sync:priorSync={},...before}=cached?.data||{};
     const {sequence,local}=_sync[client];
     const {weak,examRecords,...small}=local;
     const ack={sequence,local:small,split:true};
     const parts={weak,examRecords};
     const revision=await rpc('ferilo_save_v1',{p_owner:uid,p_rev:rev,p_client:client,p_ack:ack,
       p_patch:delta(before,next),p_parts:delta({weak:next.weak,examRecords:next.examRecords},parts)});
     check();
     if(revision!==rev+1)throw conflict();
     cached={uid,revision,data:{...next,_sync:{...priorSync,[client]:ack}}};
     lastParts={uid,client,sequence,parts};
     return {updateTime:String(revision)};
   }
   const filter='&user_id=eq.'+encodeURIComponent(uid);
   let row=cached;
   if(row&&!options.verify){
     const result=await rest('learning_progress?select=revision'+filter);
     check();
     if(result[0]?.revision!==row.revision)row=null;
   }else row=null;
   if(!row){
     const [found]=await rest('learning_progress?select=data,revision'+filter);
     check();
     if(!found){cached=null;return null;}
     row={uid,...found};cached=row;
   }
   const {data,revision}=row,ack=data._sync?.[client];
   if(!ack?.split)return progressDoc(revision,data);
   const sequence=ack.sequence;
   let parts=lastParts;
   if(options.verify||parts?.uid!==uid||parts?.client!==client||parts?.sequence!==sequence){
     const value=await rpc('ferilo_parts_v1',{p_client:client,p_seq:sequence});
     check();
     if(!value)throw conflict();
     parts=lastParts={uid,client,sequence,parts:value};
   }
   return progressDoc(revision,{...data,_sync:{...data._sync,[client]:{...ack,local:{...ack.local,...parts.parts}}}});
 }
 async function request(path,options={},missingAllowed=false){
   if(path.startsWith('/app/data')){if(options.method)throw new Error('Gemeinsame Lerninhalte werden ausschließlich in Google Sheets bearbeitet.');return shared();}
   if(path.startsWith('/app/stats')){if(options.method)throw new Error('Historische Lernzeiten werden nur einmalig übertragen.');return null;}
   if(path.startsWith('/progress/')){
     const uid=decodeURIComponent(path.split('/')[2].split('?')[0]);
     return progress(uid,path,options);
   }
   if(path.startsWith('/dictionaryAdditions')){
     const rows=[];for(let offset=0;;offset+=500){const page=await rest('dictionary_additions?select=*&order=id&limit=500&offset='+offset);rows.push(...page);if(page.length<500)break;}
     return {documents:rows.filter(r=>!r.extra?.promoted_to).map(r=>({name:'supabase/'+config.supabaseProjectId+'/documents/dictionaryAdditions/'+r.id,fields:{type:{stringValue:r.kind},chapterId:{stringValue:r.extra?.target_chapter_id||''},de:{stringValue:r.german},cz:{stringValue:r.czech},example:{stringValue:r.example},createdBy:{stringValue:r.created_by},createdAt:{timestampValue:r.created_at}}}))};
   }
   if(path===':commit'){
     const writes=JSON.parse(options.body).writes;if(writes.length!==1)throw new Error('Ungültiger Eintrag.');const w=writes[0],f=w.update.fields;
     const chapterId=f.chapterId?.stringValue;if(!chapterId)throw new Error('Kapitelzuordnung fehlt.');
     await rest('dictionary_additions',{method:'POST',body:JSON.stringify({id:w.update.name.split('/').pop(),kind:f.type.stringValue,german:f.de.stringValue,czech:f.cz.stringValue,example:f.example.stringValue,created_by:window.marcelaAuth.user().uid,extra:{target_chapter_id:chapterId,target_lesson:'Standard'}})});return {};
   }
   throw new Error('Dieser Datenbankzugriff ist nicht vorgesehen.');
 }
 window.marcelaSupabaseTransport=Object.freeze({request});
})();
