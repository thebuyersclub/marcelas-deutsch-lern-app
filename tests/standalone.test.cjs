const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../worksheet-engine.js');
test('recognise German and Czech references without excluding ordinary vocabulary',()=>{
 for(const s of ['Buch S. 26–27','Auf Seite 7','Str. 55','Na straně 15','Co je na obrázku?','Hör dir den Dialog an.','Sieh dir das Bild an.'])assert(a.needsSource(s),s);
 for(const s of ['das Buch','Das Bild gefällt mir.','Auf welcher Seite liegt das Baby?','Ich lese ein Buch.'])assert(!a.needsSource(s),s);
});
test('a true/false question needs its own context and retains choices',()=>{
 const chapter={id:'a',lessons:[{id:'q',type:'qa',base:'Jan kauft eine Lampe.\nRichtig oder falsch? Jan kauft eine Lampe.',solution:'Richtig'},{id:'r',type:'qa',base:'Was steht auf Seite 99?',solution:'Ja'}]};
 const tasks=a.catalog(chapter);assert.equal(tasks.length,1);assert.deepEqual(tasks[0].choices,['Richtig','Falsch']);
});
test('repair archived references without replacing old solutions or changing original records',()=>{
 const old={kind:'qa',code:'x',answer:'das Sofa',prompt:'Schreibe eine passende Antwort / Frage: S. 28, Foto 2b · Was zeigt Nummer 1? Mit Artikel.'};
 const source={...old,prompt:'Wie heißt „pohovka“ auf Deutsch?'};
 assert.deepEqual(a.restoreContext(old,()=>source),source);
 assert.match(a.restoreContext(old,()=>({...source,answer:'der Tisch'})).prompt,/pohovka/);
 assert.match(old.prompt,/Foto/);
});
