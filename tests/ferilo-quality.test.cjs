const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const api=require('../worksheet-engine.js'),html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
const source=(first,last)=>html.slice(html.indexOf('function '+first+'('),html.indexOf('function '+last+'('));
test('A missed dialogue is repeated with its context, two successful rounds yield 2/2',()=>{
 const nodes=new Map();
 const document={getElementById(id){if(!nodes.has(id)){const classes=new Set();nodes.set(id,{style:{},classList:{add:x=>classes.add(x),contains:x=>classes.has(x),remove:x=>classes.delete(x)}});}return nodes.get(id);}};
 const item={id:'a',ptype:'sentorder',sentences:['Hallo.','Guten Tag.'],czech_sentences:['Ahoj.','Dobrý den.']};
 const env={window:{foxlyWorksheet:api},document,item,_cache:{weak:{}},_curChId:'c',_pMode:'sentorder',_pI:0,_pQ:[item],_pRound:1,_pTotalScore:0,_pTotalCards:0,_pScore:0,_motivIdx:0,_motivTexts:['Zkus to znovu.'],_orderSel:[],save(){},renderCard(){},setPracticeModeTitle(){},practiceModeCzLabel(){},showToast(){},showResult(){env.result=[env._pTotalScore+env._pScore,env._pTotalCards+env._pQ.length]}};
 vm.createContext(env);
 for(const [first,last] of [['currentChapterWeak','practiceModeCzLabel'],['reloadWeakQueue','renderGrammarTitles'],['normalizeSentenceOrder','renderSentOrder'],['handleWeakResult','nextCard'],['esc','escJ'],['norm','showToast']]){
  let s=source(first,last);
  if(first==='reloadWeakQueue')s=s.split('\n}')[0]+'\n}';
  if(first==='norm')s=html.slice(html.indexOf('function norm(')).split('\n')[0];
  vm.runInContext(s,env);
 }
 env._orderSel=[{w:'Hallo.'}];env.checkSentOrder();assert.equal(Object.keys(env._cache.weak).length,0);
 env._orderSel=item.sentences.slice().reverse().map(w=>({w}));env.checkSentOrder();
 const entry=env._cache.weak.c_sentorder_a;
 assert.deepEqual(entry.czech_sentences,item.czech_sentences);
 env._pMode='weak';env._pQ=[{...entry,_weakKey:'c_sentorder_a'}];
 for(let i=0;i<2;i++){
  document.getElementById('fb-overlay').classList.remove('show');
  env._orderSel=item.sentences.map(w=>({w}));env.checkSentOrder();env.checkSentOrder();
  assert.equal(env._pScore,1);env.reloadWeakQueue();
 }
 assert.deepEqual(env.result,[2,2]);assert.equal(Object.keys(env._cache.weak).length,0);
});
test('Lesson checks select one translation per prompt even across modes and equivalent entries',()=>{
 const env={window:{foxlyWorksheet:api},itemsForMode:(_,m)=>m==='typing'?[{ptype:'vocab',de:'der Kuli',cz:'propiska'},{ptype:'vocab',de:'der Kugelschreiber',cz:'Propiska.'},{ptype:'sentence',cz:'Ahoj!',de:'Hallo!'}]:[]};
 const start=html.lastIndexOf('function lessonCheckItems(ch,seen');
 vm.runInNewContext(html.slice(start,html.indexOf('window.lessonCheckItemsForChapter=',start)),env);
 const items=env.lessonCheckItems({});
 assert.equal(items.length,2);assert.equal(items.filter(i=>i.ptype==='vocab').length,1);
});
test('Accept equivalent wording while keeping numbers, case endings and negation meaningful',()=>{
 for(const [target,right,wrong] of [['Das Heft kostet 1 Euro.','Das Heft kostet 1 €','Das Heft kostet 11 Euro'],['Mein Bauch tut weh.','Mir tut der Bauch weh.','Mein Bauch tut nicht weh.'],['einhundertachtundzwanzig','hundertachtundzwanzig','achtundzwanzig']]){
   assert(api.writingMatch(target,right));assert(!api.writingMatch(target,wrong));
 }
 assert(!api.writingMatch('Das kostet 1,19 Euro.','Das kostet 1,neunzehn Euro.'));
});

test('Clock sessions draw without replacement even for repeated random values',()=>{
 const env={Math:{random:()=>0,floor:Math.floor}};
 vm.runInNewContext(source('lessonCheckBuildClockItems','lessonCheckItemsForChapter'),env);
 const times=env.lessonCheckBuildClockItems(20);
 assert.equal(new Set(times.map(t=>t.hours*60+t.minutes)).size,20);
});
test('Czech grammar answers can use any valid plural pronoun without accepting the singular male form',()=>{
 const t={kind:'grammar',answer:'oni / ony / ona'};
 for(const v of ['oni','ony','ona'])assert(api.answer(t,v).correct);
 assert(!api.answer(t,'on').correct);
 assert(api.grammarMatch('vy (vykání)','Vy'));
 assert(!api.grammarMatch('vy (vykání)','ty'));
});
test('Grammar menu opens the full list and blank cells never count as a submission',()=>{
 const start=html.indexOf('const tableAttempts=new WeakMap();');
 const cells=[{value:'  ',focus(){this.focused=true;}}];
 const env={window:{checkGrammarTablePractice(){env.count++;}},document:{querySelectorAll:()=>cells},count:0,showToast(){}};
 vm.runInNewContext(html.slice(start,html.indexOf('window.checkGrammarTablePractice=function',start)),env);
 env.window.submitGrammarTable(false);assert.equal(env.count,0);assert(cells[0].focused);
 cells[0].value='lernen';env.window.submitGrammarTable(true);assert.equal(env.count,1);
 assert.match(html,/onclick="showGrammarPracticeMenu\(false\)"/);
 assert.match(html,/onclick="submitGrammarTable\(/);
});
test('A repeated click does not reveal the grammar solution before three distinct attempts',()=>{
 const start=html.indexOf('const tableAttempts=new WeakMap();');
 const input={value:'der',dataset:{answer:'das'},parentElement:{querySelector(){return null}},classList:{contains:()=>true},after(el){this.feedback=el.textContent;}};
 const env={window:{checkGrammarTablePractice(){}},document:{querySelectorAll:()=>[input],createElement:()=>({})}};
 vm.runInNewContext(html.slice(start,html.indexOf('window.checkGrammarTablePractice=function',start)),env);
 const check=env.window.submitGrammarTable;
 check(false);check(false);input.value='den';check(false);assert(!input.feedback);
 input.value='dem';check(false);assert.equal(input.feedback,'→ das');
});
