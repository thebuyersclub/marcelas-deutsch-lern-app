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

test('Personal facts need a source, language transformations are still allowed',()=>{
 for(const [prompt,answer] of [
  ['Was ist Herr Neumann von Beruf?','Er ist Arzt.'],
  ['Herr Neumann ist 43. Was ist Herr Neumann von Beruf?','Er ist Arzt.'],
  ['Frau Sommer arbeitet als Ärztin. Was ist Frau Stark von Beruf?', 'Sie ist Ärztin.'],
  ['Woher kommt Herr Li?','Er kommt aus Italien.'],
  ['Wo wohnt Frau Freund?','In Wien.'],
  ['Wie alt sind Sie?', 'Ich bin 22.'],
  ['Herr Lang spricht Englisch. Welche Sprachen spricht Herr Lang?', 'Er spricht Englisch und Spanisch.'],
  ['Jaké povolání má pan Novák?','Je učitel.']
 ]){
  assert(api.missingProfile(prompt,answer),prompt);
  assert.equal(api.qaPrompt({base:prompt,solution:answer}),'');
  assert(!api.validFill({sentence:prompt+' ___',correct:answer,options:[answer,'Andere Antwort']}),prompt);
 }
 for(const [base,solution] of [
  ['Herr Neumann arbeitet als Arzt. Was ist Herr Neumann von Beruf?','Er ist Arzt.'],
  ['Informell → Sie · Was ist dein Vater von Beruf?', 'Was ist Ihr Vater von Beruf?'],
  ['Übersetze ins Deutsche: Kde bydlíte?', 'Wo wohnen Sie?'],
  ['Wo ___ Sie?','wohnen']
 ])assert(api.qaPrompt({base,solution}));
});
test('Recover a role in practice and on archived sheets without changing choices or exam history',()=>{
 const sentence='Was ist Herr Trautmann von Beruf? ___',correct='Er ist Ingenieur.',options=[correct,'Ich bin Ingenieur.','Sie ist Ingenieurin.'];
 const old={id:'job',type:'fill',sentence,correct,options};
 const prompt=api.fillPrompt(old);
 assert.match(prompt,/arbeitet als Ingenieur[^]*pracuje jako inženýr[^]*Was ist/);
 assert.equal(api.fillPrompt({...old,sentence:prompt}),prompt);
 const previous={kind:'fill',prompt:'Ergänze: '+sentence,answer:correct,choices:options,code:'old'};
 const restored=api.restoreContext(api.restoreChoices(previous,()=>null),()=>null);
 assert.deepEqual(restored,{...previous,prompt:'Ergänze: '+prompt});
 const [current]=api.catalog({id:'lesson',lessons:[{...old,sentence:prompt}]});
 assert.equal(api.examQuestionKey(current),api.examQuestionKey(previous));
 const fixed=api.restoreChoices({...previous,choices:undefined},()=>current);
 assert.deepEqual(fixed.choices.sort(),options.slice().sort());
 const env={window:{foxlyWorksheet:api},esc:x=>x,escJ:x=>x};
 vm.runInNewContext(source('renderFill','fillPick'),env);
 const card={};env.renderFill(old,card);
 assert(card.innerHTML.indexOf('arbeitet als Ingenieur')>=0);
 assert(card.innerHTML.indexOf('arbeitet als Ingenieur')<card.innerHTML.indexOf('Was ist Herr'));
});
test('Editing sentence choices keeps lists of languages intact',()=>{
 const env={};vm.runInNewContext(source('splitFillOptions','checkFillEntry'),env);
 const choices=['Er spricht Türkisch, Deutsch und Englisch.','Er spricht Italienisch.'];
 assert.deepEqual([...env.splitFillOptions(choices.join(' | '))],choices);
 assert.equal(env.splitFillOptions('bin, bist, ist').length,3);
});
test('Stopping practice scores only evaluated positions, including across rounds, and repeats the chosen lesson',()=>{
 const nodes=new Map();
 function element(){
  const el={style:{setProperty(){}},dataset:{},append(){},replaceChildren(){},setAttribute(){},classList:{add(){},contains:key=>key==='active'},querySelector:()=>el};
  return el;
 }
 const document={createElement:element,getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);}};
 const env={document,MutationObserver:class{observe(){}},stopTimer(){},_pQ:Array(6).fill({}),_pI:1,_pMode:'fill',showFeedback(){},fcResult(){},startPractice(mode,lesson){env.selection=[mode,lesson];env._pQ=[{}];}};
 env.window=env;vm.createContext(env);
 vm.runInContext(require('node:fs').readFileSync(require.resolve('../exercise-progress.js'),'utf8'),env);
 vm.runInContext(html.slice(html.indexOf('let repeatLessonName='),html.indexOf('function openModal(')),env);
 const result=()=>{env.showResult();return nodes.get('p-content').innerHTML;};
 assert.match(result(),/Noch keine Antwort bewertet/);
 assert.doesNotMatch(result(),/0 von 6|r-ring|0%/);
 assert.equal(nodes.get('p-count').textContent,'—');
 env.showFeedback(true);env.showFeedback(true);
 assert.match(result(),/1 von 1 richtig/);
 env._pI=4;env.showFeedback(false);
 assert.match(result(),/1 von 2 richtig/);
 env._pQ=[{}];env._pI=0;env.fcResult(true);
 assert.match(result(),/2 von 3 richtig/);
 vm.runInContext("repeatLessonName='Adresse und Beruf';repeatPractice()",env);
 assert.deepEqual(env.selection,['fill','Adresse und Beruf']);
 assert.match(result(),/Noch keine Antwort bewertet/);
});
