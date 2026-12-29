const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('../worksheet-engine.js');
const fill = {type:'fill',id:'f',sentence:'Ich ___ in Wien.',correct:'wohne',options:['wohnst','Wohne!','wohne','wohnt']};
const catalog = item => api.catalog({id:'c',lessons:[item]});

test('reject incomplete cloze items before selection',()=>{
 for(const patch of [{options:[]},{options:['wohne','Wohne!']},{sentence:'Ich wohne.'},{sentence:'Ich ___ in ___.'}]){
  assert.equal(catalog({...fill,...patch}).length,0);
 }
});
test('one accepted choice, variable position, and safe restoration',()=>{
 const [task]=catalog(fill);
 assert.equal(task.choices.filter(x=>api.answer(task,x).correct).length,1);
 const positions=[0,.4,.99].map(r=>api.variant(task,()=>r).choices.indexOf(task.answer));
 assert.equal(new Set(positions).size,3);
 assert.equal(api.restoreChoices(task,()=>assert.fail()),task);
 const broken={...task,choices:[]};
 assert.ok(api.restoreChoices(broken,()=>task).choices.includes(task.answer));
 assert.throws(()=>api.restoreChoices(broken,()=>({...task,answer:'wohnst'})));
});
test('mixed exam and repeat preserve the bank',()=>{
 const [task]=catalog(fill);
 const [exam]=api.mixedSelection([[task]],1);
 for(const t of [exam,...api.resolve(task.code,[{id:'c',lessons:[fill]}])]){
  assert.deepEqual(t.choices.slice().sort(),task.choices.slice().sort());
 }
});
