// Only public, versioned application files. Never store account or API responses.
const prefix='ferilo-shell-'+self.registration.scope+'-',version=prefix+'20270101-games3';
const shell=["pairs.js?v=3","pictograms/atlas-01.webp","pictograms/atlas-02.webp","pictograms/atlas-03.webp","pictograms/atlas-04.webp","pictograms/atlas-05.webp","pictograms/atlas-06.webp","pictograms/atlas-07.webp","pictograms/atlas-08.webp","pictograms/atlas-09.webp","pictograms/atlas-10.webp","pictograms/atlas-11.webp","pictograms/atlas-12.webp","pictograms/atlas-13.webp","pictograms/atlas-14.webp","pictograms/atlas-15.webp","pictograms/atlas-16.webp","pictograms/atlas-17.webp","pictograms/atlas-18.webp","pictograms/atlas-19.webp","pictograms/atlas-20.webp","ferilo-treffer.webp","ferilo-goodbye.webp","ferilo-abschied.webp","ferilo-nav.js?v=5","hilfe/fero.webp","handbuch.js?v=7","handbuch.css?v=6","./index.html", "config.js?v=20261105-teacher1", "test-environment.js", "session-store.js", "auth-supabase.js?v=20261230-logout4", "supabase-content.js?v=20261105-1", "learning-evidence.js?v=20261221-adaptive1", "progress-merge.js?v=20261221-adaptive1", "legacy-progress-migration.js?v=20261226-login3", "translator-api.js", "teacher-ui.css?v=20261226-ferilo1", "foxly-design.css?v=20261229-bye1", "exercise-progress.css?v=20261222-floor1", "supabase-transport.js?v=20261226-delta1", "data-store.js?v=20261228-offline2", "ferilo-credit.js?v=20261228-code", "account-ui.js?v=20261228-offline2", "chapter-groups.js?v=20261221-special", "study-evidence.js?v=20261228-offline2", "teacher-ui.js?v=20261228-guide4", "daily-report.js?v=20261226-ferilo1", "foxly-home.js?v=20261225-print4", "exercise-progress.js?v=20261230-results1", "worksheet.css?v=20261231-mark2", "worksheet-engine.js?v=20261230-context1", "worksheet-pdf.js?v=20261229-choices1", "worksheet-weak.js?v=20261230-review1", "ferilo-learning.js?v=20261227-learn5", "worksheet-ui.js?v=20261231-mark2"];
const paths=new Set(shell.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(shell.map(p=>new Request(p,{cache:'reload'})));
 await Promise.allSettled(["hilfe/Ferilo-DE.pdf","hilfe/Ferilo-CS.pdf","hilfe/anmeldeoptionen.jpg","hilfe/zeitgutschrift.jpg","hilfe/arcadmin.jpg", "hilfe/arclearner.jpg", "hilfe/backup.jpg", "hilfe/bottom.jpg", "hilfe/chapters.jpg", "hilfe/choice.jpg", "hilfe/clock.jpg", "hilfe/code.jpg", "hilfe/correction.jpg", "hilfe/details.jpg", "hilfe/exam.jpg", "hilfe/fill.jpg", "hilfe/flashcard.jpg", "hilfe/flashcard2.jpg", "hilfe/grammar2.jpg", "hilfe/history.jpg", "hilfe/home.jpg", "hilfe/lessoncheck2.jpg", "hilfe/limit.jpg", "hilfe/login.jpg", "hilfe/mark.jpg", "hilfe/modes.jpg", "hilfe/multi.jpg", "hilfe/opened.jpg", "hilfe/order.jpg", "hilfe/paper.jpg", "hilfe/plus.jpg", "hilfe/qa.jpg", "hilfe/report.jpg", "hilfe/sentences.jpg", "hilfe/sentorder.jpg", "hilfe/sim.jpg", "hilfe/teacher.jpg", "hilfe/theory.jpg", "hilfe/translate.jpg", "hilfe/typing.jpg", "hilfe/verbfill.jpg", "hilfe/verbs.jpg", "hilfe/weak.jpg", "hilfe/weak2.jpg",'ferilo.png','foxly-mother.webp?v=ferilo1'].map(p=>cache.add(p)));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url),scope=self.registration.scope;
 if(r.method!=='GET'||!r.url.startsWith(scope)||r.headers.has('authorization'))return;
 const path=u.origin+u.pathname;
 const home=r.mode==='navigate'&&(path===scope||path===scope+'index.html');
 if(!home&&!path.startsWith(scope+'hilfe/')&&!paths.has(r.url)&&r.url!==scope+'ferilo.png'&&r.url!==scope+'foxly-mother.webp?v=ferilo1')return;
 event.respondWith((async()=>{
   const cache=await caches.open(version);
   const fallback=()=>cache.match(home?'./index.html':r);
   if(!home){const file=await fallback();if(file)return file;}
   try{
    const net=await fetch(r,{signal:AbortSignal.timeout(5500)});
    if(net.ok||net.status<500)return net;
    return await fallback()||net;
   }catch{ return await fallback()||Response.error(); }
 })());
});
