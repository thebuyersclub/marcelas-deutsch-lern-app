const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const api=require('../worksheet-engine.js');

test('distinguish translations, spelling variants, and grammatical errors',()=>{
 for(const [kind,answer,yes,no] of [
  ['vocab','das Krankenhaus / das Spital','das Spital','der Spital'],
  ['vocab','rád / ráda','ráda','rada'],
  ['vocab','der Kugelschreiber','der Kuli','die Kulis'],
  ['verbs','wechsle','wechsele','wechseln'],
  ['grammar','gebiert','gebärt','gebären'],
  ['qa','Der Tisch kostet 20 Euro.','der Tisch kostet zwanzig Euro!','Der Tisch kostet 2 Euro.'],
  ['qa','Das sind fünf Bleistifte.','Das sind 5 Bleistifte','Das sind fünf Bleistift'],
  ['sentences','Ich wohne in Sankt Pölten.','Ich wohne in St. Pölten','Ich wohnen in St. Pölten'],
  ['sentences','Das kostet 1,19 Euro.','Das kostet 1,19 Euro','Das kostet 119 Euro']
 ]){
  const task={kind,answer,printGrid:kind==='grammar'?{}:null};
  assert.ok(api.answer(task,yes).correct,yes);
  assert.ok(!api.answer(task,no).correct,no);
  assert.ok(!api.answer(task,'').correct);
 }
});
test('distinguish both meanings in each translation direction',()=>{
 assert.notEqual(api.germanPrompt({de:'die Anzeige',cz:'inzerát'}),api.germanPrompt({de:'die Anzeige',cz:'informační tabule / displej'}));
 assert.notEqual(api.vocabPrompt({de:'die Zunge',cz:'jazyk'}),api.vocabPrompt({de:'die Sprache',cz:'jazyk'}));
});
test('the 1440 times agree in practice and exams without revealing answers',()=>{
 const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 const ctx=vm.createContext({setTimeout:()=>{}});
 vm.runInContext(html.slice(html.indexOf('const ONES ='),html.indexOf('function checkClock()'))+
  ';this.show=(h,m)=>{let c={};renderClock({hours:h,minutes:m},c);return [c.innerHTML,_clockH+" Uhr"+(m?" "+_clockM:"")]}',ctx);
 const tasks=api.catalog({id:'c'},{includeClock:true}).filter(t=>t.kind==='clock');
 assert.equal(tasks.length,1440);
 for(const t of tasks){
  const [markup,answer]=ctx.show(...t.id.split(':').map(Number));
  assert.equal(t.answer,answer);
  assert.ok(!markup.includes(answer));
 }
 assert.equal(tasks[60].answer,'ein Uhr');
 assert.equal(tasks[61].answer,'ein Uhr eins');
 assert.equal(tasks[1261].answer,'einundzwanzig Uhr eins');
});
