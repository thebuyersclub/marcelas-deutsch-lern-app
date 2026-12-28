/* Beobachtet nur bewertete Aufgaben, nicht das Öffnen oder Überspringen. */
(function(){'use strict';
 const seen=new WeakMap();
 function capture(ok,modeOverride){
  if(typeof _cache==='undefined'||!_cache||typeof _pQ==='undefined'||!Array.isArray(_pQ))return;
  const user=window.marcelaAuth?.user();if(!user?.uid||(!user.verified&&!user.offline))return;
  const item=_pQ[_pI];if(!item)return;
  let indices=seen.get(_pQ);if(!indices){indices=new Set();seen.set(_pQ,indices);}if(indices.has(_pI))return;
  const weak=typeof _pMode!=='undefined'&&_pMode==='weak'&&item._weakKey&&_cache.weak?.[item._weakKey];
  let event=window.marcelaEvidence.observe({item,chapterId:item._chapterId||item.chId||_curChId,mode:modeOverride||_pMode,correct:!!ok,id:crypto.randomUUID()});
  if(weak&&!event&&item.ptype==='paper'&&item.code){
   event={version:1,id:crypto.randomUUID(),ts:Date.now(),chapterId:item._chapterId||item.chId,table:'paper',contentId:item.code,dimension:'paper',direction:'cz-de',correct:!!ok,fingerprint:window.marcelaEvidence.fingerprint({de:item.code}),origin:'study',assessment:'legacy_checker'};
  }
  if(!event)return;indices.add(_pI);
  if(weak){event.weakReview=true;event.mastered=!!ok&&Number(weak.rightStreak||0)>=1;}
  const evidence=window.marcelaEvidence;
  _cache.learningEvidence=evidence.merge({[event.id]:event},_cache.learningEvidence);
  _cache.studyMemory=evidence.mergeStudyMemory(_cache.studyMemory,evidence.memoryFromEvents(_cache.learningEvidence));
 }
 for(const name of ['fcResult','showFeedback']){
  const original=window[name];if(typeof original!=='function')continue;
  window[name]=function(ok){capture(ok,name==='fcResult'?'flashcard':null);const value=original.apply(this,arguments);if(typeof _cache!=='undefined'&&_cache)window.save(_cache);return value;};
 }
})();
