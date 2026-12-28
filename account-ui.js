/* Beide Konten lernen und testen; gemeinsame Inhalte werden in Google Sheets gepflegt. */
(function(){
 'use strict';
 function install(){
  const user=window.marcelaAuth.user();
  const name=document.querySelector?.('.spl-name');
  if((user?.verified||user?.offline)&&name)name.textContent=user.role==='admin'?'Michael':'Marcela';
  // The learner's progress syncs in the background. No recovery buttons
  // are added to the chapter menu; the pending journal is retained on error.
  document.getElementById('account-tools')?.remove();
 }
 const originalShow=window.showView;
 window.showView=function(id){
   if(['home','chapter-detail','new-chapter'].includes(id))id='learn-home';
   const result=originalShow(id);install();
   if(id==='splash'||id==='learn-home')void window.marcelaData.syncHome();
   return result;
 };
 // Speichern ausschließlich mit dem beim Öffnen gewählten Kapitelkontext.
 window.saveTranslation=async function(type){
   const chapterId=window.marcelaTranslatorChapterId;
   if(!chapterId){showToast('Zum Speichern bitte den Übersetzer aus einem Kapitel öffnen.','err');return;}
   const fromDE=_trDir==='de-cz',input=document.getElementById('tr-input').value.trim();
   const de=fromDE?input:_trResult,cz=fromDE?_trResult:input;
   if(!de||!cz){showToast('Bitte zuerst übersetzen','err');return;}
   try{await window.marcelaData.addEntry(type,de,cz,'',chapterId);showToast('Im gewählten Kapitel unter Standard gespeichert. Google Sheets wird automatisch ergänzt.','ok');}
   catch(e){showToast(e.message,'err');}
 };
 // Kein Verwaltungseinstieg und keine Verwaltungsansicht, auch nicht im Testkonto.
 document.getElementById('btn-admin')?.remove();
 for(const id of ['home','chapter-detail','new-chapter']){
   const view=document.getElementById(id);if(view){view.hidden=true;view.setAttribute('aria-hidden','true');}
 }
})();
