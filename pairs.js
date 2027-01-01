(() => {
 'use strict';
 const errors=document.querySelector('#splash #foxly-errors');
 if(!errors || document.getElementById('ferilo-games')) return;
 const entry=document.createElement('button');
 entry.id='ferilo-games';
 entry.type='button';
 entry.className='foxly-mode';
 entry.style.cssText='padding:12px 5%;min-height:92px';
 entry.innerHTML='<span class="foxly-mode-copy"><strong>Spiele</strong><span lang="cs">Hry</span></span><svg width="76" height="66" viewBox="0 0 76 66" aria-hidden="true"><g transform="rotate(-16 24 32)"><rect x="7" y="6" width="38" height="51" rx="7" fill="#ffdf92"/><text x="15" y="40" font-size="26" fill="#704427">A</text></g><g transform="rotate(13 49 34)"><rect x="29" y="9" width="38" height="51" rx="7" fill="#fffbed"/><path fill="#ed7452" d="M48 27C25 19 39 55 48 48C57 55 71 19 48 27"/><path fill="#519243" d="M48 26Q47 15 58 16Q57 25 48 26"/></g></svg>';
 errors.before(entry);
 const style=document.createElement('style');
 style.textContent=`
 body:has(#fg[open]){overflow:hidden}
 #fg{box-sizing:border-box;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);border:none;background:#fff9eb;color:#174e49;font:700 16px/1.27 system-ui}
 #fg[open]{display:flex;flex-direction:column}
 #fg *{box-sizing:border-box}
 #fg header,#fg footer{display:flex;align-items:center;gap:5px;padding:6px;justify-content:center;background:#155954;color:white;flex:none}
 #fg header b{flex:1;max-width:620px;font-size:clamp(14px,4vw,20px)}
 #fg small{display:block;font:600 .83em/1.25 system-ui;opacity:.87}
 #fg main{overflow:auto;overscroll-behavior:contain;flex:1;margin:auto;width:min(100%,720px);padding:8px}
 #fg button,#fg label{font:inherit;cursor:pointer;color:inherit;background:white;border:1px solid #d5e0d7;border-radius:13px;padding:10px;min-height:44px;touch-action:manipulation}
 #fg header button{width:44px;color:white;background:#ffffff16;font-size:21px;padding:0}
 #fg header span{font-size:13px;white-space:nowrap;color:#c5ffbb}
 #fg header span+span{color:#ffd0c3}
 #fg footer button,#fg main>button{width:min(100%,700px);background:#20736b;color:white;margin:4px auto;display:block}
 #fg button:disabled{opacity:.55}
 #fg label{display:flex;gap:10px;align-items:center;margin-bottom:6px;overflow-wrap:anywhere}
 #fg label:first-child{background:#ffdf92;position:sticky;top:0}
 #fg input{flex:none;width:22px;height:22px;accent-color:#176d62}
 #fg section{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
 #fg section button,#fg aside button{padding:3px;overflow-wrap:anywhere;hyphens:auto;font-size:clamp(13px,3.8vw,20px);min-height:clamp(80px,24vw,144px);box-shadow:0 2px #cbd9ce}
 #fg section button:nth-child(3n){background:#e2f2ef}
 #fg section button:nth-child(5n){background:#ffedc8}
 #fg [aria-pressed=true]{outline:3px solid #ec9a17;outline-offset:-3px}
 #fg i{font:normal clamp(34px,10vw,64px)/1.2 system-ui}
 #fg aside{position:sticky;top:0;z-index:1;height:0;text-align:center;pointer-events:none}
 #fg aside button{pointer-events:auto;min-height:44px;box-shadow:0 3px 12px #164c4644}
 #fg aside i{font-size:30px}
 #fg .times{display:flex;justify-content:space-around;gap:6px;padding:8px 4px;font-size:14px;text-align:center;background:#ffedc8}
 #fg .times strong{display:block;font-size:19px;font-variant-numeric:tabular-nums}
 #fg .reward{position:absolute;inset:0;display:grid;place-content:center;text-align:center;z-index:5;background:#12393780}
 #fg .reward div{background:#fff9eb;border-radius:26px;padding:16px;box-shadow:0 6px 24px #12393750;max-width:92vw;overflow-wrap:anywhere;font-size:24px}
 #fg .reward img{display:block;width:calc((clamp(128px,45vw,176px) - 8px)*1.27);aspect-ratio:127/136;object-fit:contain;margin:auto}
 @media(max-height:740px){#fg .reward img{width:137.16px}}
 #fg .reward span{display:block;font-size:20px;margin:6px}
 #fg .reward span.symbol{font-size:clamp(50px,10vh,90px)}
 #fg p{padding:10px}
 `;
 const dlg=document.createElement('dialog');
 dlg.id='fg';
 document.head.append(style);
 document.body.append(dlg);
 const uid=()=>window.marcelaAuth?.user()?.uid;
 let owner,back,revision=0,selected=new Set();
 const $=q=>dlg.querySelector(q);
 function screen(title,cs,previous){
   revision++;
   back=previous;
   dlg.innerHTML='<header><b></b><button aria-label="Zurück / Zpět">↗</button></header><main></main>';
   $('header b').innerHTML=title+'<small lang="cs">'+cs+'</small>';
   $('header button').onclick=previous;
   dlg.setAttribute('aria-label',title);
   return $('main');
 }
 dlg.oncancel=e=>{e.preventDefault();back()};
 dlg.onclose=()=>{revision++;dlg.replaceChildren()};
 entry.onclick=()=>{
   owner=uid();
   selected=new Set();
   menu();
   dlg.showModal();
 };
 function menu(){
   const main=screen('Spiele','Hry',()=>dlg.close());
   main.innerHTML='<button>Finde das Paar!<small lang="cs">Najdi dvojici!</small></button>';
   $('main button').onclick=choose;
 }
 const pictures={
   Apfel:'🍎',Birne:'🍐',Banane:'🍌',Brot:'🍞',Milch:'🥛',Käse:'🧀',Ei:'🥚',Kaffee:'☕',Tee:'🍵',Tomate:'🍅',Karotte:'🥕',Kartoffel:'🥔',Erdbeere:'🍓',Zitrone:'🍋',Orange:'🍊',Fisch:'🐟',Hund:'🐕',Katze:'🐈',Maus:'🐁',Pferd:'🐎',Kuh:'🐄',Haus:'🏠',Baum:'🌳',Blume:'🌷',Sonne:'☀️',Mond:'🌙',Stern:'⭐',Auto:'🚗',Bus:'🚌',Zug:'🚆',Fahrrad:'🚲',Flugzeug:'✈️',Buch:'📖',Bleistift:'✏️',Schule:'🏫',Telefon:'☎️',Handy:'📱',Computer:'💻',Uhr:'🕒',Schlüssel:'🔑',Bett:'🛏️',Stuhl:'🪑',Tür:'🚪',Fenster:'🪟',Baby:'👶',Auge:'👁️',Ohr:'👂',Nase:'👃',Hand:'✋',Fuß:'🦶',Herz:'❤️',Schuh:'👞',Hose:'👖',Kleid:'👗',Hut:'🎩',Brille:'👓'
 };
 const clean=s=>String(s||'').normalize('NFC').trim().replace(/\s+/g,' ');
 const key=s=>clean(s).toLocaleLowerCase('de').replace(/^(der|die|das) /,'').replace(/[.!?]+$/,'');
 function pool(chapters){
   const words=new Map(), answers=new Set();
   for(const ch of chapters)for(const v of ch.vocab||[]){
     const de=clean(v.de),id=key(de),pic=pictures[de.replace(/^(der|die|das) /i,'')];
     const answer=pic||clean(v.cz),a=answer.toLowerCase();
     if(!id||!answer||words.has(id)||answers.has(a))continue;
     words.set(id,{id,de,answer,pic});
     answers.add(a);
   }
   return words;
 }
 const mascot=new Image();
 mascot.src='ferilo-treffer.webp';
 const records=n=>'ferilo.times.1.'+JSON.stringify([owner,[...selected].sort(),n]);
 const format=ms=>Number.isFinite(ms)?Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+','+Math.floor(ms%1000/100):'—';
 function readTimes(n){
   try{return (owner&&JSON.parse(localStorage.getItem(records(n))))||{}}catch{return {}}
 }
 function times(n,result=readTimes(n)){
   $('.times')?.remove();
   $('header').insertAdjacentHTML('afterend','<div class="times"><div>Letzte Zeit<small lang="cs">Poslední čas</small><strong>'+format(result.last)+'</strong></div><div>Bestzeit<small lang="cs">Nejlepší čas</small><strong>'+format(result.best)+'</strong></div></div>');
 }
 function choose(){
   const main=screen('Kapitel auswählen','Vyber kapitoly',menu);
   const chapters=(_cache.chapters||[]).filter(ch=>ch.vocab?.length);
   function row(label){
     const el=document.createElement('label');
     el.innerHTML='<input type="checkbox"><div></div>';
     el.lastChild.textContent=label;
     main.append(el);
     return el.firstChild;
   }
   const all=row('Alle Kapitel / Všechny kapitoly');
   const boxes=chapters.map(ch=>{
     const box=row(ch.name);
     box.checked=selected.has(ch.id);
     box.onchange=update;
     return box;
   });
   all.onchange=()=>{boxes.forEach(b=>b.checked=all.checked);update()};
   dlg.insertAdjacentHTML('beforeend','<footer><button></button></footer>');
   function update(){
     const chosen=chapters.filter((ch,i)=>boxes[i].checked);
     selected=new Set(chosen.map(ch=>ch.id));
     all.checked=!!chosen.length&&chosen.length===boxes.length;
     all.indeterminate=!!chosen.length&&!all.checked;
     all.disabled=!boxes.length;
     const words=pool(chosen),n=Math.min(words.size,25)*2;
     const start=$('footer button');
     times(n);
     start.disabled=!n;
     start.innerHTML=n?'Spiel starten · '+n+' Karten<small lang="cs">Spustit hru · '+n+' karet</small>':!chapters.length||chosen.length?'Keine Karten verfügbar / Žádné dostupné karty':'Kapitel auswählen / Vyber kapitoly';
     start.onclick=()=>play(words);
   }
   update();
 }
 function shuffle(list){
   for(let i=list.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [list[i],list[j]]=[list[j],list[i]];
   }
   return list;
 }
 function play(words){
   if(owner!==uid())return dlg.close();
   const storage='ferilo.pairs.1.'+JSON.stringify([owner,[...selected].sort()]);
   let seen=new Set();
   try{if(owner)seen=new Set(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{}
   const ids=[...words.keys()],round=shuffle(ids.filter(id=>!seen.has(id))).slice(0,25);
   if(round.length<Math.min(25,ids.length)){
     seen.clear();
     const extra=shuffle(ids.filter(id=>!round.includes(id))).slice(0,25-round.length);
     extra.forEach(id=>seen.add(id));
     round.push(...extra);
   }else round.forEach(id=>seen.add(id));
   const main=screen('Finde das Paar!','Najdi dvojici!',choose);
   const token=revision;
   let started=performance.now();
   $('header b').insertAdjacentHTML('afterend','<span>✓ 0%</span><span>○ 100%</span><button aria-label="Hilfe / Nápověda">?</button>');
   main.innerHTML='<aside></aside><section></section>';
   const grid=$('section'),preview=$('aside');
   let first=null,busy=false,done=0;
   $('header button').onclick=()=>{
     const help=$('main p');
     if(help)return help.remove();
     grid.insertAdjacentHTML('beforebegin','<p>Tippe ein deutsches Wort und das passende Bild oder tschechische Wort an. ✓ gefunden · ○ offen. Tippe auf die Auswahl, um sie aufzuheben.<br><br>Vyber německé slovo a odpovídající obrázek nebo české slovo. ✓ nalezeno · ○ zbývá. Dalším klepnutím výběr zrušíš.</p>');
     main.scrollTop=0;
     $('main p').onclick=()=>$('main p').remove();
   };
   function select(card){
     first?.setAttribute('aria-pressed','false');
     first=card;
     first?.setAttribute('aria-pressed','true');
     preview.replaceChildren();
     if(first){
       const clone=first.cloneNode(true);
       clone.onclick=()=>{if(!busy)select(null)};
       preview.append(clone);
     }
     pin();
   }
   function pin(){
     if(!first)return;
     const a=first.getBoundingClientRect(),b=main.getBoundingClientRect();
     preview.hidden=a.bottom>b.top&&a.top<b.bottom;
   }
   main.onscroll=pin;
   const cards=shuffle(round.flatMap(id=>[false,true].map(reverse=>({id,reverse}))));
   for(const {id,reverse} of cards){
     const w=words.get(id),card=document.createElement('button');
     card.dataset.word=id;
     card.lang=reverse&&!w.pic?'cs':'de';
     const face=document.createElement(reverse&&w.pic?'i':'span');
     face.textContent=reverse?w.answer:w.de;
     card.append(face);
     grid.append(card);
     card.onclick=async()=>{
       if(busy)return;
       if(owner!==uid())return dlg.close();
       if(!first||first===card)return select(first?null:card);
       busy=true;
       const hit=performance.now();
       const pair=[first,card],ok=first.dataset.word===id;
       select(null);
       await Promise.all(pair.map(el=>el.animate(ok?[{background:'#8edea8'},{opacity:0,transform:'scale(.7)'}]:[{background:'#ffaaa5',transform:'translateX(-2px)'},{background:'#ffaaa5',transform:'translateX(2px)'}],{duration:280}).finished.catch(()=>{})));
       if(token!==revision||!dlg.open)return;
       if(owner!==uid())return dlg.close();
       if(!ok){busy=false;return}
       const reward=document.createElement('div');
       reward.className='reward';
       reward.setAttribute('role','status');
       reward.innerHTML='<div><img src="ferilo-treffer.webp" alt=""><span></span><b></b></div>';
       reward.querySelector('span').textContent=w.answer;
       if(w.pic)reward.querySelector('span').className='symbol';
       reward.querySelector('b').textContent=w.de;
       dlg.append(reward);
       await reward.animate([{opacity:0},{opacity:1,offset:.08},{opacity:1,offset:.92},{opacity:0}],{duration:1250}).finished.catch(()=>{});
       reward.remove();
       if(token!==revision||!dlg.open)return;
       if(owner!==uid())return dlg.close();
       started+=performance.now()-hit;
       busy=false;
       pair.forEach(el=>el.remove());
       const percent=Math.round(++done*100/round.length);
       $('header span').textContent='✓ '+percent+'%';
       $('header span+span').textContent='○ '+(100-percent)+'%';
       if(done===round.length){
         const n=round.length*2,elapsed=Math.round(performance.now()-started);
         const result={last:elapsed,best:Math.min(elapsed,readTimes(n).best??Infinity)};
         try{if(owner)localStorage.setItem(records(n),JSON.stringify(result))}catch{}
         try{if(owner)localStorage.setItem(storage,JSON.stringify([...seen]))}catch{}
         screen('Geschafft!','Hotovo!',choose).innerHTML='<button>Noch einmal<small lang="cs">Hrát znovu</small></button><button>Kapitel auswählen<small lang="cs">Vyber kapitoly</small></button>';
         times(n,result);
         $('main button').onclick=()=>play(words);
         $('main button+button').onclick=choose;
       }
     };
   }
 }
})();