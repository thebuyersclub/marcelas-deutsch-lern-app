/* Shared scoring and revision rules. All scores use the unrounded fraction. */
(function(root){
 'use strict';
 function score(correct,total){
  if(!Number.isInteger(total)||!Number.isInteger(correct)||total<=0||correct<0||correct>total)throw Error('Ungültige Punktzahl');
  return {correct,total,wrong:total-correct,percent:Math.floor(100*correct/total)};
 }
 function retest(errors,pool,identity,excluded,min=10){
  const used=new Set(),codes=new Set(),tasks=[];
  function add(t){
   if(!t||used.has(identity(t))||codes.has(t.code))return false;
   used.add(identity(t));codes.add(t.code);tasks.push(t);return true;
  }
  errors.forEach(add);
  const originals=tasks.length;
  const old=new Set(pool.filter(t=>excluded.has(t.code)).map(identity));
  const chapters=new Set(errors.map(t=>t.chapterId)),types=new Set(errors.map(t=>t.kind));
  const fresh=pool.filter(t=>!old.has(identity(t))&&chapters.has(t.chapterId)&&(!['clock','qa'].includes(t.kind)||types.has(t.kind)));
  const available=x=>!used.has(identity(x))&&!codes.has(x.code);
  function match(t){
   const candidates=fresh.filter(x=>x.kind===t.kind&&x.chapterId===t.chapterId&&available(x));
   return add(candidates.find(x=>x.id===t.id)||candidates.find(x=>x.lesson===t.lesson)||candidates[0]);
  }
  errors.forEach(match);
  for(const x of fresh)if(tasks.length<min&&types.has(x.kind))add(x);
  const related=tasks.length-originals;
  for(const x of fresh)if(tasks.length<min)add(x);
  return {tasks,originals,related,extra:tasks.length-originals-related};
 }
 const seconds={reading:75,vocab:30,fill:45,clock:45,grammar:45,verbs:45,order:60,sentences:90,sentorder:90,qa:90};
 const estimate=tasks=>tasks.reduce((n,t)=>n+(seconds[t.kind]||60),0);
 function observations(records,now=Date.now(),drills=[]){
  const data=new Map();
  for(const record of records.slice().sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))){
   for(const [code,outcome] of record.items){
    if(outcome!==1&&outcome!==2)continue;
    const prev=data.get(code),streak=outcome===1?(prev?.streak||0)+1:0;
    const due=Date.parse(record.date)+[0,1,3,7,14,30][Math.min(5,streak)]*86400000;
    data.set(code,{at:Date.parse(record.date),streak,due,ready:due<=now,errors:(prev?.errors||0)+Number(outcome===2)});
   }
  }
  for(const [code,date,streak,errors] of drills){
   const prev=data.get(code),at=Date.parse(date);
   if(prev&&prev.at>=at)continue;
   const due=at+[0,1,3,7,14,30][Math.min(5,streak)]*86400000;
   data.set(code,{at,streak,due,ready:due<=now,errors:errors+(prev?.errors||0)});
  }
  return data;
 }
 function choose(tasks,mode,count,memory,identity,random=Math.random){
  const used=new Set(),codes=new Set(),result=[];
  const candidates=tasks.map(t=>{
   const m=memory.get(t.code);
   const weak=m?m.streak===0||(m.errors>0||t.priority>0)&&m.streak<2:t.priority>0;
   const difficulty=(seconds[t.kind]||60)/30;
   const priority=weak?100+(m?.errors||0)+(t.priority||0):m?.ready?60:!m?30:0;
   return {t,weak,priority,random:random(),difficulty};
  });
  const seen=candidates.filter(x=>memory.has(x.t.code));
  const ratio=seen.length?seen.filter(x=>memory.get(x.t.code).streak>0).length/seen.length:0.5;
  const target=ratio<.6?1:ratio<.85?2:3;
  const weight=x=>mode==='free'?x.random:x.priority-Math.abs(x.difficulty-target)*3+x.random;
  candidates.sort((a,b)=>weight(b)-weight(a));
  for(const x of candidates){
   if(mode==='weak'&&!x.weak)continue;
   const key=identity(x.t);
   if(used.has(key)||codes.has(x.t.code))continue;
   used.add(key);codes.add(x.t.code);result.push(x.t);
   if(result.length>=count)break;
  }
  return result;
 }
 const api={score,estimate,observations,choose,retest};
 if(typeof module==='object')module.exports=api;else root.feriloLearning=api;
})(typeof window==='object'?window:globalThis);
