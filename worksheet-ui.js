/* Explicit, learner-selected printable practice. Does not read another account or mutate lesson progress. */
(function(){'use strict';
 const api=window.foxlyWorksheet,pdf=window.foxlyWorksheetPDF;
 if(!api||!pdf)return;
 // Keep the stored lesson keys unchanged. Only the visible captions are localized.
 const bi=(de,cz)=>de+' · '+cz;
 const focusCz={vocab:'Kartičky',grammar:'Gramatika',verbs:'Časování sloves',order:'Stavba věty',sentences:'Psaní / Věty',sentorder:'Řazení vět',fill:'Doplňovačka',qa:'Otázka a odpověď',clock:'Čas'};
 const lessonCz={'Ich stelle mich vor':'Představuji se','Standard':'Standardní lekce','Wir lernen Zahlen':'Učíme se čísla'};
 function lessonCaption(name){const value=String(name||'Standard');return Object.prototype.hasOwnProperty.call(lessonCz,value)?bi(value,lessonCz[value]):value;}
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
 function clear(){session++;draft=null;for(const url of urls)URL.revokeObjectURL(url);urls=[];}
 function reset(){clear();owner=uid();}
 function chapter(){return (state().chapters||[]).find(c=>c.id===chapterId);}
 function view(id,title,back){let v=byId(id);if(!v){v=el('div',undefined,'view');v.id=id;(byId('foxly-weak-chapters')?.parentElement||document.body).append(v);}v.replaceChildren();const nav=el('div',undefined,'navbar'),b=el('button','‹ Zurück','btn-back');b.type='button';b.onclick=back;const backCz=el('small','Zpět','foxly-nav-cz');backCz.lang='cs';b.append(backCz);const heading=el('div',title,'navbar-title'),headingCz=el('small',title==='Prüfungs-Simulation'?'Zkušební test':title==='Übungen drucken'?'Tisk cvičení':title==='Erneut drucken'?'Znovu vytisknout':'Procvičit chyby','foxly-nav-cz');headingCz.lang='cs';heading.append(headingCz);nav.append(b,heading);const scroll=el('div',undefined,'scroll'),body=el('div',undefined,'foxly-print-body');scroll.append(body);v.append(nav,scroll);window.showView(id);return body;}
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
  const print=tile('Übungen drucken','Tisk cvičení',bi('Persönliches Aufgabenblatt','Pracovní list na míru'),'#study-card',openPrint);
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
 function markSheet(code,count,id,card,other,ownerName){
  return new Promise(resolve=>{
   const dialog=el('dialog',undefined,'ferilo-mark'),head=el('div'),list=el('div',undefined,'mark-list');
   dialog.setAttribute('aria-label','Arbeitsblatt '+code);
   const close=btn('×',()=>dialog.close(),true);close.setAttribute('aria-label',bi('Schließen','Zavřít'));
   const total=el('strong');total.setAttribute('role','status');
   head.append(close,el('b',bi('Arbeitsblatt','Pracovní list')+' · '+code),
    el('p','1× ✓ bestanden · 2× ✗ nicht bestanden · 3× zurücksetzen'),
    el('small','1× správně · 2× chybně · 3× zrušit výběr'),total);
   if(ownerName)head.append(el('b',' · '+ownerName));
   if(other)head.append(el('small',bi('Admin · Wertung nur für das zugeordnete Lernprofil','Správce · Hodnocení jen pro přiřazený profil')));
   const marks=Array(count).fill(0);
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
    row.onclick=()=>{marks[i]=(marks[i]+1)%3;paint();update();};
    paint();list.append(row);
   });
   update();
   const drop=btn(bi('Arbeitsblatt verwerfen','Zahodit pracovní list'),()=>{
    if(!window.confirm(bi('Arbeitsblatt '+code+' endgültig ohne Wertung verwerfen?','Opravdu zahodit pracovní list '+code+' bez hodnocení?')))return;
    result={positions:[],discard:true};dialog.close();
   },true);
   dialog.append(head,list,save,drop);
   const observer=new MutationObserver(()=>{if(uid()!==id||!card.isConnected)dialog.close();});
   dialog.onclose=()=>{observer.disconnect();dialog.remove();resolve(uid()===id&&card.isConnected?result:null);};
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
    function choose(discard){
     if(choice||uid()!==id)return;
     if(discard&&!window.confirm(item.owner+' · '+title+'\n'+bi('Endgültig ohne Wertung verwerfen?','Opravdu zahodit bez hodnocení?')))return;
     choice={item,discard};dialog.close();
    }
    const open=btn('Öffnen',()=>choose(false)),drop=btn('Verwerfen',()=>choose(true),true);
    open.append(el('small','Otevřít'));drop.append(el('small','Zahodit'));
    actions.append(open,drop);section.append(actions);list.append(section);
   }
   if(!items.length)list.append(el('p',bi('Keine offenen Arbeitsblätter oder Prüfungen.','Žádné nevyhodnocené pracovní listy ani testy.')));
   dialog.append(head,list);
   const observer=new MutationObserver(()=>{if(uid()!==id||!card.isConnected)dialog.close();});
   dialog.onclose=()=>{observer.disconnect();dialog.remove();resolve(uid()===id&&card.isConnected?choice:null);};
   document.body.append(dialog);dialog.showModal();
   observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  });
 }
 function completionPanel(){
  const id=uid(),card=el('section',undefined,'foxly-worksheet-complete');
  const title=el('h3','Code eingeben'),cz=el('span','Pracovní list nebo test','foxly-complete-cz');cz.lang='cs';
  const form=el('form',undefined,'foxly-complete-form'),input=el('input');input.type='text';input.id='foxly-worksheet-code';input.placeholder='7K4M9';input.autocapitalize='characters';input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocorrect','off');input.setAttribute('aria-label',bi('Code und Fehlercodes','Kód pracovního listu a kódy chybných úloh'));
  const questionButton=el('button','?','foxly-complete-help-button');questionButton.type='button';questionButton.setAttribute('aria-label','Codeeingabe erklären / Jak zadat kódy');questionButton.setAttribute('aria-expanded','false');questionButton.setAttribute('aria-controls','foxly-code-help');
  const done=el('button','Fertig','foxly-complete-submit');done.type='submit';const doneCz=el('small','Hotovo','foxly-nav-cz');doneCz.lang='cs';done.append(doneCz);done.disabled=true;form.append(questionButton,input,done);
  const help=el('div',undefined,'foxly-complete-help foxly-code-help');help.id='foxly-code-help';help.hidden=true;
  const czech=el('div');czech.lang='cs';czech.append(el('strong','Česky'),el('p','Pětimístný kód pracovního listu najdeš úplně nahoře na listu s řešením. Vedle každé očíslované úlohy v řešení je kód. Zadej kód pracovního listu, dvojtečku a pouze kódy chybně vyřešených úloh oddělené čárkami: 7K4M9:A03,A08,A15.'),el('p','Všechno správně? F00 vždy znamená bez chyby. Zadej 7K4M9:F00. Tlačítkem Hotovo pracovní list jednou provždy uzavřeš.'),el('p','Zadej jen 7K4M9 a stiskni Hotovo. Klepni jednou pro ✓ správně, dvakrát pro ✗ chybně, potřetí pro zrušení výběru. Po vyhodnocení všech úloh potvrď. Dole můžeš list zahodit bez hodnocení.'));
  help.append(el('strong','Deutsch'),el('p',bi('Gib „offen“ ein, um offene Arbeitsblätter und Prüfungen zu bewerten oder zu verwerfen.','Zadej „offen“ pro hodnocení nebo zahození pracovních listů a testů.')),el('p','Den fünfstelligen Arbeitsblattcode findest du ganz oben auf dem Lösungsblatt. Neben jeder nummerierten Lösung steht der Aufgabencode. Gib den Arbeitsblattcode, einen Doppelpunkt und nur die Codes der falschen Aufgaben ein, getrennt durch Kommas: 7K4M9:A03,A08,A15.'),el('p','Alles richtig? F00 bedeutet immer fehlerfrei. Gib 7K4M9:F00 ein. Mit Fertig schließt du das Blatt einmalig ab.'),el('p','Gib nur 7K4M9 ein und tippe auf Fertig. Tippe pro Aufgabe einmal für ✓ bestanden oder zweimal für ✗ nicht bestanden. Beim dritten Tippen wird das Feld wieder leer. Bestätige, sobald alle Aufgaben bewertet sind. Unten kannst du das Blatt ohne Wertung verwerfen.'),czech);
  questionButton.onclick=()=>{help.hidden=!help.hidden;questionButton.setAttribute('aria-expanded',String(!help.hidden));};
  const message=el('p',undefined,'foxly-complete-status');message.setAttribute('role','status');const follow=el('div',undefined,'foxly-complete-follow');
  let working=false;
  input.addEventListener('input',()=>{if(!working){done.disabled=!input.value.trim();message.textContent='';follow.replaceChildren();}});
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(working||!(id&&uid()===id)||!input.value.trim())return;
   working=true;input.disabled=true;done.disabled=true;message.textContent=bi('Code wird geprüft …','Pracovní list se kontroluje …');follow.replaceChildren();let creditedReceipt=false;
   try{
    let selection=null;
    if(input.value.trim().toLowerCase()==='offen'){
     message.textContent=bi('Offene Blätter werden geladen …','Načítání pracovních listů …');
     const items=await rpc('ferilo_open_prints',{},id,null,true);
     if(uid()!==id||!card.isConnected)return;
     if(!Array.isArray(items))throw Error('Liste nicht verfügbar');
     message.textContent='';
     selection=await chooseOpenPrint(items,id,card);
     if(!selection||uid()!==id)return;
     const {item,discard}=selection;
     if(item.kind==='legacy'){
      const decision=discard?{discard:true,positions:[]}:await markSheet(item.code,item.count,id,card,false,item.owner);
      if(!decision||uid()!==id)return;
      message.textContent=bi('Wird gespeichert …','Ukládání …');
      const result=await rpc('ferilo_grade_legacy',{p_code:item.code,p_positions:decision.positions,p_discard:decision.discard},id,null,true);
      if(uid()!==id)return;
      input.value='';
      if(result.status==='credited'){
       message.textContent=bi(item.count+' Minuten angerechnet. '+decision.positions.length+' Fehler gespeichert. Kein automatisches Fehlertraining für dieses ältere Blatt.',item.count+' minut započítáno. Uložené chyby: '+decision.positions.length+'.');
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
      message.textContent=r.receipt_state==='completed'?bi('Bereits abgeschlossen.','Již dokončeno.'):bi('Bereits verworfen.','Již zrušeno.');return;
     }
     const count=r.status==='list_only'?r.task_count:restorePrint(r.snapshot).length;
     if(!Number.isSafeInteger(count)||count<1)throw Error('Ungültige Aufgabenzahl');
     message.textContent='';
     const decision=await markSheet(parsed.code,count,id,card,r.own===false,selection?.item.owner);
     if(!decision||uid()!==id)return;
     Object.assign(parsed,decision);
     message.textContent=bi('Wird gespeichert …','Ukládání …');
    }
    if(parsed.discard){
     const result=await complete(parsed,id);
     if(!(id&&uid()===id))return;
     if(result.credited_seconds!==0||!['discarded','already_discarded','already_redeemed'].includes(result.status))throw Error('Arbeitsblatt konnte nicht verworfen werden.');
     message.textContent=result.status==='already_redeemed'?bi('Dieses Arbeitsblatt ist bereits abgeschlossen. Dein Lernfortschritt bleibt erhalten.','Tento pracovní list už je dokončen. Tvůj pokrok zůstává zachován.'):bi('Arbeitsblatt verworfen. Keine Lernzeit oder Fehler angerechnet.','Pracovní list zrušen. Čas ani chyby nebyly započítány.');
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
    creditedReceipt=true;const credited=receipt.status==='credited';let recorded=0;
    if(!credited){message.textContent=bi('Dieses Arbeitsblatt ist bereits abgeschlossen. Es werden keine Minuten oder Fehler erneut übernommen.','Tento pracovní list už je dokončen. Čas ani chyby se znovu nezapočítají.');input.value='';await window.marcelaData?.refreshProgress?.();if((id&&uid()===id))return;}
    message.textContent=bi((receipt.own===false?'Dem zugeordneten Lernprofil wurden ':'')+receipt.task_count+' Minuten angerechnet.',(receipt.own===false?'Přiřazenému profilu započítáno ':'Započítáno ')+receipt.task_count+' min.');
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
    if(receipt.own===false)return;
    const question=el('strong',parsed.errors.length?bi('Möchtest du diese Fehler jetzt mit Ferilo üben?','Chceš si teď tyto chyby procvičit s Ferilem?'):bi('Möchtest du jetzt mit Ferilo weiterlernen?','Chceš teď pokračovat v učení s Ferilem?'));
    const actions=el('div',undefined,'foxly-complete-actions');
    const yes=el('button',bi('Mit Ferilo üben','Procvičit s Ferilem'),'foxly-complete-yes');yes.type='button';yes.onclick=()=>{if(!(id&&uid()===id))return;if(parsed.errors.length)window.marcelaTeacher.reviewPaperCodes(parsed.errors.join('+'));else window.marcelaTeacher.open();};
    const later=el('button',bi('Später','Později'),'foxly-complete-later');later.type='button';later.onclick=()=>follow.replaceChildren();actions.append(yes,later);follow.append(question,actions);
   }catch(error){if((id&&uid()===id)){const detail=errorCaption(error,'Arbeitsblatt konnte nicht abgeschlossen werden.','Pracovní list se nepodařilo dokončit.');message.textContent=creditedReceipt?bi('Lernzeit wurde verarbeitet. Bitte Fehlertraining nach der Synchronisierung prüfen.','Čas byl zpracován. Po synchronizaci zkontroluj procvičování chyb.')+' '+detail:detail;}}
   finally{working=false;if((id&&uid()===id)){input.disabled=false;done.disabled=!input.value.trim();}}
  });
  help.append(el('p',bi('Erneut drucken? Gib den Code mit Fragezeichen ein, z. B. 7K4M9?.','Znovu vytisknout? Zadej kód s otazníkem, např. 7K4M9?')));
  help.append(el('p','Auch F2- und K1-Codes für das gezielte Üben mit Ferilo kannst du hier eingeben.'));card.append(title,cz,el('small','offen = Offene Arbeitsblätter · Code? = Nachdruck · F00 = fehlerfrei · Code allein = Aufgaben bewerten'),form,help,message,follow);return card;
 }
 function choices(title,values,selected){const box=el('fieldset',undefined,'foxly-print-choices');box.append(el('legend',title));for(const [id,label] of values){const row=el('label'),input=el('input');input.type='checkbox';input.value=id;input.checked=selected.includes(id);row.append(input,el('span',label));box.append(row);}return box;}
 function getChecked(box){return [...box.querySelectorAll('input:checked')].map(e=>e.value);}
 function openPrint(){
  clear();const ch=chapter(),id=owner;if(!ch||uid()!==id)return;const token=session;
  const body=view('foxly-worksheet','Übungen drucken',()=>openMenu(chapterId,from));
  const t=api.rank(api.printCatalog(ch,{includeClock:true}),state(),ch),weakCount=new Set(t.filter(x=>x.priority>0).map(api.questionIdentity)).size;
  body.append(btn(bi('Letztes Arbeitsblatt erneut drucken','Znovu vytisknout poslední pracovní list'),()=>openReprint(null,'worksheet',openPrint),true));
  body.append(el('h2',chapterCaption(ch),'foxly-print-chapter'),el('p',bi('Offene Schwachstellen werden zuerst berücksichtigt. Bei zu vielen Fehlern werden die häufigsten bevorzugt. Ergänze ganze Lektionen oder Schwerpunkte. Fehlende Aufgaben werden automatisch aus dem aktuellen und bei Bedarf früheren Kapiteln ergänzt.','Nejdříve se zařadí slabá místa. Pokud je chyb příliš mnoho, mají přednost ty nejčastější. Přidej celé lekce nebo další oblasti. Chybějící úlohy se automaticky doplní z aktuální a případně předchozích kapitol.')));
  const weakLabel=el('label',undefined,'foxly-print-check foxly-print-weak-option'),weak=el('input');weak.type='checkbox';weak.checked=true;weakLabel.append(weak,el('span',bi('Meine Schwachstellen ('+weakCount+' passende Aufgaben)','Moje slabá místa (vhodných úloh: '+weakCount+')')));body.append(weakLabel);
  const lessons=choices('Ganze Lektionen · Celé lekce',api.printLessonNames(t).map(x=>[x,lessonCaption(x)]),[]);
  const kinds=choices('Zusätzliche Schwerpunkte · Další oblasti',Object.entries(api.printLabels).filter(([k])=>t.some(x=>x.kind===k)).map(([k,label])=>[k,focusCaption(k,label)]),[]);body.append(lessons,kinds);
  const number=el('output','20'),range=el('input');range.type='range';range.min='10';range.max='50';range.step='1';range.value='20';const slider=el('label','Anzahl Aufgaben / Počet úloh: ','foxly-print-slider');slider.append(number,range);body.append(slider,el('p',bi('Eine Minute je tatsächlich erledigter Aufgabe. In einer Grammatiktabelle zählt jedes freie Feld als eine Aufgabe. Das PDF-Erstellen selbst zählt nicht.','Za každou skutečně vyřešenou úlohu se započítá jedna minuta. V gramatické tabulce je každé prázdné pole jedna úloha. Samotné vytvoření PDF se nepočítá.')));
  const result=el('div',undefined,'foxly-print-result'),status=el('p');status.setAttribute('role','status');let busy=false;
  const clearDraft=()=>{draft=null;for(const url of urls)URL.revokeObjectURL(url);urls=[];result.replaceChildren();create.textContent=bi('PDF erstellen','Vytvořit PDF');};
  const changed=()=>{if(busy)return;clearDraft();number.textContent=range.value;status.textContent='';};body.append(status);
  [lessons,kinds,weak,range].forEach(x=>x.addEventListener('change',changed));range.addEventListener('input',()=>{number.textContent=range.value;if(!busy)clearDraft();});
  const create=btn(bi('PDF erstellen','Vytvořit PDF'),async()=>{
   if(busy||!guard(id,token))return;busy=true;create.disabled=true;[...body.querySelectorAll('input')].forEach(x=>x.disabled=true);status.textContent=bi('Arbeitsblatt wird erstellt …','Pracovní list se vytváří …');
   try{
    if(draft?.completed)clearDraft();
    if(!draft){
     const chapters=state().chapters||[],at=chapters.findIndex(c=>c.id===ch.id);
     const previous=chapters.slice(0,Math.max(at,0)).reverse().filter(c=>ch.specialGroup?c.specialGroup?.id===ch.specialGroup.id||!c.specialGroup:!c.specialGroup&&!window.foxlyIsPregnancyChapter?.(c)).map(c=>api.rank(api.printCatalog(c),state(),c));
     const selected=api.printSelection(t,{count:Number(range.value),lessons:getChecked(lessons),kinds:getChecked(kinds),weak:weak.checked,previous});draft={tasks:selected,requestId:crypto.randomUUID()};
    }
    if(!draft.code){const args={p_task_codes:draft.tasks.map(x=>x.code),p_request_id:draft.requestId,p_chapter_id:ch.id,p_task_chapter_ids:draft.tasks.map(x=>x.chapterId),p_snapshot:printSnapshot(ch.name,draft.tasks)};const issued=await rpc('issue_worksheet_v4',args,id);if(!guard(id,token))return;if(issued.task_count!==draft.tasks.length||!/^([0123456789ABCDEFGHJKMNPQRSTVWXYZ]{5})$/.test(issued.code||'')||issued.chapter_id!==ch.id||issued.worksheet_id!==draft.requestId)throw Error('Die Arbeitsblattkennung konnte nicht bestätigt werden.');draft.code=issued.code;}
    if(!guard(id,token))return;
    if(!draft.questions){const args={chapter:ch.name,tasks:draft.tasks,code:draft.code};draft.questions=pdf.render(args).bytes;draft.solutions=pdf.render({...args,solutions:true}).bytes;if(draft.questions.length+draft.solutions.length>2700000||Math.max(draft.questions.length,draft.solutions.length)>1900000){draft.questions=pdf.render({...args,quality:.55}).bytes;draft.solutions=pdf.render({...args,solutions:true,quality:.55}).bytes;}}
    if(!guard(id,token))return;
    showFiles(result,draft,id,token);status.textContent=bi('Fertig: '+draft.tasks.length+' Aufgaben. Beide PDFs haben denselben fünfstelligen Arbeitsblattcode. Auf der Startseite den Code eingeben und alle Aufgaben bewerten.','Hotovo: '+draft.tasks.length+' úloh. Obě PDF mají stejný pětimístný kód pracovního listu. Po vypracování zadej kód a ohodnoť všechny úlohy.');
    const repetitions=draft.tasks.filter(t=>t.chapterId!==ch.id).length;if(repetitions)status.textContent+=' '+bi(repetitions+' Wiederholungsaufgaben aus früheren Kapiteln.','Úlohy k opakování z předchozích kapitol: '+repetitions+'.');
    draft.completed=true;create.textContent=bi('Neues Arbeitsblatt erstellen','Vytvořit nový pracovní list');
   }catch(e){if(guard(id,token))status.textContent=errorCaption(e,'PDF-Erstellung fehlgeschlagen.','PDF se nepodařilo vytvořit.');}
   finally{busy=false;if(guard(id,token)){create.disabled=false;[...body.querySelectorAll('input')].forEach(x=>x.disabled=false);}}
  });
  body.append(create,result);
 }
 function b64(bytes){let text='';for(let i=0;i<bytes.length;i+=0x4000)text+=String.fromCharCode(...bytes.slice(i,i+0x4000));return btoa(text);}
 function showFiles(body,sheet,id,token){
  body.replaceChildren();body.append(el('h3',sheet.exam?bi('Prüfung '+sheet.code,'Test '+sheet.code):bi('Arbeitsblatt '+sheet.code,'Pracovní list '+sheet.code)));
  const files=[['Ferilo-Aufgaben.pdf',sheet.questions],['Ferilo-Loesungen.pdf',sheet.solutions]];
  for(const [name,bytes] of files){const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));urls.push(url);const a=el('a',bi(name+' herunterladen',name.includes('Aufgaben')?'Stáhnout úlohy (PDF)':'Stáhnout řešení (PDF)'),'teacher-button secondary');a.href=url;a.download=name;body.append(a);}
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
   if(t.printGrid){grids[t.printGrid.id]=t.printGrid;item.gridId=t.printGrid.id;item.gridRow=t.gridRow;item.gridCol=t.gridCol;}
   return item;
  });
  return {version:1,chapter,tasks:items,grids};
 }
 function restorePrint(snapshot){
  if(snapshot?.version!==1||!Array.isArray(snapshot.tasks)||!snapshot.tasks.length||!snapshot.grids||typeof snapshot.chapter!=='string'||snapshot.tasks.some(t=>t.gridId&&!Object.hasOwn(snapshot.grids,t.gridId)))throw Error('Ungültige Druckdaten');
  return snapshot.tasks.map(t=>t.gridId?{...t,printGrid:snapshot.grids[t.gridId]}:{...t});
 }
 async function openReprint(code,kind,back){
  if(!uid())return;
  reset();const id=owner,token=session;
  const body=view('foxly-worksheet','Erneut drucken',back);
  body.append(el('h2',bi('Erneut drucken','Znovu vytisknout')),el('p',bi('Gleiche Aufgaben und gleicher Code. Ein Nachdruck wird nicht erneut angerechnet.','Stejné úlohy a stejný kód. Opakovaný tisk se nezapočítá znovu.')));
  const status=el('p',bi('Druckarchiv wird geladen …','Načítá se archiv tisku …')),files=el('div',undefined,'foxly-print-result');body.append(status,files);
  try{
   const r=await rpc('ferilo_print_reopen',{p_code:code,p_kind:kind,p_chapter_id:null},id);
   if(!guard(id,token))return;
   if(r.status!=='ready'){status.textContent=bi('Kein gespeicherter Ausdruck gefunden. Ältere Ausdrucke vor dieser Funktion wurden nicht vollständig archiviert.','Nebyl nalezen uložený tisk. Starší výtisky před touto funkcí nebyly plně archivovány.');return;}
   if((code&&r.code!==code)||!/^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{5}$/.test(r.code)||!['exam','worksheet'].includes(r.kind))throw Error('Ungültige Druckdaten');
   if(r.own===false)body.insertBefore(el('strong',bi('Admin · Das Blatt bleibt dem Lernprofil zugeordnet.','Správce · List zůstává přiřazen žákovi.')),status);
   const tasks=restorePrint(r.snapshot),args={chapter:r.snapshot.chapter,tasks,code:r.code,exam:r.kind==='exam'};
   const sheet={...args,requestId:r.worksheet_id,reprint:true,questions:pdf.render(args).bytes,solutions:pdf.render({...args,solutions:true}).bytes};
   if(!sheet.exam&&(sheet.questions.length+sheet.solutions.length>2700000||Math.max(sheet.questions.length,sheet.solutions.length)>1900000)){sheet.questions=pdf.render({...args,quality:.55}).bytes;sheet.solutions=pdf.render({...args,solutions:true,quality:.55}).bytes;}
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

  body.append(el('h2','Was möchtest du üben?'),el('p',bi('Wähle die Bereiche für jedes Kapitel einzeln. Nur markierte Aufgabenbereiche kommen in die Prüfung. Ferilo bevorzugt noch nicht gestellte Fragen.','Vyber části pro každou kapitolu zvlášť. V testu budou jen označené oblasti. Ferilo nejdříve vybírá dosud nepoužité otázky.')));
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
  body.append(summary,slider,el('p',bi('Grammatik: 3 Verben, je 1 Vorgabe und 6 freie Felder (18 Aufgaben). 1 Minute je Aufgabe oder freiem Tabellenfeld. Am Handy wird beim Abschluss automatisch angerechnet. Beim Ausdruck zählt erst die Codeeingabe.','Gramatika: 3 slovesa, u každého 1 vzor a 6 volných polí (18 úloh). 1 minuta za úlohu nebo prázdné pole. V mobilu se čas započítá po dokončení, na papíře až po zadání kódu.')));
  if(window.marcelaAuth.user()?.role==='admin')body.append(el('p','Ausdruck für Marcela · Handyprüfung für dein eigenes Konto.'));
  body.append(availability,status,actions,files);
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
     r=await rpc('issue_ferilo_exam_v4',{p_task_codes:tasks.map(t=>t.code),p_task_chapter_ids:tasks.map(t=>t.chapterId),p_question_keys:tasks.map(t=>t.examQuestionKey),p_history_version:packet.historyVersion,p_request_id:requestId,p_print:printed,p_snapshot:printed?printSnapshot('Prüfungs-Simulation · Zkušební test',tasks):null},id);
     if(r.status!=='history_changed')break;
     packet=null;
    }
    if(!packet||r?.status==='history_changed')throw Error('Fragenverlauf hat sich geändert. Bitte erneut versuchen.');
    const {tasks,requestId}=packet;
    if(!guard(id,token))return;
    if(r.worksheet_id!==requestId||r.task_count!==tasks.length||!/^[0-9A-HJKMNP-TV-Z]{5}$/.test(r.code))throw Error('Prüfungscode konnte nicht bestätigt werden.');
    packet.code=r.code;
    if(!printed){packet.ready=true;runExam(packet,id,token);return;}
    const args={tasks,chapter:'Prüfungs-Simulation · Zkušební test',code:r.code,exam:true};
    packet.questions=pdf.render(args).bytes;packet.solutions=pdf.render({...args,solutions:true}).bytes;
    showFiles(files,packet,id,token);packet.ready=true;
    status.textContent=tasks.length+' Aufgaben · '+tasks.length+' Minuten · Aufgaben und Lösungen getrennt drucken.';
    print.textContent='Neue Prüfung drucken';files.scrollIntoView({block:'nearest'});void loadAvailability();
   }catch(e){if(guard(id,token))status.textContent=e.message||'Bitte erneut versuchen.';}
   finally{busy=false;locks.forEach(x=>x.disabled=false);if(guard(id,token))updateAvailability(!packet||packet.ready);}
  }
 }
 function runExam(packet,id,token){
  const {tasks,code}=packet,wrong=[],corrections=[];
  let at=0,busy=false,closed=false;
  const body=view('foxly-worksheet',examTitle,()=>{
   if(busy||!guard(id,token))return;
   if(!closed&&!confirm('Prüfung verlassen? Unfertige Prüfungen werden nicht angerechnet.'))return;
   if(!closed&&at<tasks.length)void complete({code,positions:[],discard:true},id).catch(()=>{});
   openExam();
  });
  const active=()=>guard(id,token)&&body.isConnected;
  const top=()=>{body.parentElement.scrollTop=0;window.scrollTo(0,0);};
  function render(){
   if(!active())return;
   body.replaceChildren();top();
   if(at===tasks.length){void finish();return;}
   const t=tasks[at],grid=t.printGrid,unit=[t];
   while(grid&&tasks[at+unit.length]?.printGrid===grid)unit.push(tasks[at+unit.length]);
   const ch=state().chapters.find(x=>x.id===t.chapterId);
   body.append(el('strong','Aufgabe '+(at+1)+(unit.length>1?'–'+(at+unit.length):'')+' / '+tasks.length+' · '+t.topic,'ferilo-mix-summary'),el('p',chapterCaption(ch)));
   const bar=el('progress');bar.max=tasks.length;bar.value=at;bar.style.width='100%';body.append(bar);
   const area=el('section',undefined,'ferilo-mix-question'),notice=el('div');
   const field=(label)=>{const input=el('input');input.type='text';input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false;input.setAttribute('autocorrect','off');input.setAttribute('aria-label',label);return input;};
   const fields=[];let advanced=false;
   function advance(results){
    if(!active()||advanced)return;advanced=true;
    results.forEach((ok,i)=>{if(!ok){wrong.push(at+i+1);corrections.push([at+i+1,unit[i]]);}});
    at+=unit.length;render();
   }
   const next=btn(at+unit.length===tasks.length?'Prüfung abschließen · Dokončit':'Weiter · Další',()=>{
    const values=fields.map(read=>read());
    if(values.some(v=>!v.trim())){notice.textContent='Bitte alle Felder ausfüllen oder überspringen.';return;}
    if(t.self){
     next.disabled=true;area.append(el('p','Mögliche Antwort · Vzorová odpověď'),el('strong',t.answer),btn('Meine Antwort passt',()=>advance([true])),btn('Noch nicht sicher',()=>advance([false]),true));return;
    }
    advance(unit.map((q,i)=>api.answer(q,values[i]).correct));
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
      else{const input=field(r.de+' · '+grid.columns[ci].de);input.placeholder='A'+String(at+i+1).padStart(2,'0');cell.append(input);fields[i]=()=>input.value;}
      tr.append(cell);
     });table.append(tr);
    });
    wrap.append(table);area.append(wrap);
   }else if(t.tokens){
    const tokens=t.tokens.map((v,i)=>({v,i}));for(let i=tokens.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tokens[j],tokens[i]]=[tokens[i],tokens[j]];}
    if(tokens.every((x,i)=>x.v===t.tokens[i]))tokens.push(tokens.shift());
    const chosen=[],options=el('div',undefined,'ferilo-mix-tokens'),out=el('p');
    const read=()=>chosen.map(x=>x.v).join(t.sentenceOrder?'\n':' ');
    const buttons=tokens.map(x=>btn(x.v,()=>{chosen.push(x);draw();},true));
    const draw=()=>{buttons.forEach((b,i)=>b.disabled=chosen.includes(tokens[i]));out.textContent=read()||'…';};
    fields.push(()=>chosen.length===tokens.length?read():'');options.append(...buttons);draw();
    area.append(el('h3',t.orderLabel),out,options,btn('Letztes zurücknehmen · Zpět',()=>{chosen.pop();draw();},true));
   }else{
    area.append(el('h3',t.prompt));const input=field('Antwort · Odpověď');input.placeholder='Antwort · Odpověď';
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();next.click();}};
    if(t.choices?.length){const options=el('div',undefined,'ferilo-mix-tokens');for(const v of t.choices)options.append(btn(v,()=>{input.value=v;},true));area.append(options);}
    area.append(input);fields.push(()=>input.value);
   }
   body.append(area,notice,next,btn('Überspringen · Přeskočit',()=>advance(unit.map(()=>false)),true));
  }
  async function finish(){
   if(busy||closed||!active())return;busy=true;
   const result=el('p','Ergebnis wird gespeichert …');
   body.replaceChildren(el('h2',(tasks.length-wrong.length)+' / '+tasks.length+' richtig'),result);
   try{
    const r=await finishExam(code,wrong,false,id);
    if(!active())return;
    if(!['credited','already_redeemed'].includes(r.status))throw Error('Prüfung wurde nicht angerechnet.');
    closed=true;result.textContent=(r.status==='credited'?r.task_count+' Minuten angerechnet.':'Bereits verbucht.')+' · Code '+code;
    await window.marcelaData?.refreshProgress?.();
    if(!active())return;
    body.append(btn('Zur Kapitelwahl · Výběr kapitol',openExam),btn('Start · Domů',()=>{reset();window.showView('splash');},true));
    if(corrections.length)body.append(el('h3','Lösungen zu deinen Fehlern · Opravy'));
    for(const [n,q] of corrections){const item=el('section',undefined,'ferilo-mix-question');item.append(el('p',n+'. '+q.prompt),el('strong',q.answer));body.append(item);}
   }catch(e){
    if(!active())return;
    result.textContent='Bei ausstehender Bestätigung erneut versuchen oder diesen Code auf der Startseite eingeben: '+code+':'+(wrong.map(n=>'A'+String(n).padStart(2,'0')).join(',')||'F00');
    body.append(btn('Erneut versuchen · Zkusit znovu',finish));
   }finally{busy=false;}
  }
  render();
 }
 window.startGlobalLessonCheck=openExam;
 window.feriloHomeCode=function(){
  const target=byId('marcela-signout');
  if(!uid()||!target||byId('foxly-worksheet-code'))return;
  target.before(completionPanel());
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
