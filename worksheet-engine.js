/* Foxly printable practice: stable skill codes, separate random worksheet ID. No learner data in codes. */
(function(root){'use strict';
 const labels={reading:'Leseverständnis',vocab:'Karteikarten',grammar:'Grammatik',verbs:'Verbkonjugation',order:'Satzbau',sentences:'Schreiben / Sätze',sentorder:'Satz-Reihenfolge',fill:'Lückentext',qa:'Frage-Antwort',clock:'Uhrzeit'};
 const arr=x=>Array.isArray(x)?x:[], s=x=>String(x??'').trim(), lesson=x=>s(x.lessonName||x.lesson)||'Standard';
 const code=(ch,kind,id,part='')=>{let a=2166136261,b=5381;for(const c of JSON.stringify([ch,kind,id,part])){a=Math.imul(a^c.charCodeAt(0),16777619);b=Math.imul(b,33)^c.charCodeAt(0);}return 'F2-'+(a>>>0).toString(16).padStart(8,'0').toUpperCase()+(b>>>0).toString(16).padStart(8,'0').toUpperCase();};
 const words=x=>arr(x).map(s).filter(Boolean);
 const cellval=c=>s(c?.text||c?.answer);
 const printLabels={reading:labels.reading,vocab:labels.vocab,grammar:'Grammatik',order:labels.order,sentences:labels.sentences,sentorder:labels.sentorder,fill:labels.fill,qa:labels.qa,clock:labels.clock};
 // Bilingual headings and all seven forms come directly from the published
 // conjugation grid. Existing F2 IDs are unchanged for old worksheets.
 function verbColumns(t,cells){
  const pair=value=>{const [de,...cz]=s(value).split(' · ');return {de:s(de),cz:s(cz.join(' · '))};};
  const tense=t.title.includes('Präteritum')?'Präteritum':'Präsens';
  return [1,2,3].map(col=>{
   const header=pair(cellval(cells[col])),rows=Array.from({length:7},(_,i)=>({...pair(cellval(cells[(i+1)*4])),form:cellval(cells[(i+1)*4+col])}));
   return header.de&&header.cz&&rows.every(r=>r.de&&r.cz&&r.form)?{...header,tense,rows}:null;
  });
 }
 const printVerbKey=t=>JSON.stringify([t.chapterId,t.conjugation.tense,questionText(t.conjugation.de)]);
 const verbCohort=t=>JSON.stringify([t.chapterId,t.conjugation.tense]);
 const globalVerbKey=t=>JSON.stringify([t.conjugation.tense,questionText(t.conjugation.de)]);
 function orderHint(item){
  const hints=words(item.czech_sentences);
  return hints.length&&hints.length===item.sentences?.length?'Ordne die Sätze nach dieser Vorlage · Seřaď věty podle vzoru:\n'+hints.join(' → '):'Ordne den Dialog · Seřaď rozhovor:';
 }
 // Match instructions pointing outside the course, not vocabulary like "das Buch".
 function needsSource(value){
  const text=s(value);
  return /(?:^|\s)(?:S\.|Str\.|Seiten?|stran[ayě]|stránk[ayě]|Übungsdialog|Cvičný rozhovor|Abbildung|Abb\.|Foto|Bild|obrázek|Track|Aufgabe|cvičení)\s*\d/iu.test(text)||
   /(?:im (?:Lehr|Kurs|Arbeits|Schul)buch|auf (?:dem|den) (?:Bild(?:ern)?|Foto(?:s)?)\b|sieh dir (?:das Bild|die Bilder|das Foto) an|hör(?:e|en Sie)? (?:dir |sich )?(?:den Text|den Dialog|die Aufnahme) an|v učebnici|na obrázku|podle obrázku|poslechni si (?:nahrávku|rozhovor))/iu.test(text);
 }
 // Exact legacy question + answer pairs only. Never infer a biography from a name.
 const legacyRoles=[
  ["Wie heißen Sie? ___","Ich heiße Anna.","Deine Rolle – Vorname Anna · Tvoje role – jméno Anna"],
  ["Wo wohnt Frau Abiska? ___","Sie wohnt in Düsseldorf.","Frau Abiska – Wohnort Düsseldorf · Paní Abiska – bydliště Düsseldorf"],
  ["Woher kommt Herr Li? ___","Er kommt aus Hongkong.","Herr Li – Herkunft Hongkong · Pan Li – původem z Hongkongu"],
  ["Wie ist Ihre Adresse? ___","Rheinstraße 5 in Köln.","Deine Rolle – Köln, Rheinstraße 5 · Tvoje role – Kolín nad Rýnem, Rheinstraße 5"],
  ["Woher kommen Sie? ___","Wir kommen aus Italien.","Ihr seid zwei Gäste aus Italien. Antwortet zusammen. · Jste dva hosté z Itálie. Odpovězte společně."],
  ["Welche Sprachen spricht Herr Bora? ___","Er spricht Türkisch, Deutsch und Englisch.","Herr Bora – Türkisch, Deutsch und Englisch · Pan Bora – turečtina, němčina a angličtina"],
  ["Wo wohnen Sie? ___","In Hamburg.","Deine Rolle – Wohnort Hamburg · Tvoje role – bydliště Hamburk"],
  ["Wie alt sind Sie? ___","Ich bin 35.","Deine Rolle – Alter 35 Jahre · Tvoje role – věk 35 let"],
  ["Was ist Herr Trautmann von Beruf? ___","Er ist Ingenieur.","Herr Trautmann arbeitet als Ingenieur. · Pan Trautmann pracuje jako inženýr."]
 ];
 function rolePrompt(value,answer){
  const text=String(value||'').trim(),question=text.replace(/^Ergänze:\s*/i,'');
  const role=legacyRoles.find(([q,a])=>q===question&&a===answer);
  return role?text.slice(0,text.length-question.length)+role[2]+'\n'+question:text;
 }
 // Applies to fixed-answer questions, not free conversation, translation or word order.
 function missingProfile(value,answer){
  const text=String(value||'').trim().replace(/^(?:Ergänze|Schreibe eine passende Antwort \/ Frage|Frage|Otázka):\s*/i,'');
  if(!text||/^(?:Übersetze|Přelož|Informell →|Formell →|Formuliere die Frage|Bilde die passende Frage)/iu.test(text))return false;
  const question=/(?:^|[.!?\n]\s*)((?:Was (?:ist|sind) [^?\n]+ von Beruf|Was (?:macht|machen) [^?\n]+ beruflich|Was arbeitet [^?\n]+|Welchen Beruf [^?\n]+|Als was arbeitet [^?\n]+|Wo(?:her)? (?:wohn\w*|leb\w*|arbeit\w*|komm\w*) [^?\n]+|Wie alt [^?\n]+|Wie heiß(?:t|en) (?:du|Sie|er|ihr|Herr \S+|Frau \S+|[A-ZÄÖÜ][\p{L}-]+)|Wie (?:ist|lautet) [^?\n]+ (?:Adresse|Telefonnummer|Name)|Welche Sprachen? [^?\n]+|Jaké povolání [^?\n]+|Čím (?:je|jste) [^?\n]+|Kde (?:bydlí|pracuje|žije)\p{L}*[^?\n]*|Odkud (?:je|pochází)\p{L}*[^?\n]*|Kolik je [^?\n]+ let|Jak se jmenuje[^?\n]*)\s*\?)/iu.exec(text);
  if(!question||question[1].includes('___'))return false;
  const before=text.slice(0,question.index).trim(),after=text.slice(question.index+question[0].length).trim();
  const context=(before+' '+after).replace(/[^.!\n?]*\?/g,' ').replace(/_{3,}/g,'').trim();
  if(!context)return true;
  const named=question[1].match(/\b(?:Herr|Frau)\s+([\p{L}-]+)/iu);
  const tokens=x=>String(x||'').toLocaleLowerCase('de').match(/[\p{L}\d]+/gu)||[];
  const facts=new Set(tokens(context));
  if(named&&!facts.has(named[1].toLocaleLowerCase('de')))return true;
  const skip=new Set(tokens('ich du er sie es ihr wir mein meine ist sind bin wohnen wohne wohnt in am im bei aus komme kommen kommt von beruf als spreche spricht sprechen heiße heißt heißen name jahre alt und der die das ein eine herr frau '+question[1]));
  const details=tokens(answer).filter(w=>!skip.has(w));
  if(/Sprachen|Adresse|Telefonnummer/i.test(question[1])&&details.some(w=>!facts.has(w)))return true;
  return details.length>0&&!details.some(w=>facts.has(w));
 }
 function roleIdentity(prompt,answer){
  const role=legacyRoles.find(([q,a,hint])=>answer===a&&prompt==='Ergänze: '+hint+'\n'+q);
  return role?'Ergänze: '+role[0]:prompt;
 }
 function restoreContext(task,lookup){
  if(task.kind==='fill'){
   const prompt=rolePrompt(task.prompt,task.answer);
   if(missingProfile(prompt,task.answer))throw Error('Die Personenangaben fehlen. · Chybí údaje o osobě.');
   return prompt===task.prompt?task:{...task,prompt};
  }
  if(task.kind!=='qa'||(!needsSource(task.prompt)&&!missingProfile(task.prompt,task.answer)))return task;
  const source=lookup(task.code);
  if(source?.kind==='qa'&&source.answer===task.answer&&source.prompt&&!needsSource(source.prompt)&&!missingProfile(source.prompt,source.answer))
   return {...task,prompt:source.prompt};
  const base=task.prompt.replace(/^Schreibe eine passende Antwort \/ Frage: /,'');
  const prompt=qaPrompt({base,solution:task.answer});
  if(!prompt||needsSource(prompt))throw Error('Die Vorlage fehlt. Bitte aktualisiere die Kursdaten. · Chybí zadání. Aktualizuj učivo.');
  return {...task,prompt};
 }
 function validFill(item){
  return typeof item.sentence==='string' && !needsSource(item.sentence) && !missingProfile(rolePrompt(item.sentence,item.correct),item.correct) && (item.sentence.match(/_{3,}/g)||[]).length===1 &&
   !!item.sentence.replace(/_+/g,'').trim() && typeof item.correct==='string' && !!normalize(item.correct) && fillChoices(item).length>1;
 }
 function choiceOrder(list,rand=Math.random){
  const a=list.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
 }
 // Recover a missing bank only from the same question. Do not mix in random vocabulary.
 function restoreChoices(task,lookup){
  if(task.kind!=='fill')return task;
  const item={sentence:task.prompt,correct:task.answer,options:task.choices};
  if(validFill(item)&&task.choices.includes(task.answer)&&fillChoices(item).length===task.choices.length)return task;
  const source=lookup(task.code);
  if(source?.kind==='fill'&&(source.prompt===task.prompt||source.identityPrompt===task.prompt)&&source.answer===task.answer)item.options=source.choices;
  if(!validFill(item))throw Error('Wortauswahl unvollständig. Bitte neu laden. · Chybí výběr slov. Načtěte stránku znovu.');
  return {...task,choices:choiceOrder(fillChoices(item))};
 }
 const pictureWords=new Map(Object.entries({
  'der Bleistift':'tužka','das Buch':'kniha','das Fenster':'okno','die Flasche':'láhev','das Handy':'mobil',
  'das Heft':'sešit','der Kugelschreiber':'propiska','das Lineal':'pravítko','der Radiergummi':'guma na mazání',
  'der Schlüssel':'klíč','der Stuhl':'židle','die Tasse':'šálek','der Tisch':'stůl','die Tür':'dveře (jedny)',
  'die Uhr':'hodiny','der USB-Stick':'USB flash disk','das Wörterbuch':'slovník','das Sofa':'pohovka',
  'das Regal':'regál','die Bilder':'obrazy','der Teppich':'koberec','die Lampe':'lampa','der Fernseher':'televize'
 }));
 const dialogues={
  7:'Die Canforas haben schon einen Herd. Ein Regal und eine Spülmaschine fehlen noch.',
  14:'Irina sagt: „Den Sessel finde ich schön, das Bild langweilig. Die Regale sind schön, aber der Schrank ist hässlich.“',
  19:'Die Müllers leben in Hannover in einem Haus mit zwei Wohnungen. Sie frühstücken auf ihrem Balkon.',
  25:'Jan kauft eine Lampe. Einen Schrank hat er schon. Herr Weber sagt: „Das Bett für 350 Euro gefällt mir.“'
 };
 const roleHints=new Map(Object.entries({
  'Mein Bauch tut weh.':'Bolí mě břicho.', 'Seit ungefähr einer Stunde.':'Asi hodinu.', 'Alle fünf Minuten.':'Každých pět minut.',
  'Ich glaube ja.':'Myslím, že ano.', 'Nein, keine bekannten.':'Ne, o žádných nevím.',
  'Ja, bitte erklären Sie mir die Risiken.':'Ano, vysvětlete mi prosím rizika.', 'Ja, ich versuche es.':'Ano, zkusím to.',
  'Ja, bitte.':'Ano, prosím.', 'Ja, ich brauche dabei Hilfe.':'Ano, potřebuji s tím pomoct.',
  'Nein, bitte langsamer.':'Ne, prosím pomaleji.', 'Ja, ich habe schon Kinder.':'Ano, už mám děti.',
  'Ja, aber heute weniger als sonst.':'Ano, ale dnes méně než obvykle.'
 }));
 function qaPrompt(item){
  const base=s(item.base||item.question),answer=s(item.solution||item.correct);
  if(!base||!answer||missingProfile(base,answer))return '';
  if(/^Welche Farbe ist gemeint/.test(base))return base.split('\n')[0]+'\nNapiš německý název barvy.';
  if(/^(Buch S\. 26–27|S\. 28, Foto)/.test(base)){
   const words=answer.split(', ').map(w=>pictureWords.get(w));
   if(words.every(Boolean))return 'Schreibe auf Deutsch mit bestimmtem Artikel. · Napiš německy s určitým členem.\n'+words.join(' · ');
  }
  const photo=base.match(/^S\. 32, 15a\/([1-5]) · (.+)\n/);
  if(photo)return photo[2]+'\nNápověda: '+['','lednice','mikrovlnná trouba','fotografie','židle',answer.endsWith('Bleistifte.')?'tužky':'psací potřeby (Stifte)'][photo[1]]+'.';
  if(base.startsWith('S. 33, Klingelschilder'))return 'Klingelschilder\nDachgeschoss – Anke und Hans Jansen\n2. Stock rechts – Giesbertz\n1. Stock links – Zafón\nErdgeschoss links – Reinfeldt · rechts – Palisch\n'+base.split('\n')[0].split(' · ')[1];
  if(base.startsWith('S. 35 ·'))return 'Angebote: 1) Wallenhorst, 90 m² · 2) 1050 € inkl. NK · 3) fünf Zimmer · 4) drei Zimmer in Osnabrück · 5) Wohnung im 3. OG\nGesuche: 6) bis 1200 € warm · 7) fünf Zimmer bei Osnabrück\n'+base.slice(8).split('\n')[0];
  const dialog=base.match(/^Übungsdialog (\d+) · /);
  if(dialog&&dialogues[dialog[1]]){
   const claim=base.slice(dialog[0].length).split('\n')[0].replace('Das Bild kommt vor den Regalen.', 'Irina nennt das Bild vor den Regalen.');
   return dialogues[dialog[1]]+'\n'+claim;
  }
  if(needsSource(base))return '';
  if(roleHints.has(answer)&&base.split('\n').length===2)return base+'\nAntworte auf Deutsch · Odpověz německy: '+roleHints.get(answer);
  if(/^Bilde die passende Frage/.test(base)){
   const name=answer.match(/(?:Herr|Frau) \S+?(?=\?)/);
   if(name)return base+'\nVerwende · Použij: '+name[0];
  }
  if(['Das ist Goran.','Ich heiße Marija Petrovic.','Ich komme aus Berlin.'].includes(base))return 'Stelle die passende Frage'+(answer.includes(' Sie')?' (Sie)':'')+' · Polož vhodnou otázku.\n'+base;
  return base.replace(/^(3|20|22) · /gm,'');
 }
 function fillPrompt(item){
  if(/^(Ich|Du|Ihr|Wir|Sie) ___$/.test(item.sentence)&&['bin','bist','sind','seid'].includes(item.correct))return item.sentence+' (sein · být)';
  if(item.sentence==='Was ___ ihr?'){
   if(item.correct==='macht')return item.sentence+' (machen · dělat)';
   if(item.correct==='lernt')return item.sentence+' (lernen · učit se)';
  }
  return rolePrompt(item.sentence,item.correct);
 }
 function fillChoices(item){
  const correct=s(item.correct);if(!correct)return [];
  const key=v=>normalize(v)||v.normalize('NFC');
  const seen=new Set([key(correct)]),wrong=[];
  for(const raw of arr(item.options)){
   if(typeof raw!=='string')continue;
   const value=s(raw),k=key(value);if(!value||seen.has(k))continue;
   seen.add(k);wrong.push(value);
  }
  return wrong.length?[...wrong,correct]:[];
 }
 function shuffled(xs,rand=Math.random){const a=xs.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}if(a.length>1&&a.every((e,i)=>e===xs[i]))a.push(a.shift());return a;}
 const clockWords=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn'];
 const number=n=>n<20?clockWords[n]:((n%10?(n%10===1?'ein':clockWords[n%10])+'und':'')+['','','zwanzig','dreißig','vierzig','fünfzig'][Math.floor(n/10)]);
 // Short original A1 texts with constrained answers for automatic marking.
 const passages={
  '6vj06pq':[
   ['Ich heiße Eva. Mein Bruder heißt Paul. Wir wohnen in Graz.',['Wie heißt der Bruder?','Paul','Emil','Max'],['Wo wohnen Eva und Paul?','Graz','Wien','Linz']],
   ['Im Deutschkurs sitzt Nora neben Ben. Die Lehrerin heißt Frau Kurz. Der Kurs beginnt um neun Uhr.',['Wer sitzt neben Nora?','Ben','Tim','Leo'],['Wann beginnt der Kurs?','neun Uhr','acht Uhr','zehn Uhr']]],
  '4z6tg3m':[
   ['Amir kommt aus Syrien. Seit Mai lebt er in Linz. Seine Schwester wohnt in Prag.',['Wo lebt Amir jetzt?','Linz','Prag','Salzburg'],['Seit wann lebt er dort?','Mai','Juni','August']],
   ['Elena spricht zu Hause Spanisch. Bei der Arbeit spricht sie Deutsch. Am Dienstag lernt sie Englisch.',['Welche Sprache spricht Elena bei der Arbeit?','Deutsch','Spanisch','Englisch'],['Wann lernt sie Englisch?','Dienstag','Montag','Freitag']]],
  'geburt-baby-01':[
   ['Auf dem Tisch liegt eine Decke. Die Windeln sind in der Tasche. Papa holt den Kinderwagen.',['Was liegt auf dem Tisch?','eine Decke','eine Tasche','eine Jacke'],['Wer holt den Kinderwagen?','Papa','Oma','Mama']],
   ['Mia schläft im Kinderzimmer. Mama liest in der Küche. Oma kommt am Sonntag zu Besuch.',['Wo schläft Mia?','im Kinderzimmer','in der Küche','im Garten'],['Wann kommt Oma?','Sonntag','Samstag','Montag']]],
  'm-chapter-ced40b1a-dd8f-4493-b058-79764fdde4d2':[
   ['Unsere neue Wohnung hat drei Zimmer und einen Balkon. Die Küche ist klein. Das Wohnzimmer ist hell.',['Wie viele Zimmer hat die Wohnung?','drei','vier','zwei'],['Welches Zimmer ist hell?','Wohnzimmer','Küche','Schlafzimmer']],
   ['Das Bett steht am Fenster. Neben dem Bett steht eine Lampe. Die Bücher liegen auf dem Tisch.',['Was steht neben dem Bett?','eine Lampe','ein Schrank','ein Tisch'],['Wo liegen die Bücher?','auf dem Tisch','im Schrank','auf dem Bett']]],
  'm-chapter-32694075-12b9-48fe-94b1-ed6905a9f088':[
   ['Heute kocht Jonas mit seiner Mutter. Sein Vater deckt den Tisch. Seine Schwester holt Brot.',['Wer holt Brot?','die Schwester','der Vater','die Mutter'],['Wer deckt den Tisch?','der Vater','die Mutter','Jonas']],
   ['Am Samstag besucht Lea ihren Opa. Sie fährt mit dem Bus. Am Abend bringt ihr Onkel sie nach Hause.',['Wann besucht Lea ihren Opa?','Samstag','Freitag','Sonntag'],['Wer bringt Lea nach Hause?','ihr Onkel','ihr Opa','ihre Tante']]]
 };
 // Keep historic codes independent of the additional learner hint.
 const equivalents=[
  ['der Kugelschreiber','der Kuli'],['die Kugelschreiber','die Kulis'],
  ['die Balkone','die Balkons'],['gern','gerne'],
  ['das Krankenhaus / Spital','das Krankenhaus / das Spital','das Krankenhaus','das Spital'],
  ['das Handy','das Mobiltelefon'],['mobil','mobilní telefon'],['mobily','mobilní telefony'],
  ['rád / ráda','rád','ráda'],['Česko','Česká republika'],['Tschechien','die Tschechische Republik'],
  ['hundert','einhundert'],['einhundertachtundzwanzig','hundertachtundzwanzig'],
  ['eintausendvierundzwanzig','tausendvierundzwanzig'],['die Pizzen','die Pizzas'],['die Handys','die Mobiltelefone'],['lila','violett'],
  ['die Portemonnaies','die Portmonees'],['das Portemonnaie','das Portmonee'],
  ['das Café','das Kaffeehaus'],['die Cafés','die Kaffeehäuser'],
  ['stát (o ceně)','stát'],
  ['text s vynechanými slovy (doplňovací text)','text s vynechanými slovy','doplňovací text'],
  ['třetí doba porodní (fáze porodu placenty)','třetí doba porodní','fáze porodu placenty'],
  ['kardiotokografie (CTG) / kardiotokograf','kardiotokografie','CTG','kardiotokograf'],
  ['der Laptop','das Laptop'],
  ['die Plazenta / der Mutterkuchen','die Plazenta','der Mutterkuchen'],
  ['das CTG / der Wehenschreiber','das CTG','der Wehenschreiber'],
  ['die Vormilch / das Kolostrum','die Vormilch','das Kolostrum'],
  ['die Periduralanästhesie (PDA)','die Periduralanästhesie','die PDA'],
  ['der Kreuzstich (umgangssprachlich)','der Kreuzstich']
 ];
 const equivalentKeys=equivalents.map(group=>new Set(group.map(normalize)));
 function vocabularyMatch(expected,input){
  const value=normalize(input),key=normalize(expected);
  if(!value||!key)return false;
  if(textMatch(expected,input))return true;
  if(equivalentKeys.some(group=>group.has(key)&&group.has(value)))return true;
  return !/^(der|die|das) /i.test(expected)&&expected.includes(' / ')&&expected.split(' / ').some(x=>normalize(x)===value);
 }
 const singular=new Set('die Schere|die Tafel|der Stuhl|die CD|die Uhr|die Brille|das Restaurant|die Tür|die Straße|der Beruf|das Land|der Fernseher|das Schlafzimmer|die Küche|der Kühlschrank|das Foto|das Erdgeschoss|das Dachgeschoss|die Zentralheizung|die Cousine'.split('|'));
 const plural=new Set('die Scheren|die Tafeln|die Stühle|die CDs|die Uhren|die Brillen|die Restaurants|die Türen|die Straßen|die Berufe|die Länder|die Fernseher|die Schlafzimmer|die Küchen|die Kühlschränke|die Fotos|die Erdgeschosse|die Dachgeschosse|die Zentralheizungen|die Cousinen'.split('|'));
 const meanings=new Map([['die Sprache','jazyk jako řeč'],['die Zunge','část těla'],['die Registrierkasse','registrační pokladna'],['die Registrierkassen','registrační pokladny'],['die Kasse','pokladna obecně'],['die Kassen','pokladny obecně']]);
 function germanPrompt(item){
  const hint=item.de==='die Anzeige'?(item.cz==='inzerát'?'Wohnungssuche':item.cz?.includes('displej')?'am Bahnhof':''):
   item.de==='der Platz'?(item.cz==='náměstí'?'in der Stadt':item.cz==='místo'?'in der Kita':''):'';
  return hint?item.de+' ('+hint+')':item.de;
 }
 function vocabPrompt(item,numberShown=false){
  const hint=numberShown?meanings.get(item.de):singular.has(item.de)?'Singular · jednotné číslo':plural.has(item.de)?'Plural · množné číslo':meanings.get(item.de);
  return hint?item.cz+' ('+hint+')':item.cz;
 }
 function catalog(ch,{includeClock=false}={}){
  if(!ch?.id)return [];const out=[],seen=new Set();
  function add(kind,item,part,prompt,answer,more={}){
   if(!item.id||!s(prompt)||!s(answer)||needsSource(prompt))return;const c=code(ch.id,kind,item.id,part);if(seen.has(c))return;seen.add(c);
   out.push({code:c,chapterId:ch.id,id:String(item.id),kind,lesson:lesson(item),topic:labels[kind],prompt:s(prompt),answer:s(answer),...more});
  }
  for(const [i,[text,...questions]] of (passages[ch.id]||[]).entries()){
   for(const [j,[question,answer,...others]] of questions.entries()){
    add('reading',{id:'reading-a1-'+i+'-'+j,lesson:'Leseverständnis'},'',text+'\n'+question,answer,{choices:shuffled([answer,...others],()=>.41)});
   }
  }
  for(const item of arr(ch.vocab)){if(s(item.cz)&&s(item.de))add('vocab',item,'','Übersetze ins Deutsche: '+vocabPrompt(item),item.de,{reverse:'Übersetze ins Tschechische: '+germanPrompt(item),reverseAnswer:item.cz,table:'vocabulary'});}
  for(const item of arr(ch.sentences)){if(s(item.cz)&&s(item.de)){add('sentences',item,'','Schreibe auf Deutsch: '+item.cz,item.de,{table:'sentences',reverse:'Übersetze ins Tschechische: '+item.de,reverseAnswer:item.cz});const w=item.de.split(/\s+/).filter(Boolean);if(w.length>2)add('order',item,'sentence','Ordne die Wörter zu einem Satz: '+shuffled(w,()=>.42).join(' / '),item.de,{table:'sentences',tokens:w,orderLabel:'Ordne die Wörter · Seřaď slova'+(item.cz||item.czech_sentence?' ('+(item.cz||item.czech_sentence)+')':'')+': '});}}
  for(const item of arr(ch.lessons)){
   if(item.type==='fill'&&validFill(item)){
    const prompt='Ergänze: '+s(fillPrompt(item));
    add('fill',item,'',prompt,s(item.correct),{table:'exercises',choices:fillChoices(item),identityPrompt:roleIdentity(prompt,s(item.correct)).replace(' (sein · být)','')});
   }
   else if(item.type==='qa'){
    const prompt=qaPrompt(item),answer=s(item.solution||item.correct);
    const choices=/Richtig oder falsch\?/i.test(prompt)&&['Richtig','Falsch'].includes(answer)?['Richtig','Falsch']:undefined;
    add('qa',item,'',prompt,answer,{table:'exercises',self:!choices,choices,identityPrompt:'Schreibe eine passende Antwort / Frage: '+s(item.base||item.question)});
   }
   else if(item.type==='order'){const w=words(item.correct);if(w.length>1)add('order',item,'','Ordne die Wörter zu einem Satz: '+shuffled(w,()=>.42).join(' / '),w.join(' '),{table:'exercises',tokens:w,orderLabel:'Ordne die Wörter · Seřaď slova'+(item.cz||item.czech_sentence?' ('+(item.cz||item.czech_sentence)+')':'')+': '});}
   else if(['sentence-order','sentorder','sentence_order'].includes(item.type)){const w=arr(item.sentences).map(x=>Array.isArray(x)?x.join(' '):s(x)).filter(Boolean);if(w.length>1)add('sentorder',item,'',orderHint(item)+'\n'+shuffled(w,()=>.42).map((v,i)=>String.fromCharCode(65+i)+') '+v).join('\n'),w.join('\n'),{table:'exercises',tokens:w,orderLabel:orderHint(item),sentenceOrder:true});}
  }
  for(const t of arr(ch.grammarTables)){
   const rows=Number(t.rows),cols=Number(t.cols),cells=arr(t.cells);if(rows<2||cols<2||cells.length!==rows*cols)continue;
   const verbGrid=rows===8&&cols===4&&/^Verben \d+ · (Präsens|Präteritum) · /.test(t.title);
   const verb=verbGrid||/konjugation|časování|conjugation/i.test(t.title||'');
   const columns=verbGrid?verbColumns(t,cells):[];
   for(let r=1;r<rows;r++)for(let c=1;c<cols;c++){
    const cell=cells[r*cols+c],answer=cellval(cell),row=cellval(cells[r*cols]),col=cellval(cells[c]);
    if(!answer||!row||!col||(!verbGrid&&cell.kind!=='white'))continue;
    if(verbGrid){const name=col.split(' · ')[0],person=row.split(' · ')[0],tense=t.title.includes('Präteritum')?'Präteritum':'Präsens';add('verbs',t,`${r}:${c}`,`${tense}: ${name} · ${person} →`,answer,{table:'grammar_tables',reverse:`Bilde die Form: ${person} (${col}) · ${tense}`,reverseAnswer:answer,conjugation:columns[c-1],conjugationRow:r-1});}
    else add(verb?'verbs':'grammar',t,`${r}:${c}`,`${t.title}: ${row} · ${col} →`,answer,{table:'grammar_tables'});
   }
  }
  // Topic-specific notes only when a clear, verifiable question can be extracted from the note.
  for(const g of arr(ch.grammar)){const pairs=s(g.text).split(/\n/).map(x=>x.match(/^([^=]{1,60})\s*=\s*([^=]{1,60})$/)).filter(Boolean);for(const [i,p] of pairs.entries()){const a=s(p[1]),b=s(p[2]);if(a&&b)add('grammar',g,'pair:'+a+'='+b,`${g.title}: Ergänze ${a} =`,b,{table:'grammar_notes'});}}
  if(includeClock){for(let h=0;h<24;h++)for(let m=0;m<60;m++){let n=h===1?'ein':number(h);const answer=n+' Uhr'+(m?' '+number(m):'');const time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');add('clock',{id:h+':'+m},'',`Schreibe die Uhrzeit in Worten (24 Stunden) · Napiš čas slovy: ${time}`,answer,{table:'clock',identityPrompt:'Schreibe die Uhrzeit: '+time});}}
  return out;
 }
 function printCatalog(ch,options={}){
  return catalog(ch,options).flatMap(t=>t.kind==='grammar'?[]:t.kind==='verbs'?(t.conjugation?[{...t,kind:'grammar',topic:'Grammatik'}]:[]):[t]);
 }
 // The two dedicated verb lesson names duplicate the grammar focus. Verb
 // vocabulary is still available through Karteikarten and the normal mix.
 function printLessonNames(tasks){
  return [...new Set(tasks.filter(t=>t.kind!=='clock'&&!/^(verben|verbkonjugation|grammatik)\s*(?:$|[(/·])/i.test(t.lesson)).map(t=>t.lesson))].sort();
 }
 function rank(tasks,state,ch){
  const weak=Object.values(state?.weak||{}).filter(w=>(w?.chId||w?._chapterId)===ch.id);
  const recent=new Map();const evidence=root.marcelaEvidence;const exact=new Map((evidence?.memoryObservations(state?.studyMemory)||[]).filter(e=>e.chapterId===ch.id&&e.table==='grammar_cells').map(e=>[e.contentId,e]));
  for(const e of [...(evidence?.memoryObservations(state?.studyMemory)||[]),...(evidence?.summarize(state?.learningEvidence)||[])]){
   if(e.chapterId!==ch.id||e.correct)continue;const k=e.table+'|'+e.contentId;recent.set(k,Math.max(recent.get(k)||0,Number(e.recentErrors)||1));
  }
  return tasks.map(t=>{const open=weak.filter(w=>w.ptype==='paper'?w.code===t.code:t.kind==='clock'?String(w.hours)+':'+String(w.minutes)===t.id:w.id===t.id||w.source_sentence_id===t.id).length;if(weak.some(w=>w.ptype==='paper'&&w.code===t.code))return {...t,priority:35+open};const e=exact.get(t.code);const fp=evidence?.fingerprint({de:t.answer,cz:t.prompt});if(e&&e.fingerprint===fp)return {...t,priority:e.correct?0:20+(e.recentErrors||1)};return {...t,priority:(open?10+open:0)+(recent.get(t.table+'|'+t.id)||0)};});
 }
 function variant(t,rand=Math.random,reverse=false){if(t.tokens){const ordered=shuffled(t.tokens,rand);return{...t,prompt:t.orderLabel+(t.sentenceOrder?'\n'+ordered.map((v,i)=>String.fromCharCode(65+i)+') '+v).join('\n'):ordered.join(' / '))};}if(reverse&&t.reverse)return {...t,prompt:t.reverse,answer:t.reverseAnswer};if(t.choices?.length>1)return {...t,choices:choiceOrder(t.choices,rand)};return {...t};}
 // Worksheet uniqueness is about what a learner actually has to answer,
 // not database IDs, lesson membership, answer-option order, or punctuation.
 const questionText=value=>s(value).normalize('NFC').toLocaleLowerCase('de')
   .replace(/_+/g,' ___ ').replace(/[.!?;,:]+/g,' ').replace(/\s+/g,' ').trim();
 function questionIdentity(t){
  if(t.tokens?.length){return JSON.stringify([t.sentenceOrder?'sentence-order':'word-order',t.tokens.map(questionText).filter(Boolean).sort()]);}
  const prompt=s(t.identityPrompt||t.prompt);
  const translation=prompt.match(/^(?:übersetze ins deutsche|schreibe auf deutsch):\s*(.+)$/is);
  if(translation)return JSON.stringify(['cz-de',questionText(translation[1])]);
  // One cloze question with differently ordered distractors or multiple
  // source IDs is still one question; different blanks remain distinct.
  return JSON.stringify(['prompt',questionText(prompt)]);
 }
 function select(tasks,{count,lessons=[],kinds=[],weak=true,rand=Math.random,previous=[],conjugationTables=false,internal=false}){
  if(!Number.isInteger(count)||count<(internal?1:10)||count>50)throw Error('Wähle 10–50 Aufgaben.');
  const primary=tasks.filter(t=>(weak&&t.priority>0)||(t.kind!=='clock'&&lessons.includes(t.lesson))||kinds.includes(t.kind)||(!weak&&!lessons.length&&!kinds.length&&t.kind!=='clock'));
  const picked=[],seen=new Set(),seenCodes=new Set(),verbCounts=new Map(),verbOwners=new Map();
  // Fill each tier before moving to a broader one. Keep the highest-priority
  // duplicate and every eligible focus membership, but never repeat content
  // or stable codes, including across chapter boundaries.
  function fill(candidates,balance=false){
   let pool=shuffled(candidates,rand);
   if(conjugationTables){
    // Random triples rather than scattering ten blanks over ten tables.
    // Repeated mistakes still override this order below.
    const cohorts=new Map();
    for(const t of pool.filter(x=>x.conjugation)){const cohort=verbCohort(t),key=printVerbKey(t);if(!cohorts.has(cohort))cohorts.set(cohort,new Map());const group=cohorts.get(cohort);if(!group.has(key))group.set(key,[]);group.get(key).push(t);}
    const triples=[],clustered=[];
    for(const group of cohorts.values()){const cols=[...group.values()];for(let i=0;i<cols.length;i+=3)triples.push(cols.slice(i,i+3));}
    // For twenty grammar fields use two reasonably balanced grids instead of
    // eighteen blanks on the first and just two on the second. More distant
    // triples remain in reserve, and genuine mistakes keep priority.
    const areas=Math.max(1,new Set(pool.map(t=>t.kind)).size),planned=Math.max(1,Math.ceil((count-picked.length)/areas/18));
    const ordered=shuffled(triples,rand);
    for(let i=0;i<ordered.length;i+=planned){
     const columns=ordered.slice(i,i+planned).flat();
     for(let r=0;r<Math.max(...columns.map(c=>c.length));r++)for(const col of columns)if(col[r])clustered.push(col[r]);
    }
    let n=0;pool=pool.map(t=>t.conjugation?clustered[n++]:t);
   }
   const keyOf=new Map(pool.map(t=>[t,questionIdentity(t)])),reps=new Map();
   for(const t of pool){const key=keyOf.get(t),prior=reps.get(key);if(!prior||(weak&&(t.priority||0)>(prior.priority||0)))reps.set(key,t);}
   const available=t=>{if(!t||seen.has(keyOf.get(t)))return false;const chosen=reps.get(keyOf.get(t));return !seenCodes.has(chosen.code)&&(!conjugationTables||!chosen.conjugation||((!verbOwners.has(globalVerbKey(chosen))||verbOwners.get(globalVerbKey(chosen))===printVerbKey(chosen))&&(verbCounts.get(printVerbKey(chosen))||0)<chosen.conjugation.rows.length-1));};
   const take=t=>{if(available(t)&&picked.length<count){const key=keyOf.get(t),chosen=reps.get(key);seen.add(key);seenCodes.add(chosen.code);if(conjugationTables&&chosen.conjugation){const verb=printVerbKey(chosen);verbCounts.set(verb,(verbCounts.get(verb)||0)+1);verbOwners.set(globalVerbKey(chosen),verb);}picked.push(chosen);}};
   const groups=balance?[...kinds.map(k=>pool.filter(t=>t.kind===k)),...lessons.map(l=>pool.filter(t=>t.lesson===l&&t.kind!=='clock'))]:[];
   for(const g of groups)take(g.find(available));
   for(const t of pool.filter(x=>weak&&x.priority>0).sort((a,b)=>b.priority-a.priority))take(t);
   while(picked.length<count&&groups.some(g=>g.some(available)))for(const g of groups)take(g.find(available));
   for(const t of pool)take(t);
  }
  fill(primary,true);
  // First try the rest of the selected chapter; similar task types first.
  const relevantKinds=new Set([...kinds,...primary.filter(t=>t.kind!=='clock').map(t=>t.kind)]);
  const regular=t=>t.kind!=='clock',similar=t=>regular(t)&&relevantKinds.has(t.kind);
  if(picked.length<count)fill(tasks.filter(similar));
  if(picked.length<count)fill(tasks.filter(regular));
  // Earlier chapters are supplied in reverse learning order, nearest first.
  for(const chapter of previous){if(picked.length>=count)break;fill(chapter.filter(similar));if(picked.length<count)fill(chapter.filter(regular));}
  // The built-in clock exercises are a final reserve, not a way to displace
  // selected content. They also allow very small starter chapters to reach 50.
  if(picked.length<count)fill(tasks.filter(t=>t.kind==='clock'));
  if(picked.length<count)throw Error('Im verfügbaren Lernstoff gibt es nur '+picked.length+' verschiedene Aufgaben.');
  return shuffled(picked,rand).map(t=>variant(t,rand,false));
 }
 // Organize selected answer cells into grids of exactly three verbs. Each
 // selected cell keeps its original chapter, F2 code and one-minute credit.
 // Other cells simply give examples and receive no task number.
 function printSelection(tasks,options){
  const rand=options.rand||Math.random,all=[...tasks,...(options.previous||[]).flat()];
  if(!Number.isInteger(options.count)||options.count<10||options.count>50)throw Error('Wähle 10–50 Aufgaben.');
  if(options.count<18&&!options.kinds?.includes('grammar')){
   return select(tasks.filter(t=>!t.conjugation),{...options,previous:(options.previous||[]).map(g=>g.filter(t=>!t.conjugation))});
  }
  if(options.kinds?.length===1&&options.kinds[0]==='grammar'&&!options.lessons?.length&&(!options.weak||!tasks.some(t=>!t.conjugation&&t.priority>0))){
   const plan=grammarPlan([tasks],{},rand),n=Math.min(plan.blocks.length,2,Math.max(1,Math.round(options.count/18)));
   if(n)return plan.blocks.slice(0,n).flatMap((b,i)=>grammarGrid(b,i+1,rand));
  }
  const selected=select(tasks,{...options,conjugationTables:true});
  const grammarCount=selected.filter(t=>t.conjugation).length;
  if(!grammarCount)return selected;
  const preferred=new Set(selected.filter(t=>t.conjugation).map(globalVerbKey));
  const plan=grammarPlan([all.map(t=>t.conjugation&&preferred.has(globalVerbKey(t))?{...t,priority:(t.priority||0)+100}:t)],{},rand),count=Math.max(18,options.count),n=Math.min(plan.blocks.length,Math.floor(count/18),Math.max(1,Math.round(grammarCount/18)));
  if(!n)throw Error('Für die Grammatik-Tabelle fehlen drei verschiedene Verben.');
  const blocks=plan.blocks.slice(0,n).map((b,i)=>grammarGrid(b,i+1,rand));
  const rest=count-n*18;
  if(rest){
   const regular=select(tasks.filter(t=>!t.conjugation),{...options,count:rest,previous:(options.previous||[]).map(g=>g.filter(t=>!t.conjugation)),internal:true,conjugationTables:false});
   blocks.push(...regular.map(t=>[t]));
  }
  return shuffled(blocks,rand).flat();
 }
 function layout(selected,all,rand,exam=false){
  const cohorts=new Map(),usedGlobal=new Set(),groupFor=new Map();
  for(const t of selected.filter(t=>t.conjugation)){
   const cohort=verbCohort(t),key=printVerbKey(t);
   if(!cohorts.has(cohort))cohorts.set(cohort,new Map());
   const columns=cohorts.get(cohort);if(!columns.has(key))columns.set(key,{sample:t,tasks:[]});
   columns.get(key).tasks.push(t);usedGlobal.add(globalVerbKey(t));
  }
  const selectedGlobal=new Set(usedGlobal);let serial=0;
  for(const [cohort,columns] of cohorts){
   const active=[...columns.values()],extras=shuffled(all.filter(t=>t.conjugation&&verbCohort(t)===cohort&&!columns.has(printVerbKey(t))),rand);
   const fillers=[...new Map(extras.map(t=>[printVerbKey(t),t])).values()];
   for(let start=0;start<active.length;start+=3){
    const triple=active.slice(start,start+3);
    while(triple.length<3){
     const keySet=new Set(triple.map(c=>printVerbKey(c.sample)));
     const extra=fillers.find(t=>!keySet.has(printVerbKey(t))&&!usedGlobal.has(globalVerbKey(t)))||fillers.find(t=>!keySet.has(printVerbKey(t))&&!selectedGlobal.has(globalVerbKey(t)))||(exam&&fillers.find(t=>!keySet.has(printVerbKey(t))));
     if(!extra&&exam)break; // Never reveal answers from another table to fill the last column.
     if(!extra)throw Error('Für die Grammatik-Tabelle fehlen drei verschiedene Verben.');
     triple.push({sample:extra,tasks:[]});usedGlobal.add(globalVerbKey(extra));
    }
    const tense=triple[0].sample.conjugation.tense,base=triple[0].sample.conjugation.rows;
    const grid={id:'print-grammar-'+(++serial),title:tense==='Präteritum'?'Präteritum / Minulý čas':'Präsens / Přítomný čas',
     columns:triple.map(({sample})=>({de:sample.conjugation.de,cz:sample.conjugation.cz})),
     rows:base.map((row,i)=>({de:row.de,cz:row.cz,forms:triple.map(({sample,tasks})=>tasks.find(t=>t.conjugationRow===i)?.answer||sample.conjugation.rows[i].form)}))};
    const members=triple.flatMap(({tasks},gridCol)=>tasks.map(t=>({...t,printGrid:grid,gridRow:t.conjugationRow,gridCol}))).sort((a,b)=>a.gridRow-b.gridRow||a.gridCol-b.gridCol);
    for(const t of members)groupFor.set(t.code,members);
   }
  }
  const output=[],emitted=new Set();
  for(const t of selected){const group=groupFor.get(t.code);if(!group){output.push(t);continue;}if(emitted.has(group[0].printGrid.id))continue;emitted.add(group[0].printGrid.id);output.push(...group);}
  return output;
 }
 // Keep chapter and exercise type paired. Allocate distinct questions to
 // narrow pools first and reassign overlaps before filling further rounds.
 // Stable across chapter duplicates, answer-choice order and random
 // sentence ordering. F2 content codes remain unchanged for error tracking.
 const examQuestionKey=t=>'Q3-'+code('exam','identity',questionIdentity(t)).slice(3);
 function plainExamRound(groups,history){
  const all=groups.flat(),keys=new Map(),legacy=new Map();
  for(const t of all){
   const key=questionIdentity(t);
   if(!keys.has(key))keys.set(key,examQuestionKey(t));
   if(!legacy.has(key))legacy.set(key,new Set());
   legacy.get(key).add(t.code);
  }
  const scores=new Map();
  let round=Infinity;
  for(const [key,hash] of keys){
   const totals=[0,0,0,0];
   for(const h of [hash,...legacy.get(key)]){
    const row=history[h]||[];
    for(let i=0;i<4;i++)totals[i]+=Math.max(0,Number(row[i])||0);
   }
   const completed=totals[1]+totals[2];
   round=Math.min(round,completed);
   scores.set(key,{completed,pending:totals[3],correct:totals[1],wrong:totals[2]});
  }
  const eligible=new Map();
  let awaiting=0;
  for(const [key,row] of scores){
   if(row.completed!==round)continue;
   if(row.pending){awaiting++;continue;}
   eligible.set(key,[row.correct>row.wrong?1:0]);
  }
  return {eligible,available:eligible.size,awaiting,total:keys.size,round:Number.isFinite(round)?round+1:0};
 }
 function plainHistorySelection(groups,count,history,rand){
  const all=groups.flat(),{eligible:scores}=plainExamRound(groups,history);
  if(count>scores.size)throw Error('Für diese Runde sind nur '+scores.size+' neue Aufgaben verfügbar.');
  const cmp=(a,b)=>a[0]-b[0];
  const pools=groups.map(g=>shuffled([...new Map(shuffled(g,rand).map(t=>[questionIdentity(t),t])).entries()].filter(([key])=>scores.has(key)),rand)
    .sort((a,b)=>cmp(scores.get(a[0]),scores.get(b[0]))));
  const taken=new Set(),picked=[],positions=pools.map(()=>0);
  while(picked.length<count){
   let best=null;
   for(let i=0;i<pools.length;i++){
    while(positions[i]<pools[i].length&&taken.has(pools[i][positions[i]][0]))positions[i]++;
    const pair=pools[i][positions[i]];
    if(pair&&(!best||cmp(scores.get(pair[0]),best)<0))best=scores.get(pair[0]);
   }
   if(!best)break;
   for(const i of shuffled(pools.map((_,i)=>i),rand)){
    const pair=pools[i][positions[i]];
    if(!pair||taken.has(pair[0])||cmp(scores.get(pair[0]),best)!==0)continue;
    taken.add(pair[0]);positions[i]++;picked.push(pair[1]);
    if(picked.length===count)break;
   }
  }
  return layout(shuffled(picked,rand).map(t=>({...variant(t,rand),examQuestionKey:examQuestionKey(t)})),all,rand,true);
 }
 // A grammar unit is three complete verbs (six answers each). A clue is
 // never a task and receives neither an error code nor time credit.
 function grammarPlan(groups,history={},rand=Math.random){
  const candidates=new Map(),aliases=new Map();
  for(const t of groups.flat().filter(t=>t.conjugation)){
   const k=printVerbKey(t),g=globalVerbKey(t),q=questionIdentity(t);
   if(!candidates.has(k))candidates.set(k,{key:g,sample:t,rows:new Map()});
   candidates.get(k).rows.set(t.conjugationRow,t);
   if(!aliases.has(q))aliases.set(q,new Set());aliases.get(q).add(t.code);
  }
  const verbs=new Map();
  for(const v of shuffled([...candidates.values()],rand)){
   if(v.rows.size!==7||verbs.has(v.key))continue;
   const forms=Array.from({length:7},(_,i)=>v.rows.get(i));
   if(forms.some(t=>!t))continue;
   v.forms=forms;v.stats=forms.map(t=>{
    const tot=[0,0,0,0];for(const k of [examQuestionKey(t),...aliases.get(questionIdentity(t))]){const h=history[k]||[];for(let i=0;i<4;i++)tot[i]+=Number(h[i])||0;}return tot;
   });
   v.round=Math.floor(v.stats.reduce((n,x)=>n+x[1]+x[2],0)/6);
   v.pending=v.stats.some(x=>x[3]>0);v.weak=v.stats.reduce((n,x)=>n+x[2]-x[1],0)+forms.reduce((n,t)=>n+(t.priority||0),0);
   verbs.set(v.key,v);
  }
  const buckets=new Map();
  for(const v of verbs.values()){
   const z=v.sample.conjugation,k=JSON.stringify([z.tense,z.rows.map(r=>[r.de,r.cz])]);
   if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(v);
  }
  let awaiting=0,total=0,round=Infinity;const blocks=[];
  for(const vs of buckets.values()){
   total+=Math.floor(vs.length/3)*18;
   const min=Math.min(...vs.map(v=>v.round));round=Math.min(round,min+1);
   const fresh=shuffled(vs.filter(v=>v.round===min&&!v.pending),rand).sort((a,b)=>b.weak-a.weak);
   const reserve=shuffled(vs.filter(v=>v.round>min&&!v.pending),rand).sort((a,b)=>a.round-b.round||b.weak-a.weak);
   awaiting+=vs.filter(v=>v.round===min&&v.pending).length*6;
   while(fresh.length>=3)blocks.push(fresh.splice(0,3));
   // A final incomplete group can use already practised, unreserved
   // partners, but never repeats any verb inside this same examination.
   if(fresh.length&&fresh.length+reserve.length>=3)blocks.push([...fresh,...reserve.slice(0,3-fresh.length)]);
  }
  return {blocks:shuffled(blocks,rand),total,available:blocks.length*18,awaiting,round:Number.isFinite(round)?round:0};
 }
 function grammarGrid(triple,serial,rand){
  const v=shuffled(triple,rand),rows=v[0].sample.conjugation.rows;
  // The three clues have distinct person rows. Prefer a form that has
  // already been practised; randomize all equal-scoring choices.
  let best=-Infinity,choices=[];
  for(let a=0;a<7;a++)for(let b=0;b<7;b++)for(let c=0;c<7;c++){
   if(a===b||a===c||b===c)continue;
   const pick=[a,b,c],score=pick.reduce((n,r,i)=>{const h=v[i].stats[r];return n+100*(h[1]+h[2])+h[1]-h[2];},0);
   if(score>best){best=score;choices=[pick];}else if(score===best)choices.push(pick);
  }
  const hints=choices[Math.floor(rand()*choices.length)%choices.length],tense=v[0].sample.conjugation.tense;
  const grid={id:'print-grammar-'+serial,title:tense==='Präteritum'?'Präteritum / Minulý čas':'Präsens / Přítomný čas',hints,
   columns:v.map(x=>({de:x.sample.conjugation.de,cz:x.sample.conjugation.cz})),
   rows:rows.map((r,i)=>({de:r.de,cz:r.cz,forms:v.map(x=>x.forms[i].answer)}))};
  return grid.rows.flatMap((r,i)=>v.flatMap((x,j)=>hints[j]===i?[]:[{...x.forms[i],examQuestionKey:examQuestionKey(x.forms[i]),printGrid:grid,gridRow:i,gridCol:j}]));
 }
 function examRound(groups,history={}){
  const ordinary=groups.map(g=>g.filter(t=>!t.conjugation)).filter(g=>g.length),grammar=grammarPlan(groups,history),plain=plainExamRound(ordinary,history);
  plain.min=Math.min(plain.available,ordinary.filter(g=>g.some(t=>plain.eligible.has(questionIdentity(t)))).length);
  return {grammar,plain,available:grammar.available+plain.available,total:grammar.total+plain.total,awaiting:grammar.awaiting+plain.awaiting,round:[grammar.round,plain.round].some(Boolean)?Math.min(...[grammar.round,plain.round].filter(Boolean)):0};
 }
 function examCount(round,n){
  const g=round.grammar.blocks.length,p=round.plain.available;
  if(!g)return Math.max(Math.min(1,p),Math.min(p,Math.round(n)));
  const low=round.plain.min,options=[];
  for(let i=1;i<=g;i++){const base=i*18,rest=Math.max(low,Math.min(p,Math.round(n)-base));options.push(base+rest);}
  return options.reduce((a,b)=>Math.abs(a-n)<=Math.abs(b-n)?a:b);
 }
 function grammarNumber(round,count,groups){
  const g=round.grammar.blocks.length,p=round.plain.available;
  if(!g)return 0;
  const choices=[];for(let i=1;i<=g;i++)if(count-i*18>=round.plain.min&&count-i*18<=p)choices.push(i);
  if(!choices.length)throw Error('Eine Grammatik-Tabelle hat 18 Aufgaben. Bitte wähle eine passende Anzahl.');
  const fraction=groups.filter(g=>g.some(t=>t.conjugation)).length/Math.max(1,groups.length),target=count*fraction/18;
  return choices.reduce((a,b)=>Math.abs(a-target)<=Math.abs(b-target)?a:b);
 }
 function mixedSelection(groups,count,rand=Math.random,history={}){
  if(!groups.length||!Number.isInteger(count)||count<1)throw Error('Bitte wähle mindestens eine Aufgabe.');
  const round=examRound(groups,history);
  if(count>round.available)throw Error('Für diese Runde sind nur '+round.available+' neue Aufgaben verfügbar.');
  const grammar=grammarPlan(groups,history,rand);round.grammar=grammar;
  const n=grammarNumber(round,count,groups);
  const blocks=grammar.blocks.slice(0,n).map((b,i)=>grammarGrid(b,i+1,rand));
  const other=count-n*18;
  if(other)blocks.push(...plainHistorySelection(groups.map(g=>g.filter(t=>!t.conjugation)).filter(g=>g.length),other,history,rand).map(t=>[t]));
  return shuffled(blocks,rand).flat();
 }
 function resolve(codes,chapters){const tokens=String(codes).trim().toUpperCase().split(/[\s,+;]+/).filter(Boolean);if(!tokens.length||tokens.length>50||tokens.some(x=>!/^F2-[A-F0-9]{16}$/.test(x)))throw Error('Ungültiger Lerncode.');const map=new Map();for(const ch of arr(chapters)){for(const t of catalog(ch,{includeClock:true})){if(map.has(t.code))throw Error('Doppelte Lernkennung.');map.set(t.code,t);}}return [...new Set(tokens)].flatMap(c=>{const t=map.get(c);if(!t)throw Error('Lerncode nicht mehr verfügbar: '+c);return [0,1].map(round=>{const v=variant(t,Math.random,round===1);return {...v,round,mode:t.self?'self':'text',example:v.answer};});});}
 function normalize(v){
  return s(v).normalize('NFC').toLocaleLowerCase('de')
   .replace(/[„“”«»…!?;]+/g,' ').replace(/(?<!\d)[.,:]|[.,:](?!\d)/g,' ')
   .replace(/\s+/g,' ').trim();
 }
 function textMatch(expected,input){
  const key=normalize(expected),value=normalize(input);
  if(!value||!key)return false;
  if(value===key)return true;
  return key.includes('ß')&&s(input)===s(input).toUpperCase()&&value===key.replaceAll('ß','ss');
 }
 const variants=new Map([
  ['wickle',['wickele']],['wechsle',['wechsele']],['ändere mich',['ändre mich']],
  ['gebierst',['gebärst']],['gebiert',['gebärt']]
 ]);
 function verbMatch(expected,input){
  return textMatch(expected,input)||!!variants.get(normalize(expected))?.includes(normalize(input));
 }
 const expressions=[
  ['Ich blute','Ich habe eine Blutung'],['Das Stillen tut weh','Das Stillen tut mir weh'],
  ['Woher kommst du','Woher bist du'],['Ich komme aus Tschechien','Ich bin aus Tschechien'],
  ['Ich wohne in St. Pölten','Ich wohne in Sankt Pölten'],
  ['Ich heiße Marcela Koch','Mein Name ist Marcela Koch'],
  ['Ich habe alle fünf Minuten Wehen','Die Wehen kommen alle fünf Minuten'],
  ['Jsem z Česka','Pocházím z Česka'],['Jmenuji se Marcela Koch','Jmenuju se Marcela Koch'],
  ['Wie ist Ihre Adresse','Wie lautet Ihre Adresse'],['Wie lautet Ihre Telefonnummer','Wie ist Ihre Telefonnummer'],
  ['Wie ist Ihre Postleitzahl','Wie lautet Ihre Postleitzahl'],
  ['Ich brauche eine Dolmetscherin','Ich benötige eine Dolmetscherin'],
  ['Wie viele Zimmer hat Ihre Wohnung','Wie viele Zimmer haben Sie'],
  ['Sie ist Altenpflegerin von Beruf','Sie ist von Beruf Altenpflegerin','Sie ist Altenpflegerin','Frau Schmidt ist Altenpflegerin'],
  ['Er ist Programmierer von Beruf','Er ist von Beruf Programmierer','Er ist Programmierer','Herr Walter ist Programmierer'],
  ['Sie ist 25 Jahre alt','Frau Schmidt ist 25 Jahre alt'],
  ['Neutrum','neutral','sächlich'],['maskulin','männlich'],['feminin','weiblich'],
  ['einhundertachtundzwanzig','hundertachtundzwanzig'],['eintausendvierundzwanzig','tausendvierundzwanzig'],
  ['der Laptop','das Laptop'],['der Stuhl','der Sessel'],['die Stühle','die Sessel'],
  ['Nein, das ist kein Tisch. Das ist ein Stuhl.','Nein, das ist kein Tisch. Das ist ein Sessel.'],
  ['Nein, das ist kein Spiegel. Das ist ein Foto.','Nein, das ist kein Spiegel. Das ist eine Fotografie.'],
  ['Das ist sein Handy','Das ist Marvins Handy'],
  ['Mein Bauch tut weh','Mir tut der Bauch weh','Ich habe Bauchschmerzen'],
  ['Seit ungefähr einer Stunde','Seit etwa einer Stunde','Seit circa einer Stunde','Seit ca. einer Stunde'],
  ['Wie heißen Sie','Wie ist Ihr Name','Wie lautet Ihr Name'],
  ['Woher kommen Sie','Woher sind Sie'],
  ['Telefon','Telefonnummer'],['lila','violett']
 ];
 const expressionKeys=expressions.map(group=>new Set(group.map(normalize)));
 const numberWords=new Map([1,2,3,4,5,8,12,17,18,20,25,32,50].map(n=>[String(n),number(n)]));
 function writingMatch(expected,input){
  if(textMatch(expected,input))return true;
  const key=normalize(expected),value=normalize(input);
  if(!value||!key)return false;
  if(expressionKeys.some(group=>group.has(key)&&group.has(value)))return true;
  // Accept digits and written numbers only in specific sentence patterns.
  const numeric=x=>x.replace(/(\d)\s*€/g,'$1 euro').replace(/(?<![\d.,:])\b(\d+) (?=euro|cent|jahre alt)/g,(_,n)=>n==='1'?'ein ': (numberWords.get(n)||n)+' ');
  if(numeric(key)===numeric(value))return true;
  if(key.startsWith('das sind ')&&value.startsWith('das sind '))return key===value.replace(/^das sind ([2-5]) /,(_,n)=>'das sind '+numberWords.get(n)+' ');
  return false;
 }
 function grammarMatch(expected,input){
  const key=normalize(expected),value=normalize(input);
  if(!value)return false;
  if(key==='oni / ony / ona'&&['oni','ony','ona'].includes(value))return true;
  if(key==='vy (vykání)'&&value==='vy')return true;
  if(key==='-er + umlaut'||key==='-e + umlaut'){
   const ending=key.split(' ')[0];
   if(value==='umlaut + '+ending)return true;
  }
  return textMatch(expected,input);
 }
 function answer(task,value){const ok=task.kind==='vocab'?vocabularyMatch(task.answer,value):
  task.printGrid||task.conjugation||task.kind==='verbs'?verbMatch(task.answer,value):
  task.kind==='grammar'?grammarMatch(task.answer,value):
  ['qa','sentences'].includes(task.kind)&&!task.choices?.length?writingMatch(task.answer,value):textMatch(task.answer,value);return{correct:ok,example:task.answer,feedback:ok?(s(value)===s(task.answer)?'Richtig!':'Richtig! Tipp: '+task.answer):'Noch nicht. Schau dir die Lösung an.'};}
 function cellObservation(state,task,correct,ts=Date.now()){const evidence=root.marcelaEvidence;if(!evidence||!task||task.table!=='grammar_tables')return false;const key=JSON.stringify([task.chapterId,'grammar_cells',task.code,'grammar_cell','cz-de']);const fp=evidence.fingerprint({de:task.answer,cz:task.prompt});const old=state.studyMemory?.[key];const failures=correct?0:Math.min(5,(old?.[1]===fp?Number(old[3])||0:0)+1);state.studyMemory=evidence.mergeStudyMemory(state.studyMemory,{[key]:[ts,fp,Number(correct),failures]});return true;}
 const api={missingProfile,grammarMatch,needsSource,restoreContext,germanPrompt,normalize,textMatch,writingMatch,verbMatch,orderHint,shuffled,validFill,fillChoices,choiceOrder,restoreChoices,qaPrompt,fillPrompt,vocabularyMatch,vocabPrompt,labels,code,catalog,rank,select,resolve,answer,variant,cellObservation,questionIdentity,printCatalog,printLabels,printLessonNames,printSelection,mixedSelection,examQuestionKey,examRound,examCount};if(typeof module==='object')module.exports=api;else root.foxlyWorksheet=api;
})(typeof window==='object'?window:globalThis);

