/* Explicit, learner-selected printable practice. Does not read another account or mutate lesson progress. */
(function(){'use strict';
 const api=window.foxlyWorksheet,pdf=window.foxlyWorksheetPDF;
 if(!api||!pdf)return;
 // Keep the stored lesson keys unchanged. Only the visible captions are localized.
 const bi=(de,cz)=>de+' · '+cz;
 const focusCz={reading:'Čtení s porozuměním',vocab:'Kartičky',grammar:'Gramatika',verbs:'Časování sloves',order:'Stavba věty',sentences:'Psaní / Věty',sentorder:'Řazení vět',fill:'Doplňovačka',qa:'Otázka a odpověď',clock:'Čas'};
 const lessonCz={'Leseverständnis':'Čtení s porozuměním','Ich stelle mich vor':'Představuji se','Standard':'Standardní lekce','Wir lernen Zahlen':'Učíme se čísla'};
 const lessonCorrections=new Map([
  ['Am Bahnhof (nádraží)','Am Bahnhof · Na nádraží'],
  ['Ergänzen sie die Verben (Doplňte slovesa)','Ergänzen Sie die Verben · Doplňte slovesa'],
  ['Das Verb sein. Ergänze bitte.(Sloveso být. Doplň prosím.)','Das Verb „sein“ · Sloveso „být“'],
  ['Schreiben Sie die Fragen und Antworten (Napiš prosím otázky a odpovědi)','Schreiben Sie die Fragen und Antworten · Napište otázky a odpovědi']
 ]);
 function lessonCaption(name){const value=String(name||'Standard');if(lessonCorrections.has(value))return lessonCorrections.get(value);return Object.prototype.hasOwnProperty.call(lessonCz,value)?bi(value,lessonCz[value]):value;}
 function chapterCaption(ch){const value=String(ch?.name||'Kapitel');if(value==='A1 - Kapitel 1 - Willkommen!')return bi(value,'A1 - Kapitola 1 - Vítej!');if(/[/(]/.test(value))return value;const cz=ch?.czech_title||ch?.czechTitle;return cz?bi(value,cz):value;}
 const focusCaption=(key,label)=>bi(label,focusCz[key]||'Oblast procvičování');
 const countCaption=n=>n?bi(n+' offene '+(n===1?'Frage':'Fragen'),n+' '+(n===1?'otázka k procvičení':n>=2&&n<=4?'otázky k procvičení':'otázek k procvičení')):bi('Keine offenen Fehler','Žádné chyby k procvičení');
 window.foxlyWorksheetLabels=Object.freeze({lessonCaption,chapterCaption,focusCaption,countCaption});
 function errorCaption(error,defaultDe,defaultCz){const msg=String(error?.message||'');const count=msg.match(/nur (\d+) verschiedene Aufgaben/);if(count)return bi(msg,'V dostupném učivu je jen '+count[1]+' různých úloh.');const lookup=[
  [/Bei einem alten Arbeitsblatt/,'U staršího pracovního listu připoj kódy F2 chybných úloh.'],[/fünfstelligen Arbeitsblattcode/,'Zadej pětimístný kód pracovního listu.'],[/Gib die Fehlercodes an/,'Zadej kódy chybných úloh nebo F00, pokud je list bez chyb.'],[/Verwende Aufgabencodes wie A01 oder A100/,'Pro chybné úlohy použij například A01 nebo A100, pokud je vše správně, pouze F00.'],[/Arbeitsblattcode unbekannt|Ungültiger Arbeitsblattcode/,'Neplatný nebo neznámý kód pracovního listu.'],[/gehört nicht zu diesem Kapitel|Kapitel nicht verfügbar/,'Tento pracovní list nepatří k této kapitole nebo kapitola není dostupná.'],[/Aufgabennummer|Aufgabenzahl|Aufgabenposition/,'Neplatný kód úlohy pro tento pracovní list. Zkontroluj zadané kódy.'],[/Arbeitsblattcode ohne gültige Aufgabenliste/,'Pracovní list nemá platný seznam úloh.'],[/Zu viele neue Arbeitsblätter/,'Příliš mnoho nových pracovních listů. Zkus to později.'],[/10 bis 50|10–50|10-50/,'Vyber 10 až 50 různých úloh.'],[/Bitte zuerst anmelden|Bitte anmelden|Bitte erneut anmelden|Anmeldung erforderlich/,'Nejprve se prosím přihlas.'],[/Konto gewechselt/,'Účet byl změněn.'],[/Fehlertraining noch nicht verfügbar/,'Procvičování chyb není dostupné. Načti aplikaci znovu.'],[/Lerncode nicht in diesem Kapitel|Lerncode unbekannt|Lerncode nicht gefunden|Lerncode ungültig/,'Kód úlohy není v této kapitole dostupný.'],[/Zuordnung der Aufgabencodes/,'Přiřazení kódů úloh nebylo potvrzeno.'],[/Arbeitsblattkennung/,'Kód pracovního listu se nepodařilo potvrdit.'],[/Bitte öffne das richtige Kapitel/,'Otevři správnou kapitolu.'],[/Anrechnung noch nicht bestätigt/,'Započtení zatím nebylo potvrzeno. Stejný kód se nikdy nezapočítá dvakrát. Zkus to znovu.'],[/Lernzeit konnte nicht angerechnet/,'Čas se nepodařilo započítat.'],[/Lernfehler konnten nicht gespeichert/,'Chyby se nepodařilo uložit.'],[/Arbeitsblattdienst nicht erreichbar/,'Služba pracovních listů není dostupná. Zkus to znovu.'],[/E-Mail-Versand momentan nicht verfügbar/,'Odesílání e-mailem není momentálně dostupné. PDF si můžeš stáhnout.']];for(const [re,cz] of lookup)if(re.test(msg))return bi(msg,cz);return bi(defaultDe,defaultCz);}
 const byId=id=>document.getElementById(id),uid=()=>window.marcelaAuth?.user()?.uid||null,state=()=>typeof _cache==='object'&&_cache?_cache:{chapters:[]};
 let owner=null,chapterId=null,from='foxly-weak-chapters',draft=null,urls=[],session=0,menuObserver=null;
 function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
 const btn=(text,action,secondary=false)=>{const b=el('button',text,secondary?'teacher-button secondary':'teacher-button');b.type='button';b.onclick=action;return b;};
 function guard(id,token){return uid()&&uid()===id&&owner===id&&token===session;}
 function clear(){closeRecovery();session++;draft=null;for(const url of urls)URL.revokeObjectURL(url);urls=[];}
 function reset(){clear();owner=uid();}
 function chapter(){return (state().chapters||[]).find(c=>c.id===chapterId);}
 function view(id,title,back){let v=byId(id);if(!v){v=el('div',undefined,'view');v.id=id;(byId('foxly-weak-chapters')?.parentElement||document.body).append(v);}v.replaceChildren();const nav=el('div',undefined,'navbar'),b=el('button','‹ Zurück','btn-back');b.type='button';b.onclick=back;const backCz=el('small','Zpět','foxly-nav-cz');backCz.lang='cs';b.append(backCz);const heading=el('div',title,'navbar-title'),headingCz=el('small',title==='Archiv'?'Archiv':title==='Prüfungs-Simulation'?'Zkušební test':title==='Arbeitsblatt'?'Pracovní list':title==='Fehlerverlauf'?'Historie chyb':title==='Prüfungsverlauf'?'Historie testů':title==='Üben'?'Procvičování':title==='Nachprüfung'?'Opravný test':title==='Erneut drucken'?'Znovu vytisknout':'Procvičit chyby','foxly-nav-cz');headingCz.lang='cs';if(title!=='Archiv')heading.append(headingCz);nav.append(b,heading);const scroll=el('div',undefined,'scroll'),body=el('div',undefined,'foxly-print-body');scroll.append(body);v.append(nav,scroll);window.showView(id);return body;}
 function menuBack(){reset();if(from==='mode-select')window.startModeSelect();else window.foxlyOpenWeakChapters();}
 async function rpc(name,body,id,onRetry,home=false){
  const token=session,retry=['redeem_worksheet_v2','finish_ferilo_exam','issue_ferilo_exam','issue_ferilo_exam_v3','issue_ferilo_exam_v4','issue_worksheet_v4','ferilo_print_reopen','ferilo_exam_history','ferilo_complete_code'].includes(name),max=retry?3:1;
  const uncertain=()=>Error(name==='ferilo_print_reopen'?'Druckarchiv nicht erreichbar. Bitte erneut versuchen.':'Anrechnung noch nicht bestätigt. Derselbe Code wird nicht doppelt angerechnet. Bitte erneut versuchen.');
  for(let attempt=0;attempt<max;attempt++){
   if(!(home?uid()===id:guard(id,token))||!window.marcelaAuth.user()?.verified)throw Error('Bitte anmelden.');
   let response,result,transient=false;
   try{
    const cfg=window.MARCELA_CONFIG;response=await fetch(cfg.supabaseUrl+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:cfg.supabasePublishableKey,'Content-Type':'application/json',...await window.marcelaAuth.headers()},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(retry?45000:20000)});
    try{result=await response.json();}catch(e){if(!retry||response.ok||![429,500,502,503,504].includes(response.status))throw e;transient=true;}
    if(!(home?uid()===id:guard(id,token)))throw Error('Konto gewechselt.');
    if(response.ok)return result;
    transient=transient||['57014','55P03','40001','40P01'].includes(String(result?.code||''))||[429,502,503,504].includes(response.status);
    if(!retry||!transient){const message=String(result?.message||'');throw Error(/Arbeitsblattcode|Zu viele neue Arbeitsblätter|verschiedene gültige Lerncodes|Bitte bestätige zuerst|Aufgabennummer|Kapitel|Aufgabenzahl|Aufgabenposition|Lernzeit konnte|Lernfehler konnten/.test(message)?message:'Arbeitsblattdienst nicht erreichbar. Bitte erneut versuchen.');}
   }catch(error){
    if(!(home?uid()===id:guard(id,token)))throw Error('Konto gewechselt.');
    if(!retry||(!transient&&!['TimeoutError','AbortError','TypeError','NetworkError','SyntaxError'].includes(error?.name)))throw error;
    transient=true;
   }
   if(!transient||attempt+1>=max)throw uncertain();
   onRetry?.();await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)));
  }
  throw uncertain();
 }
 async function mail(body,id){if(uid()!==id)throw Error('Bitte erneut anmelden.');const url=window.MARCELA_CONFIG.teacherEndpoint.replace(/\/teacher\/?$/,'/worksheet-mail');const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...await window.marcelaAuth.headers()},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(45000)});if(uid()!==id)throw Error('Konto gewechselt.');const d=await r.json();if(!r.ok)throw Error('E-Mail-Versand momentan nicht verfügbar. PDFs können heruntergeladen werden.');return d;}
 function tile(title,cz,detail,source,action,orange=false){
  const b=el('button',undefined,'foxly-mode foxly-worksheet-tile'+(orange?' foxly-worksheet-tile-orange':''));b.type='button';b.onclick=action;
  const copy=el('span',undefined,'foxly-mode-copy'),sub=el('span',cz);sub.lang='cs';const small=el('small',detail);copy.append(el('strong',title),sub,small);
  const art=el('span',undefined,'foxly-worksheet-art');art.setAttribute('aria-hidden','true');const original=document.querySelector?.(source+' .foxly-home-art');
  if(original&&typeof getComputedStyle==='function'){const bg=getComputedStyle(original).backgroundImage;if(bg&&bg!=='none')art.style.backgroundImage=bg;}
  b.append(copy,art);return {button:b,detail:small};
 }
 function countWeak(ch){return Object.values(state().weak||{}).filter(w=>w&&(w._chapterId||w.chId)===ch.id).length;}
 function openMenu(id,parent='foxly-weak-chapters'){
  if(!uid())return;reset();chapterId=id;from=parent;const ch=chapter();if(!ch)return;
  _curChId=id;
  const body=view('foxly-weak-menu','Meine Fehler üben',menuBack);body.append(el('h2',chapterCaption(ch),'foxly-print-chapter'));
  const print=tile('Arbeitsblatt','Pracovní list',bi('Handy oder Papier','Mobil nebo papír'),'#study-card',openPrint);
  const errors=tile('Fehler in der App üben','Procvičit chyby v aplikaci','', '#foxly-errors',()=>{if(uid()!==owner)return;_curChId=chapterId;window.startWeakPractice();},true);
  const updateCount=()=>{const count=countWeak(ch);errors.detail.textContent=countCaption(count);};updateCount();
  body.append(print.button,errors.button);menuObserver?.disconnect?.();menuObserver=new MutationObserver(()=>{if(byId('foxly-weak-menu')?.classList.contains('active')&&uid()===owner)updateCount();});menuObserver.observe(byId('foxly-weak-menu'),{attributes:true,attributeFilter:['class']});
 }
 function completionParts(value){
  const text=String(value||'').trim().toUpperCase();
  const legacy=text.match(/^FW1(?:[-\s]*[A-F0-9]{4}){5}(?=$|[\s+,;:])/);
  if(legacy){const code=legacy[0].replace(/[\s-]/g,''),rest=text.slice(legacy[0].length).trim().replace(/^[+,;:\s]+/,'');
   const errors=rest?rest.split(/[\s+,;]+/).filter(Boolean):[];
   if(errors.length>50||errors.some(x=>!/^F2-[A-F0-9]{16}$/.test(x)))throw Error('Bei einem alten Arbeitsblatt bitte die F2-Codes der falschen Aufgaben anhängen.');
   return {version:1,code,errors:[...new Set(errors)],positions:[]};}
  const match=text.match(/^([0123456789ABCDEFGHJKMNPQRSTVWXYZ]{5})(?=$|[\s+,;:])/);
  if(!match)throw Error('Bitte gib den fünfstelligen Arbeitsblattcode ein.');
  const code=match[1],rest=text.slice(match[0].length).trim().replace(/^[+,;:\s]+/,'');
  if(rest==='F00')return {version:2,code,positions:[],errors:[]};
  if(text===code)return {version:2,code,positions:[],errors:[],review:true};
  if(!rest)throw Error('Gib die Fehlercodes an oder F00, wenn das Blatt fehlerfrei ist.');
  const positions=new Set();for(const part of rest.split(/[\s+,;]+/).filter(Boolean)){
    const task=part.match(/^A(0[1-9]|[1-9][0-9]{0,9})$/);if(!task)throw Error('Verwende Aufgabencodes wie A01 oder A100 für falsche Aufgaben oder ausschließlich F00 für fehlerfrei.');
    const pos=Number(task[1]);if(pos>2147483647)throw Error("Ungültige Aufgabennummer.");positions.add(pos);
  }
  return {version:2,code,positions:[...positions],errors:[]};
 }
 const complete=(parsed,id)=>rpc('ferilo_complete_code',{p_code:parsed.code,p_positions:parsed.positions,p_discard:!!parsed.discard},id,null,true);
 function markSheet(code,count,id,card,other,ownerName,canSolve=false,archive=null){
  return new Promise(resolve=>{
   const dialog=el('dialog',undefined,'ferilo-mark'),head=el('div'),list=el('div',undefined,'mark-list');
   const exam=archive?.kind==='exam',title=exam?bi('Prüfung','Test'):bi('Arbeitsblatt','Pracovní list');
   dialog.setAttribute('aria-label',title+' '+code);
   const printUrls=[];
   const nav=el('div',undefined,'mark-nav'),footer=el('footer',undefined,'sheet-options');
   const help=btn('',()=>window.feriloHelp.topic('10.2'));
   help.className='fn-help';help.title=bi('Hilfe','Nápověda');
   help.setAttribute('aria-label',help.title);help.setAttribute('aria-haspopup','dialog');
   const close=btn('',()=>dialog.close());
   close.className='fn-back';close.setAttribute('aria-label',bi('Zurück','Zpět'));
   nav.append(help,close);
   const total=el('strong');total.setAttribute('role','status');
   head.className='mark-heading';
   head.append(nav,el('b',title+' · '+code),total);
   if(ownerName)head.append(el('b',' · '+ownerName));
   if(other)head.append(el('small',bi('Admin · Wertung nur für das zugeordnete Lernprofil','Správce · Hodnocení jen pro přiřazený profil')));
   const marks=archive?.marks?.slice()||archive?.initial?.marks?.slice()||Array(count).fill(0);
   let markTime=archive?.initial?.stamp||0;
   function storeMarks(){
    if(archive?.marks||!archive||uid()!==id)return;
    const record={code,marks:marks.slice(),stamp:markTime=Math.max(Date.now(),markTime+1)};
    const key='ferilo:marks:'+id+':'+code;
    try{localStorage.setItem(key,JSON.stringify(record));}catch{}
    if(navigator.onLine)void pushRecord(id,key,record,'mark');
   }
   let result=null;
   const save=btn(bi('Bestätigen','Potvrdit'),()=>{
    if(marks.includes(0))return;
    result={positions:marks.flatMap((mark,i)=>mark===2?[i+1]:[]),discard:false};dialog.close();
   });
   function update(){
    const passed=marks.filter(m=>m===1).length,failed=marks.filter(m=>m===2).length;
    const open=count-passed-failed;
    total.textContent='✓ '+passed+'   ·   ✗ '+failed+'   ·   '+open+' '+bi('offen','zbývá');
    save.disabled=open>0;
   }
   const states=[bi('offen','nevyplněno'),bi('bestanden','správně'),bi('nicht bestanden','chybně')];
   marks.forEach((_,i)=>{
    const code='A'+(i+1),row=el('button',undefined,'mark-row'),box=el('span');
    row.type='button';row.append(el('span',code),box);
    function paint(){
     row.setAttribute('data-mark',String(marks[i]));
     row.setAttribute('aria-label',code+' · '+states[marks[i]]);
     box.textContent=['','✓','✗'][marks[i]];
    }
    row.onclick=()=>{marks[i]=(marks[i]+1)%3;paint();update();storeMarks();};
    paint();list.append(row);
   });
   update();
   const drop=btn(exam?bi('Prüfung verwerfen','Zahodit test'):bi('Arbeitsblatt verwerfen','Zahodit pracovní list'),()=>{
    if(!window.confirm(bi('Arbeitsblatt '+code+' endgültig ohne Wertung verwerfen?','Opravdu zahodit pracovní list '+code+' bez hodnocení?')))return;
    result={positions:[],discard:true};dialog.close();
   },true);
   function addAction(button,de,cs){
    button.className='solve-inline';
    button.replaceChildren(de,el('small',cs));
    footer.append(button);
   }
   function showReview(){dialog.replaceChildren(head,list,footer);}
   if(canSolve){
    const mobile=btn(bi('Am Handy lösen','Vyřešit v mobilu'),()=>{
     if(marks.some(Boolean)&&!confirm('Markierungen löschen und am Handy starten?'))return;
     result={mobile:true};dialog.close();
    });
    addAction(mobile,'Am Handy lösen','Vyřešit v mobilu');
    if(archive?.status==='ready'){
     let printView=null;
     const print=btn('Erneut drucken',()=>{
      if(uid()!==id||!card.isConnected)return;
      const scroll=list.scrollTop;
      if(!printView){
       const panel=el('div',undefined,'sheet-print');
       try{
        const sheet=reprintFiles(archive);
        panel.append(el('h3',title+' · '+code));
        pdfLinks(panel,sheet,printUrls);
        printView=panel;
       }catch{
        window.alert(bi('PDF konnte nicht erstellt werden.','PDF se nepodařilo vytvořit.'));return;
       }
      }
      const back=btn(bi('Zurück zur Bewertung','Zpět k hodnocení'),()=>{
       showReview();
       list.scrollTop=scroll;print.focus({preventScroll:true});dialog.oncancel=null;
      });
      dialog.oncancel=e=>{e.preventDefault();back.click();};
      dialog.replaceChildren(printView,back);back.focus({preventScroll:true});
     });
     addAction(print,'Erneut drucken','Znovu vytisknout');
    }else mobile.style.gridColumn='1 / -1';
   }
   addAction(save,'Bestätigen','Potvrdit');
   if(!archive?.marks){
    addAction(drop,exam?'Prüfung verwerfen':'Arbeitsblatt verwerfen',exam?'Zahodit test':'Zahodit pracovní list');
    drop.classList.add('secondary');
   }else save.style.gridColumn='1 / -1';
   showReview();
   const observer=new MutationObserver(()=>{if(uid()!==id||!card.isConnected)dialog.close();});
   dialog.onclose=()=>{observer.disconnect();printUrls.forEach(url=>URL.revokeObjectURL(url));dialog.remove();resolve(uid()===id&&card.isConnected?result:null);};
   document.body.append(dialog);dialog.showModal();
   observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  });
 }
 function chooseOpenPrint(items,id,card){
  return new Promise(resolve=>{
   const dialog=el('dialog',undefined,'ferilo-mark ferilo-pending'),head=el('div'),list=el('div',undefined,'mark-list');
   dialog.setAttribute('aria-label','Offene Arbeitsblätter');
   const close=btn('×',()=>dialog.close(),true);close.setAttribute('aria-label',bi('Schließen','Zavřít'));
   head.append(close,el('b','Offene Arbeitsblätter'),el('small','Nevyhodnocené pracovní listy'));
   let previous=null,choice=null;
   const date=new Intl.DateTimeFormat('de-AT',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Vienna'});
   for(const item of items){
    if(previous!==item.owner){list.append(el('h3',item.owner));previous=item.owner;}
    const section=el('section'),actions=el('footer'),legacy=item.kind==='legacy';
    const title=(item.kind==='exam'?'Prüfung':'Arbeitsblatt')+' · '+item.code;
    section.append(el('b',title),el('small',item.count+' Aufgaben · '+date.format(new Date(item.issued))));
    if(legacy)section.append(el('small',bi('Älteres Blatt ohne automatisches Fehlertraining','Starší list bez automatického procvičování chyb')));
    function choose(discard,mobile=false,reprint=false){
     if(choice||uid()!==id)return;
     if(discard&&!window.confirm(item.owner+' · '+title+'\n'+bi('Endgültig ohne Wertung verwerfen?','Opravdu zahodit bez hodnocení?')))return;
     choice={item,discard,mobile,reprint};dialog.close();
    }
    const open=btn('Öffnen',()=>choose(false)),drop=btn('Verwerfen',()=>choose(true),true);
    open.append(el('small','Otevřít'));drop.append(el('small','Zahodit'));
    if(item.digital)open.textContent='Fortsetzen · Pokračovat';
    actions.append(open);if(!item.offline)actions.append(drop);
    if(!legacy&&!item.digital){
     const phone=btn(item.resume?'Fortsetzen · Pokračovat':bi('Am Handy lösen','Vyřešit v mobilu'),()=>choose(false,true));
     const print=btn(bi('Erneut drucken','Znovu vytisknout'),()=>choose(false,false,true));
     print.className=phone.className='solve-pending';actions.append(phone,print);
    }
    section.append(actions);list.append(section);
   }
   if(!items.length)list.append(el('p',bi('Keine offenen Arbeitsblätter oder Prüfungen.','Žádné nevyhodnocené pracovní listy ani testy.')));
   dialog.append(head,list);
   const observer=new MutationObserver(()=>{if(uid()!==id||!card.isConnected)dialog.close();});
   dialog.onclose=()=>{observer.disconnect();dialog.remove();resolve(uid()===id&&card.isConnected?choice:null);};
   document.body.append(dialog);dialog.showModal();
   observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  });
 }
 const learning=window.feriloLearning;
 const creditTime=seconds=>[Math.floor(seconds/60)?Math.floor(seconds/60)+' min':'',seconds%60?seconds%60+' s':''].filter(Boolean).join(' ')||'0 s';
 const adminUser=()=>window.marcelaAuth.user()?.role==='admin';
 const learnRpc=(action,data,id)=>rpc('ferilo_learning',{p_action:action,p_data:data},id);
 const shortDate=date=>new Date(date).toLocaleDateString('de-AT',{day:'2-digit',month:'2-digit',year:'2-digit'});
 function scored(record){
  const n=record.items.filter(x=>x[1]===1).length;
  return learning.score(n,record.items.length);
 }
 function gradeText(s){return s.correct+' / '+s.total+' · '+s.percent+' %';}
 function subpage(title,back){
  window.stopTimer?.();reset();
  const body=view('foxly-worksheet',title,back);
  body.parentElement.scrollTop=0;return body;
 }
 function weakMenu(){reset();window.foxlyOpenWeakChapters();}
 function weakHistory(){
  const body=subpage('Fehlerverlauf',weakMenu),data=state(),chapters=data.chapters||[];
  const events=Object.values(data.learningEvidence||{}).filter(x=>x?.weakReview===true&&Number.isFinite(x.ts)).sort((a,b)=>b.ts-a.ts);
  const scope=el('select'),filter=el('div',undefined,'fl-card'),results=el('div');
  scope.setAttribute('aria-label','Kapitel · Kapitola');
  const all=el('option','Alle Kapitel · Všechny kapitoly');all.value='';scope.append(all);
  const names=new Map(chapters.map(c=>[c.id,c.name]));
  for(const ch of chapters){const option=el('option',ch.name);option.value=ch.id;scope.append(option);}
  filter.append(el('h3',bi('Fehlertraining','Procvičování chyb')),scope);
  function draw(){
   const selected=scope.value,match=c=>!selected||selected===c;
   const open=Object.values(data.weak||{}).filter(w=>w&&match(w._chapterId||w.chId));
   results.replaceChildren();
   const summary=el('section',undefined,'fl-card');
   summary.append(el('h3',countCaption(open.length)));
   if(open.length)summary.append(el('p',open.filter(w=>w.rightStreak===1).length+' davon einmal richtig · 2× richtig in Folge = gemeistert'));
   if(open.length){
    const first=chapters.find(c=>open.some(w=>(w._chapterId||w.chId)===c.id));
    if(first)summary.append(btn('Weiterüben · Pokračovat',()=>{reset();if(selected){_curChId=first.id;window.startWeakPractice();}else window.foxlyOpenWeakChapters();}));
   }
   results.append(summary);
   const days=new Map();
   for(const event of events){
    if(!match(event.chapterId))continue;
    const day=new Date(event.ts).toLocaleDateString('de-AT',{timeZone:'Europe/Vienna'});
    if(!days.has(day))days.set(day,new Map());
    const groups=days.get(day),key=event.chapterId;
    if(!groups.has(key))groups.set(key,{right:0,wrong:0,mastered:0});
    const row=groups.get(key);
    event.correct?row.right++:row.wrong++;if(event.mastered)row.mastered++;
   }
   if(!days.size)results.append(el('p',bi('Noch keine Wiederholungen erfasst.','Zatím žádná opakování.')));
   for(const [date,groups] of days){
    const day=el('section',undefined,'fl-card');day.append(el('h3',date));
    for(const [key,row] of groups){
     const score=learning.score(row.right,row.right+row.wrong),bar=el('progress');
     bar.max=100;bar.value=score.percent;bar.setAttribute('aria-label',score.percent+' % richtig');
     day.append(el('b',names.get(key)||'Früheres Kapitel'),bar,el('p',score.percent+' % · '+row.right+' richtig · '+row.wrong+' falsch'),el('small',row.mastered+' gemeistert · zvládnuto'));
    }
    results.append(day);
   }
  }
  results.className='weak-days';scope.onchange=draw;draw();
  body.append(filter,results,el('p','Der Verlauf zeigt Wiederholungen aus den letzten 500 gespeicherten Lernantworten seit Einführung des Fehlerverlaufs.'));
 }
 window.feriloPractice=practice;
 window.feriloWeakHistory=weakHistory;

 function fieldsForPolicy(body,policy,id,token){
  const panel=el('details',undefined,'fl-card');
  panel.append(el('summary','Zeitlimit für Prüfungen'),el('p','0 Minuten bedeutet kein Zeitlimit. Digital wird bei Ablauf automatisch abgegeben. Auf Papier prüfst du die Zeit selbst.'));
  const label=el('label','Zeitlimit in Minuten'),input=el('input');input.type='number';input.min=0;input.max=240;input.value=policy.minutes;
  label.append(input);panel.append(label);
  const msg=el('p'),save=btn('Einstellungen speichern',async()=>{
   save.disabled=true;
   try{
    const minutes=Number(input.value);
    if(!Number.isInteger(minutes)||minutes<0||minutes>240)throw Error('Bitte 0 bis 240 Minuten wählen.');
    await learnRpc('settings',{minutes},id);
    if(guard(id,token))msg.textContent='Gespeichert. Gilt für neue Prüfungen.';
   }catch(e){msg.textContent=e.message;}finally{save.disabled=false;}
  });
  panel.append(save,msg);body.append(panel);
 }
 function catalogAll(){
  return (state().chapters||[]).flatMap((ch,i)=>api.catalog(ch,{includeClock:true}));
 }
 function plot(body,records){
  const section=el('section',undefined,'fl-card'),picker=el('select');
  picker.setAttribute('aria-label','Bereich für den Verlauf');
  const kinds=new Set(records.flatMap(r=>r.items.map(x=>x[2]).filter(Boolean)));
  for(const key of ['',...kinds]){const opt=el('option',api.labels[key]||'Alle Bereiche');opt.value=key;picker.append(opt);}
  const graph=el('div');
  function draw(){
   graph.replaceChildren();
   for(const r of records.filter(r=>!picker.value||r.items.some(x=>x[2]===picker.value)).slice(0,10).reverse()){
    const s=scored({items:r.items.filter(x=>!picker.value||x[2]===picker.value)});
    const row=el('div',undefined,'fl-row'),bar=el('progress');bar.max=100;bar.value=s.percent;bar.setAttribute('aria-label',s.correct+' von '+s.total);
    row.append(el('span',shortDate(r.date)),bar,el('b',s.percent+' %'));graph.append(row);
   }
  }
  picker.onchange=draw;draw();section.append(el('h3','Entwicklung · Vývoj'),picker,graph);body.append(section);
 }
 async function report(profile=adminUser()?'learner':'self',focus='',back=openExam){
  const body=subpage('Prüfungsverlauf',back),id=owner,token=session;
  body.append(el('h2',adminUser()?(profile==='learner'?'Marcela':'Michael'):'Meine Prüfungen · Moje testy'));
  if(adminUser())body.append(btn(profile==='learner'?'Meine Prüfungen':'Prüfungen von Marcela',()=>report(profile==='learner'?'self':'learner','',back),true));
  const msg=el('p','Ergebnisse werden geladen …');body.append(msg);
  try{
   const data=await learnRpc('report',{profile},id);
   if(!guard(id,token))return;
   msg.remove();if(adminUser())fieldsForPolicy(body,data.policy,id,token);
   mastery(body,data);
   const exams=data.records.filter(r=>r.exam&&r.items?.length);
   if(!exams.length)body.append(el('p',bi('Noch keine abgeschlossene Prüfung.','Zatím žádný dokončený test.')));
   else plot(body,exams);
   const tasks=exams.length?catalogAll():[],byCode=new Map(tasks.map(t=>[t.code,t]));
   const seenCodes=new Set(data.records.flatMap(z=>z.items?.map(x=>x[0])||[]));
   for(const [index,r] of exams.entries()){
    const s=scored(r),box=el('details',undefined,'fl-card'),prev=exams[index+1];
    box.open=r.code===focus||!focus&&!index;
    box.append(el('summary',shortDate(r.date)+' · '+(r.parent?'Nachprüfung':'Prüfung')+' '+r.code+' · '+s.percent+' %'),
     el('h3',gradeText(s)),el('p',s.correct+' richtig · '+s.wrong+' falsch'+(r.parent?' · zu '+r.parent:'')));
    if(prev){const delta=s.percent-scored(prev).percent;box.append(el('p',(delta>0?'+':'')+delta+' Prozentpunkte zur vorigen Prüfung · andere Aufgaben möglich'));}
    const source=r.items.map(([code,,kind])=>({kind:kind||byCode.get(code)?.kind}));
    box.append(el('p',(r.printed?'Papier · geschätzt '+Math.ceil(learning.estimate(source)/60)+' Min.':'Digital · '+(r.elapsed??0)+' Sek. bis zur Abgabe')+' · '+creditTime(r.seconds)+' angerechnet'));
    for(const k of new Set(source.map(x=>x.kind))){
     const values=r.items.filter((x,i)=>source[i].kind===k);
     box.append(el('small',(api.labels[k]||'Sonstige')+' · '+values.filter(x=>x[1]===1).length+' / '+values.length));
    }
    const errors=r.items.filter(x=>x[1]===2).map(x=>byCode.get(x[0])).filter(Boolean);
    if(errors.length<s.wrong)box.append(el('small','Einige ältere Inhalte sind nicht mehr verfügbar.'));
    if(errors.length){
     const again=()=>report(profile,r.code,back);
     const makeMix=()=>learning.retest(errors,tasks,api.questionIdentity,seenCodes);
     const showMix=()=>{const mix=makeMix();prepare(mix.tasks,r,data.own,true,again,mix);};

     if(data.own)box.append(btn('Fehler digital üben · Procvičit chyby',()=>drill(errors,again)));
     box.append(btn('Fehlerblatt · Mobil oder PDF',()=>prepare(errors,r,data.own,false,again),true));
     box.append(btn('Ähnliche Aufgaben · Podobné úlohy',()=>{
      const mix=makeMix(),fresh=mix.tasks.slice(mix.originals,mix.originals+mix.related);
      if(fresh.length)prepare(fresh,r,data.own,false,again);
      else window.alert('Keine weiteren vergleichbaren Aufgaben im Kapitel verfügbar.');
     },true));
     if(!data.own||!adminUser())box.append(btn('Nachprüfung · Opravný test',showMix));
     if(data.own&&adminUser())box.append(btn('Digitale Nachprüfung',showMix));
    }
    body.append(box);
   }
   body.append(btn('Prüfung erstellen · Nový test',openExam));
  }catch(e){if(guard(id,token))msg.textContent=e.message;}
 }
 function drill(tasks,back,weakReview=true){
  const body=subpage('Üben',()=>{window.stopTimer?.();back();}),id=owner,token=session;window.startTimer?.();
  const queue=tasks.map(t=>({t,streak:0}));let done=0;
  function next(){
   if(!guard(id,token))return;
   body.replaceChildren(el('h2',done+' / '+tasks.length+' gefestigt'));
   if(!queue.length){window.stopTimer?.();body.append(el('p','Alle Aufgaben zweimal hintereinander richtig.'),btn('Zurück · Zpět',back));return;}
   const q=queue.shift(),t=api.variant(q.t),input=el('input'),panel=el('div',undefined,'fl-card');
   input.placeholder='Antwort · Odpověď';input.autocomplete='off';
   const check=btn('Prüfen · Zkontrolovat',async()=>{
    if(!guard(id,token)||!input.value.trim()||check.disabled)return;
    let ok=api.answer(t,input.value).correct;check.disabled=input.disabled=true;
    if(!ok&&needsReview(t,input.value)){
     try{ok=await alternative(t,input.value,id);}catch{if(!guard(id,token)||!confirm(bi('Die KI kann deine Antwort gerade nicht prüfen. Nur mit der Musterlösung vergleichen?','Teď není možné ověřit odpověď pomocí AI. Porovnat ji jen se vzorovým řešením?'))){check.disabled=input.disabled=false;return;}}
     if(!guard(id,token))return;
    }
    const item={event_id:crypto.randomUUID(),code:t.code,correct:ok},key='ferilo:drill:'+id+':'+Date.now()+item.event_id;
    try{localStorage.setItem(key,JSON.stringify(item));}catch{}
    void pushRecord(id,key,item,'drill').then(saved=>{if(!saved&&guard(id,token))body.append(el('small','Synchronisierung ausstehend.'));});
    q.streak=ok?q.streak+1:0;
    if(weakReview&&window.marcelaEvidence){
     const data=state(),evidence=window.marcelaEvidence;
     const event={version:1,id:crypto.randomUUID(),ts:Date.now(),chapterId:t.chapterId,table:'paper',contentId:t.code,dimension:'paper',direction:'cz-de',correct:ok,fingerprint:evidence.fingerprint({de:t.code}),origin:'study',assessment:'legacy_checker',weakReview:true,mastered:q.streak===2};
     data.learningEvidence=evidence.merge({[event.id]:event},data.learningEvidence);
     window.save?.(data);
    }
    if(q.streak===2)done++;else queue.push(q);
    const feedback=el('strong',ok?'✓ Richtig · Správně':bi('Musterlösung','Vzorové řešení')+' — '+t.answer);
    feedback.style.whiteSpace='pre-line';feedback.setAttribute('role','status');
    panel.append(feedback,btn('Weiter · Další',next));
   });
   input.onkeydown=e=>{if(e.key==='Enter')check.click();};
   const prompt=el('p',t.prompt);prompt.style.whiteSpace='pre-line';panel.append(prompt);
   if(t.choices?.length)for(const option of t.choices)panel.append(btn(option,()=>{if(!check.disabled)input.value=option;},true));
   panel.append(input,check);body.append(panel);input.focus();
  }
  next();
 }
 async function issueExam(tasks,request,printed,historyVersion,id,parent=null){
  return learnRpc('exam',{codes:tasks.map(t=>t.code),chapters:tasks.map(t=>t.chapterId),keys:tasks.map(t=>t.examQuestionKey||api.examQuestionKey(t)),topics:tasks.map(t=>t.conjugation?'verbs':t.kind),request,printed,version:historyVersion,parent,snapshot:printed?printSnapshot((parent?'Nachprüfung '+parent:'Prüfungs-Simulation')+' · Zkušební test',tasks):null},id);
 }
 function prepare(selected,source,own,exam,back,mix=null,weakReview=!!source){
  const title=exam?'Nachprüfung':'Üben',body=subpage(title,back),id=owner,token=session;
  const tasks=selected.map(t=>api.variant(t));
  const subtitle=title+(source?' · '+source.code:'');
  body.append(el('h2',subtitle),el('p',tasks.length+' Aufgaben · geschätzt '+Math.ceil(learning.estimate(tasks)/60)+' Min. · '+(own?'eigenes Profil':'Marcela')));
  if(mix)body.append(el('p',mix.originals+' ursprüngliche Fehler · '+mix.related+' ähnliche Aufgaben · '+mix.extra+' weitere neue Aufgaben'));
  const files=el('div',undefined,'foxly-print-result'),status=el('p'),request=crypto.randomUUID();
  let locked=false;
  async function create(printed,phone=false){
   if(locked||!guard(id,token))return;
   if(phone&&!own&&!confirmLearner())return;
   locked=true;status.textContent='Wird erstellt …';
   try{
    let res;
    if(exam){
     const history=await rpc('ferilo_exam_history',{p_print:printed},id);
     res=await issueExam(tasks,request,printed,history.version,id,source.code);
     if(res.status==='history_changed')throw Error('Prüfungsverlauf geändert. Bitte neu öffnen.');
    }else{
     const snapshot=printSnapshot(subtitle,tasks);
     res=own?await rpc('issue_worksheet_v4',{p_task_codes:tasks.map(t=>t.code),p_task_chapter_ids:tasks.map(t=>t.chapterId),p_request_id:request,p_chapter_id:tasks[0].chapterId,p_snapshot:snapshot},id):await learnRpc('practice',{request,parent:source.code,snapshot},id);
    }
    if(!guard(id,token))return;
    if(!res.code||res.task_count!==tasks.length)throw Error('Aufgaben konnten nicht bestätigt werden.');
    const packet={code:res.code,requestId:request,exam,tasks,chapter:subtitle,minutes:res.minutes,own,shared:printed,confirmed:phone&&!own};
    if(phone||!printed){runExam(packet,id,token);return;}
    packet.questions=pdf.render(packet).bytes;packet.solutions=pdf.render({...packet,solutions:true}).bytes;
    for(const action of body.querySelectorAll(':scope > button'))action.remove();
    showFiles(files,packet,id,token);status.textContent='Code '+res.code;
   }catch(e){status.textContent=e.message;locked=false;}
  }
  if(exam||tasks.length<=200)body.append(btn(bi('Am Handy starten','Spustit v mobilu'),()=>create(!exam||!own,true)));
  if(!exam&&own)body.append(btn('Mit Wiederholung üben · Procvičit',()=>{if(!locked)drill(tasks,back,weakReview);},true));
  if(!exam&&tasks.length>200){
   for(let i=0;i<tasks.length;i+=200)body.append(btn('Handy / PDF · '+(i+1)+'–'+Math.min(i+200,tasks.length),()=>prepare(tasks.slice(i,i+200),source,own,false,back)));
  }else if(!exam||!adminUser()||!own)body.append(btn('PDF erstellen · Vytvořit PDF',()=>create(true)));

  body.append(status,files);
 }
 async function practice(){
  const body=subpage('Üben',weakMenu),id=owner,token=session;
  const chapters=state().chapters||[],mode=el('select'),count=el('input'),options=el('section',undefined,'fl-card');
  for(const [key,name] of [['smart','Intelligentes Arbeitsblatt'],['weak','Meine Schwachstellen'],['free','Freies Üben']]){
   const option=el('option',name);option.value=key;mode.append(option);
  }
  const inputLabel=el('label','Aufgaben · 1–200');count.type='number';count.value=20;count.min=1;count.max=200;inputLabel.append(count);
  mode.setAttribute('aria-label','Übungsart');options.append(mode,inputLabel);
  const scope=choices('Kapitel · Kapitoly',chapters.map(ch=>[ch.id,chapterCaption(ch)]),chapters.slice(0,1).map(ch=>ch.id));
  const kinds=choices('Bereiche · Oblasti',Object.entries(api.labels),Object.keys(api.labels).filter(k=>k!=='clock'));
  const msg=el('p'),make=btn('Auswahl vorbereiten · Připravit',async()=>{
   make.disabled=true;msg.textContent='Wird vorbereitet …';
   try{
    const n=Number(count.value);
    if(!Number.isInteger(n)||n<1||n>200)throw Error('Wähle 1 bis 200 Aufgaben.');
    const selected=getChecked(scope),types=getChecked(kinds);
    const list=chapters.filter(c=>selected.includes(c.id)).flatMap(c=>api.rank(api.catalog(c,{includeClock:types.includes('clock')}).filter(t=>types.includes(t.kind)),state(),c));
    if(!list.length)throw Error('Bitte Kapitel und passende Bereiche wählen.');
    const data=await learnRpc('report',{profile:'self'},id);
    if(!guard(id,token))return;
    const memory=learning.observations(data.records.filter(r=>r.items?.length),Date.now(),data.drills);
    const tasks=learning.choose(list,mode.value,n,memory,api.questionIdentity);
    if(!tasks.length)throw Error('Keine passenden offenen Schwachstellen.');
    if(tasks.length<n&&!confirm('Nur '+tasks.length+' passende Aufgaben verfügbar. Damit fortfahren?')){msg.textContent='';return;}
    prepare(tasks,null,true,false,practice,null,mode.value==='weak');
   }catch(e){msg.textContent=e.message;}finally{make.disabled=false;}
  });
  const note=el('p');mode.onchange=()=>{note.textContent={smart:'Fehler zuerst, dann fällige Wiederholungen und neue Aufgaben. Der Aufgabentyp richtet sich nach deinen Ergebnissen.',weak:'Nur offene Fehler und noch nicht gefestigte Aufgaben.',free:'Zufällige Auswahl aus deinen Kapiteln und Bereichen.'}[mode.value];};mode.onchange();
  body.append(el('h2',bi('Üben','Procvičování')),options,note,scope,kinds,msg,make);
 }
  const archiveRpc=(action,data,id)=>rpc('ferilo_archive',{p_action:action,p_data:data},id,null,true);
 const prefix=id=>'ferilo:resume:2:'+id+':';
 const uploaded=new Map(),memory=new Map(),uploads=new Map(),sending=new Map();
 function saved(id,code){
  const key=prefix(id)+code;let current=memory.get(key);
  try{const local=JSON.parse(localStorage.getItem(key));if(local&&(!current||local.stamp>current.stamp))current=local;}catch{}
  return current;
 }
 function localList(id){
  const keys=new Set(memory.keys());try{Object.keys(localStorage).forEach(k=>keys.add(k));}catch{}
  return [...keys].filter(k=>k.startsWith(prefix(id))).map(k=>saved(id,k.slice(-5))).filter(Boolean);
 }
 function forget(id,code){
  const key=prefix(id)+code;memory.delete(key);uploaded.delete(key);try{localStorage.removeItem(key);localStorage.removeItem('ferilo:marks:'+id+':'+code);}catch{}
 }
 function cacheDraft(id,d){
  const key=prefix(id)+d.code;memory.set(key,d);
  try{localStorage.setItem(key,JSON.stringify(d));return true;}catch{return false;}
 }
 async function upload(id,code){
  const key=prefix(id)+code;
  if(uploads.has(key))return uploads.get(key);
  const work=async()=>{
   while(uid()===id){
    const d=saved(id,code);if(!d||!navigator.onLine||d.prepared)return false;
    const draft=uploaded.get(key)===d.snapshot?{...d,snapshot:undefined}:d;
    const r=await archiveRpc('save',{code,draft},id);
    if(r?.stamp===d.stamp)uploaded.set(key,d.snapshot);
    if(r?.closed){forget(id,code);return 'closed';}
    if(r?.stamp>d.stamp)return 'conflict';
    if(saved(id,code)?.stamp===d.stamp)return r?.stamp===d.stamp;
   }
  };
  const job=work().catch(()=>false).finally(()=>uploads.delete(key));uploads.set(key,job);return job;
 }
 async function alternative(q,value,id){
  if(!navigator.onLine||uid()!==id)throw Error();
  const response=await fetch(window.MARCELA_CONFIG.teacherEndpoint,{method:'POST',headers:{'Content-Type':'application/json',...await window.marcelaAuth.headers()},body:JSON.stringify({operation:'sheet_answer',prompt:q.prompt,expected:q.answer,answer:value}),signal:AbortSignal.timeout(35000)});
  const r=await response.json();if(!response.ok||uid()!==id||!['correct','partial','incorrect'].includes(r.decision))throw Error();
  return r.decision==='correct';
 }
 function needsReview(q,v){return v.trim()&&['sentences','qa','reading'].includes(q.kind)&&!q.choices?.length&&!q.tokens&&!q.printGrid&&v.length<=1500&&q.prompt.length<=1500&&q.answer.length<=1500;}
 function submitDraft(id,d,manual=false){
  const code=d.code,key=prefix(id)+code;
  if(sending.has(key))return sending.get(key);
  const complete=async()=>{
   if(!navigator.onLine)throw Error();
   const sync=await upload(id,code);
   if(sync==='conflict')throw Error('conflict');
   if(sync==='closed'){
    const rows=await archiveRpc('list',{code},id);
    return {status:rows?.[0]?.state==='discarded'?'already_discarded':'already_redeemed'};
   }
   if(sync!==true)throw Error();
   while(d.review.length){
    const i=d.review[0];
    const ok=!manual&&await alternative(d.snapshot.tasks[i],d.answers[i],id);
    if(saved(id,code)?.stamp!==d.stamp)throw Error('conflict');
    d={...d,stamp:Math.max(Date.now(),d.stamp+1),review:d.review.slice(1),wrong:ok?d.wrong.filter(n=>n!==i+1):d.wrong};
    cacheDraft(id,d);
    if(await upload(id,code)!==true)throw Error();
   }
   if(uid()!==id||saved(id,code)?.stamp!==d.stamp)throw Error('conflict');
   const r=await rpc(d.shared?'ferilo_complete_code':'finish_ferilo_exam',{p_code:code,p_positions:d.wrong,p_discard:false},id,null,true);
   if(['credited','already_redeemed','already_discarded'].includes(r.status))forget(id,code);
   return {...r,wrong:d.wrong};
  };
  const job=complete().finally(()=>sending.delete(key));sending.set(key,job);return job;
 }
 async function pushRecord(id,key,item,action){
  try{
   const r=await archiveRpc(action,item,id);
   if((r?.ok||r?.closed||r?.stamp>=item.stamp)&&localStorage.getItem(key)===JSON.stringify(item))localStorage.removeItem(key);
   return true;
  }catch{return false;}
 }
 async function syncLocal(id){
  if(!id||!navigator.onLine||!window.marcelaAuth.user()?.verified)return;
  try{
   for(const action of ['marks','drill']){
    const prefix='ferilo:'+action+':'+id+':';
    for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort()){
     if(!await pushRecord(id,key,JSON.parse(localStorage.getItem(key)),action==='marks'?'mark':action))break;
    }
   }
  }catch{}
  for(const d of localList(id)){
   if(uid()!==id)return;
   try{if(d.pending){const r=await submitDraft(id,d);
    const feedback=byId('pending-'+d.code);
    if(feedback&&uid()===id&&['credited','already_redeemed','already_discarded'].includes(r.status)){
     feedback.textContent=r.status==='credited'?'Gespeichert · '+gradeText(learning.score(d.snapshot.tasks.length-r.wrong.length,d.snapshot.tasks.length)):'Bereits geschlossen · '+d.code;
     for(const b of feedback.parentElement.querySelectorAll('button'))b.remove();
     feedback.after(btn('Start · Domů',()=>{reset();window.showView('splash');}));
    }if(uid()===id&&r.status==='credited'&&d.own)await window.marcelaData?.refreshProgress?.();}else await upload(id,d.code);}catch{}
  }
 }
 window.addEventListener('online',()=>void syncLocal(uid()));
 window.addEventListener('ferilo-reconnected',()=>void syncLocal(uid()));
 document.addEventListener('visibilitychange',()=>{
  const id=uid();if(!id)return;
  if(document.hidden){for(const d of localList(id))if(!d.pending&&!d.prepared)void upload(id,d.code);}
  else void syncLocal(id);
 });
 window.addEventListener('pageshow',()=>void syncLocal(uid()));
 async function restoreDraft(id,code){
  let d=saved(id,code);
  if(navigator.onLine)try{
   const remote=await archiveRpc('load',{code},id);
   if(remote?.closed){forget(id,code);return null;}
   if(remote?.stamp&&(!d||d.prepared||remote.stamp>d.stamp)){d=remote;cacheDraft(id,d);}
  }catch{}
  return d;
 }
 function prepareOffline(id,r){
  if(saved(id,r.code))return true;
  return cacheDraft(id,{code:r.code,stamp:Date.now(),shared:true,exam:r.kind==='exam',own:r.own!==false,snapshot:r.snapshot,minutes:r.minutes||0,answers:[],wrong:[],review:[],selections:{},at:0,prepared:true});
 }
 function resumeDraft(id,d){
  if(uid()!==id)return;
  reset();runExam({...d,tasks:restorePrint(d.snapshot),resume:d},id,session);
 }
 function mastery(body,data){
  const byCode=new Map(catalogAll().map(t=>[t.code,t.kind])),skills=new Map();
  function observe(code,kind,time,ok,n=1){
   const k=kind||byCode.get(code)||'other',age=Math.max(0,(Date.now()-Date.parse(time))/86400000);
   if(!Number.isFinite(age))return;
   const s=skills.get(k)||{sum:0,correct:0,n:0,days:new Set(),last:0,codes:new Set()};
   const weight=n*Math.pow(.5,age/30);s.sum+=weight;s.correct+=weight*ok;s.n+=n;s.days.add(shortDate(time));s.last=Math.max(s.last,Date.parse(time));s.codes.add(code);skills.set(k,s);
  }
  for(const r of data.records)for(const [code,outcome,kind] of r.items||[])observe(code,kind,r.date,outcome===1);
  for(const [code,date,streak] of data.drills||[])observe(code,null,date,streak>0,Math.max(1,streak));
  const box=el('details',undefined,'fl-card');box.append(el('summary','Lernstand nach Bereich · Pokrok'),el('p','Prüfungen, Arbeitsblätter und letzte Übungsserien. Nach 30 Tagen zählt ein Ergebnis halb so viel. Wiederholungen sind enthalten.'));
  for(const [k,s] of [...skills].sort((a,b)=>a[1].correct/a[1].sum-b[1].correct/b[1].sum)){
   const pct=Math.min(100,Math.floor(100*s.correct/s.sum+1e-8)),bar=el('progress');bar.max=100;bar.value=pct;bar.style.width='100%';
   box.append(el('strong',(api.labels[k]||'Sonstige')+' · '+pct+' %'),bar,el('small',s.codes.size+' Aufgaben · '+(s.n-s.codes.size)+' Wiederholungen · zuletzt '+shortDate(s.last)+(s.days.size===1?' · ein Lerntag':'')));
  }
  if(!skills.size)box.append(el('p','Noch keine Ergebnisse.'));body.append(box);
 }
 let closeRecovery=()=>{};
 function recoveryPanel(body,id,token,history,stamp){
  closeRecovery();
  const root=el('details'),pane=el('div',undefined,'fr-pane'),message=el('p'),log=el('details');
  const sections={profile:'Lernprofil',chapter:'Kapitel',sheet:'Arbeitsblatt oder Prüfung',word:'Wörterbucheintrag',all:'Alle Lern- und Inhaltsdaten'};
  const labels={learning_progress:'Lernfortschritt',teacher_progress:'Lernbegleitung',ferilo_drill_memory:'Fehlertraining',ferilo_merge:'Synchronisierung',chapters:'Kapitel',vocabulary:'Wörter',dictionary_additions:'Ergänzungen',sentences:'Sätze',exercises:'Übungen',grammar_tables:'Grammatiktabellen',grammar_table_cells:'Tabellenfelder',grammar_notes:'Grammatiknotizen',worksheets:'Arbeitsblätter',ferilo_exams:'Prüfungen',ferilo_exam_questions:'Prüfungsfragen',worksheet_code_tombstones:'Reservierte Codes',ferilo_print_archive:'Druckarchiv',ferilo_drafts:'Entwürfe',ferilo_marking:'Bewertungen',ferilo_revisions:'Korrekturen',ferilo_time_credits:'Zeitgutschriften',ferilo_drill_events:'Übungsereignisse'};
  root.append(el('summary','Wiederherstellen'),pane,message);
  log.append(el('summary','Wiederherstellungsprotokoll'));
  body.append(root,log);
  message.setAttribute('role','status');
  let generation=0,worker,expire,raw,active=false,finishWorker,locked=false;
  const valid=()=>guard(id,token)&&adminUser()&&root.isConnected;
  function resetLocal(){
   generation++;clearTimeout(expire);worker?.terminate();finishWorker?.(null);finishWorker=null;worker=null;
   raw=null;pane.replaceChildren();message.textContent='';active=false;
  }
  closeRecovery=()=>{resetLocal();root.open=false;window.removeEventListener('pagehide',resetLocal);};
  window.addEventListener('pagehide',resetLocal);
  const control=(name,type='select')=>{
   const field=el(type==='select'?'select':'input');
   if(type!=='select')field.type=type;
   field.setAttribute('aria-label',name);return field;
  };
  function field(name,item){const wrap=el('div');wrap.append(el('strong',name),item);return wrap;}
  async function send(input,documentText=null){
   if(!valid())throw Error();
   const cfg=window.MARCELA_CONFIG,auth=await window.marcelaAuth.headers();
   if(!valid()||cfg.supabaseUrl!=='https://erqtcjeyhfcuyppwlinw.supabase.co')throw Error();
   // Preserve the exact JSON numbers from PostgreSQL, including bigint and decimals.
   const payload=documentText?JSON.stringify(input).slice(0,-1)+',"doc":'+documentText+'}':JSON.stringify(input);
   const response=await fetch(cfg.supabaseUrl+'/rest/v1/rpc/ferilo_recovery',{method:'POST',headers:{apikey:cfg.supabasePublishableKey,'Content-Type':'application/json',...auth},body:'{"p":'+payload+'}',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(90000)});
   if(!valid()||!response.ok)throw Error();
   const result=await response.json();
   if(!result||result.error)throw Error(result?.error||'service');
   return result;
  }
  const lines=report=>report.map(x=>el('div',(labels[x.table.split('.')[1]]||'Daten')+' · '+x.added+' neu · '+x.changed+' geändert'));
  log.ontoggle=async()=>{
   if(!log.open)return;
   log.replaceChildren(log.firstChild,el('p','Protokoll wird geladen …'));
   try{
    const rows=await send({action:'history'});
    log.replaceChildren(log.firstChild);
    if(!rows.length)log.append(el('p','Noch keine Rückübernahme.'));
    for(const x of rows){
     const item=el('details');
     item.append(el('summary',stamp(x.completed)+' · '+sections[x.scope]),el('p','Quelle #'+x.source_id+' · Sicherheitskopie #'+x.safety_id),...lines(x.summary));log.append(item);
    }
   }catch{log.replaceChildren(log.firstChild,el('p','Protokoll nicht erreichbar.'));}
  };
  function start(){
   resetLocal();
   const g=generation;
   const source=control('Sicherungsstand'),local=control('Sicherungsdatei','file'),key=control('Schlüsseldatei','file'),password=control('ZIP-Passwort','password');
   for(const c of history)source.add(new Option('#'+c.id+' · '+stamp(c.made)+(c.uploaded?'':' · lokal'),c.id));
   source.add(new Option('Andere .gpg-Datei auswählen','file'));
   password.autocomplete='off';password.placeholder='Passwort aus der E-Mail';
   const localBox=field('Sicherung aus „Dateien“ oder Drive (.gpg)',local),pwBox=field('Passwort der ZIP-Datei',password);
   source.onchange=()=>localBox.hidden=source.value!=='file';source.onchange();
   key.onchange=()=>{password.value='';pwBox.hidden=!/\.zip$/i.test(key.files[0]?.name||'');};key.onchange();
   const open=btn('Lokal entschlüsseln',async()=>{
    if(active||!valid())return;
    const k=key.files[0],file=local.files[0],external=source.value==='file';
    if(!k||k.size>128000||!(/\.(asc|zip)$/i.test(k.name))||(!pwBox.hidden&&!password.value)){message.textContent='Bitte .asc oder .zip und bei ZIP das Passwort auswählen.';return;}
    if(external&&(!file||file.size>100000000)){message.textContent='Wähle eine Ferilo-Sicherung bis 100 MB.';return;}
    active=true;open.disabled=true;source.disabled=key.disabled=password.disabled=local.disabled=true;
    try{
     let bytes,expected;
     if(external)bytes=new Uint8Array(await file.arrayBuffer());
     else{
      let offset=0;
      do{
       const part=await send({action:'read',id:Number(source.value),offset});
       if(g!==generation)return;
       if(!bytes){expected=part.sha;bytes=new Uint8Array(part.size);}
       const block=atob(part.chunk);
       if(!block.length||expected!==part.sha||offset+block.length>bytes.length)throw Error('invalid');
       for(let i=0;i<block.length;i++)bytes[offset++]=block.charCodeAt(i);
       message.textContent='Sicherung laden · '+Math.floor(100*offset/bytes.length)+' %';
      }while(offset<bytes.length);
     }
     const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
     if(expected&&expected!==sha)throw Error('invalid');
     const found=await send({action:'find',sha});
     if(!valid()||g!==generation)return;
     message.textContent='Entschlüsselung auf diesem Gerät …';clearTimeout(expire);expire=setTimeout(()=>{if(g===generation){start();message.textContent='Zeit abgelaufen. Bitte erneut öffnen.';}},120000);
     worker=new Worker('ferilo-unlock.js?v=restore1');
     const result=await new Promise(resolve=>{
      finishWorker=resolve;worker.onmessage=e=>resolve(e.data);worker.onerror=()=>resolve(null);
      worker.postMessage({bytes,file:k,pass:password.value},[bytes.buffer]);password.value='';key.value='';
     });
     if(g!==generation||!valid())return;
     clearTimeout(expire);worker.terminate();worker=null;finishWorker=null;
     if(!result)throw Error('unlock');
     raw=new TextDecoder().decode(result);result.fill(0);
     const doc=JSON.parse(raw);
     active=false;message.textContent='';
     selectArea(doc,sha,found,g);
     expire=setTimeout(()=>{if(g===generation&&!locked){start();message.textContent='Zeit abgelaufen. Bitte erneut öffnen.';}},600000);
    }catch(e){
     if(g!==generation)return;
     start();message.textContent=({unlock:'Schlüssel, Passwort oder Datei konnte nicht gelesen werden.',invalid:'Prüfsumme stimmt nicht. Bitte lade die Datei erneut.',unknown:'Keine bekannte Ferilo-Kopie. Verwende die unveränderte .gpg-Datei.'})[e.message]||'Sicherung nicht geladen. Bitte Verbindung und Anmeldung prüfen.';
    }
   });
   pane.replaceChildren(el('h3','1 · Sicherung öffnen'),field('Sicherungsstand',source),localBox,field('Privater Schlüssel (.asc oder .zip)',key),pwBox,el('small','Schlüssel und ZIP-Passwort bleiben auf diesem Gerät. Die App prüft die Sicherung anhand ihrer Prüfsumme.'),open,btn('Abbrechen',()=>root.open=false,true));
  }
  function selectArea(doc,sha,found,g){
   const t=doc.tables,scope=control('Bereich wiederherstellen'),choice=control('Eintrag'),preview=el('div',undefined,'fr-pane'),choiceBox=field('Eintrag',choice);
   const titles=new Map(t['public.chapters'].map(x=>[x.id,x.title]));
   const options={
    profile:()=>t['public.account_roles'].map(x=>[x.user_id,(x.role==='admin'?'Michael · Admin':x.role==='learner'?'Marcela · Lernprofil':'Profil')+' · '+x.user_id.slice(0,8)]),
    chapter:()=>Array.from(titles),
    word:()=>t['public.vocabulary'].map(x=>[JSON.stringify([x.chapter_id,x.id]),[x.german,x.czech,titles.get(x.chapter_id)||x.chapter_id,x.id].filter(Boolean).join(' · ')]).sort((a,b)=>a[1].localeCompare(b[1],'de')),
    sheet:()=>['worksheets','ferilo_exams'].flatMap(n=>t['app_private.'+n].map(x=>[x.code,x.code+' · '+labels[n]+' · '+stamp(x.issued_at)])),
    all:()=>[['','Alle']]
   };
   for(const [v,label] of Object.entries(sections))scope.add(new Option(label,v));
   function invalidate(){preview.replaceChildren();message.textContent='';compare.disabled=!choice.length;}
   scope.onchange=()=>{choice.replaceChildren();for(const [v,label] of options[scope.value]())choice.add(new Option(label,v));choiceBox.hidden=scope.value==='all';invalidate();};
   choice.onchange=invalidate;
   const compare=btn('Mit aktuellem Stand vergleichen',async()=>{
    if(!valid()||active||g!==generation)return;
    const query={scope:scope.value,target:choice.value,sha};
    active=true;scope.disabled=choice.disabled=compare.disabled=true;preview.replaceChildren();message.textContent='Vergleich läuft …';
    try{
     const r=await send({...query,action:'compare'},raw);
     if(!valid()||g!==generation)return;
     if(!r.ticket){message.textContent='Keine Unterschiede bei den ausgewählten Datensätzen.';return;}
     message.textContent='';
     const confirm=control('Bestätigung','text');confirm.placeholder='WIEDERHERSTELLEN';confirm.autocomplete='off';
     const apply=btn('Sichern und wiederherstellen',async()=>{
      if(active||!valid()||g!==generation||confirm.value.trim()!=='WIEDERHERSTELLEN'||query.scope!==scope.value||query.target!==choice.value)return;
      active=locked=true;clearTimeout(expire);scope.disabled=choice.disabled=compare.disabled=cancel.disabled=apply.disabled=confirm.disabled=true;
      message.textContent='Sicherheitskopie und Rückübernahme laufen. Bitte geöffnet lassen.';
      try{
       const done=await send({...query,action:'apply',ticket:r.ticket},raw);
       if(!valid()||g!==generation)return;
       if(!done.safety)throw Error();
       pane.replaceChildren(el('h3','Wiederherstellung geprüft'),el('p',done.total+' Datensätze übernommen. Sicherheitskopie #'+done.safety+' ist verschlüsselt in der Datenbank. Die Übertragung nach Drive erfolgt separat.'),btn('Ferilo neu laden',()=>location.reload()));
       message.textContent='Bitte alle geöffneten Ferilo-Ansichten neu laden.';
       log.open=false;
      }catch(e){
       if(g!==generation)return;
       pane.replaceChildren(btn('Erneut öffnen',start,true));
       message.textContent=['stale','expired','busy'].includes(e.message)?'Keine Übernahme. Der Stand hat sich geändert oder die Vorschau ist abgelaufen. Bitte erneut vergleichen.':'Ergebnis nicht bestätigt. Bitte zuerst das Wiederherstellungsprotokoll prüfen, bevor du es erneut versuchst.';
      }finally{locked=false;active=false;raw=null;}
     });
     apply.disabled=true;confirm.oninput=()=>apply.disabled=confirm.value.trim()!=='WIEDERHERSTELLEN';
     const names={german:'Deutsch',czech:'Tschechisch',example:'Beispiel',title:'Titel',description:'Beschreibung',redeemed_at:'Bewertet',discarded_at:'Verworfen'};
     const examples=(r.examples||[]).map(x=>el('small',x.item+' · '+names[x.field]+' · '+(x.old_value||'–')+' → '+(x.new_value||'–')));
     if(examples.length)examples.unshift(el('strong','Beispiele · aktuell → gesichert'));
     preview.append(el('h3','3 · '+r.total+(r.total===1?' Änderung prüfen':' Änderungen prüfen')),el('strong',choice.selectedOptions[0].textContent),...lines(r.report),...examples,el('p','Bestehende Einträge werden auf diesen Stand zurückgesetzt. Neuere Änderungen darin gehen verloren. Zusätzliche Datensätze bleiben erhalten. Bitte das Lernen auf allen Geräten pausieren.'),el('small','Vor der Übernahme legt Ferilo eine verschlüsselte Sicherheitskopie an. Bei einem Fehler wird die gesamte Änderung zurückgerollt.'),field('Zum Bestätigen WIEDERHERSTELLEN eingeben',confirm),apply);
     preview.scrollIntoView({block:'nearest'});
    }catch{if(g===generation)message.textContent='Vergleich fehlgeschlagen. Keine Daten geändert. Bitte Sicherung und Verbindung prüfen.';}
    finally{if(g===generation){active=false;scope.disabled=choice.disabled=compare.disabled=false;}}
   });
   const cancel=btn('Auswahl verwerfen',start,true);
   pane.replaceChildren(el('h3','2 · Bereich auswählen'),el('p','Kopie #'+found.id+' · '+stamp(found.made)+' · '+doc.rowCount+' Datensätze'),field('Bereich',scope),choiceBox,el('small','Zum Vergleich wird die entschlüsselte Sicherung an die eigene Ferilo-Datenbank übertragen. Nur der ausgewählte Bereich kann übernommen werden. Konten, Rollen und Systemkonfiguration bleiben unverändert.'),compare,preview,cancel);
   scope.onchange();
  }
  root.ontoggle=()=>{if(locked)return;if(root.open)start();else resetLocal();};
 }

 function backupPanel(host,id,token){
  if(!adminUser()||!guard(id,token))return;
  const panel=el('details',undefined,'fl-card'),head=el('summary','Datensicherung'),body=el('div');
  panel.append(head,body);host.append(panel);
  const stamp=t=>t?new Date(t).toLocaleString('de-AT',{timeZone:'Europe/Vienna',dateStyle:'short',timeStyle:'short'}):'Noch offen';
  const size=n=>((n||0)/1e6).toLocaleString('de-AT',{maximumFractionDigits:2})+' MB';
  let busy=false;
  async function refresh(request=false){
   if(busy||!guard(id,token)||!adminUser())return;
   closeRecovery();busy=true;body.replaceChildren(el('p','Sicherungsstatus wird geladen …'));
   try{
    const r=await rpc('ferilo_backup_status',{p_request:request},id);
    if(!guard(id,token)||!adminUser())return;
    if(!Array.isArray(r.history))throw Error();
    const newest=r.history[0],verified=r.history.find(x=>x.verified);
    const status=!r.checked||Date.now()-Date.parse(r.checked)>6000000?'Kontrolle überfällig':!newest?.uploaded?'Übertragung ausstehend':'In Google Drive gesichert';
    body.replaceChildren(el('h3',status),el('p','Letzte Kontrolle · '+stamp(r.checked)),el('p','Letzte Übertragung · '+stamp(r.uploaded)),el('p','Zuletzt entschlüsselte Kopie · '+stamp(verified?.made)),el('p','Zwischenspeicher in der Datenbank · '+size(r.bytes)));
    const next=new Date();next.setUTCMinutes(5,0,0);if(+next<=Date.now())next.setUTCHours(next.getUTCHours()+1);
    body.append(el('small','Nächste Prüfung auf Änderungen · '+stamp(next)+' · Wien'));
    if(r.pending)body.append(el('p','Sicherung angefordert. Die Verarbeitung startet innerhalb von fünf Minuten.'));
    else if(request)body.append(el('p','Es gibt bereits eine aktuelle Kopie.'));
    const make=btn('Jetzt sichern',()=>refresh(true));make.disabled=!!r.pending;
    body.append(make,btn('Aktualisieren',()=>refresh(),true));
    const list=el('details');list.append(el('summary','Sicherungsverlauf · letzte '+r.history.length));
    for(const entry of r.history)list.append(el('p','#'+entry.id+' · '+stamp(entry.made)+' · '+size(entry.size)+' · '+(entry.uploaded?'Drive ✓':'lokal in der Datenbank')));
    body.append(list);
    recoveryPanel(body,id,token,r.history,stamp);
    const restore=el('details'),copies=el('select'),area=el('select'),target=el('input'),note=el('p');
    restore.append(el('summary','Auswahl für das Mac-Hilfsprogramm'),el('p','Erstellt eine Auswahl für die getrennte Prüfung. Die App verändert keine Lerndaten. Den privaten Schlüssel nur lokal verwenden.'));
    copies.setAttribute('aria-label','Gesicherte Kopie');
    for(const entry of r.history.filter(x=>x.uploaded))copies.add(new Option('#'+entry.id+' · '+stamp(entry.made),entry.id));
    area.setAttribute('aria-label','Bereich');
    for(const [k,v] of Object.entries({profile:'Lernprofil',chapter:'Kapitel',sheet:'Arbeitsblatt oder Prüfung',word:'Wörterbucheintrag',all:'Alle App-Daten'}))area.add(new Option(v,k));
    for(const e of [copies,area,target])e.style.cssText='display:block;width:100%;margin:8px 0;padding:10px;font:inherit;border:1px solid var(--sep);border-radius:12px;background:var(--sur);color:inherit;box-sizing:border-box';
    const choose=()=>{target.value='';target.hidden=area.value==='all';target.style.display=target.hidden?'none':'block';target.placeholder={profile:'Michael oder Marcela',chapter:'Kapitelname oder ID',word:'Deutsches Wort oder ID',sheet:'Code'}[area.value]||'';target.setAttribute('aria-label',target.placeholder||'Alle Daten');};
    area.onchange=choose;choose();
    const plan=btn('Auswahl speichern',()=>{
     const entry=r.history.find(e=>e.id===Number(copies.value)&&e.uploaded);
     if(!entry||!guard(id,token))return;
     const value=target.value.trim();
     if(!target.hidden&&!value){note.textContent='Bitte die Auswahl ergänzen.';return;}
     const data={format:'ferilo-selection-1',id:entry.id,made:entry.made,scope:area.value,target:value};
     const a=el('a');a.download='Ferilo-Auswahl-'+entry.id+'.json';
     a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
     note.textContent='Auswahl erstellt. Die Sicherung bleibt verschlüsselt.';
    },true);plan.disabled=!copies.length;
    restore.append(copies,area,target,plan,note);body.append(restore);
   }catch{if(guard(id,token))body.replaceChildren(el('p','Sicherungsstatus nicht erreichbar. Bitte online erneut versuchen.'),btn('Erneut versuchen',()=>refresh()));}
   finally{busy=false;}
  }
  panel.ontoggle=()=>{if(panel.open)void refresh();else closeRecovery();};
 }
 async function archivePage(open,filters={},offset=0){
  const home=()=>{reset();window.showView('splash');};
  const body=subpage('Archiv',home),id=owner,token=session,again=()=>archivePage(open,filters,offset);
  backupPanel(body,id,token);
  const controls=el('section',undefined,'fl-card');
  function filter(key,labels){
   const select=el('select');select.setAttribute('aria-label',labels['']);select.style.cssText='width:100%;padding:10px;border-radius:12px;font:inherit;color:inherit;background:transparent';
   for(const [value,title] of Object.entries(labels))select.add(new Option(title,value));
   select.value=filters[key]||'';select.onchange=()=>archivePage(open,{...filters,[key]:select.value});controls.append(select);
  }
  if(adminUser())filter('owner',{'':'Alle Profile',self:'Michael',learner:'Marcela'});
  const states={'':'Alle Status · Vše','open':'Offen · Otevřené',completed:'Abgeschlossen · Dokončené',discarded:'Verworfen · Zahozené'};
  filter('state',states);filter('kind',{'':'Alle Arten · Vše',worksheet:'Arbeitsblatt · Pracovní list',exam:'Prüfung · Test'});
  const msg=el('p','Archiv wird geladen …');body.append(controls,msg);
  try{
   const rows=await archiveRpc('list',{...filters,offset},id);
   if(!guard(id,token))return;
   msg.textContent=rows.length?'Seite '+(offset/20+1):'Keine Einträge · Žádné záznamy';
   for(const r of rows.slice(0,20)){
    const card=el('section',undefined,'fl-card'),code=r.code;
    card.append(el('strong',r.owner+' · '+(r.exam?'Prüfung ':'Arbeitsblatt ')+code),el('small',shortDate(r.date)+' · '+states[r.state]+' · '+r.count+' Aufgaben'));
    const valid=r.marks?.length===r.count;
    if(valid)card.append(el('h3',gradeText(learning.score(r.marks.filter(m=>m===1).length,r.count))));
    if(r.state==='completed'&&!valid)card.append(el('small','Keine Einzelwertung gespeichert.'));
    if(r.reconstructed)card.append(el('small','Rekonstruiert · Aufgaben in historischer Reihenfolge, heutige Darstellung.'));
    if(!r.printable)card.append(el('small','Originalaufgaben fehlen.'));
    if(r.seconds>0)card.append(el('small',creditTime(r.seconds)+' angerechnet'));
    if(r.state==='open'&&!r.printed&&!r.resume)card.append(el('small',r.own?'Kein Zwischenstand verfügbar.':'Fortsetzung im zugeordneten Profil.'));
    if(r.state==='open'&&r.printed)card.append(btn('Öffnen · Otevřít',()=>{home();open(code);}));
    if(r.state==='open'&&r.printable&&r.printed&&!r.resume)card.append(btn('Offline vorbereiten',async event=>{
     const b=event.currentTarget;
     try{const item=await rpc('ferilo_print_reopen',{p_code:code,p_kind:null,p_chapter_id:null},id);
      if(guard(id,token)&&item.status==='ready'&&item.receipt_state==='open')b.textContent=prepareOffline(id,item)?'Auf diesem Gerät gesichert':'Gerätespeicher voll';
     }catch{err.textContent='Offline-Sicherung fehlgeschlagen.';}
    },true));
    if(r.resume)card.append(btn('Fortsetzen · Pokračovat',async()=>{const d=await restoreDraft(id,code);if(guard(id,token)&&d)resumeDraft(id,d);}));
    if(r.state==='open'&&!r.printed&&r.own)card.append(btn('Verwerfen · Zahodit',async()=>{if(confirm(code+' ohne Wertung verwerfen?'))try{await finishExam(code,[],true,id);forget(id,code);if(guard(id,token))again();}catch{msg.textContent='Verwerfen fehlgeschlagen.';}},true));
    if(r.printable&&r.printed)card.append(btn('Erneut drucken · Tisk',()=>openReprint(code,r.exam?'exam':'worksheet',again),true));
    const err=el('small');
    if(r.printable||valid){
     const details=el('details');details.append(el('summary','Aufgaben & Verlauf · Historie'+(r.changes?' ('+r.changes+')':'')));
     details.ontoggle=async()=>{
      if(!details.open||details.dataset.loaded)return;
      details.dataset.loaded='1';
      try{
       const d=await archiveRpc('detail',{code},id);if(!guard(id,token))return;
       if(!r.printed&&d.snapshot&&r.state!=='open')details.append(btn('Drucken · Tisk',()=>{const box=subpage('Erneut drucken',again);showFiles(box,reprintFiles({status:'ready',snapshot:d.snapshot,code,kind:'exam',own:r.own,receipt_state:r.state}),id,session);},true));
       for(const h of d.history||[])details.append(el('p',shortDate(h.date)+' · '+h.after.flatMap((m,i)=>m===h.before[i]?[]:['A'+(i+1)+(m===1?' ✗ → ✓':' ✓ → ✗')]).join(', ')));
       for(let i=0;i<r.count;i++){
        const q=d.snapshot?.tasks[i];
        details.append(el('p','A'+(i+1)+' '+(valid?(r.marks[i]===1?'✓ ':'✗ '):'')+(q?.prompt||'')));
        if(valid&&q)details.append(el('small',(d.answers?.[i]?'Eingabe: '+d.answers[i]+' · ':'')+'Lösung: '+q.answer));
       }
      }catch{delete details.dataset.loaded;err.textContent='Details nicht verfügbar.';}
     };card.append(details);
    }
    if(adminUser()&&valid&&r.printable)card.append(btn('Bewertung korrigieren',async()=>{
     const result=await markSheet(code,r.count,id,card,!r.own,r.owner,false,{kind:r.exam?'exam':'worksheet',marks:r.marks});
     if(!result||!guard(id,token))return;
     const marks=r.marks.map((_,i)=>result.positions.includes(i+1)?2:1);
     if(!marks.some((m,i)=>m!==r.marks[i])||!confirm(r.owner+' · '+code+' korrigieren? Die Lernzeit bleibt gleich.'))return;
     try{await archiveRpc('correct',{code,before:r.marks,marks},id);if(r.own)await window.marcelaData?.refreshProgress?.();if(guard(id,token))again();}catch{err.textContent='Korrektur nicht bestätigt. Bitte Archiv neu laden.';}
    },true));
    card.append(err);body.append(card);
   }
   if(offset)body.append(btn('‹ Vorherige Seite',()=>archivePage(open,filters,offset-20),true));
   if(rows.length>20)body.append(btn('Nächste Seite ›',()=>archivePage(open,filters,offset+20)));
  }catch{msg.textContent='Archiv nicht erreichbar.';body.append(btn('Erneut versuchen',again));}
 }

 function completionPanel(){
  const id=uid(),card=el('section',undefined,'foxly-worksheet-complete');
  const title=el('h3','Code eingeben'),cz=el('span','Zadat kód','foxly-complete-cz');cz.lang='cs';
  const form=el('form',undefined,'foxly-complete-form'),input=el('input');input.type='text';input.id='foxly-worksheet-code';input.placeholder='7K4M9';input.autocapitalize='characters';input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocorrect','off');input.setAttribute('aria-label',bi('Code und Fehlercodes','Kód pracovního listu a kódy chybných úloh'));
  const questionButton=el('button',undefined,'fn-help');
  questionButton.type='button';
  questionButton.setAttribute('aria-label','Hilfe zur Codeeingabe · Nápověda k zadání kódu');
  questionButton.setAttribute('aria-haspopup','dialog');
  questionButton.onclick=()=>window.feriloHelp.topic('10.3');
  const done=el('button','Fertig','foxly-complete-submit');done.type='submit';const doneCz=el('small','Hotovo','foxly-nav-cz');doneCz.lang='cs';done.append(doneCz);done.disabled=true;form.append(questionButton,input,done);
  const message=el('p',undefined,'foxly-complete-status');message.setAttribute('role','status');const follow=el('div',undefined,'foxly-complete-follow');
  let working=false;
  input.addEventListener('input',()=>{if(!working){done.disabled=!input.value.trim();message.textContent='';follow.replaceChildren();}});
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(working||!(id&&uid()===id)||!input.value.trim())return;
   working=true;input.disabled=true;done.disabled=true;message.textContent=bi('Code wird geprüft …','Pracovní list se kontroluje …');follow.replaceChildren();let creditedReceipt=false;
   try{
    let selection=null;
    const raw=input.value.trim().toUpperCase();
    if(raw==='ARCHIV'){
     message.textContent=input.value='';
     archivePage(code=>{input.value=code;form.requestSubmit();});return;
    }
    let directDraft=null;
    if((!navigator.onLine||window.marcelaAuth.user()?.offline)&&saved(id,raw)){message.textContent=input.value='';resumeDraft(id,saved(id,raw));return;}
    if(/^[0-9A-Z]{5}$/.test(raw)&&raw!=='OFFEN'){
     const d=directDraft=await restoreDraft(id,raw);if(uid()!==id)return;
     if(d&&!d.shared){message.textContent=input.value='';resumeDraft(id,d);return;}
    }
    if(input.value.trim().toLowerCase()==='offen'){
     message.textContent=bi('Offene Blätter werden geladen …','Načítání pracovních listů …');
     let items=[],pending=[],offline=!navigator.onLine||window.marcelaAuth.user()?.offline;
     if(!offline){
      try{[items,pending]=await Promise.all([rpc('ferilo_open_prints',{},id,null,true),archiveRpc('pending',{},id).catch(()=>[])]);}
      catch(error){if(!localList(id).length)throw error;offline=true;}
     }
     if(!Array.isArray(pending))pending=[];
     for(const d of localList(id))if(!pending.some(p=>p.code===d.code))pending.push({...d,date:new Date(d.stamp),count:d.snapshot.tasks.length,printed:d.shared,owner:d.own?(adminUser()?'Michael':'Marcela'):'Marcela'});
     for(const p of pending){
      let row=items.find(r=>r.code===p.code);
      if(!row){row={owner:p.owner,kind:p.exam?'exam':'worksheet',code:p.code,count:p.count,issued:p.date};items.push(row);}
      row.resume=true;row.digital=!p.printed||offline;row.offline=offline;
     }
     items.sort((a,b)=>a.owner.localeCompare(b.owner));
     if(uid()!==id||!card.isConnected)return;
     if(!Array.isArray(items))throw Error('Liste nicht verfügbar');
     message.textContent='';
     selection=await chooseOpenPrint(items,id,card);
     if(!selection||uid()!==id)return;
     const {item,discard}=selection;
     if(item.digital||item.resume&&selection.mobile){
      if(discard){await finishExam(item.code,[],true,id);forget(id,item.code);message.textContent='Verworfen.';return;}
      const d=item.offline?saved(id,item.code):await restoreDraft(id,item.code);
      if(d){input.value='';resumeDraft(id,d);}else message.textContent='Kein offener Zwischenstand.';
      return;
     }
     if(selection.reprint){
      input.value='';
      void openReprint(item.code,item.kind,()=>{
       if(uid()!==id||!card.isConnected)return;
       reset();window.showView('splash');
       input.value='offen';form.requestSubmit();
      });
      return;
     }
     if(item.kind==='legacy'){
      const decision=discard?{discard:true,positions:[]}:await markSheet(item.code,item.count,id,card,false,item.owner);
      if(!decision||uid()!==id)return;
      message.textContent=bi('Wird gespeichert …','Ukládání …');
      const result=await rpc('ferilo_grade_legacy',{p_code:item.code,p_positions:decision.positions,p_discard:decision.discard},id,null,true);
      if(uid()!==id)return;
      input.value='';
      if(result.status==='credited'){
       message.textContent=bi(creditTime(result.credited_seconds)+' angerechnet. '+decision.positions.length+' Fehler gespeichert. Kein automatisches Fehlertraining für dieses ältere Blatt.',creditTime(result.credited_seconds)+' započítáno. Uložené chyby: '+decision.positions.length+'.');
       await window.marcelaData?.refreshProgress?.();
      }else message.textContent=result.status==='discarded'?bi('Arbeitsblatt verworfen.','Pracovní list zrušen.'):bi('Bereits abgeschlossen.','Již uzavřeno.');
      return;
     }
     input.value=item.code;
    }
    if(input.value.includes('?')){
     const reprint=input.value.trim().toUpperCase().match(/^([0123456789ABCDEFGHJKMNPQRSTVWXYZ]{5})\s*\?$/);
     if(!reprint){message.textContent=bi('Zum Nachdrucken bitte Code und Fragezeichen eingeben, z. B. 7K4M9?','Pro opakovaný tisk zadej kód a otazník, např. 7K4M9?');return;}
     input.value='';message.textContent='';
     await openReprint(reprint[1],null,()=>{reset();window.showView('splash');});return;
    }
    if(/^(F2-|K\d+\s*:)/i.test(input.value.trim())){
     const codes=input.value.trim();await window.marcelaTeacher.reviewPaperCodes(codes);message.textContent='';return;
    }
    const parsed=completionParts(input.value);
    if(selection?.discard){parsed.review=false;parsed.discard=true;}
    if(parsed.review){
     const r=await rpc('ferilo_print_reopen',{p_code:parsed.code,p_kind:null,p_chapter_id:null},id,null,true);
     if(uid()!==id||!card.isConnected)return;
     if(!['ready','list_only'].includes(r?.status)||r.code!==parsed.code||!['worksheet','exam'].includes(r.kind)){
      message.textContent=bi('Keine Aufgabenliste gefunden. Prüfe den Code. Bei älteren Blättern kannst du Fehlercodes oder F00 anhängen.','Seznam úloh nenalezen. Zkontroluj kód. U starších listů připoj kódy chyb nebo F00.');return;
     }
     if(r.receipt_state==='completed'||r.receipt_state==='discarded'){
      message.textContent=r.receipt_state==='completed'?bi('Bereits abgeschlossen.','Již dokončeno.'):bi('Bereits verworfen.','Již zrušeno.');
      if(r.status==='ready')follow.append(btn(bi('Erneut drucken','Znovu vytisknout'),()=>{
       if(uid()===id)openReprint(parsed.code,r.kind,()=>{reset();window.showView('splash');});
      }));
      return;
     }
     const count=r.status==='list_only'?r.task_count:restorePrint(r.snapshot).length;
     if(!Number.isSafeInteger(count)||count<1)throw Error('Ungültige Aufgabenzahl');
     message.textContent='';
     const canSolve=r.status==='ready'||r.codes?.length===count;
     if(!selection?.mobile){
      const key='ferilo:marks:'+id+':'+parsed.code;
      let local;try{local=JSON.parse(localStorage.getItem(key));}catch{}
      const server=await archiveRpc('marks',{code:parsed.code},id).catch(()=>null);
      if(uid()!==id)return;
      r.initial=local?.stamp>(server?.stamp||0)?local:server;
     }
     const decision=selection?.mobile?{mobile:true}:await markSheet(parsed.code,count,id,card,r.own===false,selection?.item.owner,canSolve,r);
     if(!decision||uid()!==id)return;
     if(decision.mobile){
      if(!canSolve){message.textContent=bi('Für dieses alte Blatt fehlen die Aufgaben.','U tohoto staršího listu chybí zadání.');return;}
      const previous=directDraft||await restoreDraft(id,r.code);if(uid()!==id)return;
      if(previous){input.value='';resumeDraft(id,previous);return;}
      const tasks=mobileTasks(r);
      if(!tasks){message.textContent=bi('Einige Aufgaben sind nicht mehr verfügbar. Die Papierbewertung bleibt möglich.','Některé úlohy už nejsou dostupné. Papírové hodnocení je stále možné.');return;}
      reset();input.value='';
      runExam({tasks,code:r.code,exam:r.kind==='exam',minutes:r.minutes,shared:true,own:r.own},id,session);return;
     }
     Object.assign(parsed,decision);
     message.textContent=bi('Wird gespeichert …','Ukládání …');
    }
    if(parsed.discard){
     const result=await complete(parsed,id);
     if(!(id&&uid()===id))return;
     if(result.credited_seconds!==0||!['discarded','already_discarded','already_redeemed'].includes(result.status))throw Error('Arbeitsblatt konnte nicht verworfen werden.');
     forget(id,parsed.code);message.textContent=result.status==='already_redeemed'?bi('Dieses Arbeitsblatt ist bereits abgeschlossen. Dein Lernfortschritt bleibt erhalten.','Tento pracovní list už je dokončen. Tvůj pokrok zůstává zachován.'):bi('Arbeitsblatt verworfen. Keine Lernzeit oder Fehler angerechnet.','Pracovní list zrušen. Čas ani chyby nebyly započítány.');
     input.value='';return;
    }
    const legacy=[];
    if(parsed.version===1&&parsed.errors.length){
     const groups=new Map();
     for(const t of api.resolve(parsed.errors.join('+'),state().chapters)){
      if(!groups.has(t.chapterId))groups.set(t.chapterId,new Set());
      groups.get(t.chapterId).add(t.code);
     }
     for(const [key,codes] of groups){
      const ch=state().chapters.find(c=>c.id===key);
      legacy.push([ch,window.foxlyWorksheetWeak.prepare([...codes],ch,state())]);
     }
    }
    const receipt=parsed.version===2?await complete(parsed,id):await rpc('redeem_worksheet',{p_code:parsed.code,p_confirmed:true},id,null,true);
    if(uid()!==id)return;
    if(receipt.status==='already_discarded'){message.textContent=bi('Diese Prüfung wurde verworfen.','Tento test byl zrušen.');return;}
    if(!['credited','already_redeemed'].includes(receipt.status))throw Error('Arbeitsblatt konnte nicht angerechnet werden.');
    forget(id,parsed.code);creditedReceipt=true;const credited=receipt.status==='credited';let recorded=0;
    if(!credited){message.textContent=bi('Dieses Arbeitsblatt ist bereits abgeschlossen. Es werden keine Minuten oder Fehler erneut übernommen.','Tento pracovní list už je dokončen. Čas ani chyby se znovu nezapočítají.');input.value='';await window.marcelaData?.refreshProgress?.();if((id&&uid()===id))return;}
    message.textContent=bi((receipt.own===false?'Dem zugeordneten Lernprofil wurden ':'')+creditTime(receipt.credited_seconds)+' angerechnet.',(receipt.own===false?'Přiřazenému profilu započítáno ':'Započítáno ')+creditTime(receipt.credited_seconds)+'.');
    if(parsed.version===2){
     if(!receipt.chapter_id||!Array.isArray(receipt.task_codes)||receipt.task_codes.length!==parsed.positions.length||receipt.task_codes.some(x=>!/^F2-[A-F0-9]{16}$/.test(x)))throw Error('Die Zuordnung der Aufgabencodes wurde nicht bestätigt.');
     parsed.errors=receipt.task_codes;recorded=parsed.errors.length;
     // V2 atomically stores both the time and selected mistakes before consuming the sheet; only refresh local progress.
     if(receipt.own!==false)await window.marcelaData?.refreshProgress?.();if(!(id&&uid()===id))return;
     message.textContent+=recorded?' '+bi(recorded+' '+(recorded===1?'Aufgabe':'Aufgaben')+' zum Fehlertraining übernommen.','Do procvičování chyb přidáno: '+recorded+' úloh.'):' '+bi('Fehlerfrei! Sehr gut!','Bez chyby! Výborně!');
    }else if(parsed.errors.length){
     if(parsed.errors.length>receipt.task_count){message.textContent+=' '+bi('Zu viele falsche Aufgaben für dieses Blatt. Bitte prüfe die Codes.','Příliš mnoho chybných úloh pro tento list. Zkontroluj kódy.');return;}
     for(const [ch,tasks] of legacy){const r=window.foxlyWorksheetWeak.record(tasks,ch,state());recorded+=r.added+r.existing;}
     if(recorded)await window.save?.(state());if(uid()!==id)return;
     message.textContent+=' '+bi(recorded+' '+(recorded===1?'Aufgabe':'Aufgaben')+' zum Fehlertraining vorgemerkt.','K procvičování chyb připraveno: '+recorded+' úloh.');
    }
    input.value='';
    if(receipt.chapter_id==='mixed-exam'){
     const profile=receipt.own===false?'learner':'self';
     follow.append(btn('Auswertung und Fehlertraining · Výsledky',()=>report(profile,parsed.code,()=>{reset();window.showView('splash');})));
     try{
      const data=await rpc('ferilo_learning',{p_action:'report',p_data:{profile}},id,null,true);
      const record=data.records.find(r=>r.code===parsed.code);
      if(record?.items?.length&&uid()===id)message.textContent+=' '+gradeText(scored(record));
     }catch{}
     return;
    }
    if(receipt.own===false)return;
    const question=el('strong',parsed.errors.length?bi('Möchtest du diese Fehler jetzt mit Ferilo üben?','Chceš si teď tyto chyby procvičit s Ferilem?'):bi('Möchtest du jetzt mit Ferilo weiterlernen?','Chceš teď pokračovat v učení s Ferilem?'));
    const actions=el('div',undefined,'foxly-complete-actions');
    const yes=el('button',bi('Mit Ferilo üben','Procvičit s Ferilem'),'foxly-complete-yes');yes.type='button';yes.onclick=()=>{if(!(id&&uid()===id))return;if(parsed.errors.length>50)practice();else if(parsed.errors.length)window.marcelaTeacher.reviewPaperCodes(parsed.errors.join('+'));else window.marcelaTeacher.open();};
    const later=el('button',bi('Später','Později'),'foxly-complete-later');later.type='button';later.onclick=()=>follow.replaceChildren();actions.append(yes,later);follow.append(question,actions);
   }catch(error){if((id&&uid()===id)){const detail=errorCaption(error,'Arbeitsblatt konnte nicht abgeschlossen werden.','Pracovní list se nepodařilo dokončit.');message.textContent=creditedReceipt?bi('Lernzeit wurde verarbeitet. Bitte Fehlertraining nach der Synchronisierung prüfen.','Čas byl zpracován. Po synchronizaci zkontroluj procvičování chyb.')+' '+detail:detail;}}
   finally{working=false;if((id&&uid()===id)){input.disabled=false;done.disabled=!input.value.trim();}}
  });
  card.append(title,cz,form,message,follow);return card;
 }
 function choices(title,values,selected){const box=el('fieldset',undefined,'foxly-print-choices');box.append(el('legend',title));for(const [id,label] of values){const row=el('label'),input=el('input');input.type='checkbox';input.value=id;input.checked=selected.includes(id);row.append(input,el('span',label));box.append(row);}return box;}
 function getChecked(box){return [...box.querySelectorAll('input:checked')].map(e=>e.value);}
 function openPrint(){
  clear();const ch=chapter(),id=owner;if(!ch||uid()!==id)return;const token=session;
  const body=view('foxly-worksheet','Arbeitsblatt',()=>openMenu(chapterId,from));
  const t=api.rank(api.printCatalog(ch,{includeClock:true}),state(),ch),weakCount=new Set(t.filter(x=>x.priority>0).map(api.questionIdentity)).size;
  body.append(btn(bi('Letztes Arbeitsblatt erneut drucken','Znovu vytisknout poslední pracovní list'),()=>openReprint(null,'worksheet',openPrint),true));
  body.append(el('h2',chapterCaption(ch),'foxly-print-chapter'),el('p',bi('Offene Schwachstellen werden zuerst berücksichtigt. Bei zu vielen Fehlern werden die häufigsten bevorzugt. Ergänze ganze Lektionen oder Schwerpunkte. Fehlende Aufgaben werden automatisch aus dem aktuellen und bei Bedarf früheren Kapiteln ergänzt.','Nejdříve se zařadí slabá místa. Pokud je chyb příliš mnoho, mají přednost ty nejčastější. Přidej celé lekce nebo další oblasti. Chybějící úlohy se automaticky doplní z aktuální a případně předchozích kapitol.')));
  const weakLabel=el('label',undefined,'foxly-print-check foxly-print-weak-option'),weak=el('input');weak.type='checkbox';weak.checked=true;weakLabel.append(weak,el('span',bi('Meine Schwachstellen ('+weakCount+' passende Aufgaben)','Moje slabá místa (vhodných úloh: '+weakCount+')')));body.append(weakLabel);
  const lessons=choices('Ganze Lektionen · Celé lekce',api.printLessonNames(t).map(x=>[x,lessonCaption(x)]),[]);
  const kinds=choices('Zusätzliche Schwerpunkte · Další oblasti',Object.entries(api.printLabels).filter(([k])=>t.some(x=>x.kind===k)).map(([k,label])=>[k,focusCaption(k,label)]),[]);body.append(lessons,kinds);
  const number=el('output','20'),range=el('input');range.type='range';range.min='10';range.max='50';range.step='1';range.value='20';const slider=el('label','Anzahl Aufgaben / Počet úloh: ','foxly-print-slider');slider.append(number,range);body.append(slider,el('p',bi('30 Sekunden je Aufgabe auf dem Arbeitsblatt, am Handy und auf Papier. In einer Grammatiktabelle zählt jedes freie Feld als eine Aufgabe. Das PDF-Erstellen selbst zählt nicht.','Za každou skutečně vyřešenou úlohu se započítá 30 sekund. V gramatické tabulce je každé prázdné pole jedna úloha. Samotné vytvoření PDF se nepočítá.')));
  const result=el('div',undefined,'foxly-print-result'),status=el('p');status.setAttribute('role','status');let busy=false;
  const clearDraft=()=>{draft=null;for(const url of urls)URL.revokeObjectURL(url);urls=[];result.replaceChildren();mobile.hidden=false;create.textContent=bi('PDF erstellen','Vytvořit PDF');};
  const changed=()=>{
   if(busy)return;
   clearDraft();
   const selected=getChecked(kinds),grammar=selected.includes('grammar');
   const onlyGrid=grammar&&selected.length===1&&!getChecked(lessons).length&&
     (!weak.checked||!t.some(x=>!x.conjugation&&x.priority>0));
   const wanted=Number(range.value);
   range.min=onlyGrid?'18':grammar?String(18+Math.max(1,selected.length-1)):'10';
   range.max=onlyGrid?'36':'50';
   range.step=onlyGrid?'18':'1';
   range.value=String(onlyGrid?Math.max(18,Math.min(36,Math.round(wanted/18)*18)):wanted);
   number.textContent=range.value;
   status.textContent=grammar?bi('Eine Tabelle enthält 18 Aufgaben und je eine Vorgabe pro Verb.','Tabulka obsahuje 18 úloh a jeden vzorový tvar u každého slovesa.'):'';
  };body.append(status);
  [lessons,kinds,weak,range].forEach(x=>x.addEventListener('change',changed));range.addEventListener('input',()=>{number.textContent=range.value;if(!busy)clearDraft();});
  const mobile=btn(bi('Am Handy starten','Spustit v mobilu'),()=>build(true));
  const create=btn(bi('PDF erstellen','Vytvořit PDF'),()=>build(false),true);
  async function build(phone){
   if(busy||!guard(id,token))return;busy=true;mobile.disabled=create.disabled=true;[...body.querySelectorAll('input')].forEach(x=>x.disabled=true);status.textContent=bi('Arbeitsblatt wird erstellt …','Pracovní list se vytváří …');
   try{
    if(draft?.completed&&!phone)clearDraft();
    if(!draft){
     const chapters=state().chapters||[],at=chapters.findIndex(c=>c.id===ch.id);
     const previous=chapters.slice(0,Math.max(at,0)).reverse().filter(c=>ch.specialGroup?c.specialGroup?.id===ch.specialGroup.id||!c.specialGroup:!c.specialGroup&&!window.foxlyIsPregnancyChapter?.(c)).map(c=>api.rank(api.printCatalog(c),state(),c));
     const selected=api.printSelection(t,{count:Number(range.value),lessons:getChecked(lessons),kinds:getChecked(kinds),weak:weak.checked,previous});draft={tasks:selected,requestId:crypto.randomUUID()};
    }
    if(!draft.code){const args={p_task_codes:draft.tasks.map(x=>x.code),p_request_id:draft.requestId,p_chapter_id:ch.id,p_task_chapter_ids:draft.tasks.map(x=>x.chapterId),p_snapshot:printSnapshot(ch.name,draft.tasks)};const issued=await rpc('issue_worksheet_v4',args,id);if(!guard(id,token))return;if(issued.task_count!==draft.tasks.length||!/^([0123456789ABCDEFGHJKMNPQRSTVWXYZ]{5})$/.test(issued.code||'')||issued.chapter_id!==ch.id||issued.worksheet_id!==draft.requestId)throw Error('Die Arbeitsblattkennung konnte nicht bestätigt werden.');draft.code=issued.code;}
    if(!guard(id,token))return;
    if(phone){runExam({...draft,shared:true,exam:false,own:true},id,token);return;}
    if(!draft.questions){const args={chapter:ch.name,tasks:draft.tasks,code:draft.code};draft.questions=pdf.render(args).bytes;draft.solutions=pdf.render({...args,solutions:true}).bytes;if(draft.questions.length+draft.solutions.length>2700000||Math.max(draft.questions.length,draft.solutions.length)>1900000){draft.questions=pdf.render({...args,quality:.55}).bytes;draft.solutions=pdf.render({...args,solutions:true,quality:.55}).bytes;}}
    if(!guard(id,token))return;
    showFiles(result,draft,id,token);status.textContent=bi('Fertig: '+draft.tasks.length+' Aufgaben. Beide PDFs haben denselben fünfstelligen Arbeitsblattcode. Auf der Startseite den Code eingeben und alle Aufgaben bewerten.','Hotovo: '+draft.tasks.length+' úloh. Obě PDF mají stejný pětimístný kód pracovního listu. Po vypracování zadej kód a ohodnoť všechny úlohy.');
    const repetitions=draft.tasks.filter(t=>t.chapterId!==ch.id).length;if(repetitions)status.textContent+=' '+bi(repetitions+' Wiederholungsaufgaben aus früheren Kapiteln.','Úlohy k opakování z předchozích kapitol: '+repetitions+'.');
    draft.completed=true;mobile.hidden=true;create.textContent=bi('Neues Arbeitsblatt erstellen','Vytvořit nový pracovní list');
   }catch(e){if(guard(id,token))status.textContent=errorCaption(e,'PDF-Erstellung fehlgeschlagen.','PDF se nepodařilo vytvořit.');}
   finally{busy=false;if(guard(id,token)){mobile.disabled=create.disabled=false;[...body.querySelectorAll('input')].forEach(x=>x.disabled=false);}}
  }
  body.append(mobile,create,result);
 }
 function b64(bytes){let text='';for(let i=0;i<bytes.length;i+=0x4000)text+=String.fromCharCode(...bytes.slice(i,i+0x4000));return btoa(text);}
 function pdfLinks(body,sheet,storage){
  const downloads=[];
  const files=[['Ferilo-Aufgaben.pdf',sheet.questions],['Ferilo-Loesungen.pdf',sheet.solutions]];
  if(sheet.reprint)body.append(el('p',bi('PDF öffnen und „Drucken“ wählen. Am iPhone findest du „Drucken“ unter „Teilen“.','Otevři PDF a vyber Tisk. Na iPhonu najdeš Tisk v nabídce Sdílet.')));
  for(const [index,[name,bytes]] of files.entries()){
   const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));storage.push(url);
   const label=index?'Lösungsblatt':sheet.exam?'Prüfungsblatt':'Aufgabenblatt';
   const cz=index?'Řešení':sheet.exam?'Test':'Zadání';
   if(sheet.reprint){
    const link=el('a',bi(label+' zum Drucken öffnen',cz+' k tisku'),'teacher-button');
    link.href=url;link.target='_blank';link.rel='noopener';body.append(link);
   }
   const a=el('a',bi(sheet.reprint?label+' herunterladen':name+' herunterladen',index?'Stáhnout řešení (PDF)':'Stáhnout úlohy (PDF)'),'teacher-button secondary');
   a.href=url;a.download=sheet.reprint?'Ferilo-'+sheet.code+'-'+(index?'Loesungen':sheet.exam?'Pruefung':'Aufgaben')+'.pdf':name;downloads.push(a);
  }
  body.append(...downloads);
  return files;
 }
 function showFiles(body,sheet,id,token){
  body.replaceChildren();body.append(el('h3',sheet.exam?bi('Prüfung '+sheet.code,'Test '+sheet.code):bi('Arbeitsblatt '+sheet.code,'Pracovní list '+sheet.code)));
  const solveButton=btn(bi('Dieses Blatt am Handy lösen','Vyřešit tento list v mobilu'),()=>{
   if(guard(id,token))void restoreDraft(id,sheet.code).then(d=>{if(guard(id,token)){if(d)resumeDraft(id,d);else runExam({...sheet,shared:true},id,token);}});
  });
  if(!sheet.settled&&!sheet.reprint)body.append(solveButton);
  if(!sheet.settled)body.append(btn('Offline vorbereiten · Uložit offline',event=>{
   event.currentTarget.textContent=prepareOffline(id,{...sheet,kind:sheet.exam?'exam':'worksheet',snapshot:printSnapshot(sheet.chapter||'Arbeitsblatt',sheet.tasks)})?'Auf diesem Gerät gesichert · '+sheet.code:'Gerätespeicher voll';
  },true));
  const files=pdfLinks(body,sheet,urls);
  if(sheet.reprint&&!sheet.settled)body.append(solveButton);
  const message=el('p');message.setAttribute('role','status');let confirming=false;const send=btn(bi('Per E-Mail senden','Odeslat e-mailem'),async()=>{
   if(!guard(id,token)||confirming)return;send.disabled=true;message.textContent=bi('Empfänger prüfen …','Ověřuje se příjemce …');try{const preview=await mail({operation:'preview'},id);if(!guard(id,token))return;if(preview.status!=='ready'||!preview.recipient){message.textContent=bi('E-Mail-Versand nicht verfügbar. Beide PDFs bleiben zum Download bereit.','Odesílání e-mailem není dostupné. Obě PDF si můžeš stáhnout.');return;}
    confirming=true;message.textContent=bi('Beide ausgewählten PDFs an '+preview.recipient+' senden?','Odeslat obě vybraná PDF na '+preview.recipient+'?');const yes=btn(bi('E-Mail jetzt senden','Odeslat e-mail nyní'),async()=>{
     if(!guard(id,token))return;yes.disabled=true;no.disabled=true;message.textContent=bi('E-Mail wird versendet …','E-mail se odesílá …');
     try{const answer=await mail({operation:'send',confirmed:true,recipient:preview.recipient,worksheetId:sheet.requestId,questions:b64(sheet.questions),solutions:b64(sheet.solutions)},id);if(!guard(id,token))return;message.textContent=answer.status==='sent'?bi('E-Mail wurde versendet.','E-mail byl odeslán.'):['already_requested','delivery_unknown'].includes(answer.status)?bi('Versand wurde bereits angefordert; die Zustellung ist noch nicht sicher bestätigt. Nicht erneut senden.','Odeslání již bylo vyžádáno, doručení zatím není potvrzeno. Neodesílej znovu.'):bi('E-Mail nicht versendet. Die PDFs bleiben verfügbar.','E-mail nebyl odeslán. PDF jsou stále dostupná.');}
     catch(e){if(guard(id,token))message.textContent=errorCaption(e,'E-Mail konnte nicht versendet werden.','E-mail se nepodařilo odeslat.');}
     finally{confirm.remove();confirming=false;send.disabled=false;}
    }),no=btn(bi('Abbrechen','Zrušit'),()=>{confirm.remove();confirming=false;send.disabled=false;message.textContent=bi('Nicht gesendet.','Neodesláno.');},true),confirm=el('div');confirm.append(yes,no);body.append(confirm);
   }catch(e){if(guard(id,token))message.textContent=errorCaption(e,'E-Mail konnte nicht versendet werden.','E-mail se nepodařilo odeslat.');}finally{send.disabled=confirming;}
  },true);if(!sheet.exam&&!sheet.reprint)body.append(send);body.append(message);
  if(typeof navigator.share==='function'&&typeof File==='function')body.append(btn(bi('PDFs über Teilen öffnen','Otevřít sdílení PDF'),async()=>{if(!guard(id,token))return;const attachments=files.map(([name,bytes])=>new File([bytes],name,{type:'application/pdf'}));try{if(navigator.canShare?.({files:attachments}))await navigator.share({files:attachments});else message.textContent=bi('Bitte nutze die Download-Links.','Použij prosím odkazy ke stažení.');}catch{}},true));
 }
 // Archive only the immutable printable content, avoiding a copy of every
 // learning record or large raster PDF. Tables are stored once per grid.
 function printSnapshot(chapter,tasks){
  const grids=Object.create(null);
  const items=tasks.map(t=>{
   const item={code:t.code,chapterId:t.chapterId,kind:t.kind,topic:t.topic,prompt:t.prompt,answer:t.answer};
   if(t.choices?.length)item.choices=t.choices.slice();
   if(t.tokens?.length){item.tokens=t.tokens.slice();item.orderLabel=t.orderLabel;item.sentenceOrder=!!t.sentenceOrder;}
   if(t.printGrid){grids[t.printGrid.id]=t.printGrid;item.gridId=t.printGrid.id;item.gridRow=t.gridRow;item.gridCol=t.gridCol;}
   return item;
  });
  return {version:1,chapter,tasks:items,grids};
 }
 function restorePrint(snapshot){
  if(snapshot?.version!==1||!Array.isArray(snapshot.tasks)||!snapshot.tasks.length||!snapshot.grids||typeof snapshot.chapter!=='string'||snapshot.tasks.some(t=>t.gridId&&!Object.hasOwn(snapshot.grids,t.gridId)))throw Error('Ungültige Druckdaten');
  let sources;
  const lookup=code=>(sources??=new Map((state().chapters||[]).flatMap(ch=>api.catalog(ch)).map(t=>[t.code,t]))).get(code);
  return snapshot.tasks.map(t=>t.gridId?{...t,printGrid:snapshot.grids[t.gridId]}:api.restoreContext(api.restoreChoices({...t},lookup),lookup));
 }
 function mobileTasks(r){
  const tasks=r.status==='ready'?restorePrint(r.snapshot):r.codes.map(code=>({code}));
  if(tasks.some(t=>!t.prompt||!t.answer||(!t.tokens&&['order','sentorder'].includes(t.kind)))){
   const current=new Map(catalogAll().map(t=>[t.code,t]));
   for(let i=0;i<tasks.length;i++){
    const t=tasks[i],source=current.get(t.code);
    if(!t.prompt||!t.answer){if(!source)return null;tasks[i]=api.variant(source);}
    else if(!t.tokens&&source?.tokens&&t.answer===source.answer)tasks[i]={...source,...t};
   }
  }
  return tasks;
 }
 function reprintFiles(r){
   const tasks=mobileTasks(r),args={minutes:r.minutes,chapter:r.snapshot.chapter,tasks,code:r.code,exam:r.kind==='exam'};
   const sheet={...args,own:r.own,settled:r.receipt_state!=='open',requestId:r.worksheet_id,reprint:true,questions:pdf.render(args).bytes,solutions:pdf.render({...args,solutions:true}).bytes};
   if(!sheet.exam&&(sheet.questions.length+sheet.solutions.length>2700000||Math.max(sheet.questions.length,sheet.solutions.length)>1900000)){sheet.questions=pdf.render({...args,quality:.55}).bytes;sheet.solutions=pdf.render({...args,solutions:true,quality:.55}).bytes;}
   return sheet;
 }
 async function openReprint(code,kind,back){
  if(!uid())return;
  reset();const id=owner,token=session;
  const body=view('foxly-worksheet','Erneut drucken',back);
  body.append(el('p',bi('Der Nachdruck behält den Originalcode und zählt nicht doppelt.','Opakovaný tisk má původní kód a nezapočítá se dvakrát.')));
  const status=el('p',bi('Druckarchiv wird geladen …','Načítá se archiv tisku …')),files=el('div',undefined,'foxly-print-result');body.append(status,files);
  try{
   const r=await rpc('ferilo_print_reopen',{p_code:code,p_kind:kind,p_chapter_id:null},id);
   if(!guard(id,token))return;
   if(r.status!=='ready'){status.textContent=bi('Kein gespeicherter Ausdruck gefunden. Ältere Ausdrucke vor dieser Funktion wurden nicht vollständig archiviert.','Nebyl nalezen uložený tisk. Starší výtisky před touto funkcí nebyly plně archivovány.');return;}
   if((code&&r.code!==code)||!/^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{5}$/.test(r.code)||!['exam','worksheet'].includes(r.kind))throw Error('Ungültige Druckdaten');
   if(r.own===false)body.insertBefore(el('strong',bi('Admin · Das Blatt bleibt dem Lernprofil zugeordnet.','Správce · List zůstává přiřazen žákovi.')),status);
   const sheet=reprintFiles(r),tasks=sheet.tasks;
   if(!guard(id,token))return;showFiles(files,sheet,id,token);status.textContent=bi(tasks.length+' Aufgaben · Originalcode '+r.code,tasks.length+' úloh · původní kód '+r.code);if(r.receipt_state==='completed')status.textContent+=' · '+bi('Bereits abgeschlossen','Již dokončeno');if(r.receipt_state==='discarded')status.textContent+=' · '+bi('Verworfen – Code nicht mehr anrechenbar','Zrušeno – kód již nelze započítat');
  }catch(e){if(guard(id,token)){status.textContent=bi('Druckarchiv konnte nicht geöffnet werden. Bitte erneut versuchen.','Archiv tisku se nepodařilo otevřít. Zkus to znovu.');body.append(btn(bi('Erneut versuchen','Zkusit znovu'),()=>openReprint(code,kind,back),true));}}
 }
 const examTitle='Prüfungs-Simulation';
 const finishExam=(code,positions,discard,id)=>rpc('finish_ferilo_exam',{p_code:code,p_positions:positions,p_discard:discard},id);
 function openExam(){
  if(!uid())return;
  const chapters=window.foxlyOrderedChapters?.(state().chapters||[])||state().chapters||[];
  if(!chapters.length){window.showToast?.('Kapitel werden noch geladen.','err');return;}
  window.stopTimer?.();reset();menuObserver?.disconnect();
  const id=owner,token=session;
  const body=view('foxly-worksheet',examTitle,()=>{reset();window.goLearn();});
  body.parentElement.scrollTop=0;window.scrollTo(0,0);

  body.append(btn('Prüfungsverlauf · Historie testů',()=>report(),true),el('h2','Was möchtest du prüfen?'),el('p',bi('Wähle die Bereiche für jedes Kapitel einzeln. Nur markierte Aufgabenbereiche kommen in die Prüfung. Ferilo bevorzugt noch nicht gestellte Fragen.','Vyber části pro každou kapitolu zvlášť. V testu budou jen označené oblasti. Ferilo nejdříve vybírá dosud nepoužité otázky.')));
  const blocks=[],summary=el('strong','','ferilo-mix-summary');
  const all=btn('Alle auswählen · Vybrat vše',()=>{const on=blocks.some(b=>b.inputs.some(x=>!x.checked));for(const b of blocks){b.inputs.forEach(x=>x.checked=on);b.filters.forEach(x=>x.checked=false);}changed();},true);
  body.append(btn(bi('Letzte Prüfung erneut drucken','Znovu vytisknout poslední test'),()=>openReprint(null,'exam',openExam),true),all);
  for(const ch of chapters){
   const tasks=api.printCatalog(ch,{includeClock:true});
   const types=Object.entries(api.printLabels).filter(([key])=>tasks.some(t=>t.kind===key));
   const box=choices(chapterCaption(ch),types.map(([k,label])=>[k,focusCaption(k,label)]),[]);
   const inputs=[...box.querySelectorAll('input')],toggle=btn('Ganzes Kapitel',()=>{const on=inputs.some(x=>!x.checked);inputs.forEach(x=>x.checked=on);filters.forEach(x=>x.checked=false);changed();},true);
   box.classList.add('ferilo-mix-chapter');box.append(toggle);
   const names=api.printLessonNames(tasks);
   let filters=[];
   if(names.length>1){
    const detail=el('details'),caption=el('summary','Lektionen eingrenzen · Vybrat lekce');
    const filter=choices('Ohne Häkchen gelten alle Lektionen',names.map(n=>[n,lessonCaption(n)]),[]);
    filters=[...filter.querySelectorAll('input')];detail.append(caption,filter);box.append(detail);
   }
   box.addEventListener('change',changed);body.append(box);
   blocks.push({ch,tasks,inputs,toggle,filters});
  }
  const slider=el('div',undefined,'foxly-print-slider'),count=el('output'),range=el('input'),quantity=el('input');
  range.type='range';range.step='1';range.setAttribute('aria-label','Aufgaben / Počet úloh');
  quantity.type='number';quantity.inputMode='numeric';quantity.step='1';
  quantity.style.cssText='width:7em;max-width:100%;padding:8px;font-size:16px;border:1px solid currentColor;border-radius:10px;background:var(--sur);color:var(--ink)';
  const label=el('label','Aufgaben / Počet úloh ');label.append(quantity);
  const maximum=btn('Maximum',()=>setCount(Number(range.max)),true);
  slider.append(label,count,range,maximum);
  const status=el('p'),availability=el('p'),files=el('div',undefined,'foxly-print-result');status.setAttribute('role','status');
  const print=btn('Drucken · Tisk',()=>create(true),true),mobile=btn('Am Handy · V mobilu',()=>create(false));
  const actions=el('div',undefined,'ferilo-mix-actions');actions.append(print,mobile);
  body.append(summary,slider,el('p',bi('Grammatik: 3 Verben, je 1 Vorgabe und 6 freie Felder (18 Aufgaben). Papier: 30 Sekunden pro Aufgabe. Digital: 1 Minute. Am Handy wird beim Abschluss automatisch angerechnet. Beim Ausdruck zählt erst die Codeeingabe.','Gramatika: 3 slovesa, u každého 1 vzor a 6 volných polí (18 úloh). Papír: 30 sekund za úlohu. Digitálně: 1 minuta. V mobilu se čas započítá po dokončení, na papíře až po zadání kódu.')));
  if(window.marcelaAuth.user()?.role==='admin')body.append(el('p','Ausdruck für Marcela · Handyprüfung für dein eigenes Konto.'));
  const policyLabel=el('p');body.append(policyLabel,availability,status,actions,files);
  learnRpc('policy',{},id).then(p=>{if(guard(id,token))policyLabel.textContent=(p.minutes?p.minutes+' Minuten Zeitlimit':'Ohne Zeitlimit');}).catch(()=>{policyLabel.textContent='Einstellungen nicht geladen.';});
  let busy=false,groups=[],wanted=20,packet=null,currentRound=null;
  const admin=window.marcelaAuth.user()?.role==='admin',histories={},historySequence={true:0,false:0};
  async function getHistory(printed){
   const seq=++historySequence[admin?printed:true];
   const h=await rpc('ferilo_exam_history',{p_print:printed},id);
   if(!h||typeof h.version!=='string'||!h.questions||typeof h.questions!=='object')throw Error('Fragenverlauf konnte nicht geladen werden. Bitte erneut versuchen.');
   if(seq===historySequence[admin?printed:true]){histories[printed]=h;if(!admin)histories[!printed]=h;}
   return h;
  }
  function updateAvailability(adjust=true){
   const initial=api.examRound(groups,{}),total=initial.total;
   const a=histories[true]?api.examRound(groups,histories[true].questions):null;
   const b=histories[false]?api.examRound(groups,histories[false].questions):null;
   const ar=a||initial,br=b||initial;currentRound=ar.available>=br.available?ar:br;
   const max=currentRound.available;
   const desc=r=>r? r.available+' / '+r.total+' · Runde '+r.round+(r.awaiting?' · '+r.awaiting+' offen / čeká':''):'…';
   availability.textContent=total?(admin?'Druck / Tisk: '+desc(a)+' · Handy / Mobil: '+desc(b):'Neue Fragen / Nové otázky: '+desc(a)):'';
   if(adjust){
    range.max=quantity.max=String(max);range.min=quantity.min=String(api.examCount(currentRound,1));
    quantity.value=range.value=String(api.examCount(currentRound,wanted));
    count.textContent=' / '+max;maximum.textContent='Maximum · '+max;
    range.disabled=quantity.disabled=maximum.disabled=+range.min>=max;
   }
  }
  async function loadAvailability(){
   try{await Promise.all(admin?[getHistory(true),getHistory(false)]:[getHistory(true)]);if(guard(id,token)&&!busy)updateAvailability();}
   catch(e){if(guard(id,token)&&!busy)availability.textContent=bi('Fragenverlauf wird beim Erstellen erneut geladen.','Historie otázek se načte při vytvoření testu.');}
  }
  function invalidate(){
   packet=null;print.textContent='Drucken · Tisk';files.replaceChildren();for(const url of urls)URL.revokeObjectURL(url);urls=[];
  }
  function setCount(n){
   if(busy)return;
   wanted=currentRound?api.examCount(currentRound,Number.isFinite(n)?n:20):Math.max(+range.min,Math.min(Math.trunc(n),+range.max));
   quantity.value=range.value=String(wanted);invalidate();
  }
  range.oninput=()=>setCount(+range.value);
  quantity.oninput=()=>{};
  quantity.onchange=()=>setCount(quantity.value===''?wanted:+quantity.value);
  function changed(){
   if(busy)return;
   invalidate();
   groups=[];let invalid='',chapterCount=0;
   for(const {ch,tasks,inputs,toggle,filters} of blocks){
    const kinds=inputs.filter(x=>x.checked).map(x=>x.value),lessons=filters.filter(x=>x.checked).map(x=>x.value);
    toggle.textContent=kinds.length===inputs.length?'Auswahl aufheben · Zrušit výběr':'Ganzes Kapitel · Celá kapitola';
    if(kinds.length)chapterCount++;
    for(const k of kinds){
     const pool=tasks.filter(t=>t.kind===k&&(k==='clock'||!lessons.length||lessons.includes(t.lesson)));
     if(!pool.length)invalid=ch.name+' · '+api.printLabels[k]+' – keine Aufgaben in der gewählten Lektion.';
     groups.push(pool);
    }
   }
   const max=new Set(groups.flat().map(api.questionIdentity)).size;
   all.textContent=blocks.every(b=>b.inputs.every(x=>x.checked))?'Alles abwählen · Zrušit vše':'Alle auswählen · Vybrat vše';
   updateAvailability();
   summary.textContent=chapterCount+' Kapitel · '+groups.length+' Bereiche';
   status.textContent=invalid||(!max?'Wähle mindestens einen Bereich.':'');
   print.disabled=mobile.disabled=!!status.textContent;
  }
  changed();void loadAvailability();
  async function create(printed){
   if(busy||!guard(id,token)||!groups.length)return;
   busy=true;const locks=[...body.querySelectorAll('button:not(:disabled),input:not(:disabled)')];locks.forEach(x=>x.disabled=true);
   status.textContent=bi('Prüfung wird erstellt …','Připravuji test …');
   try{
    let r;
    for(let attempt=0;attempt<4;attempt++){
     if(!packet||packet.printed!==printed||packet.ready){
      let requested=Number(quantity.value||range.value);const history=await getHistory(printed),round=api.examRound(groups,history.questions);
      if(!round.available){updateAvailability(false);throw Error(bi('Alle Fragen dieser Runde sind bereits gestellt. Gib zuerst die offenen Prüfungscodes ein oder verwirf sie.','Všechny otázky tohoto kola již byly zadány. Nejdříve zadej kódy otevřených testů nebo je zruš.'));}
      const valid=api.examCount(round,requested);
      if(valid!==requested){
       wanted=valid;updateAvailability();quantity.value=range.value=String(valid);throw Error(bi('Auf '+valid+' Aufgaben angepasst. Grammatik-Tabellen enthalten immer 18 auszufüllende Felder. Bitte erneut auswählen.','Počet upraven na '+valid+' úloh. Tabulka gramatiky má vždy 18 polí k doplnění. Zkus to znovu.'));
      }
      const tasks=api.mixedSelection(groups,requested,Math.random,history.questions);
      if(tasks.length!==requested)throw Error('Die gewünschte Anzahl unterschiedlicher Aufgaben ist nicht verfügbar.');
      packet={tasks,requestId:crypto.randomUUID(),printed,exam:true,historyVersion:history.version};
     }
     const {tasks,requestId}=packet;
     r=await issueExam(tasks,requestId,printed,packet.historyVersion,id);
     if(r.status!=='history_changed')break;
     packet=null;
    }
    if(!packet||r?.status==='history_changed')throw Error('Fragenverlauf hat sich geändert. Bitte erneut versuchen.');
    const {tasks,requestId}=packet;
    if(!guard(id,token))return;
    if(r.worksheet_id!==requestId||r.task_count!==tasks.length||!/^[0-9A-HJKMNP-TV-Z]{5}$/.test(r.code))throw Error('Prüfungscode konnte nicht bestätigt werden.');
    packet.code=r.code;packet.minutes=r.minutes;
    if(!printed){packet.ready=true;runExam(packet,id,token);return;}
    const args={tasks,minutes:r.minutes,chapter:'Prüfungs-Simulation · Zkušební test',code:r.code,exam:true};
    packet.questions=pdf.render(args).bytes;packet.solutions=pdf.render({...args,solutions:true}).bytes;
    packet.own=!admin;showFiles(files,packet,id,token);packet.ready=true;
    status.textContent=tasks.length+' Aufgaben · '+creditTime(tasks.length*30)+' Gutschrift · Aufgaben und Lösungen getrennt drucken.';
    print.textContent='Neue Prüfung drucken';files.scrollIntoView({block:'nearest'});void loadAvailability();
   }catch(e){if(guard(id,token))status.textContent=e.message||'Bitte erneut versuchen.';}
   finally{busy=false;locks.forEach(x=>x.disabled=false);if(guard(id,token))updateAvailability(!packet||packet.ready);}
  }
 }
 function confirmLearner(){return confirm(bi('Die Antworten werden für Marcela gewertet. Jetzt starten?','Odpovědi se započítají Marcele. Spustit?'));}
 function runExam(packet,id,token){
  const {tasks,code,resume}=packet,wrong=resume?.wrong.slice()||[],corrections=[];
  const answers=resume?.answers.slice()||[],review=resume?.review.slice()||[],selections=resume?.selections||{};
  const snapshot=resume?.snapshot||printSnapshot(packet.chapter||'Prüfungs-Simulation',tasks);
  let stamp=resume?.stamp||0,debounce;
  const syncStatus=el('small');syncStatus.setAttribute('role','status');
  function checkpoint(immediate=false,pending=false){
   if(!guard(id,token)||closed)return;
   if(saved(id,code)?.stamp>stamp){syncStatus.textContent='Neuerer Stand vorhanden. Bitte erneut öffnen.';return;}
   stamp=Math.max(Date.now(),stamp+1);
   const d={stamp,answers:answers.slice(),review:review.slice(),selections:structuredClone(selections),code,at,wrong:wrong.slice(),snapshot,shared,own:!other,exam,minutes:packet.minutes,deadline,pending};
   const local=cacheDraft(id,d);
   syncStatus.textContent=local?'Auf diesem Gerät gesichert · '+code:'Gerätespeicher voll · '+code;
   clearTimeout(debounce);
   const push=()=>upload(id,code).then(ok=>{if(guard(id,token)&&stamp===d.stamp)syncStatus.textContent=ok===true?'Gespeichert · Uloženo · '+code:ok==='conflict'?'Neuerer Stand auf anderem Gerät.':ok==='closed'?'Bereits abgeschlossen.':local?'Lokal gesichert · '+code:'Speichern fehlgeschlagen';});
   if(immediate)void push();else debounce=setTimeout(push,300);
   return d;
  }
  const shared=!!packet.shared,other=packet.own===false,exam=!!packet.exam;
  const leave=()=>{reset();if(shared)window.showView('splash');else openExam();};
  if(other&&!packet.confirmed&&!confirmLearner())return;
  let at=resume?.at||0,busy=false,closed=false,timer=null;
  const deadline=resume?.deadline??(packet.minutes?Date.now()+packet.minutes*60000:0),clock=el('strong');
  function tick(){
   if(closed||!active()||at===tasks.length){clearInterval(timer);return;}
   const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
   clock.textContent='Verbleibend · Zbývá '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
   if(!left){
    clearInterval(timer);
    while(at<tasks.length){wrong.push(at+1);corrections.push([at+1,tasks[at]]);at++;}
    void finish();
   }
  }
  const body=view('foxly-worksheet',exam?examTitle:'Arbeitsblatt',()=>{
   if(busy||!guard(id,token))return;
   if(!closed&&at<tasks.length&&!confirm('Pausieren und später über „offen“ fortsetzen?'+(deadline?' Die Prüfungszeit läuft weiter.':'')))return;
   clearInterval(timer);if(!closed&&at<tasks.length)checkpoint(true);
   leave();
  });
  const active=()=>guard(id,token)&&body.isConnected;
  const top=()=>{body.parentElement.scrollTop=0;window.scrollTo(0,0);};
  function render(){
   if(!active())return;
   body.replaceChildren();top();
   if(at===tasks.length){void finish();return;}
   if(shared)body.append(el('small',(other?'Marcela · ':'')+code+' · 30 s Gutschrift je Aufgabe'));
   body.append(syncStatus);if(deadline)body.append(clock);
   const t=tasks[at],grid=t.printGrid,unit=[t];
   while(grid&&tasks[at+unit.length]?.printGrid===grid)unit.push(tasks[at+unit.length]);
   const ch=state().chapters.find(x=>x.id===t.chapterId);
   body.append(el('strong','Aufgabe '+(at+1)+(unit.length>1?'–'+(at+unit.length):'')+' / '+tasks.length+' · '+t.topic,'ferilo-mix-summary'),el('p',chapterCaption(ch)));
   const bar=el('progress');bar.max=tasks.length;bar.value=at;bar.style.width='100%';body.append(bar);
   const area=el('section',undefined,'ferilo-mix-question'),notice=el('div');
   const field=(label,i=0)=>{const input=el('input');const pos=at+i;input.value=answers[pos]||'';input.oninput=()=>{answers[pos]=input.value;checkpoint();};input.type='text';input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false;input.setAttribute('autocorrect','off');input.setAttribute('aria-label',label);return input;};
   const fields=[];let advanced=false;
   function advance(results){
    if(!active()||advanced||busy||closed)return;if(deadline&&Date.now()>=deadline){tick();return;}advanced=true;
    results.forEach((ok,i)=>{if(!ok){wrong.push(at+i+1);corrections.push([at+i+1,unit[i]]);}});
    at+=unit.length;if(at<tasks.length)checkpoint(true);render();
   }
   const next=btn(at+unit.length===tasks.length?(exam?'Prüfung abschließen · Dokončit':'Arbeitsblatt abschließen · Dokončit'):'Weiter · Další',()=>{
    const values=fields.map(read=>read());
    if(values.some(v=>!v.trim())){notice.textContent=bi('Bitte vervollständige die Aufgabe oder überspringe sie.','Dokonči úlohu, nebo ji přeskoč.');return;}
    if(deadline&&Date.now()>=deadline){tick();return;}
    advance(unit.map((q,i)=>{answers[at+i]=values[i];const ok=api.answer(q,values[i]).correct;if(!ok&&needsReview(q,values[i]))review.push(at+i);return ok;}));
   });
   if(grid){
    area.append(el('h3',grid.title));
    const wrap=el('div',undefined,'ferilo-mix-table'),table=el('table'),head=el('tr');
    const bilingual=(tag,de,cz)=>{const cell=el(tag);cell.append(el('div',de),el('div',cz));return cell;};
    head.append(bilingual('th','Person','Osoba'));for(const col of grid.columns)head.append(bilingual('th',col.de,col.cz));table.append(head);
    grid.rows.forEach((r,ri)=>{
     const tr=el('tr');tr.append(bilingual('th',r.de,r.cz));
     r.forms.forEach((form,ci)=>{
      const i=unit.findIndex(x=>x.gridRow===ri&&x.gridCol===ci),cell=el('td');
      if(i<0)cell.textContent=form;
      else{const input=field(r.de+' · '+grid.columns[ci].de,i);input.placeholder='A'+String(at+i+1).padStart(2,'0');cell.append(input);fields[i]=()=>input.value;}
      tr.append(cell);
     });table.append(tr);
    });
    wrap.append(table);area.append(wrap);
   }else if(t.tokens){
    const tokens=t.tokens.map((v,i)=>({v,i}));for(let i=tokens.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tokens[j],tokens[i]]=[tokens[i],tokens[j]];}
    if(tokens.every((x,i)=>x.v===t.tokens[i]))tokens.push(tokens.shift());
    const chosen=(selections[at]||[]).map(i=>tokens.find(x=>x.i===i)).filter(Boolean),options=el('div',undefined,'ferilo-mix-tokens'),out=el('p');
    const read=()=>chosen.map(x=>x.v).join(t.sentenceOrder?'\n':' ');
    const buttons=tokens.map(x=>btn(x.v,()=>{chosen.push(x);draw();saveTokens();},true));
    const draw=()=>{buttons.forEach((b,i)=>b.disabled=chosen.includes(tokens[i]));out.textContent=read()||'…';};
    function saveTokens(){selections[at]=chosen.map(x=>x.i);answers[at]=read();checkpoint();}
    fields.push(()=>chosen.length===tokens.length?read():'');options.append(...buttons);draw();
    area.append(el('h3',t.orderLabel),out,options,btn('Letztes zurücknehmen · Zpět',()=>{chosen.pop();draw();saveTokens();},true));
   }else{
    const question=el('h3',t.prompt);
    if(t.prompt.length>130){question.style.fontSize='1rem';question.style.lineHeight='1.5';question.style.textAlign='left';question.style.whiteSpace='pre-line';}
    question.style.whiteSpace='pre-line';area.append(question);const input=field('Antwort · Odpověď');input.placeholder='Antwort · Odpověď';
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();next.click();}};
    if(t.choices?.length){
     const options=el('div',undefined,'ferilo-mix-tokens');
     const buttons=t.choices.map(v=>btn(v,()=>{input.value=v;input.oninput();},true));
     const update=()=>buttons.forEach((b,i)=>{
      const active=input.value===t.choices[i];
      b.setAttribute('aria-pressed',String(active));b.style.outline=active?'3px solid #399c91':'';
      b.style.whiteSpace='normal';
     });
     input.addEventListener('input',update);buttons.forEach(b=>b.addEventListener('click',update));update();
     options.append(...buttons);area.append(el('strong','Wähle eine Antwort · Vyber odpověď'),options);
    }
    area.append(input);fields.push(()=>input.value);
   }
   body.append(area,notice,next,btn('Überspringen · Přeskočit',()=>advance(unit.map(()=>false)),true));
  }
  async function finish(manual=false){
   if(busy||closed||!active())return;busy=true;clearInterval(timer);
   const result=el('p','Ergebnis wird gespeichert …');
   body.replaceChildren(result);
   if(review.length)result.textContent='Satzvarianten werden geprüft …';
   try{
    const d=firstFinish?checkpoint(true,true):saved(id,code);if(d)firstFinish=false;
    if(!d?.pending)throw Error('conflict');
    const r=await submitDraft(id,d,manual===true);
    if(r.wrong){wrong.splice(0,wrong.length,...r.wrong);corrections.splice(0,corrections.length,...wrong.map(n=>[n,tasks[n-1]]));}
    if(!active())return;
    if(['already_redeemed','already_discarded'].includes(r.status)){
     closed=true;body.replaceChildren(el('p',r.status==='already_discarded'?'Bereits verworfen.':'Bereits abgeschlossen. Die ursprüngliche Wertung bleibt erhalten.'),btn('Zurück · Zpět',leave));return;
    }
    if(r.status!=='credited')throw Error('Abgabe konnte nicht bestätigt werden.');
    closed=true;result.textContent=(r.status==='credited'?creditTime(r.credited_seconds)+' angerechnet.':'Bereits verbucht.')+' · Code '+code;
    if(!other)try{await window.marcelaData?.refreshProgress?.();}catch{result.textContent+=' Anzeige wird später aktualisiert.';}
    if(!active())return;
    body.append(el('h2',gradeText(learning.score(tasks.length-wrong.length,tasks.length))));
    if(exam)body.append(btn('Auswertung und Fehlertraining · Výsledky',()=>report(other?'learner':'self',code)));
    else if(!other&&wrong.length)body.append(btn('Fehler üben · Procvičit chyby',()=>drill(corrections.map(x=>x[1]),weakMenu)));
    body.append(btn(exam?'Zur Prüfungsauswahl · Výběr testu':'Zu den Übungen · Cvičení',exam?openExam:weakMenu),btn('Start · Domů',()=>{reset();window.showView('splash');},true));
    if(corrections.length)body.append(el('h3','Lösungen zu deinen Fehlern · Opravy'));
    for(const [n,q] of corrections){const item=el('section',undefined,'ferilo-mix-question');item.append(el('p',n+'. '+q.prompt),el('strong',q.answer));body.append(item);}
   }catch(e){
    if(!active())return;
    result.id='pending-'+code;result.textContent=e.message==='conflict'?'Bitte über „offen“ den neuesten Stand laden.':'Abgabe ausstehend · '+code+' · Bei Verbindung wird erneut synchronisiert.';
    if(saved(id,code)?.review.length&&navigator.onLine){
     result.textContent='Satzprüfung noch nicht bestätigt. Antworten bleiben gespeichert.';
     body.append(btn('Offene Varianten als Fehler abgeben',()=>{if(confirm('Ohne KI-Prüfung als Fehler werten? Admin-Korrektur ist später möglich.'))void finish(true);},true));
    }
    body.append(btn('Erneut versuchen · Zkusit znovu',()=>finish()));
   }finally{busy=false;}
  }
  let firstFinish=true;
  
  if(at<tasks.length)checkpoint(true);
  if(deadline&&at<tasks.length){timer=setInterval(tick,500);tick();}
  render();
 }
 window.startGlobalLessonCheck=openExam;
 window.feriloHomeCode=function(){
  const target=byId('marcela-signout');
  if(!uid()||!target||byId('foxly-worksheet-code'))return;
  target.before(completionPanel());void syncLocal(uid());
 };

 window.foxlyPrintMenu=openMenu;
 // A chapter with zero current errors still offers printable practice.
 const original=window.startModeSelect;window.startModeSelect=function(){const r=original.apply(this,arguments);const b=byId('mode-weak');if(b){b.classList.remove('disabled');b.setAttribute('aria-disabled','false');}return r;};
 // Existing grammar checker remains authoritative; retain only exact per-cell correctness, never raw learner answers.
 const oldCheck=window.checkGrammarTablePractice;
 if(typeof oldCheck==='function'){const seen=new WeakMap();window.checkGrammarTablePractice=function(asCard){const c=typeof getCh==='function'?getCh():null,item=typeof _pQ!=='undefined'?_pQ[_pI]:null,pc=byId('p-content'),inputs=pc?[...pc.querySelectorAll('.gt-practice-table input')]:[];const result=oldCheck.apply(this,arguments);
  if(!asCard&&c&&item?.id&&uid()&&inputs.length){const tasks=new Map(api.catalog(c).filter(t=>t.id===item.id&&t.table==='grammar_tables').map(t=>[t.code,t]));const cols=[...pc.querySelectorAll('.vc-col')];let changed=false;
   for(const input of inputs){if(seen.get(input)===input.value||(!input.classList.contains('ok')&&!input.classList.contains('bad')))continue;const section=input.closest('.vc-col'),row=input.closest('tr'),cell=input.closest('td');if(!row||!cell)continue;const r=row.rowIndex+(section?1:0),col=section?cols.indexOf(section)+1:cell.cellIndex;const part=r+':'+col;const task=tasks.get(api.code(c.id,'verbs',item.id,part))||tasks.get(api.code(c.id,'grammar',item.id,part));if(task){seen.set(input,input.value);changed=api.cellObservation(state(),task,input.classList.contains('ok'))||changed;}}
   if(changed)window.save?.(state());
  }return result;};}
 // Remove volatile download URLs and state on logout/account switch, regardless of navigation.
 new MutationObserver(()=>{if(owner&&uid()!==owner){reset();for(const id of ['foxly-worksheet','foxly-weak-menu'])byId(id)?.replaceChildren();}}).observe(byId('splash'),{attributes:true,attributeFilter:['class']});
})();
