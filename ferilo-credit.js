/* Admin-only gesture on the start screen. The server chooses the learner. */
(function(){
 'use strict';
 const admin=()=>{const u=window.marcelaAuth?.user();return u?.verified&&u.role==='admin'?u.uid:null;};
 function viennaDay(){
   const parts=new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
   const pick=k=>parts.find(p=>p.type===k).value;
   return [pick('year'),pick('month'),pick('day')].join('-');
 }
 window.installFeriloCredit=function(){
   const title=document.querySelector('#splash #foxly-daily-title');
   const uid=admin();
   if(!uid||!title||title.dataset.credit)return;
   title.dataset.credit='true';
   title.tabIndex=0;
   title.setAttribute('role','button');
   title.setAttribute('aria-haspopup','dialog');
   title.setAttribute('aria-label','Tagesfortschritt – doppelt tippen, um Marcela Minuten anzurechnen');
   title.title='Doppelklick für Zeitgutschrift';
   const style=document.createElement('style');
   style.textContent=`
     #splash #foxly-daily-title[data-credit]{touch-action:manipulation;cursor:pointer;user-select:none;-webkit-user-select:none;pointer-events:auto}
     #ferilo-credit{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(92vw,380px);max-height:90dvh;overflow:auto;padding:22px;border:2px solid #3b8b7b;border-radius:24px;color:#39251c;background:#fff8e9;box-shadow:0 12px 48px #291b1440;font:700 16px/1.35 Nunito,system-ui}
     #ferilo-credit::backdrop{background:#10282788}
     #ferilo-credit h2{margin:0 0 6px;font:900 22px/1.2 Nunito,system-ui;color:inherit}
     #ferilo-credit p{margin:0 0 16px;font-size:15px}
     #ferilo-credit input{box-sizing:border-box;display:block;width:100%;margin:5px 0 12px;padding:12px;border:2px solid #428c80;border-radius:14px;background:white;color:#35251c;font:800 21px Nunito,system-ui}
     #ferilo-credit footer{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
     #ferilo-credit button{flex:1 0 auto;min-height:46px;padding:8px 12px;border:0;border-radius:14px;font:800 16px Nunito,system-ui;background:#1a736e;color:white}
     #ferilo-credit button[type=button]{background:#e5ebe5;color:#204940}
     #ferilo-credit button:disabled{opacity:.6}
     #ferilo-credit button[hidden]{display:none}
     [data-theme=dark] #ferilo-credit{color:#fff7e7;background:#1f3031;border-color:#76c7b9}
   `;
   document.head.append(style);
   let last=null;
   title.addEventListener('click',e=>{
     if(admin()!==uid)return;
     const now=performance.now();
     if(e.detail===0||e.detail===2||(last!==null&&now-last<420)){last=null;openDialog();}
     else last=now;
   });
   title.addEventListener('dblclick',e=>{e.preventDefault();last=null;openDialog();});
   title.addEventListener('keydown',e=>{if(!e.repeat&&['Enter',' '].includes(e.key)){e.preventDefault();openDialog();}});
   function openDialog(){
     if(admin()!==uid||!document.querySelector('#splash.active')||document.getElementById('ferilo-credit'))return;
     const dialog=document.createElement('dialog');
     dialog.id='ferilo-credit';dialog.setAttribute('aria-labelledby','credit-title');
     dialog.innerHTML=`<form><h2 id="credit-title">Lernzeit anrechnen</h2>
       <p>Marcela · <span></span></p>
       <label>Zusätzliche Minuten<input type="text" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4" required autocomplete="off" placeholder="z. B. 15"></label>
       <div role="status" aria-live="polite"></div>
       <footer><button type="button">Abbrechen</button><button type="submit">Anrechnen</button></footer></form>`;
     const get=s=>dialog.querySelector(s),field=get('input'),submit=get('[type=submit]'),close=get('button'),msg=get('[role=status]');
     const key='ferilo_credit_v1_'+uid;
     let pending=null,busy=false;
     try{pending=JSON.parse(localStorage.getItem(key));}catch(_){}
     const day=pending?.p_day||viennaDay();
     get('span').textContent=(day===viennaDay()?'Heute, ':'')+day.split('-').reverse().join('.');
     function retry(){
       field.value=String(pending.p_minutes);field.readOnly=true;
       msg.textContent='Bestätigung ausstehend. Erneut prüfen zählt diese Minuten nur einmal.';
       submit.textContent='Erneut prüfen';
     }
     if(pending)retry();
     close.onclick=()=>dialog.close();
     dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
     dialog.addEventListener('close',()=>{dialog.remove();title.focus({preventScroll:true});});
     get('form').onsubmit=async e=>{
       e.preventDefault();
       if(busy||submit.hidden||admin()!==uid)return;
       const minutes=Number(field.value);
       if(!/^[0-9]{1,4}$/.test(field.value)||minutes<1||minutes>1440){
         msg.textContent='Bitte 1 bis 1440 ganze Minuten eingeben.';return;
       }
       busy=true;close.disabled=submit.disabled=field.disabled=true;
       msg.textContent='Gutschrift wird geprüft …';
       try{
         const existing=localStorage.getItem(key);
         if(existing&&existing!==JSON.stringify(pending)){msg.textContent='Eine andere Gutschrift ist offen. Bitte das Fenster erneut öffnen.';return;}
         const request=pending||{p_request:crypto.randomUUID(),p_minutes:minutes,p_day:day};
         localStorage.setItem(key,JSON.stringify(request));pending=request;
         const config=window.MARCELA_CONFIG,headers=await window.marcelaAuth.headers();
         if(admin()!==uid)throw Error();
         const r=await fetch(config.supabaseUrl+'/rest/v1/rpc/ferilo_credit_minutes',{method:'POST',
           headers:{...headers,apikey:config.supabasePublishableKey,'Content-Type':'application/json'},
           body:JSON.stringify(request),signal:AbortSignal.timeout(20000)});
         const data=await r.json();
         const clear=()=>{if(localStorage.getItem(key)===JSON.stringify(request))localStorage.removeItem(key);};
         if(!r.ok&&['FC001','FC002','42501','22023'].includes(data?.code)){
           clear();submit.hidden=true;close.textContent='Schließen';
           msg.textContent=({FC001:'Der Tag hat gewechselt. Bitte neu öffnen.',FC002:'Das Lernprofil ist nicht eindeutig.',42501:'Keine Adminberechtigung.',22023:'Die Eingabe wurde abgelehnt.'})[data.code];return;
         }
         if(!r.ok||data?.minutes!==minutes||data.day!==day||!Number.isSafeInteger(data.seconds))throw Error();
         clear();submit.hidden=true;close.textContent='Fertig';field.readOnly=true;
         msg.textContent='Marcela wurden '+minutes+' Min. angerechnet. Stand nach der Gutschrift: '+Math.floor(data.seconds/60)+' Min. '+(data.seconds%60)+' Sek.';
       }catch(_){
         if(pending)retry();else msg.textContent='Lokaler Speicher nicht verfügbar. Keine Anfrage gesendet.';
       }finally{busy=false;close.disabled=submit.disabled=field.disabled=false;}
     };
     document.body.append(dialog);dialog.showModal();(pending?submit:field).focus();
   }
 };
})();